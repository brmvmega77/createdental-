import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {reconcileLabOrders,projectLabSnapshot,workProgress,workerHandoffStatus,serviceGroups,afterProductionStep,commercialOrdersForLab} from './lab-orders.js';
import {requiresDoctorCadApproval,productionFlowForOrder,cadReadyForProduction} from './production-routes.js';
import {workCatalog,isWorkingDay} from './work-catalog.js';
import {qualityApprovalChange} from './technician.js';
import {collectPayrollAccruals} from './payroll.js';
const variant=(work,workOption,selectedTeeth=[11],unitPrice=1000)=>({work,workOption,selectedTeeth,unitPrice,toothMode:'Одиночка'});
const doctorComment='Пожелание врача: сохранить форму.\nКомментарий по исходному заказу.';
const baseOrder={id:'GROUP',_revision:9,work:'Несколько услуг',material:'PMMA; Ti; Wax up',clinicId:'clinic-a',clinic:'Clinic A',patient:'Пациент Тестовый',doctor:'Doctor',comment:doctorComment,productionType:'digital',status:'Новый',date:'30.11.2026',createdAt:'2026-10-26T10:00:00Z',teeth:[11],sum:'3 500 ₽',servicesTotal:3000,deliveryFee:500,variants:[variant('Реставрации','PMMA коронка CAD/CAM'),variant('Протетика','Титановое основание Аналог'),variant('Планирование и диагностика','Wax up цифровой')]};
const stateFor=()=>({orders:[structuredClone(baseOrder)],orderOverrides:{GROUP:{stage:'Ожидает распределения'}},orderHistory:[],clients:[],employees:[],salaryAccruals:[],payrollVersion:1,payrollSettings:{revision:0,rates:{}},workCatalog:structuredClone(workCatalog),collectionVersions:{}});

test('distinct services become stable independent works while clinic keeps one order and agreed totals',()=>{
 const original=stateFor(),split=reconcileLabOrders(original),parent=split.orders.find(o=>o.id==='GROUP'),works=split.orders.filter(o=>o.parentOrderId);
 assert.equal(works.length,3);assert.equal(parent.sum,baseOrder.sum);assert.equal(parent.deliveryFee,500);assert.equal(works.reduce((n,w)=>n+w.servicesTotal,0),3000);assert.ok(works.every(w=>w.deliveryFee===0));
 assert.deepEqual(reconcileLabOrders(split),split);
 const clinic=projectLabSnapshot(split,'clinic'),chief=projectLabSnapshot(split,'technician');assert.equal(clinic.orders.length,1);assert.equal(chief.orders.length,3);assert.equal(clinic.orderOverrides.GROUP.serviceWorks.length,3);assert.equal(clinic.orderOverrides.GROUP.progress,0);assert.ok(chief.orders.every(w=>w.clinicOrder.id==='GROUP'));const financial=commercialOrdersForLab(chief.orders);assert.equal(financial.length,1);assert.equal(financial[0].sum,baseOrder.sum);
 const modified=structuredClone(split),work=works[0];modified.orderOverrides[work.id]={stage:'Согласование CAD',cadReview:{status:'pending',fileId:'one'}};
 const synced=reconcileLabOrders(modified,split,'orderOverrides');assert.equal(synced.orderOverrides.GROUP.stage,'Согласование CAD');assert.equal(synced.orderOverrides[works[1].id].stage,'Ожидает распределения');
 assert.equal(projectLabSnapshot(synced,'clinic').orderOverrides.GROUP.serviceWorks.filter(w=>w.cadReview?.status==='pending').length,1);
 const approved=structuredClone(synced),approvedWork=approved.orders.find(work=>work.id===works[0].id);
 approved.orderOverrides[approvedWork.id]={...approved.orderOverrides[approvedWork.id],cadReview:{status:'approved',reviewedAt:'2026-10-27T10:00:00Z',reviewedBy:'Doctor'}};
 const approvedClinic=projectLabSnapshot(approved,'clinic').orderOverrides.GROUP.serviceWorks;
 assert.equal(approvedClinic.length,3);assert.ok(approvedClinic.every(work=>work.doctorApproval?.status==='approved'));
 assert.equal(serviceGroups({...baseOrder,variants:[baseOrder.variants[0],{...baseOrder.variants[0],selectedTeeth:[21]}]}).length,1);
});

test('doctor approval is limited to two categories for digital and analog; hidden QC does not add clinic steps',()=>{
 for(const productionType of ['digital','analog'])for(const category of workCatalog)for(const service of category.options){
  const order={work:category.name,material:service.name,productionType},flow=productionFlowForOrder(order).flow;
  const required=['Реставрации','Планирование и диагностика'].includes(category.name);
  assert.equal(requiresDoctorCadApproval(order),required,category.name);assert.equal(flow.includes('doctor'),required&&flow.includes('cad'),service.name);
  if(category.name==='Реставрации')assert.equal(flow.includes('category1'),false);
  if(productionType==='analog'&&flow.includes('cad'))assert.ok(flow.indexOf('preprod')<flow.indexOf('cad'));
  const work=workProgress(order,{stage:'Контроль качества',qualityRequest:{kind:'cam'}});assert.equal(work.label,'CAM');assert.ok(work.progress>=0&&work.progress<=100);
 }
});

test('work edits synchronize commercial lines without duplicating delivery, salary or siblings',()=>{
 const before=reconcileLabOrders(stateFor()),next=structuredClone(before),child=next.orders.find(o=>o.parentOrderId);
 child.variants[0].selectedTeeth=[11,12];child.variants[0].amount=2000;
 const synced=reconcileLabOrders(next,before,'orders'),parent=synced.orders.find(o=>o.id==='GROUP');assert.equal(parent.servicesTotal,4000);assert.equal(parent.sum.replace(/\s/g,' '),'4 000 ₽');assert.equal(parent.variants.length,3);assert.equal(parent.variants.find(v=>v.labWorkId===child.id).selectedTeeth.length,2);
 const original=stateFor();original.salaryAccruals=[{orderId:'GROUP',role:'cad',amount:900}];original.orderOverrides.GROUP={stage:'Согласование CAD',cadOperator:'CAD',cadReview:{status:'approved',reviewedAt:'2026-10-26T10:00:00Z'}};
 const migrated=reconcileLabOrders(original);migrated.employees=[{id:'cad',name:'CAD',originalName:'CAD',specialty:'CAD оператор'}];assert.deepEqual(collectPayrollAccruals(migrated,{legacy:true}),[]);
 const order={work:'Вкладки',material:'Вкладка культевая'},at=new Date().toISOString(),detail={stage:'Контроль качества',cadOperator:'CAD',qualityRequest:{kind:'cad'}};
 const change=qualityApprovalChange({...order,...detail},'cad',at);assert.equal(change.stage,'Изготовление');assert.equal(change.cadQualityApprovedAt,at);assert.equal(cadReadyForProduction(order,detail),false);assert.equal(cadReadyForProduction(order,{...detail,...change}),true);
 const payroll={orders:[{...order,id:'INSERT',teeth:[11]}],orderOverrides:{INSERT:{...detail,...change}},employees:[{id:'cad',name:'CAD',originalName:'CAD',specialty:'CAD оператор'}],salaryAccruals:[]};assert.equal(collectPayrollAccruals(payroll,{previousOverrides:{INSERT:detail},actorRole:'technician'}).length,1);
});

test('route changes apply to existing service works and preserve independent statuses',()=>{
 const catalog=structuredClone(workCatalog),category=workCatalog.find(c=>c.name==='Протетика'),option=category.options.find(o=>o.name==='Титановое основание Аналог');
 const before=reconcileLabOrders(stateFor()),work=before.orders.find(o=>o.work==='Протетика');
 try{option.productionFlows={digital:['intake','cam','category1','quality','delivery','done']};assert.equal(productionFlowForOrder(work).flow.includes('cad'),false);assert.equal(afterProductionStep(work,'cam','now').stage,'Техник первой категории');assert.equal(before.orderOverrides[work.id].stage,'Ожидает распределения');}
 finally{workCatalog.splice(0,workCatalog.length,...catalog);}
});

test('shared CAD waiting for doctor is synchronized after chief approval and repairs legacy saved statuses',()=>{
 const original=reconcileLabOrders(stateFor()),works=original.orders.filter(work=>work.parentOrderId),source=works.at(-1),sentAt='2026-11-14T10:00:00Z',checkedAt='2026-11-14T11:00:00Z';
 for(const work of works)original.orderOverrides[work.id]={stage:'Моделирование',cadOperator:'CAD',cadOperatorStatus:'В работе'};
 const review={status:'pending',fileId:'shared-file',fileName:'shared.html',revision:1,sentAt};
 original.orderOverrides[source.id]={...original.orderOverrides[source.id],stage:'Контроль качества',cadOperatorStatus:'ОТК',qualityRequest:{kind:'cad'},cadReview:review};
 const onQuality=reconcileLabOrders(original);assert.equal(onQuality.orderOverrides[works[0].id].stage,'Моделирование','upload alone must not skip chief QC');
 const approvedByChief=structuredClone(onQuality);approvedByChief.orderOverrides[source.id]={...approvedByChief.orderOverrides[source.id],...qualityApprovalChange({...source,...approvedByChief.orderOverrides[source.id]},'cad',checkedAt)};
 const repaired=reconcileLabOrders(approvedByChief,onQuality,'orderOverrides');
 for(const work of works){
  const detail=repaired.orderOverrides[work.id];assert.equal(detail.stage,'Согласование CAD');assert.equal(detail.cadOperatorStatus,'Согласование с врачом');assert.equal(detail.qualityRequest,null);assert.equal(detail.cadOperator,'CAD');assert.equal(detail.cadReview.fileId,'shared-file');assert.equal(detail.cadQualityApprovedAt,checkedAt);
  assert.equal(detail.cadReview.sharedFrom,work.id===source.id?undefined:source.id);assert.equal(cadReadyForProduction(work,detail),false);assert.equal(workProgress(work,detail).label,'Согласование врача');
 }
 const clinic=projectLabSnapshot(repaired,'clinic').orderOverrides.GROUP;
 assert.equal(clinic.cadReviewOrderId,source.id,'the shared decision must keep the canonical file owner even when it is not the first work');assert.equal(clinic.serviceWorks.filter(work=>work.cadReview).length,1);assert(clinic.serviceWorks.every(work=>work.doctorApproval.status==='pending'));
 assert.deepEqual(reconcileLabOrders(repaired),repaired);assert.equal(repaired.orders.find(work=>work.id==='GROUP').sum,baseOrder.sum);
 const legacy=structuredClone(approvedByChief);delete legacy.orderOverrides[source.id].cadQualityApprovedAt;assert(works.every(work=>reconcileLabOrders(legacy).orderOverrides[work.id].stage==='Согласование CAD'));
 const later=structuredClone(approvedByChief);later.orderOverrides[works[0].id]={...later.orderOverrides[works[0].id],stage:'Моделирование',reworkKind:'cad',reworkAt:'2026-11-14T12:00:00Z'};assert.equal(reconcileLabOrders(later).orderOverrides[works[0].id].stage,'Моделирование','newer rework cannot be overwritten by an old shared approval');
 const downstream=structuredClone(approvedByChief);downstream.orderOverrides[works[0].id]={stage:'Работа принята',finalQualityApprovedAt:checkedAt};assert.equal(reconcileLabOrders(downstream).orderOverrides[works[0].id].stage,'Работа принята','completed production must not be rewound');
});

test('HTTP grouping protects scopes, shared CAD waiting and decision, independent final QC, delivery and restart',async t=>{
 const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'cd-lab-groups-')),data=path.join(temporary,'.data');fs.mkdirSync(data);
 const initial=stateFor();initial.clients=[{id:'clinic-a',name:'Clinic A',originalName:'Clinic A',approved:true,telegramCode:'CD-CL-12345678'},{id:'clinic-b',name:'Clinic B',originalName:'Clinic B',approved:true,telegramCode:'CD-CL-87654321'}];
 initial.employees=[{id:'cad-a',name:'CAD A',originalName:'CAD A',status:'active',specialty:'CAD оператор'},{id:'cad-b',name:'CAD B',originalName:'CAD B',status:'active',specialty:'CAD оператор'}];
 initial.orderOverrides.GROUP={stage:'Контроль качества',cadOperator:'CAD A',cadOperatorStatus:'ОТК',qualityRequest:{kind:'cad',employeeId:'cad-a',requestedAt:new Date().toISOString()},cadReview:{status:'pending',fileId:'a'.repeat(36),fileName:'cad.html',sentBy:'CAD A',sentAt:new Date().toISOString(),revision:1}};
 initial.orderHistory=[{id:'original',orderId:'GROUP',clinicId:'clinic-a',action:'order_created',at:baseOrder.createdAt}];
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify(initial));fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','clinic-a','clinic-b','cad-a','cad-b'].map(id=>['sha256:'+createHash('sha256').update(id).digest('hex'),{role:id==='chief'?'technician':id.startsWith('clinic')?'clinic':'worker',subjectId:id,displayName:id,expires:Date.now()+3600000}])));
 fs.mkdirSync(path.join(data,'order-files'));const inputId='b'.repeat(36),cadId='a'.repeat(36);fs.writeFileSync(path.join(data,'order-files',inputId),'shared');fs.writeFileSync(path.join(data,'order-files',cadId),'<!doctype html><html><body>CAD</body></html>');
 fs.writeFileSync(path.join(data,'order-files.json'),JSON.stringify({GROUP:[{id:inputId,name:'input.txt',type:'text/plain',purpose:'order-file'},{id:cadId,name:'cad.html',type:'text/html',purpose:'cad-review'}]}));
 const port=47000+Math.floor(Math.random()*1000);let child,errors='';
 const start=async()=>{child=spawn(process.execPath,[path.resolve('server.js')],{cwd:temporary,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATABASE_URL:process.env.LAB_TEST_DATABASE_URL||'',DATABASE_URL:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});child.stderr.on('data',c=>errors+=c);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(errors)),5000);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',c=>{if(String(c).includes('Create Dental:')){clearTimeout(timer);resolve();}});});};
 const stop=async()=>{if(child?.exitCode===null){const exit=new Promise(resolve=>child.once('exit',resolve));child.kill();await exit;}};
 t.after(async()=>{await stop();fs.rmSync(temporary,{recursive:true,force:true});});await start();
 const api=async(url,user='chief',body,method=body===undefined?'GET':'PUT',version)=>{const response=await fetch(`http://127.0.0.1:${port}${url}`,{method,headers:{'X-Portal-Token':user,'Content-Type':'application/json',...(version===undefined?{}:{'X-Portal-Version':String(version)})},...(body===undefined?{}:{body:JSON.stringify(body)})});const content=await response.text();let result;try{result=JSON.parse(content)}catch{result=content;}return {status:response.status,body:result};};
 const ok=result=>{assert.ok(result.status>=200&&result.status<300,JSON.stringify(result));return result.body;},get=async user=>ok(await api('/api/portal',user));
 let chief=await get('chief');assert.equal(chief.orders.length,3);let clinic=await get('clinic-a');assert.equal(clinic.orders.length,1);assert.equal(clinic.orderOverrides.GROUP.serviceWorks.length,3);assert.equal((await get('clinic-b')).orders.length,0);
 const futureDeadline=new Date();futureDeadline.setDate(futureDeadline.getDate()+30);
 while(!isWorkingDay(futureDeadline))futureDeadline.setDate(futureDeadline.getDate()+1);
 const nextOrder={...structuredClone(baseOrder),id:'NEW-GROUP',date:futureDeadline.toLocaleDateString('ru-RU'),shade:'BL2',_revision:undefined};
 const submitNew=()=>api('/api/portal/orders','clinic-a',[...clinic.orders,nextOrder],'PUT');
 const component=nextOrder.variants.find(line=>line.work==='Протетика');
 component.workOption='Титановое основание Geo Medi';
 const missingSystem=await submitNew();assert.equal(missingSystem.status,400);assert.match(missingSystem.body.error,/систему имплантатов/);
 component.workOption='Титановое основание Аналог';
 assert.match((await submitNew()).body.error,/систему имплантатов/);
 component.implantSystem='ADIN';
 const failedCreation=await submitNew();assert.equal(failedCreation.status,502,JSON.stringify(failedCreation.body));assert.equal((await get('chief')).orders.length,3);assert.equal((await get('clinic-a')).orders.length,1);
 const restoration=chief.orders.find(o=>o.work==='Реставрации'),prosthetic=chief.orders.find(o=>o.work==='Протетика');
 assert.equal((await api(`/api/orders/${restoration.id}/cad-review`,'clinic-b',{action:'approve'},'POST')).status,403);
 assert.equal((await api(`/api/orders/GROUP/delivery`,'chief',{},'POST')).status,409);
 const approve=async id=>{chief=await get('chief');const work=chief.orders.find(o=>o.id===id),old=chief.orderOverrides[id],at=new Date().toISOString();chief.orderOverrides[id]={...old,...qualityApprovalChange({...work,...old},old.qualityRequest.kind,at)};return api('/api/portal/orderOverrides','chief',chief.orderOverrides);};
 const chiefDecision=ok(await approve(restoration.id));chief=await get('chief');
 for(const work of chief.orders){assert.equal(chiefDecision.saved[work.id].stage,'Согласование CAD','the save response must update the open cabinet immediately');assert.equal(chief.orderOverrides[work.id].stage,'Согласование CAD');assert.equal(cadReadyForProduction(work,chief.orderOverrides[work.id]),false);}
 assert.equal(ok(await api('/api/payroll')).accruals.filter(item=>item.role==='cad').length,0,'shared CAD pay waits for the doctor decision');
 clinic=await get('clinic-a');assert.equal(clinic.orderOverrides.GROUP.cadReviewOrderId,restoration.id);assert.equal(clinic.orderOverrides.GROUP.serviceWorks.find(w=>w.id===restoration.id).cadReview.status,'pending');assert.equal(clinic.orderOverrides.GROUP.serviceWorks.find(w=>w.id===prosthetic.id).cadReview,undefined);assert(clinic.orderOverrides.GROUP.serviceWorks.every(work=>work.label==='Согласование врача'&&work.doctorApproval.status==='pending'));
 await stop();
 // Reproduce the saved shape from the broken release: only the source waits,
 // while the other lines still look like CAD is being modelled.
 if(!process.env.LAB_TEST_DATABASE_URL){
  const legacyFile=path.join(data,'portal.json'),legacy=JSON.parse(fs.readFileSync(legacyFile,'utf8'));
  for(const work of legacy.orders.filter(work=>work.parentOrderId&&work.id!==restoration.id)){const detail=legacy.orderOverrides[work.id];detail.stage='Моделирование';detail.cadOperatorStatus='В работе';delete detail.cadReview;delete detail.cadQualityApprovedAt;}
  fs.writeFileSync(legacyFile,JSON.stringify(legacy));
 }
 await start();chief=await get('chief');assert(chief.orders.every(work=>chief.orderOverrides[work.id].stage==='Согласование CAD'),'startup must repair old partial waiting statuses');
 await stop();await start();chief=await get('chief');assert(chief.orders.every(work=>chief.orderOverrides[work.id].stage==='Согласование CAD'),'repaired waiting must persist across restart');
 ok(await api(`/api/orders/${prosthetic.id}/cad-review`,'clinic-a',{action:'approve'},'POST'));chief=await get('chief');assert.equal(chief.orderOverrides[restoration.id].stage,'Изготовление');assert.equal(chief.orderOverrides[restoration.id].cadReview.sharedFrom,undefined);
 for(const work of chief.orders){assert.equal(chief.orderOverrides[work.id].cadOperatorStatus,'Передал дальше');assert.equal(chief.orderOverrides[work.id].cadReview.status,'approved');if(work.id!==restoration.id)assert.equal(chief.orderOverrides[work.id].cadReview.sharedFrom,restoration.id);}
 let pay=ok(await api('/api/payroll')).accruals;assert.equal(pay.filter(a=>[restoration.id,prosthetic.id].includes(a.orderId)&&a.role==='cad').length,2);
 // Change only one work in a projected list; hidden parent survives, and stale saves conflict.
 const stale=structuredClone(chief),target=chief.orders.find(o=>o.id===prosthetic.id);target.comment='One service metadata';ok(await api('/api/portal/orders','chief',chief.orders));
 const clinicAfterWorkEdit=(await get('clinic-a')).orders;
 assert.equal(clinicAfterWorkEdit.length,1);
 assert.equal(clinicAfterWorkEdit[0].comment,doctorComment);
 const workerWork=(await get('cad-a')).orders.find(work=>work.id===prosthetic.id);
 assert.equal(workerWork.comment,'One service metadata');
 assert.equal(workerWork.doctorOrderComment,doctorComment);
 assert.equal((await get('chief')).orders.find(work=>work.id===prosthetic.id).clinicOrder.comment,doctorComment);
 assert.deepEqual((await get('cad-b')).orders,[]);
assert.equal((await api('/api/portal/orders','chief',stale.orders,'PUT',stale.collectionVersions.orders)).status,409);
 assert.equal((await api(`/api/order-files/${inputId}`,'cad-a')).status,200);assert.equal((await api(`/api/order-files/${inputId}`,'cad-b')).status,404);
 // Finish each final QC independently; a ready work does not prematurely send the common order.
 chief=await get('chief');for(const work of chief.orders)chief.orderOverrides[work.id]={...chief.orderOverrides[work.id],stage:'Контроль качества',qualityRequest:{kind:'final',requestedAt:new Date().toISOString()}};ok(await api('/api/portal/orderOverrides','chief',chief.orderOverrides));
 for(const work of chief.orders)ok(await approve(work.id));clinic=await get('clinic-a');assert.equal(clinic.orderOverrides.GROUP.stage,'Работа принята');
 assert.equal((await api('/api/orders/GROUP/delivery','cad-a',{},'POST')).status,403);ok(await api('/api/orders/GROUP/delivery','chief',{},'POST'));ok(await api('/api/orders/GROUP/delivery','chief',{},'POST'));
 clinic=await get('clinic-a');assert.equal(clinic.orderOverrides.GROUP.stage,'В доставке');clinic.orderOverrides.GROUP.stage='Принято доктором';clinic.orderOverrides.GROUP.doctorAcceptedAt=new Date().toISOString();ok(await api('/api/portal/orderOverrides','clinic-a',clinic.orderOverrides));
 chief=await get('chief');assert.ok(Object.values(chief.orderOverrides).every(d=>d.stage==='Принято доктором'));assert.equal((await get('clinic-a')).orderOverrides.GROUP.progress,100);
 const salaries=ok(await api('/api/payroll')).accruals;await stop();await start();chief=await get('chief');assert.equal(chief.orders.length,3);assert.equal((await get('clinic-a')).orders.length,1);assert.deepEqual(ok(await api('/api/payroll')).accruals,salaries);
});


test('common delivery is reopened on rework and removed work numbers cannot be reused',()=>{
 const first=reconcileLabOrders(stateFor()),parent=first.orders.find(o=>o.id==='GROUP');
 for(const id of parent.labWorkIds)first.orderOverrides[id]={stage:'В доставке',finalQualityApprovedAt:'2026-10-26T10:00:00Z'};
 first.orderOverrides.GROUP={stage:'В доставке',groupDeliveryAt:'2026-10-26T11:00:00Z'};
 const returned=structuredClone(first);returned.orderOverrides.GROUP={...returned.orderOverrides.GROUP,stage:'На доработке',reworkReason:'Исправить цвет',reworkAt:'2026-10-26T12:00:00Z'};
 const reopened=reconcileLabOrders(returned,first,'orderOverrides');assert.equal(reopened.orderOverrides.GROUP.stage,'На доработке');assert.equal(reopened.orderOverrides.GROUP.groupDeliveryAt,undefined);assert.ok(parent.labWorkIds.every(id=>reopened.orderOverrides[id].reworkNeedsAssignment));
 const edited=structuredClone(first);edited.orders.find(o=>o.id==='GROUP').variants.pop();const removedId=parent.labWorkIds.at(-1),second=reconcileLabOrders(edited,first,'orders');assert.equal(second.orders.some(o=>o.id===removedId),false);
 const third=structuredClone(second);third.orders.find(o=>o.id==='GROUP').variants.push(variant('Вкладки','Вкладка культевая'));const added=reconcileLabOrders(third,second,'orders');assert.equal(added.orders.some(o=>o.id===removedId),false);
});


test('changed finishing specialty starts after CAM without restarting CAD or reopening completed work',()=>{
 const state=reconcileLabOrders(stateFor()),works=state.orders.filter(order=>order.parentOrderId);
 const restoration=works.find(order=>order.work==='Реставрации'),planning=works.find(order=>order.work==='Планирование и диагностика');
 state.orderOverrides[restoration.id]={stage:'Техник первой категории',category1Technician:'Old',category1TechnicianStatus:'В работе',cadQualityApprovedAt:'2026-11-14',cadOperatorStatus:'Передал дальше'};
 state.orderOverrides[planning.id]={stage:'Изготовление',manufacturingStatus:'В работе у Красильщика',painter:'Old',painterStatus:'В работе',cadQualityApprovedAt:'2026-11-14',cadOperatorStatus:'Передал дальше'};
 const migrated=reconcileLabOrders(state);
 assert.equal(migrated.orderOverrides[restoration.id].stage,'Изготовление');assert.equal(migrated.orderOverrides[restoration.id].manufacturingStatus,'В работе у Красильщика');assert.equal(migrated.orderOverrides[restoration.id].category1Technician,undefined);
 assert.equal(migrated.orderOverrides[planning.id].stage,'Техник первой категории');assert.equal(migrated.orderOverrides[planning.id].painter,undefined);assert.equal(migrated.orderOverrides[planning.id].cadOperatorStatus,'Передал дальше');assert.equal(migrated.orderOverrides[planning.id].cadQualityApprovedAt,'2026-11-14');
 const standalone={...stateFor(),orders:[{...baseOrder,id:'SINGLE',work:'Планирование и диагностика',material:'Wax up цифровой',variants:[variant('Планирование и диагностика','Wax up цифровой')]}],orderOverrides:{SINGLE:state.orderOverrides[planning.id]}};
 assert.equal(reconcileLabOrders(standalone).orderOverrides.SINGLE.stage,'Техник первой категории');
 standalone.orderOverrides.SINGLE={stage:'Работа принята',finalQualityApprovedAt:'2026-11-14'};
 assert.deepEqual(reconcileLabOrders(standalone).orderOverrides.SINGLE,standalone.orderOverrides.SINGLE);
});

test('worker handoff stays visible until clinic acceptance and respects the reviewing role',()=>{
 const work={work:'Реставрации',productionType:'analog',cadOperatorStatus:'Передал дальше',preprodTechnicianStatus:'Работа сдана'};
 for(const stage of ['Изготовление','Техник первой категории','Работа принята','В доставке']){
  for(const role of ['cad','preprod'])assert.equal(workerHandoffStatus({...work,stage},role),'Передал дальше');
 }
 const review={...work,stage:'Контроль качества',qualityRequest:{kind:'cam'}};
 assert.equal(workerHandoffStatus(review,'cad'),'Передал дальше');
 assert.equal(workerHandoffStatus(review,'cam'),'');
 assert.equal(workerHandoffStatus({...work,stage:'Согласование CAD'},'cad'),'');
 assert.equal(workerHandoffStatus({...work,stage:'На доработке',reworkKind:'cad'},'cad'),'');
 for(const role of ['preprod','cad','cam','category1','esthetic']){
  assert.equal(workerHandoffStatus({...work,stage:'Контроль качества',qualityRequest:{kind:'final'}},role),'Передал дальше');
  assert.equal(workerHandoffStatus({...work,stage:'Принято доктором'},role),'Архив');
 }
});
