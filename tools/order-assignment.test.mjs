import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import {spawn} from 'node:child_process';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {orderAssignmentUpdate,groupCadAssignmentChanges} from '../order-assignment.js';
import {workCatalog} from '../work-catalog.js';
const employees=[{id:'p1',name:'Препрод 1',originalName:'Препрод 1',specialty:'Препрод техник',status:'active'},{id:'p2',name:'Препрод 2',originalName:'Препрод 2',specialty:'Препрод техник',status:'active'},{id:'cad',name:'CAD',originalName:'CAD',specialty:'CAD/CAM оператор',status:'active'},{id:'off',name:'Уволен',originalName:'Уволен',specialty:'Препрод техник',status:'disabled'}];
const record=id=>({id,clinicId:'clinic',clinic:'Тестовая клиника',patient:'Тестовый пациент',work:'Реставрации',material:workCatalog.find(c=>c.name==='Реставрации').options[0].name,productionType:'analog',date:'31.12.2026',status:'В работе',sum:'4 000 ₽',shade:'A2',teeth:[11]});
test('scoped assignment checks its record revision and specialist and preserves other order data',()=>{
 const state={orders:[record('A'),record('B')],employees,orderOverrides:{A:{stage:'Подготовка',_revision:3,cadOperator:'CAD',sum:'4 000 ₽',cadOperatorStatus:''},B:{stage:'Подготовка',_revision:20,preprodTechnician:'Препрод 1'}}},before=structuredClone(state);
 const result=orderAssignmentUpdate(state,'A',{role:'preprod',employeeId:'p1',expectedRevision:3});assert.equal(result.next.preprodTechnician,'Препрод 1');assert.equal(result.next.cadOperator,'CAD');assert.equal(result.next.sum,'4 000 ₽');assert.equal(result.next.stage,'Подготовка');assert.deepEqual(state,before);
 for(const [input,status] of [[{role:'preprod',employeeId:'p2',expectedRevision:2},409],[{role:'preprod',employeeId:'cad',expectedRevision:3},409],[{role:'preprod',employeeId:'off',expectedRevision:3},409],[{role:'cad',employeeId:'cad',expectedRevision:3},409],[{role:'unknown',employeeId:'p1',expectedRevision:3},400]])assert.throws(()=>orderAssignmentUpdate(state,'A',input),e=>e.status===status);
});
test('HTTP: unrelated order changes do not reject preprod selection; same-order conflicts and role checks remain enforced',async t=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-assignment-')),data=path.join(dir,'.data');fs.mkdirSync(data);
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders:[record('A'),record('B')],employees,clients:[{id:'clinic',name:'Тестовая клиника',approved:true}],orderOverrides:{A:{stage:'Подготовка',cadOperator:'CAD'},B:{stage:'Подготовка',cadOperator:'CAD'}},orderHistory:[],tasks:[],payrollVersion:1,salaryAccruals:[]}));fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','p1','clinic'].map(id=>['sha256:'+createHash('sha256').update('fixture-'+id).digest('hex'),{role:id==='chief'?'technician':id==='clinic'?'clinic':'worker',subjectId:id,expires:Date.now()+3600000}])));
 const probe=net.createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const child=spawn(process.execPath,[path.join(root,'server.js')],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATABASE_URL:'',DATABASE_URL:'',YANDEX_DISK_TOKEN:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});t.after(async()=>{if(child.exitCode===null){const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped}fs.rmSync(dir,{recursive:true,force:true})});
 await new Promise((resolve,reject)=>{let errors='';const timer=setTimeout(()=>reject(Error(errors||'startup timeout')),7000);child.stderr.on('data',v=>errors+=v);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',v=>{if(String(v).includes('Create Dental:')){clearTimeout(timer);resolve()}})});
 const api=async(route,user='chief',method='GET',value)=>{const res=await fetch(`http://127.0.0.1:${port}${route}`,{method,headers:{'X-Portal-Token':user?'fixture-'+user:'','Content-Type':'application/json'},...(value?{body:JSON.stringify(value)}:{})});return {status:res.status,data:await res.json()}},ok=r=>{assert.equal(r.status,200,JSON.stringify(r));return r.data};
 const get=async()=>ok(await api('/api/portal?view=compact')),assign=(id,employeeId,expectedRevision,user='chief',role='preprod')=>api(`/api/orders/${id}/assignment`,user,'POST',{role,employeeId,expectedRevision});
 const stale=await get(),aRev=stale.orderOverrides.A._revision||0,bRev=stale.orderOverrides.B._revision||0;
 assert.equal((await assign('A','p1',aRev,'')).status,401);assert.equal((await assign('A','p1',aRev,'p1')).status,403);assert.equal((await assign('A','p1',aRev,'clinic')).status,403);
 ok(await assign('B','p1',bRev));const first=ok(await assign('A','p2',aRev));assert.equal(first.orderOverrides.B.preprodTechnician,'Препрод 1');assert.equal(first.orderOverrides.A.preprodTechnician,'Препрод 2');assert(first.collectionVersions.orderOverrides>stale.collectionVersions.orderOverrides);
 const conflict=await assign('A','p1',aRev);assert.equal(conflict.status,409);assert.equal(conflict.data.code,'assignment_conflict');assert.equal((await get()).orderOverrides.A.preprodTechnician,'Препрод 2');
 let fresh=await get();for(const employeeId of ['cad','off','missing'])assert.equal((await assign('A',employeeId,fresh.orderOverrides.A._revision)).status,409);
 assert.equal((await assign('A','cad',fresh.orderOverrides.A._revision,'chief','cad')).status,409);
 ok(await assign('A','',fresh.orderOverrides.A._revision));fresh=await get();const race=await Promise.all([assign('A','p1',fresh.orderOverrides.A._revision),assign('B','p2',fresh.orderOverrides.B._revision)]);race.forEach(ok);fresh=await get();assert.equal(fresh.orderOverrides.A.preprodTechnician,'Препрод 1');assert.equal(fresh.orderOverrides.B.preprodTechnician,'Препрод 2');
 ok(await assign('A','',fresh.orderOverrides.A._revision));fresh=await get();const same=await Promise.all([assign('A','p1',fresh.orderOverrides.A._revision),assign('A','p2',fresh.orderOverrides.A._revision)]);assert.deepEqual(same.map(r=>r.status).sort(),[200,409]);
 fresh=await get();for(const id of ['A','B']){assert.equal(fresh.orderOverrides[id].stage,'Подготовка');assert.equal(fresh.orderOverrides[id].cadOperator,'CAD');assert.equal(fresh.orders.find(o=>o.id===id).sum,'4 000 ₽')}
 const skipBody={action:'skip',role:'preprod',revisions:{A:fresh.orderOverrides.A._revision}};
 const skip=(user,body)=>api('/api/orders/A/assignment',user,'POST',body);
 assert.equal((await skip('clinic',skipBody)).status,403);
 const skipped=ok(await skip('chief',skipBody));assert(skipped.orderOverrides.A.skippedProductionStages.preprod);
 assert.equal((await skip('chief',skipBody)).status,409);
 ok(await assign('A','cad',skipped.orderOverrides.A._revision,'chief','cad'));
 assert.equal((await get()).orderOverrides.B.preprodTechnician,'Препрод 2');
});

test('stage skips follow the actual route, keep mandatory review, and create no payroll approval',async()=>{
 const {skipAssignmentStages}=await import('../order-assignment.js');
 const {productionAssignmentAllowed,cadReadyForProduction}=await import('../production-routes.js');
 const order={...record('A'),doctorCadApproval:false};
 const state={orders:[order],orderOverrides:{A:{stage:'Подготовка',preprodTechnician:'Препрод 1',_revision:3}}};
 const skip=role=>Object.assign(state.orderOverrides,skipAssignmentStages(state,'A',{role,revisions:{A:3}},'2026-11-28T12:00:00Z'));
 skip('preprod');
 assert.equal(state.orderOverrides.A.preprodTechnician,'');
 assert(productionAssignmentAllowed({...order,...state.orderOverrides.A},'cad'));
 assert.throws(()=>skip('preprod'));
 order.doctorCadApproval=true;
 assert.throws(()=>skip('cad'),/согласование CAD/);
 order.doctorCadApproval=false;
 skip('cad');
 assert.equal(state.orderOverrides.A.manufacturingStatus,'В работе у Каркасиста');
 assert(cadReadyForProduction(order,state.orderOverrides.A));
 assert.equal(state.orderOverrides.A.cadQualityApprovedAt,undefined);
 skip('frame');
 assert.equal(state.orderOverrides.A.manufacturingStatus,'В работе у Красильщика');
 skip('painter');
 assert.equal(state.orderOverrides.A.qualityRequest.kind,'final');
 assert.equal(state.orderOverrides.A.finalQualityApprovedAt,undefined);
 assert.throws(()=>skip('painter'));
});

test('skipping shared CAD checks every eligible child before changing the group',async()=>{
 const {skipAssignmentStages}=await import('../order-assignment.js');
 const children=['A','B'].map(id=>({...record(id),parentOrderId:'P',productionType:'digital',doctorCadApproval:false}));
 const state={orders:[{id:'P',labWorkIds:['A','B']},...children],orderOverrides:{A:{stage:'Подготовка',_revision:3},B:{stage:'Моделирование',_revision:4}}};
 const apply=revisions=>skipAssignmentStages(state,'P',{role:'cad',revisions});
 assert.throws(()=>apply({A:3,B:2}));assert.throws(()=>apply({A:3}));
 const one=skipAssignmentStages(state,'A',{role:'cad',revisions:{A:3}});
 assert.deepEqual(Object.keys(one),['A']);assert.equal(state.orderOverrides.B.stage,'Моделирование');
 const both=apply({A:3,B:4});for(const item of Object.values(both))assert.equal(item.stage,'Изготовление');
});

test('parent CAD assignment and removal only affect children ready for CAD',()=>{
 const parent={id:'P',labWorkIds:['A','B','C','D']};
 const orders=parent.labWorkIds.map(id=>({...record(id),parentOrderId:'P'}));
 const orderOverrides={
  A:{stage:'Подготовка',preprodTechnicianStatus:'Работа сдана'},
  B:{stage:'Изготовление',cadOperator:'Прежний оператор'},
  C:{stage:'Контроль качества',qualityRequest:{kind:'cad'}},
  D:{stage:'Согласование CAD',cadReview:{status:'pending'}}
 };
 const snapshot={orders,orderOverrides},old=structuredClone(orderOverrides);
 const first=groupCadAssignmentChanges(snapshot,parent,'CAD');
 assert.equal(first.count,1);assert.deepEqual(Object.keys(first.changes),['A']);assert.equal(first.changes.A.cadOperator,'CAD');
 assert.deepEqual(orderOverrides,old);
 Object.assign(orderOverrides,first.changes);
 assert.deepEqual(groupCadAssignmentChanges(snapshot,parent,'CAD'),{changes:{},count:1});
 const removal=groupCadAssignmentChanges(snapshot,parent,'');
 assert.deepEqual(Object.keys(removal.changes),['A']);assert.equal(removal.changes.A.cadOperator,'');
 orderOverrides.A.stage='Согласование CAD';
 assert.throws(()=>groupCadAssignmentChanges(snapshot,parent,'CAD'),e=>e.code==='assignment_stage_unavailable');
});

test('a chief can take a single service as CAD, CAM or esthetician only at the configured stage',()=>{
 const work={...record('w1'),parentOrderId:'parent'};
 const stages=[
   {role:'cad',detail:{stage:'Моделирование'},field:'cadOperator'},
   {role:'frame',detail:{stage:'Изготовление',manufacturingStatus:'В работе у Каркасиста'},field:'frameTechnician'},
   {role:'painter',detail:{stage:'Изготовление',manufacturingStatus:'В работе у Красильщика'},field:'painter'}
 ];
 for(const {role,detail,field} of stages){
   const snapshot={orders:[work],orderOverrides:{w1:detail},employees:[]};
   const input={role,employeeId:'chief-work-'+role,expectedRevision:0};
   assert.match(orderAssignmentUpdate(snapshot,'w1',input).next[field],/^Главный техник · /);
   assert.throws(()=>orderAssignmentUpdate(snapshot,'w1',{...input,employeeId:'chief-work-'+(role==='cad'?'frame':'cad')}),/специализацию/);
 }
});

test('sent commercial order leaves the accepted queue even while individual services retain their final QC',async()=>{
 const {chiefOrderInTab,doctorAcceptanceInfo}=await import('../technician.js');
 const shipped={stage:'Работа принята',parentOrderId:'parent',groupSummary:{stage:'В доставке'},clinicOrder:{groupDeliveryAt:'2026-12-03T17:25:43Z'}};
 assert.equal(chiefOrderInTab(shipped,'Приняты'),false);
 assert.equal(chiefOrderInTab(shipped,'В доставке',Date.parse('2026-12-03T18:00:00Z')),true);
 assert.equal(chiefOrderInTab(shipped,'Готово',Date.parse('2026-12-04T12:00:00Z')),true);
 assert.equal(doctorAcceptanceInfo(shipped,Date.parse('2026-12-05T17:25:42Z')).overdue,false);
 assert.equal(doctorAcceptanceInfo(shipped,Date.parse('2026-12-05T17:25:43Z')).overdue,true);
});

test('one CAM assignment covers both eligible services, skips final QC and can be retried',()=>{
 const parent={id:'P',labWorkIds:['A','B','C']};
 const orders=parent.labWorkIds.map(id=>({...record(id),parentOrderId:parent.id}));
 const stage={stage:'Изготовление',manufacturingStatus:'В работе у Каркасиста'};
 const snapshot={orders,employees:[{id:'cam',name:'CAM',originalName:'CAM',specialty:'CAM оператор',status:'active'}],orderOverrides:{A:{...stage},B:{...stage},C:{stage:'Контроль качества'}}};
 const result=groupCadAssignmentChanges(snapshot,parent,'CAM','frame');
 assert.equal(result.count,2);
 assert.deepEqual(Object.keys(result.changes),['A','B']);
 for(const work of Object.values(result.changes))assert.equal(work.frameTechnician,'CAM');
 Object.assign(snapshot.orderOverrides,result.changes);
 assert.deepEqual(groupCadAssignmentChanges(snapshot,parent,'CAM','frame').changes,{});
 assert.throws(()=>groupCadAssignmentChanges(snapshot,parent,'CAM','painter'),/специализации/);
});
