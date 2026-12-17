import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {reconcileLabOrders} from '../lab-orders.js';
const repo=new URL('../',import.meta.url).pathname,source=fs.readFileSync(path.join(repo,'worker.js'),'utf8');
const modelFunction=source.slice(source.indexOf('function workerCadModelFiles('),source.indexOf('const displayWorkerOrderId='));
test('non-CAD cards expose only the exact doctor-approved HTML; CAD operator retains its existing preview',()=>{
 const context={};vm.createContext(context);vm.runInContext(modelFunction,context);
 const files=[{id:'approved',name:'approved.html',purpose:'cad-review'},{id:'newer',name:'newer.html',purpose:'cad-review'},{id:'pdf',name:'attachment.pdf',purpose:'order-file'}];
 for(const status of ['pending','returned','not-required',undefined])assert.equal(context.workerCadModelFiles({cadReview:{status,fileId:'approved'}},files).length,0);
 assert.equal(context.workerCadModelFiles({cadReview:{status:'approved',fileId:'approved'}},files)[0].id,'approved');
 assert.equal(context.workerCadModelFiles({cadReview:{status:'approved',fileId:'missing'}},files).length,0);
 assert.equal(context.workerCadModelFiles({},files,true)[0].id,'newer');
 const start=source.indexOf('    const cadFiles=workerCadModelFiles('),end=source.indexOf('    const cadPreview=',start);
 const markup=Function('order','state','cadWorker','workerCadModelFiles','safe',source.slice(start,end)+';return cadModelMarkup;')({id:'child',cadReview:{status:'approved',fileId:'approved'}},{orderFiles:files},false,context.workerCadModelFiles,String);
 assert.match(markup,/data-worker-action="open-cad"/);assert.match(markup,/data-order-id="child"/);assert.match(markup,/data-file-id="approved"/);assert.doesNotMatch(markup,/newer.html/);
 assert(source.includes('<div class="worker-detail-side">${!cadWorker?cadModelMarkup'));
 assert.match(source,/aside class="sidebar \$\{collapsed/);assert.doesNotMatch(source,/aside class="sidebar tech-sidebar/);
});

test('assigned technicians can preview approved common CAD from their own suborder, without access to unrelated or newer files',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dental-worker-cad-')),data=path.join(temp,'.data');fs.mkdirSync(path.join(data,'order-files'),{recursive:true});
 const employees=[['cad','CAD','CAD оператор'],['cam','CAM','CAM оператор'],['first','First','Техник первой категории'],['esthetic','Esthetic','Эстетист'],['preprod','Preprod','Препрод техник'],['outsider','Other','CAM оператор']].map(([id,name,specialty])=>({id,name,originalName:name,specialty,status:'active'}));
 const parents=['APPROVED','PENDING','RETURNED','DRAFT'].map(id=>({id,clinicId:'clinic',clinic:'Test',patient:'Test',work:'Несколько услуг',status:'Новый',productionType:'analog',date:'30.11.2026',createdAt:'2026-11-14T00:00:00Z',variants:[{work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[11]},{work:'Протетика',workOption:'Титановое основание Аналог',selectedTeeth:[21]}]}));
 let state=reconcileLabOrders({orders:parents,orderOverrides:{},orderHistory:[],employees,clients:[{id:'clinic',name:'Test',approved:true}],salaryAccruals:[],collectionVersions:{}});
 const files={},html='<!doctype html><html><body><canvas id="approved-model"></canvas></body></html>',at='2026-11-14T01:00:00Z';
 for(const [index,parent] of parents.entries()){
  const children=state.orders.filter(order=>order.parentOrderId===parent.id),fileId=String(index+1).repeat(36),extraId=String(index+5).repeat(36),status=parent.id.toLowerCase();
  files[children[0].id]=[{id:fileId,name:'approved.html',purpose:'cad-review',type:'text/html',size:html.length},{id:extraId,name:'newer.html',purpose:'cad-review',type:'text/html',size:html.length}];
  for(const file of files[children[0].id])fs.writeFileSync(path.join(data,'order-files',file.id),html);
  state.orderOverrides[children[0].id]={stage:status==='pending'?'Согласование CAD':'Изготовление',manufacturingStatus:'В работе у Красильщика',cadOperator:'CAD',painter:'Esthetic',cadReview:{status,fileId,revision:1,fileName:'approved.html',sentAt:at,reviewedAt:status==='approved'?at:''},cadQualityApprovedAt:at};
  state.orderOverrides[children[1].id]={stage:'Техник первой категории',category1Technician:'First',frameTechnician:'CAM',preprodTechnician:'Preprod',cadReview:{status,fileId,revision:1,fileName:'approved.html',sharedFrom:children[0].id,sentAt:at,reviewedAt:status==='approved'?at:''}};
  if(parent.id==='DRAFT'){
   state.orderOverrides[children[0].id]={stage:'Моделирование',cadOperator:'CAD'};
   state.orderOverrides[children[1].id]={stage:'Работа принята',finalQualityApprovedAt:at};
  }
 }
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify(state));fs.writeFileSync(path.join(data,'order-files.json'),JSON.stringify(files));fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(employees.map(employee=>['sha256:'+createHash('sha256').update(employee.id).digest('hex'),{role:'worker',subjectId:employee.id,expires:Date.now()+120000}])));
 const port=56500+Math.floor(Math.random()*400),child=spawn(process.execPath,[path.join(repo,'server.js')],{cwd:temp,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),HTTPS_REDIRECT:'0',PORTAL_DATABASE_URL:'',DATABASE_URL:'',YANDEX_DISK_TOKEN:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});
 t.after(async()=>{if(child.exitCode===null){const exited=new Promise(done=>child.once('exit',done));child.kill('SIGTERM');await exited}fs.rmSync(temp,{recursive:true,force:true})});
 let errors='';await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('server timeout '+errors)),10000);child.stderr.on('data',chunk=>errors+=chunk);child.once('exit',code=>{clearTimeout(timer);reject(Error('server exited '+code+' '+errors))});child.stdout.on('data',chunk=>{if(String(chunk).includes('Create Dental:')){clearTimeout(timer);resolve()}})});
 const api=(route,role='cam')=>fetch(`http://127.0.0.1:${port}${route}`,{headers:{'X-Portal-Token':role}}),fileId='1'.repeat(36),approvedChild=state.orders.find(order=>order.parentOrderId==='APPROVED'&&order.work==='Протетика');
 for(const role of ['cam','first','preprod']){
  const listed=await api(`/api/orders/${approvedChild.id}/files`,role);assert.equal(listed.status,200);const visible=(await listed.json()).files;assert(visible.some(file=>file.id===fileId));assert(!visible.some(file=>file.id==='5'.repeat(36)));
  const preview=await api(`/api/orders/${approvedChild.id}/cad-preview-link?fileId=${fileId}`,role);assert.equal(preview.status,200);const url=new URL((await preview.json()).url),token=url.searchParams.get('token');assert(token);const htmlResponse=await api(`/api/cad-preview/${token}`,role);assert.equal(htmlResponse.status,200);assert.match(await htmlResponse.text(),/approved-model/);
 }
 const estheticChild=state.orders.find(order=>order.parentOrderId==='APPROVED'&&order.work==='Реставрации');assert.equal((await api(`/api/orders/${estheticChild.id}/cad-preview-link?fileId=${fileId}`,'esthetic')).status,200);
 assert.equal((await api(`/api/orders/${approvedChild.id}/cad-preview-link?fileId=${'5'.repeat(36)}`)).status,404);
 assert.equal((await api(`/api/orders/${approvedChild.id}/cad-preview-link?fileId=${fileId}`,'outsider')).status,404);
 const draft=state.orders.find(item=>item.parentOrderId==='DRAFT'&&item.work==='Реставрации');
 const saved=(await (await api('/api/orders/'+draft.id+'/files','cad')).json()).files;
 assert.equal(saved.length,2);
 assert.ok(saved.every(file=>file.submitOrderId===draft.id));
 const submit=()=>fetch(`http://127.0.0.1:${port}/api/orders/${draft.id}/cad-review`,{method:'POST',headers:{'X-Portal-Token':'cad','Content-Type':'application/json'},body:JSON.stringify({action:'submit',fileId:saved[0].id})});
 const first=await submit();assert.equal(first.status,201,errors+' '+await first.clone().text());
 const review=(await first.json()).orderOverride;assert.equal(review.stage,'Контроль качества');assert.equal(review.qualityRequest.kind,'cad');assert.equal(review.cadReview.fileId,saved[0].id);
 assert.equal((await submit()).status,200);
 for(const [parent,num] of [['PENDING',2],['RETURNED',3]]){
  const work=state.orders.find(order=>order.parentOrderId===parent&&order.work==='Протетика');assert.equal((await api(`/api/orders/${work.id}/cad-preview-link?fileId=${String(num).repeat(36)}`)).status,404);
  const listed=await api(`/api/orders/${work.id}/files`);assert.equal(listed.status,200);assert.equal((await listed.json()).files.length,0);
 }
});
