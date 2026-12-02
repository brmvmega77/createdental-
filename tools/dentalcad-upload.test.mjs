import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import vm from 'node:vm';
import {spawn} from 'node:child_process';import {createHash} from 'node:crypto';import {fileURLToPath,pathToFileURL} from 'node:url';
import {appendUploadQueue,isClinicDraftFileAllowed} from '../public/assets/order-upload-queue.js';
import {qualityReturnChange} from '../flow-rules.js';
import {workCatalog} from '../work-catalog.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=name=>fs.readFileSync(path.join(root,name),'utf8');
const names=['patient.dentalCAD','patient.dentalcad','patient.DENTALCAD'];
const rawExtensions=['3fr','arq','arw','bay','bmq','cap','cr2','cr3','crw','cs1','dc2','dcr','dcs','dng','drf','dsc','dxo','eip','erf','fff','gpr','hdr','ia','iiq','k25','kc2','kdc','lfp','lfr','mdc','mef','mfw','mos','mrw','nef','nrw','orf','ori','pef','ptx','pxn','qtk','raf','raw','rdc','rw2','rwl','rwz','sr2','srf','srw','sti','tif','tiff','x3f','cip','crn'];
const rawNames=rawExtensions.flatMap(ext=>['patient.'+ext,'patient.'+ext.toUpperCase()]);
test('dentalCAD passes every general file picker and queue, while CAD review still requires HTML',()=>{
 for(const module of ['app.js','technician.js','large-upload.js']){
  const text=source(module),patterns=[...text.matchAll(/\/\\\.\(jpg\|[^\n]+?\)\$\/i/g)].filter(match=>match[0].includes('|stl|'));assert(patterns.length>0,module);
  for(const match of patterns){const allowed=vm.runInNewContext(match[0]);for(const name of names)assert(allowed.test(name),module+': '+name);assert(!allowed.test('patient.dentalCAD.exe'));}
 }
 for(const module of ['app.js','technician.js','worker.js','large-upload.html']){
  for(const [,accept] of source(module).matchAll(/accept="([^"]+)"/g))if(accept.includes('.stl'))assert(accept.includes('.dentalCAD'),module);
 }
 for(const name of names)assert(isClinicDraftFileAllowed({name,size:123}));
 const dialog={files:[],uploading:false};assert.equal(appendUploadQueue(dialog,names.map(name=>({name,size:123}))),0);assert.equal(dialog.files.length,3);
 assert.equal(appendUploadQueue(dialog,[{name:'fake.dentalCAD.exe',size:123},{name:'huge.dentalCAD',size:201*1024*1024}]),1);
 const cad={mode:'cad',files:[],uploading:false};assert.equal(appendUploadQueue(cad,[{name:names[0],size:123}]),1);assert.equal(cad.files.length,0);
});
test('camera RAW passes all file pickers, source photos and queues without attempting browser image decoding',async()=>{
 for(const module of ['app.js','technician.js','large-upload.js']){
  const text=source(module),patterns=[...text.matchAll(/\/\\\.\(jpg\|[^\n]+?\)\$\/i/g)].filter(match=>match[0].includes('|stl|')||module==='technician.js'&&match[0].includes('|raw|'));
  assert(patterns.length>0,module);for(const match of patterns){const allowed=vm.runInNewContext(match[0]);for(const name of rawNames)assert(allowed.test(name),module+': '+name);assert(!allowed.test('patient.NEF.exe'));}
 }
 for(const module of ['app.js','technician.js','worker.js','large-upload.html'])for(const [,accept] of source(module).matchAll(/accept="([^"]+)"/g))if(accept.includes('.stl')||accept.includes('.raw'))for(const ext of rawExtensions)assert(accept.includes('.'+ext),module+': '+ext);
 assert(!isClinicDraftFileAllowed({name:'review.html',size:123}));
 assert(!isClinicDraftFileAllowed({name:'empty.NEF',size:0}));
 assert.match(source('technician.js'),/id="tech-source-photo" accept="[^"]*\.nef/);
 for(const name of rawNames){assert(isClinicDraftFileAllowed({name,size:123}));const dialog={files:[],uploading:false};assert.equal(appendUploadQueue(dialog,[{name,size:123}]),0);assert.equal(dialog.files[0].file.name,name);const cad={mode:'cad',files:[],uploading:false};assert.equal(appendUploadQueue(cad,[{name,size:123}]),1);}
 for(const [module,functionName,next] of [['app.js','imageChatPreview','async function selectChatAttachment'],['technician.js','messageImagePreview','async function selectMessageAttachment']]){
  const text=source(module),start=text.indexOf('function '+functionName+'('),end=text.indexOf(next,start),preview=Function(text.slice(start,end)+';return '+functionName+';')();
  for(const name of rawNames)assert.equal(await preview({name,type:'image/x-camera-raw'}),'');
 }
});
test('server validates dentalCAD as binary data and preserves file purpose and size restrictions',()=>{
 const text=source('server.js'),types=text.slice(text.indexOf('const sharedAttachmentTypes='),text.indexOf('const maximumAttachmentSize='));
 const description=text.slice(text.indexOf('function cleanUploadName('),text.indexOf('function uploadOwner('));
 const signature=text.slice(text.indexOf('function validAttachmentSignature('),text.indexOf('const conversationIdPattern'));
 const {validate,valid}=Function('path','Buffer',types+'const maximumAttachmentSize=200*1024*1024;'+description+signature+';return {validate:validateUploadDescription,valid:validAttachmentSignature};')(path,Buffer);
 for(const name of [...names,...rawNames]){const item=validate({name,size:123,type:'unknown/vendor'});assert.equal(item.name,name);assert.equal(item.ext,path.extname(name).toLowerCase());assert.equal(item.type,'application/octet-stream');}
 assert(valid('.dentalcad',Buffer.from([0,1,255,42])));assert(!valid('.dentalcad',Buffer.alloc(0)));
 for(const ext of rawExtensions){assert(valid('.'+ext,Buffer.from([0,1,255,42])));assert(!valid('.'+ext,Buffer.alloc(0)));assert.equal(validate({name:'photo.'+ext,size:123,purpose:'source-photo'}).purpose,'source-photo');assert.throws(()=>validate({name:'photo.'+ext,size:123,purpose:'cad-review'}));}
 assert.equal(validate({name:names[0],size:3*1024**3}).size,3*1024**3);
 for(const input of [{name:'bad.dentalCAD.exe',size:123},{name:names[0],size:0},{name:names[0],size:201*1024*1024,purpose:'message-file'},{name:names[0],size:123,purpose:'cad-review'},{name:names[0],size:123,purpose:'source-photo'}])assert.throws(()=>validate(input));
});
test('HTTP: clinic, chief, employee, messages, photo uploads store dentalCAD and camera RAW on Disk while retired Telegram links are rejected',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-dentalcad-')),data=path.join(dir,'.data');fs.mkdirSync(data);
 const employees=[{id:'w1',name:'CAD',originalName:'CAD',status:'active',specialty:'CAD/CAM оператор'},{id:'w2',name:'Коллега',originalName:'Коллега',status:'active',specialty:'CAM оператор'}];
 const order={id:'DENTALCAD',clinicId:'clinic',clinic:'Клиника',patient:'Тестовый пациент',work:'Реставрации',material:workCatalog.find(c=>c.name==='Реставрации').options[0].name,productionType:'analog',status:'В работе',date:'31.12.2026',teeth:[11],sum:'4 000 ₽'};
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders:[order,{...order,id:'QUALITY'}],employees,clients:[{id:'clinic',name:'Клиника',approved:true}],orderOverrides:{DENTALCAD:{cadOperator:'CAD',stage:'Моделирование'},QUALITY:{cadOperator:'CAD',stage:'Контроль качества',cadReview:{fileId:'cad-file',fileName:'CAD.html',revision:1,status:'pending',sentAt:'2026-11-26T08:00:00Z'},qualityRequest:{kind:'cad',requestedAt:'2026-11-26T08:00:00Z'}}},orderHistory:[],tasks:[]}));
 fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','clinic','w1'].map(id=>['sha256:'+createHash('sha256').update('dentalcad-'+id).digest('hex'),{role:id==='chief'?'technician':id==='clinic'?'clinic':'worker',subjectId:id,expires:Date.now()+3600000}])));
 const extensions=['dentalCAD',...rawExtensions],linkToken=ext=>'dentalcad-fixture-upload-link-token-'+ext;
 fs.writeFileSync(path.join(data,'large-upload-links.json'),JSON.stringify(Object.fromEntries(extensions.map(ext=>{const key=createHash('sha256').update(linkToken(ext)).digest('hex');return [key,{key,clinicId:'clinic',orderId:order.id,expiresAt:Date.now()+3600000,requestedBy:'Тест',startedCount:0,completedCount:0}]}))));
 const binary=Buffer.alloc(123,42),bootstrap=path.join(dir,'start.mjs');
 fs.writeFileSync(bootstrap,`import fs from 'node:fs';import {createHash} from 'node:crypto';
 const native=fetch,files=new Map(),hash=b=>createHash('sha256').update(b).digest('hex');
 const details=b=>({size:b.length,sha256:hash(b)});
 const staged=p=>{const source=${JSON.stringify(dir)}+'/'+p.split('/').pop();return fs.existsSync(source)?fs.readFileSync(source):Buffer.alloc(123,42)};
 globalThis.fetch=async(input,options={})=>{
  const url=new URL(String(input)),p=url.searchParams.get('path'),from=url.searchParams.get('from');
  if(url.origin==='https://cloud-api.yandex.net'){
    if(url.searchParams.get('fields')?.startsWith('_embedded.')){
      const entries=[{type:'dir',name:'other'},{type:'file',name:'2026-11-30-0123456789abcdef-orphan.stl',size:123,sha256:'a'.repeat(64)}];
      for(const [file,bytes] of files)if(file.slice(0,file.lastIndexOf('/'))===p)entries.push({type:'file',name:file.split('/').pop(),...details(bytes)});
      const offset=Number(url.searchParams.get('offset'));
      return Response.json({_embedded:{items:entries.slice(offset,offset+1),total:entries.length}});
    }
    if(url.pathname.endsWith('/resources/move')){
      if(files.has(p)&&url.searchParams.get('overwrite')!=='true')return Response.json({}, {status:409});
      files.set(p,staged(from));return Response.json({});
    }
    if(url.pathname.endsWith('/resources/upload'))return Response.json({href:'https://fixture.invalid/upload',method:'PUT'});
    if(url.pathname.endsWith('/resources/download'))return Response.json({href:'https://fixture.invalid/download?path='+encodeURIComponent(p)});
    if(files.has(p))return Response.json(details(files.get(p)));
    if(p?.startsWith('/Загрузки заказов/'))return Response.json(details(staged(p)));
    return Response.json({public_url:'https://fixture.invalid/folder',size:123,sha256:p?.endsWith('-orphan.stl')?'a'.repeat(64):'',md5:p});
  }
  if(url.origin==='https://fixture.invalid')return new Response(files.get(p)||Buffer.alloc(123,42));
  return native(input,options);
 };await import(${JSON.stringify(pathToFileURL(path.join(root,'server.js')).href)});`);
 const probe=net.createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const child=spawn(process.execPath,[bootstrap],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATA_DIR:data,PORTAL_DATABASE_URL:'',DATABASE_URL:'',YANDEX_DISK_TOKEN:'fixture',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});
 t.after(async()=>{if(child.exitCode===null){const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped}fs.rmSync(dir,{recursive:true,force:true})});
 await new Promise((resolve,reject)=>{let errors='';const timer=setTimeout(()=>reject(Error(errors||'startup timeout')),7000);child.stderr.on('data',v=>errors+=v);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',v=>{if(String(v).includes('Create Dental:')){clearTimeout(timer);resolve()}})});
 const api=async(route,user='chief',body)=>{const response=await fetch(`http://127.0.0.1:${port}${route}`,{method:body?'POST':'GET',headers:{'X-Portal-Token':user?'dentalcad-'+user:'','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,data:await response.json()}};
 const ok=(result,status=200)=>{assert.equal(result.status,status,JSON.stringify(result));return result.data};
 const orphan={target:'order',orderId:order.id,name:'orphan.stl',size:123};
 assert.equal(ok(await api('/api/uploads/init','chief',orphan)).mode,'verify');
 const verified=ok(await api('/api/uploads/init','chief',{...orphan,sha256:'a'.repeat(64)}));
 assert.equal(verified.mode,'existing');assert.equal(verified.alreadyRecorded,true);
 assert.equal(ok(await api('/api/uploads/init','chief',{...orphan,sha256:'a'.repeat(64)})).file.id,verified.file.id);
 assert.equal(ok(await api('/api/uploads/init','chief',{...orphan,sha256:'b'.repeat(64)})).mode,'direct');
 assert.equal(ok(await api('/api/orders/'+order.id+'/files','chief')).files.filter(file=>file.name===orphan.name).length,1);
 // Binary STL with one triangle. A changed coordinate keeps the byte length identical.
 const triangle=Buffer.alloc(134);triangle.writeUInt32LE(1,80);triangle.writeFloatLE(1,108);
 const changed=Buffer.from(triangle);changed.writeFloatLE(2,108);
 const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
 const prepare=(name,bytes)=>api('/api/uploads/init','chief',{target:'order',orderId:order.id,name,size:bytes.length,sha256:sha(bytes)}).then(result=>ok(result));
 const complete=(item,bytes)=>{
   fs.writeFileSync(path.join(dir,item.uploadId),bytes);
   return api('/api/uploads/'+item.uploadId+'/complete','chief',{});
 };
 const original=ok(await complete(await prepare('11.stl',triangle),triangle),201).file;
 assert.equal((await prepare('11.stl',triangle)).mode,'existing');
 const second=ok(await complete(await prepare('12.stl',triangle),triangle),201).file;
 assert.notEqual(second.id,original.id);
 const mismatch=await prepare('11.stl',changed);assert.equal((await complete(mismatch,triangle)).status,400);
 assert.equal((await prepare('11.stl',triangle)).mode,'existing');
 const replacement=ok(await complete(mismatch,changed),201);assert.equal(replacement.updated,true);
 assert.equal(replacement.file.id,original.id);assert.equal(replacement.file.sha256,sha(changed));
 assert.equal(ok(await api('/api/uploads/'+mismatch.uploadId+'/complete','chief',{})).file.id,original.id);
 assert.equal((await prepare('11.stl',changed)).mode,'existing');
 assert.equal((await prepare('12.stl',triangle)).mode,'existing');
 const getBytes=async id=>Buffer.from(await (await fetch(`http://127.0.0.1:${port}/api/order-files/${id}?download=1`,{headers:{'X-Portal-Token':'dentalcad-chief'}})).arrayBuffer());
 assert.deepEqual(await getBytes(original.id),changed);assert.deepEqual(await getBytes(second.id),triangle);
 const race=await Promise.all([prepare('13.stl',triangle),prepare('13.stl',changed)]);
 const confirmations=await Promise.all([complete(race[0],triangle),complete(race[1],changed)]);
 assert.equal(ok(confirmations[0],201).file.id,ok(confirmations[1],201).file.id);
 const descriptor={target:'order',orderId:'QUALITY',name:'review.png',size:123,type:'image/png',purpose:'quality-photo'};
 for(const user of ['clinic','w1'])assert.equal((await api('/api/uploads/init',user,descriptor)).status,403);
 const prepared=ok(await api('/api/uploads/init','chief',descriptor));
 const photo=ok(await api('/api/uploads/'+prepared.uploadId+'/complete','chief',{}),201).file;
 const photoStatus=async user=>(await fetch(`http://127.0.0.1:${port}/api/order-files/${photo.id}?download=1`,{headers:{'X-Portal-Token':'dentalcad-'+user}})).status;
 assert.equal(await photoStatus('w1'),404);
 const snapshot=ok(await api('/api/portal','chief')),old=snapshot.orderOverrides.QUALITY;
 const change=qualityReturnChange(old,'Другое','Исправить участок на фото',new Date().toISOString());
 const save=async photos=>fetch(`http://127.0.0.1:${port}/api/portal/orderOverrides`,{method:'PUT',headers:{'Content-Type':'application/json','X-Portal-Token':'dentalcad-chief'},body:JSON.stringify({...snapshot.orderOverrides,QUALITY:{...old,...change,qualityDecision:{...change.qualityDecision,photos}}})});
 const ref={id:photo.id,name:photo.name,type:photo.type};
 assert.equal((await save([{...ref,id:'foreign'}])).status,400);
 const saved=await save([ref]);assert.equal(saved.status,200,await saved.text());
 assert.equal(await photoStatus('w1'),200);assert.equal(await photoStatus('clinic'),404);
 const workerView=ok(await api('/api/portal','w1')),clientView=ok(await api('/api/portal','clinic'));
 assert.deepEqual(workerView.orderOverrides.QUALITY.qualityDecision.photos,[ref]);
 assert(workerView.orderHistory.some(event=>event.orderId==='QUALITY'&&event.photos?.[0]?.id===ref.id));
 assert(!JSON.stringify(clientView).includes(photo.id));assert(!JSON.stringify(ok(await api('/api/orders/QUALITY/files','clinic'))).includes(photo.id));
 for(const ext of extensions){
 for(const [index,user] of ['chief','clinic','w1'].entries()){
  const name=user+'.'+(index===1?ext.toUpperCase():ext),prepared=ok(await api('/api/uploads/init',user,{target:'order',orderId:order.id,name,size:123,sha256:sha(binary),type:'image/x-camera-raw',purpose:'order-file'}));
  const result=ok(await api('/api/uploads/'+prepared.uploadId+'/complete',user,{}),201);assert.equal(result.file.name,name);assert.equal(result.file.type,'application/octet-stream');
  const response=await fetch(`http://127.0.0.1:${port}/api/order-files/${result.file.id}?download=1`,{headers:{'X-Portal-Token':'dentalcad-'+user}});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),binary);
 }
 for(const user of ['chief','clinic']){const prepared=ok(await api('/api/uploads/init',user,{target:'message',clinicId:'clinic',name:user+'-message.'+ext,size:123}));assert.equal(ok(await api('/api/uploads/'+prepared.uploadId+'/complete',user,{}),201).attachment.type,'application/octet-stream');}
 const staff=ok(await api('/api/staff-chat/files/init','w1',{peerId:'worker:w2',name:'staff.'+ext,size:123}));assert.equal(ok(await api('/api/staff-chat/files/complete','w1',{uploadId:staff.uploadId})).attachment.name,'staff.'+ext);
 assert.equal((await api('/api/large-upload/'+linkToken(ext)+'/init','',{name:'link.'+ext,size:123})).status,410);
 if(rawExtensions.includes(ext))for(const purpose of ['source-photo','result-photo']){const photo=ok(await api('/api/uploads/init','chief',{target:'order',orderId:order.id,name:purpose+'.'+ext,size:123,purpose}));assert.equal(ok(await api('/api/uploads/'+photo.uploadId+'/complete','chief',{}),201).file.purpose,purpose);}
 }
 assert.equal((await api('/api/uploads/init','clinic',{target:'order',orderId:order.id,name:'source.NEF',size:123,purpose:'source-photo'})).status,403);
 assert.equal((await api('/api/uploads/init','clinic',{target:'order',orderId:order.id,name:'result.CR3',size:123,purpose:'result-photo'})).status,403);
 assert.equal((await api('/api/uploads/init','chief',{target:'order',orderId:order.id,name:'wrong.dentalCAD',size:123,purpose:'cad-review'})).status,400);
 assert.equal((await api('/api/uploads/init','clinic',{target:'order',orderId:'OTHER',name:'private.dentalCAD',size:123})).status,404);
 assert.equal((await api('/api/uploads/init','',{target:'order',orderId:order.id,name:'no-auth.dentalCAD',size:123})).status,401);
 const records=JSON.parse(fs.readFileSync(path.join(data,'order-files.json'),'utf8'))[order.id];assert.equal(records.length,4+extensions.length*3+rawExtensions.length*2);assert(records.every(file=>file.storage==='yandex-disk'&&file.diskPath.endsWith(file.name)));
});
