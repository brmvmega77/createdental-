import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {workCatalog} from '../work-catalog.js';
import {afterProductionStep,productionReadyForDelivery,reconcileLabOrders,workProgress} from '../lab-orders.js';
import {qualityApprovalChange} from '../technician.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const restoration={work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[11],unitPrice:1000,amount:1000};
const prosthetic={work:'Протетика',workOption:'Титановое основание Аналог',selectedTeeth:[11],implantSystem:'ADIN',unitPrice:1000,amount:1000};
const insert={work:'Вкладки',workOption:'Вкладка культевая',selectedTeeth:[11],unitPrice:1000,amount:1000};
const silicone={work:'Дополнительные работы',workOption:'Силиконовый ключ',selectedTeeth:[11],unitPrice:1000,amount:1000};
const withoutQuality=['intake','esthetic','delivery','done'];
const withQuality=['intake','category1','quality','delivery','done'];
function setFlow(catalog,line,flow){
 const option=catalog.find(c=>c.name===line.work).options.find(o=>o.name===line.workOption);
 option.productionFlows={...option.productionFlows,[line.work==='Реставрации'?'restorationDigital':'digital']:flow};
}
const at='2026-12-13T10:00:00Z';
const pending=kind=>{
 const field={cad:'cadOperatorStatus',esthetic:'painterStatus',category1:'category1TechnicianStatus'}[kind];
 return {stage:'Контроль качества',qualityRequest:{kind,requestedAt:at},technicianStatus:'ОТК',...(field?{[field]:'ОТК'}:{})};
};

test('a route without final QC completes production without fabricating a QC approval',()=>{
 const saved=structuredClone(workCatalog);
 try{
  setFlow(workCatalog,restoration,withoutQuality);
  for(const grouped of [false,true]){
   const order={work:restoration.work,material:restoration.workOption,productionType:'digital',...(grouped?{parentOrderId:'GROUP'}:{})};
   const detail=pending('esthetic'),change=qualityApprovalChange({...order,...detail},'esthetic',at);
   assert.equal(change.stage,grouped?'Работа принята':'В доставке');
   assert.equal(change.qualityRequest,null);assert.equal(change.completedAt,at);assert.equal(change.finalQualityApprovedAt,undefined);
   assert(productionReadyForDelivery(order,change));assert.equal(change.estheticQualityApprovedAt,at);
   assert.equal(afterProductionStep(order,'esthetic',at).stage,change.stage);
   if(grouped){assert.equal(workProgress(order,change).progress,100);assert.equal(workProgress(order,change).label,'Производство завершено');}
  }
  const order={work:prosthetic.work,material:prosthetic.workOption,productionType:'digital',parentOrderId:'GROUP'};
  assert.equal(afterProductionStep(order,'category1',at).qualityRequest.kind,'final');
  assert.equal(productionReadyForDelivery(order,{stage:'Работа принята',completedAt:at}),false);
  assert.equal(productionReadyForDelivery(order,{stage:'Работа принята',finalQualityApprovedAt:at}),true);
 }finally{workCatalog.splice(0,workCatalog.length,...saved);}
});

test('removing final QC advances waiting orders while preserving intermediate specialist reviews',()=>{
 const saved=structuredClone(workCatalog),order={id:'SINGLE',work:restoration.work,material:restoration.workOption,productionType:'digital',variants:[restoration]};
 try{
  setFlow(workCatalog,restoration,withoutQuality);
  const state={orders:[order],orderOverrides:{SINGLE:pending('final')},salaryAccruals:[]};
  const repaired=reconcileLabOrders(structuredClone(state));
  assert.equal(repaired.orderOverrides.SINGLE.stage,'В доставке');assert.equal(repaired.orderOverrides.SINGLE.qualityRequest,null);
  assert.equal(repaired.orderOverrides.SINGLE.finalQualityApprovedAt,undefined);
  assert.deepEqual(reconcileLabOrders(repaired),repaired,'repair is stable across reloads');
  state.orderOverrides.SINGLE=pending('esthetic');
  assert.deepEqual(reconcileLabOrders(state).orderOverrides.SINGLE,pending('esthetic'));
 }finally{workCatalog.splice(0,workCatalog.length,...saved);}
});

test('HTTP: optional final QC preserves approval guards, existing orders, mixed-group delivery and restart',async t=>{
 const originalCatalog=structuredClone(workCatalog);t.after(()=>workCatalog.splice(0,workCatalog.length,...originalCatalog));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-optional-quality-')),data=path.join(dir,'.data');fs.mkdirSync(data);
 const catalog=structuredClone(workCatalog);setFlow(catalog,restoration,withoutQuality);setFlow(catalog,prosthetic,withQuality);setFlow(catalog,insert,['intake','cad','delivery','done']);setFlow(catalog,silicone,['intake','category1','delivery','done']);
 const common={clinicId:'clinic-optional',clinic:'Fixture Clinic',patient:'Fixture Patient',doctor:'Fixture Doctor',productionType:'digital',status:'Новый',shade:'A2',date:'31.01.2027',createdAt:at,teeth:[11],servicesTotal:2000,deliveryFee:0,sum:'2 000 ₽'};
 const single=(id,line)=>({...common,id,work:line.work,material:line.workOption,variants:[line]});
 const initial=reconcileLabOrders({orders:[single('SOLO',restoration),single('CAD_ONLY',insert),single('CATEGORY_ONLY',silicone),{...common,id:'GROUP',work:'Несколько услуг',material:'PMMA; Ti',variants:[restoration,prosthetic]}],orderOverrides:{SOLO:pending('esthetic'),CAD_ONLY:pending('cad'),CATEGORY_ONLY:pending('category1'),GROUP:{stage:'Ожидает распределения'}},workCatalog:catalog,orderHistory:[],clients:[{id:'clinic-optional',name:'Fixture Clinic',originalName:'Fixture Clinic',approved:true}],employees:[],salaryAccruals:[],payrollVersion:1,payrollSettings:{revision:0,rates:{}}});
 for(const work of initial.orders.filter(o=>o.parentOrderId))initial.orderOverrides[work.id]=pending(work.work==='Реставрации'?'esthetic':'category1');
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify(initial));fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify([['chief','technician','chief'],['clinic','clinic','clinic-optional']].map(([token,role,subjectId])=>['sha256:'+createHash('sha256').update(token).digest('hex'),{role,subjectId,displayName:'Fixture User',expires:Date.now()+3600000}])));
 const port=51000+Math.floor(Math.random()*1000);let child,errors='';
 const start=async()=>{child=spawn(process.execPath,[path.join(root,'server.js')],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATABASE_URL:'',DATABASE_URL:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});child.stderr.on('data',c=>errors+=c);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(errors||'Server startup timed out')),5000);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',c=>{if(String(c).includes('Create Dental:')){clearTimeout(timer);resolve();}});});};
 const stop=async()=>{if(child?.exitCode===null){const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited;}};
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true,force:true});});await start();
 const api=async(url,body,method=body===undefined?'GET':'PUT',user='chief')=>{const response=await fetch(`http://127.0.0.1:${port}${url}`,{method,headers:{'X-Portal-Token':user,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:response.status,body:await response.json()};};
 const ok=result=>{assert.ok(result.status>=200&&result.status<300,JSON.stringify(result));return result.body;};
 const get=async()=>ok(await api('/api/portal'));
 const approve=async id=>{const snapshot=await get(),work=snapshot.orders.find(o=>o.id===id),before=snapshot.orderOverrides[id],approvedAt=new Date().toISOString();workCatalog.splice(0,workCatalog.length,...structuredClone(snapshot.workCatalog));snapshot.orderOverrides[id]={...before,...qualityApprovalChange({...work,...before},before.qualityRequest.kind,approvedAt),qualityDecision:{kind:before.qualityRequest.kind,result:'approved',at:approvedAt,requestedAt:before.qualityRequest.requestedAt,reasonCategory:'',reason:''}};return api('/api/portal/orderOverrides',snapshot.orderOverrides);};
 let snapshot=await get();const independent=snapshot.orders.find(o=>o.parentOrderId&&o.work==='Реставрации'),checked=snapshot.orders.find(o=>o.parentOrderId&&o.work==='Протетика');
 const forged=structuredClone(snapshot.orderOverrides);forged.SOLO={...forged.SOLO,stage:'В доставке',qualityRequest:null,completedAt:at};
 assert.equal((await api('/api/portal/orderOverrides',forged)).status,409,'optional final QC must not bypass specialist acceptance');
 ok(await approve('SOLO'));snapshot=await get();assert.equal(snapshot.orderOverrides.SOLO.stage,'В доставке');assert.equal(snapshot.orderOverrides.SOLO.finalQualityApprovedAt,undefined);
 for(const id of ['CAD_ONLY','CATEGORY_ONLY']){ok(await approve(id));snapshot=await get();assert.equal(snapshot.orderOverrides[id].stage,'В доставке');assert.equal(snapshot.orderOverrides[id].finalQualityApprovedAt,undefined);}
 ok(await approve(independent.id));snapshot=await get();assert.equal(snapshot.orderOverrides[independent.id].stage,'Работа принята');assert.equal(snapshot.orderOverrides[independent.id].finalQualityApprovedAt,undefined);
 assert.equal((await api('/api/orders/GROUP/delivery',{},'POST')).status,409);
 ok(await approve(checked.id));snapshot=await get();assert.equal(snapshot.orderOverrides[checked.id].qualityRequest.kind,'final');
 const bypass=structuredClone(snapshot.orderOverrides);bypass[checked.id]={...bypass[checked.id],stage:'Работа принята',qualityRequest:null};
 assert.equal((await api('/api/portal/orderOverrides',bypass)).status,409,'enabled final QC remains required');
 setFlow(snapshot.workCatalog,prosthetic,withQuality.filter(id=>id!=='quality'));ok(await api('/api/portal/workCatalog',snapshot.workCatalog));
 snapshot=await get();assert.equal(snapshot.orderOverrides[checked.id].stage,'Работа принята');assert.equal(snapshot.orderOverrides[checked.id].finalQualityApprovedAt,undefined);assert(snapshot.orders.filter(o=>o.parentOrderId).every(o=>o.groupSummary.ready));
 await stop();await start();snapshot=await get();assert(snapshot.orders.filter(o=>o.parentOrderId).every(o=>o.groupSummary.ready));assert.equal(snapshot.orderOverrides[checked.id].stage,'Работа принята');
 // Turning QC back on before dispatch requires the still-outstanding final check.
 setFlow(snapshot.workCatalog,prosthetic,withQuality);ok(await api('/api/portal/workCatalog',snapshot.workCatalog));snapshot=await get();assert.equal(snapshot.orderOverrides[checked.id].qualityRequest.kind,'final');
 assert.equal((await api('/api/orders/GROUP/delivery',{},'POST')).status,409);
 ok(await approve(checked.id));ok(await api('/api/orders/GROUP/delivery',{},'POST'));
 snapshot=await get();assert(snapshot.orders.filter(o=>o.parentOrderId).every(o=>o.groupSummary.ready&&o.groupSummary.stage==='В доставке'));
 // Already dispatched work must not be recalled by a later catalogue edit.
 setFlow(snapshot.workCatalog,restoration,['intake','esthetic','quality','delivery','done']);ok(await api('/api/portal/workCatalog',snapshot.workCatalog));
 snapshot=await get();assert(snapshot.orders.filter(o=>o.parentOrderId).every(o=>o.groupSummary.ready&&o.groupSummary.stage==='В доставке'));
 assert.equal(snapshot.orderOverrides[independent.id].stage,'Работа принята');assert.equal(snapshot.orderOverrides.SOLO.stage,'В доставке');
 const clinic=ok(await api('/api/portal',undefined,'GET','clinic'));assert(clinic.orderOverrides.GROUP.serviceWorks.every(work=>work.progress===100));
});
