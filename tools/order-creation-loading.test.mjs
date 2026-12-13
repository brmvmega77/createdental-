import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {bindOrderFileDrop,uploadSummary} from '../public/assets/order-upload-queue.js';
import {restorationToothConflict,requiresRestorationShade,normalizeOrderShade,restorationShadeError,requiresRestorationMaterial,restorationMaterialError,restorationMaterials} from '../work-catalog.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const action=source.slice(source.indexOf('function requireRestorationMaterials(){'),source.indexOf('function repeatOrder('));
const draftUploads=source.slice(source.indexOf('function draftFileStatus('),source.indexOf('function extraStep('));
const loading=source.slice(source.indexOf('function showOrderCreationLoading(){'),source.indexOf('function requireOrderShade(){'));
function harness(options={}){
 const events=[],orders=[],files=options.files||[],context={
  cloneVariant:structuredClone,allVariants:()=>options.variants||[],variantIsComplete:()=>true,restorationToothConflict,requiresRestorationShade,normalizeOrderShade,restorationShadeError,restorationMaterials,requiresRestorationMaterial,restorationMaterialError,
  orderCreationInFlight:false,state:{form:{doctorId:'doctor',shade:options.shade??'A2'},cart:[],page:'new',uploaded:files},orders,
  activeClinicDoctors:()=>options.doctors||[],showOrderCreationLoading:()=>{events.push('show');return ()=>events.push('hide')},
  currentOrderDraft:()=>({}),orderFromDraft:options.orderFromDraft||(()=>({id:'TEST',draftUploadIds:files.map(file=>file.uploadId)})),
  savePortal:options.savePortal||(async()=>{}),loadPortalSection:options.loadPortalSection||(async()=>({orders:[]})),
  resetOrderDraft:()=>events.push('reset'),navigate:path=>events.push('navigate:'+path),pathFor:()=>'/clinic/orders/TEST',
  notify:text=>events.push(text),render:()=>events.push('render'),document:{querySelector:()=>null,querySelectorAll:()=>[]}
 };
 vm.createContext(context);vm.runInContext(draftUploads+action,context);return {context,events,orders};
}
test('creation displays loading immediately, blocks a duplicate submit and clears loading after saving',async()=>{
 let resolve,calls=0;const pending=new Promise(done=>resolve=done),{context,events,orders}=harness({savePortal:()=>{calls++;return pending}});
 const first=context.createOrder();assert.equal(context.orderCreationInFlight,true);assert.deepEqual(events,['show']);
 await context.createOrder();assert.equal(calls,1);resolve();await first;
 assert.equal(context.orderCreationInFlight,false);assert.equal(events.at(-1),'hide');assert.equal(orders.length,1);assert.equal(context.state.page,'detail');
});
test('clinic order creation requires a shade choice only when a restoration is included',async()=>{
 const cap={work:'Каппы',workOption:'Каппа ретенционная'},restoration={work:'Реставрации',workOption:'Композитная коронка CAD/CAM'};
 const capsOnly=harness({shade:'',variants:[cap]});
 await capsOnly.context.createOrder();assert.equal(capsOnly.orders.length,1);
 assert.equal(capsOnly.context.state.form.shade,'Не требуется');
 const blocked=harness({shade:'',variants:[cap,restoration],savePortal:()=>assert.fail('no shade selected')});
 await blocked.context.createOrder();
 assert.equal(blocked.context.state.step,2);
 assert.match(blocked.events[0],/Выберите цвет/);
 assert(!blocked.events.includes('show'));
 const notRequired=harness({shade:'Не требуется',variants:[restoration]});
 await notRequired.context.createOrder();assert.equal(notRequired.orders.length,0);assert.match(notRequired.events[0],/Выберите цвет/);
 const chosen=harness({shade:'A2',variants:[restoration]});
 await chosen.context.createOrder();
 assert.equal(chosen.orders.length,1);
});
test('the shade picker follows service changes even if the draft already has a shade',()=>{
 const variants=[{work:'Каппы',workOption:'Каппа ретенционная'}];
 const {context}=harness({variants,shade:'A2'});
 Object.assign(context,{field:(label,content)=>content,datePickerControl:()=>'',icon:()=>'',escapeHtml:String,urgentWorkDialog:()=>'',attachmentTiles:()=>'',shadeSelectInput:()=>'<button data-shade-select>A2</button>'});
 vm.runInContext(source.slice(source.indexOf('function extraStep(){'),source.indexOf('function urgentWorkDialog(){')),context);
 assert.doesNotMatch(context.extraStep(),/data-shade-select/);
 assert.match(context.extraStep(),/value="Не требуется"[^>]*readonly/);
 assert.equal(context.state.form.shade,'Не требуется');
 variants.push({work:'Реставрации',workOption:'Композитная коронка CAD\/CAM'});
 assert.match(context.extraStep(),/data-shade-select/);
 assert.equal(context.state.form.shade,'');
 context.state.form.shade='A3';
 variants.pop();
 assert.doesNotMatch(context.extraStep(),/data-shade-select/);
 assert.equal(context.state.form.shade,'Не требуется');
});
test('creation submits confirmed IDs, waits for attachments to be linked and excludes private draft IDs from the saved order',async()=>{
 let resolve;
 const pending=new Promise(done=>resolve=done);
 const {context,events,orders}=harness({files:[{uploadId:'ready',status:'success'}],savePortal:(key,submitted)=>{
  assert.equal(key,'orders');assert.equal(submitted[0].draftUploadIds[0],'ready');
  return pending;
 }});
 const creating=context.createOrder();assert.equal(context.orderCreationInFlight,true);assert(!events.includes('hide'));
 resolve();await creating;
 assert.equal(events.at(-1),'hide');assert.equal(orders[0].id,'TEST');assert(!Object.hasOwn(orders[0],'draftUploadIds'));
 for(const status of ['waiting','uploading','error']){
  const blocked=harness({files:[{status}],savePortal:()=>assert.fail('files are not ready')});
  await blocked.context.createOrder();assert(!blocked.events.includes('show'));assert.equal(blocked.orders.length,0);
 }
});
test('a clinic can add individual files in batches without replacing earlier scans',()=>{
 const context={state:{uploaded:[]},crypto,render:()=>{},notify:()=>{},isClinicDraftFileAllowed:()=>true};
 vm.createContext(context);vm.runInContext(draftUploads,context);
 context.pumpClinicDraftUploads=()=>{};
 const upper={name:'upper.stl',size:123,lastModified:1};
 const lower={...upper,name:'lower.stl'};
 context.queueClinicDraftFiles([upper,lower]);
 context.queueClinicDraftFiles([upper,{name:'photos.zip',size:150,lastModified:2}]);
 assert.deepEqual(context.state.uploaded.map(item=>item.file),[upper,lower,{name:'photos.zip',size:150,lastModified:2}]);
});
test('all order drop zones read desktop file items and FileList, including a mixed folder drop',async t=>{
 const picker=source.slice(source.indexOf('function extraStep(){'),source.indexOf('function urgentWorkDialog(){'));
 assert.doesNotMatch(picker,/webkitdirectory|upload-folder-input/);
 assert.match(picker,/id="upload-input"[^>]*multiple/);
 assert.match(source,/bindOrderFileDrop\('\.clinic-scan-picker',queueClinicDraftFiles/);
 const handlers={},queued=[],messages=[],file={name:'upper.stl',size:10},folder={name:'models'};
 globalThis.document={addEventListener:(name,fn)=>{handlers[name]=fn}};
 t.after(()=>delete globalThis.document);
 bindOrderFileDrop('.clinic-scan-picker',files=>queued.push(...files),msg=>messages.push(msg));
 const zone={querySelector:()=>null,isConnected:true,classList:{remove(){},add(){}}};
 const event=(items,files)=>({target:{closest:()=>zone},preventDefault(){this.prevented=true},dataTransfer:{items,files}});
 const directory={kind:'file',webkitGetAsEntry:()=>({isDirectory:true}),getAsFile:()=>folder};
 const item={kind:'file',getAsFile:()=>file};
 const over=event([],[]);handlers.dragover(over);assert(over.prevented);assert.equal(over.dataTransfer.dropEffect,'copy');
 await handlers.drop(event([directory],[folder]));assert.deepEqual(queued,[]);
 await handlers.drop(event([directory,item],[folder,file]));assert.deepEqual(queued,[file]);
 await handlers.drop(event([item],[]));await handlers.drop(event([],[file]));
 await handlers.drop(event([{kind:'file',getAsFile:()=>null,webkitGetAsEntry:()=>({isFile:true,file:resolve=>resolve(file)})}],[]));
 assert.deepEqual(queued,[file,file,file,file]);assert.equal(messages.length,2);
});
test('each selected file starts uploading before order creation and reports its own status',async()=>{
 const input=[{name:'scan.stl'},{name:'photo.NEF'},{name:'photo.CR3'},{name:'scan.ply'}];
 const done=new Map(),progress=new Map(),messages=[];
 const context={
  uploadSummary,notify:msg=>messages.push(msg),state:{uploaded:input.map((file,id)=>({id,file,status:'waiting',progress:0}))},AbortController,
  document:{querySelector:()=>null,querySelectorAll:()=>[]},
  uploadClinicDraftFile:(file,options)=>new Promise(resolve=>{done.set(file.name,resolve);progress.set(file.name,options.onProgress)})
 };
 vm.createContext(context);vm.runInContext(draftUploads,context);
 context.pumpClinicDraftUploads();
 assert.equal(done.size,3);
 progress.get('photo.NEF')(42);
 assert.equal(context.state.uploaded[1].progress,42);
 assert.equal(context.state.uploaded[0].progress,0);
 done.get('photo.NEF')({file:{id:'ready'},expiresAt:'2030-01-01'});
 await new Promise(setImmediate);
 assert.equal(context.state.uploaded[1].status,'success');
 assert.equal(context.state.uploaded[1].uploadId,'ready');
 assert(done.has('scan.ply'));assert.equal(messages.length,0);
 for(const name of ['scan.stl','photo.CR3','scan.ply'])done.get(name)({file:{id:name},expiresAt:'2030-01-01'});
 await new Promise(setImmediate);assert.deepEqual(messages,['Все файлы загружены на Яндекс Диск']);
});
test('a lost response is recovered using the same order number',async()=>{
 const {context,orders}=harness({savePortal:async()=>{throw Error('connection lost')},loadPortalSection:async()=>({orders:[{id:'TEST',sum:'9 000 ₽'}]})});
 await context.createOrder();assert.equal(orders.length,1);assert.equal(orders[0].sum,'9 000 ₽');assert.equal(context.state.page,'detail');
});
test('save and draft conversion failures remove loading, preserve the form and allow another submission',async()=>{
 for(const failure of [{savePortal:async()=>{throw Error('network')}},{orderFromDraft:()=>{throw Error('draft')}}]){
  const {context,events,orders}=harness(failure);await context.createOrder();assert.equal(context.orderCreationInFlight,false);assert.equal(events.at(-1),'hide');assert(!events.includes('reset'));assert.equal(context.state.form.doctorId,'doctor');assert.equal(orders.length,0);
  await context.createOrder();assert.equal(events.filter(event=>event==='show').length,2);
 }
 const invalid=harness({doctors:[{id:'other'}]});await invalid.context.createOrder();assert(!invalid.events.includes('show'));assert.equal(invalid.context.orderCreationInFlight,false);
});
test('loading overlay locks the page, announces its status and restores focus and previous accessibility state',()=>{
 for(const wasInert of [false,true]){
  const attrs=new Map(wasInert?[['aria-busy','false']]:[]),style={overflow:'auto'};let focused=0,removed=false,appended;
  const previous={isConnected:true,focus:()=>focused++},app={inert:wasInert,getAttribute:name=>attrs.get(name)??null,setAttribute:(name,value)=>attrs.set(name,value),removeAttribute:name=>attrs.delete(name)};
  const overlay={querySelector:()=>({focus:()=>{}}),remove:()=>removed=true};
  const document={activeElement:previous,querySelector:()=>app,createElement:()=>overlay,body:{style,append:element=>appended=element}};
  const context={document};vm.createContext(context);vm.runInContext(loading,context);const dismiss=context.showOrderCreationLoading();
  assert.equal(appended,overlay);assert.match(overlay.innerHTML,/role="status"/);assert.match(overlay.innerHTML,/Создаём заказ/);assert.equal(app.inert,true);assert.equal(attrs.get('aria-busy'),'true');assert.equal(style.overflow,'hidden');
  dismiss();assert(removed);assert.equal(app.inert,wasInert);assert.equal(attrs.get('aria-busy'),wasInert?'false':undefined);assert.equal(style.overflow,'auto');assert.equal(focused,1);
 }
});

test('combined restorations require a valid material for each tooth at the work step',async()=>{
 const names=['Реставрация из дисиликата лития / ZrO2 (стандарт) - техника окрашивания','Реставрация из дисиликата лития / ZrO2 (мастер) - техника облицовки','Реставрация из дисиликат лития / ZrO2 по Славичеку'];
 const [lithium,zirconia]=restorationMaterials;
 for(const workOption of names){
  const line={work:'Реставрации',workOption,selectedTeeth:[11,12],toothMode:'Одиночка',bridgeRanges:[]};
  const {context,orders}=harness({variants:[line]});
  await context.createOrder();
  assert.equal(orders.length,0);assert.equal(context.state.step,1);
  for(const assignments of [{11:lithium},{11:lithium,12:'PMMA'},{11:lithium,12:zirconia,13:lithium}]){
   assert.ok(restorationMaterialError([{...line,restorationMaterialsByTooth:assignments}]));
  }
  line.restorationMaterialsByTooth={11:lithium,12:zirconia};
  assert.equal(restorationMaterialError([line]),'');
  await context.createOrder();assert.equal(orders.length,1);
  const old={...line,restorationMaterial:zirconia};delete old.restorationMaterialsByTooth;
  assert.equal(restorationMaterialError([line,old]),'');
 }
 for(const v of [{work:'Реставрации',workOption:'Реставрация из ZrO2 (мастер)'},{work:'Реставрации',workOption:'Реставрация из дисиликата лития / ZrO2 пробная'},{work:'Вкладки',workOption:'Вкладка культевая ZrO2/Дисиликат лития'}]){
  assert.equal(requiresRestorationMaterial(v),false);
 }
});
