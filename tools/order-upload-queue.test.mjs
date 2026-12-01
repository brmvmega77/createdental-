import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {appendUploadQueue,canUploadQueue,removeUploadQueueItem,uploadSummary} from '../public/assets/order-upload-queue.js';
const source=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const file=(name,size=100)=>({name,size,lastModified:1});
function harness(name,options={}){
 const text=source(name),worker=name==='worker.js',queue=worker?'queueWorkerOrderUpload':'queueOrderUpload',start=worker?'startWorkerOrderUpload':'startOrderUpload';
 const from=text.indexOf(`function ${queue}(`),to=text.indexOf(worker||name==='technician.js'?'  function orderServiceCards':'function createdOrderHistoryMarkup',from);
 const calls=[],messages=[],context={state:{orderId:'ORDER',orderUpload:{orderId:'ORDER',files:[],uploading:false,mode:options.mode||'files'}},appendUploadQueue,canUploadQueue,removeUploadQueueItem,uploadSummary,render:()=>{},syncOrderUploadProgress:()=>{},syncWorkerOrderUploadProgress:()=>{},notify:message=>messages.push(message),toast:message=>messages.push(message),uploadOrderFile:async(id,file,settings)=>{calls.push([id,file.name,settings.purpose]);settings.onProgress(50);return options.upload?options.upload(file):{id:file.name}},loadOrderFiles:async()=>({files:[],folderUrl:'folder'}),orderFilesState:{},findMyOrder:id=>({id}),submitCadReview:async(...args)=>{calls.push(['review',...args]);if(options.review)return options.review();return {}},readOrders:()=>({}),localStorage:{setItem:()=>{}}};
 vm.createContext(context);vm.runInContext(text.slice(from,to),context);
 return {context,calls,messages,queue:files=>context[queue](files),start:()=>context[start]()};
}
test('queue preserves successive selections, deduplicates and accepts larger files and batches of more than ten',()=>{
 const dialog={files:[],uploading:false};appendUploadQueue(dialog,[file('first.stl')]);appendUploadQueue(dialog,[file('second.pdf'),file('first.stl')]);
 assert.deepEqual(dialog.files.map(item=>item.file.name),['first.stl','second.pdf']);assert.equal(appendUploadQueue(dialog,[...Array.from({length:10},(_,i)=>file(i+'.stl')),file('bad.exe'),file('huge.stl',201*1024*1024)]),1);assert.equal(dialog.files.length,13);
 assert(removeUploadQueueItem(dialog,0));assert.equal(dialog.files[0].file.name,'second.pdf');assert(!removeUploadQueueItem(dialog,-1));
 const before=dialog.files.length;dialog.uploading=true;appendUploadQueue(dialog,[file('later.stl')]);assert(!removeUploadQueueItem(dialog,0));assert.equal(dialog.files.length,before);assert(!canUploadQueue(dialog));
});
for(const name of ['app.js','technician.js','worker.js']){
 test(name+': selecting more files never uploads, only explicit confirmation sends the accumulated queue',async()=>{
  const h=harness(name);h.queue([file('one.stl')]);h.queue([file('two.pdf')]);h.queue([]);
  assert.equal(h.calls.length,0);assert.equal(h.context.state.orderUpload.files.length,2);await h.start();
  assert.deepEqual(h.calls.map(call=>call.slice(0,2)),[['ORDER','one.stl'],['ORDER','two.pdf']]);assert(h.context.state.orderUpload.files.every(item=>item.status==='success'));
  h.queue([file('three.stl')]);assert.equal(h.calls.length,2);await h.start();assert.equal(h.calls.length,3);assert.equal(h.calls.at(-1)[1],'three.stl');
 });
 test(name+': confirmed existing files show the no-reupload notice',async()=>{
  const h=harness(name,{upload:async()=>({id:'existing',alreadyRecorded:true})});
  h.queue([file('existing.stl')]);await h.start();
  assert.equal(h.context.state.orderUpload.files[0].status,'success');assert(h.messages.some(message=>message.includes('Повторная загрузка не нужна')));
 });
 test(name+': double clicks are blocked and retry sends only failed files',async()=>{
  let resolve,fail=true;const pending=new Promise(done=>resolve=done),h=harness(name,{upload:async f=>{if(f.name==='bad.stl'&&fail)throw Error('network');await pending;return {id:f.name}}});
  h.queue([file('good.stl'),file('bad.stl')]);const running=h.start();await h.start();h.queue([file('blocked.stl')]);assert.equal(h.calls.length,1);assert.equal(h.context.state.orderUpload.files.length,2);
  resolve();await running;assert.equal(h.context.state.orderUpload.files[0].status,'success');assert.equal(h.context.state.orderUpload.files[1].status,'error');fail=false;await h.start();assert.deepEqual(h.calls.map(call=>call[1]),['good.stl','bad.stl','bad.stl']);
 });
 test(name+': picker is wired to queue and explicit button to uploader',()=>{
  const text=source(name),worker=name==='worker.js',id=worker?'worker-order-upload-dialog-input':name==='app.js'?'order-upload-dialog-input':'tech-order-upload-dialog-input';
  const handler=text.slice(text.indexOf(`if(event.target.id==='${id}')`));assert.match(handler.slice(0,350),worker?/queueWorkerOrderUpload\(selected\)/:/queueOrderUpload\(files\)/);
  assert.doesNotMatch(handler.slice(0,350),worker?/startWorkerOrderUpload\(selected\)/:/startOrderUpload\(files\)/);
  assert.match(text,/canUploadQueue\(dialog\)\?[^\n]*Загрузить/);assert.match(text,worker?/workerAction==='start-upload'\)\{startWorkerOrderUpload\(\)/:name==='app.js'?/a==='order-upload-start'\)\{startOrderUpload\(\)/:/action==='start-upload'\)\{startOrderUpload\(\)/);
 });
}
test('CAD is staged as one HTML and submitted to QC only after confirmation; a QC retry reuses the uploaded file',async()=>{
 let reject=true;const h=harness('worker.js',{mode:'cad',review:()=>{if(reject)throw Error('network');return {}}});h.queue([file('model.html'),file('other.html'),file('wrong.stl')]);assert.equal(h.calls.length,0);assert.equal(h.context.state.orderUpload.files.length,1);
 await h.start();assert.deepEqual(h.calls.map(call=>call[0]),['ORDER','review']);assert.equal(h.context.state.orderUpload.files[0].status,'error');reject=false;await h.start();assert.deepEqual(h.calls.map(call=>call[0]),['ORDER','review','review']);assert.equal(h.context.state.orderUpload.files[0].status,'success');
});
