import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import {spawn} from 'node:child_process';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {cadIntakeReady,productionAssignmentAllowed,routeForOrder} from '../production-routes.js';
import {workerTransitionAllowed} from '../flow-rules.js';
import {qualityApprovalChange,productionStages,compactStageLabel,productionStageLabel,manufacturingStatuses} from '../technician.js';
import {camWorkflowStatus,camWorkflowStagesForOrder,camWorkflowProgress} from '../cam-workflow.js';
import {timelineStageMarkup} from '../order-list-utils.js';
import {workCatalog} from '../work-catalog.js';
const order={id:'PRECAD',productionType:'analog',work:'Реставрации',material:workCatalog.find(c=>c.name==='Реставрации').options[0].name};
const cad={id:'cad',name:'CAD',originalName:'CAD',specialty:'CAD/CAM оператор',status:'active'};
test('CAD remains future at intake, during preprod and its QC; approved handoff unlocks acceptance',()=>{
 const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8'),start=source.indexOf('    const qualityKind=order.qualityRequest?.kind;',source.indexOf('  function arrangeProductionTimeline()')),end=source.indexOf('    const progressPercent=',start);
 const classify=Function('order','manufacturingStatuses','productionAssignmentAllowed','camWorkflowStatus','displayStatus',source.slice(start,end)+';return {status:roleStatus.cad,note:roleState("cad")};');
 const render=o=>classify(o,['В работе у Каркасиста','В работе у Красильщика'],productionAssignmentAllowed,camWorkflowStatus,s=>s==='Работа сдана'?'Передал дальше':s);
 const initial={...order,stage:'Подготовка',cadOperator:'CAD'};
 for(const detail of [{},{preprodTechnician:'PRE'},{preprodTechnician:'PRE',preprodTechnicianStatus:'В работе'},{preprodTechnician:'PRE',preprodTechnicianStatus:'ОТК'}]){
  const before={...initial,...detail};assert.equal(cadIntakeReady(before),false);assert.equal(productionAssignmentAllowed(before,'cad'),false);assert.equal(render(before).status,'');assert.match(render(before).note,/препрода и ОТК/);
  assert.equal(workerTransitionAllowed(before,{...before,stage:'Моделирование',cadOperatorStatus:'В работе'},cad,order),false);
 }
 for(const detail of [{stage:'Препрод',preprodTechnicianStatus:'В работе'},{stage:'Контроль качества',preprodTechnicianStatus:'ОТК',qualityRequest:{kind:'preprod',employeeId:'pre'}}]){const before={...initial,...detail};assert.equal(render(before).status,'');assert.equal(workerTransitionAllowed(before,{...before,stage:'Моделирование',cadOperatorStatus:'В работе'},cad,order),false)}
 const after={...initial,preprodTechnicianStatus:'Работа сдана',preprodQualityApprovedAt:'2026-11-18T10:00:00Z'};assert.equal(cadIntakeReady(after),true);assert.equal(render(after).status,'Ожидает принятия');assert.equal(productionAssignmentAllowed(after,'cad'),true);assert.equal(workerTransitionAllowed(after,{...after,stage:'Моделирование',cadOperatorStatus:'В работе'},cad,order),true);
 const stale={...initial,cadOperatorStatus:'В работе'};assert.equal(workerTransitionAllowed(stale,{...stale,stage:'Моделирование'},cad,order),false);
 assert.equal(cadIntakeReady({...initial,productionType:'digital'}),true);
});
test('CAD gating follows the configured order of preprod, including an omitted or later preprod stage',()=>{
 const category=workCatalog.find(c=>c.name===order.work),service=category.options.find(s=>s.name===order.material),before=structuredClone(service);
 try{
  for(const flow of [['intake','cad','doctor','cam','esthetic','quality','delivery','done'],['intake','cad','doctor','preprod','cam','esthetic','quality','delivery','done']]){service.productionFlows={...service.productionFlows,restorationAnalog:flow};assert.equal(cadIntakeReady(order),true);assert.equal(productionAssignmentAllowed({...order,stage:'Подготовка'},'cad'),true)}
  service.productionFlows.restorationAnalog=['intake','preprod','cad','doctor','cam','esthetic','quality','delivery','done'];assert.equal(cadIntakeReady(order),false);
 }finally{for(const key of Object.keys(service))delete service[key];Object.assign(service,before)}
});
test('chief timeline distinguishes passed stages, a pending review and future stages',()=>{
 const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
 const start=source.indexOf('  function arrangeProductionTimeline(){'),end=source.indexOf('  function arrangeAssignmentFilters(){',start);
 const render=Function('order','dependencies',`
   const {productionStages,productionAssignmentAllowed,manufacturingStatuses,camWorkflowStatus,camWorkflowProgress,
     camWorkflowStagesForOrder,routeForOrder,compactStageLabel,productionStageLabel,timelineStageMarkup}=dependencies;
   const state={page:'detail'},orderById=()=>order,safe=String,qualityStageTitle=kind=>'ОТК '+kind;
   const timeline={classList:{add(){}},setAttribute(){}};
   const root=()=>({querySelector:selector=>selector.endsWith('.tech-timeline')?timeline:null});
   ${source.slice(start,end)}
   arrangeProductionTimeline();
   return timeline.innerHTML;`);
 const dependencies={productionStages,productionAssignmentAllowed,manufacturingStatuses,camWorkflowStatus,
   camWorkflowProgress,camWorkflowStagesForOrder,routeForOrder,compactStageLabel,productionStageLabel,timelineStageMarkup};
 const states=detail=>Object.fromEntries([...render({...order,...detail},dependencies)
   .matchAll(/class="tech-timeline-stage (\w+)"[^>]*>\s*<i[^>]*><\/i><div[^>]*><span>([^<]+)<\/span>/g)]
   .map(([,state,label])=>[label,state]));
 const pending=states({stage:'Контроль качества',qualityRequest:{kind:'cam'}});
 assert.equal(pending.Препрод,'done');
 assert.equal(pending.CAD,'done');
 assert.equal(pending.CAM,'current');
 assert.equal(pending['Финальная ОТК'],'upcoming');
 assert.equal(pending.Доставка,'upcoming');
 const returned=states({stage:'На доработке',reworkKind:'cam'});
 assert.equal(returned.CAM,'current');
 assert.equal(returned.Доставка,'upcoming');
 const ready=states({stage:'Работа принята'});
 assert.equal(ready['Финальная ОТК'],'done');
 assert.equal(ready.Доставка,'upcoming');
 assert.ok(Object.values(states({stage:'Принято доктором'})).every(value=>value==='done'));
});
test('HTTP: a preassigned CAD operator cannot bypass preprod or its chief QC; acceptance works after approval',async t=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-preprod-cad-')),data=path.join(dir,'.data');fs.mkdirSync(data);
 const pre={id:'pre',name:'PRE',originalName:'PRE',specialty:'Препрод техник',status:'active'};
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders:[{...order,clinicId:'clinic',clinic:'Тестовая клиника',patient:'Тестовый пациент',status:'В работе',date:'31.12.2026',teeth:[11]}],employees:[cad,pre],clients:[{id:'clinic',name:'Тестовая клиника',approved:true}],orderOverrides:{PRECAD:{stage:'Подготовка',cadOperator:'CAD'}},orderHistory:[],tasks:[]}));fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','cad','pre'].map(id=>['sha256:'+createHash('sha256').update('fixture-'+id).digest('hex'),{role:id==='chief'?'technician':'worker',subjectId:id,expires:Date.now()+3600000}])));
 const probe=net.createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const child=spawn(process.execPath,[path.join(root,'server.js')],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATABASE_URL:'',PORTAL_DATABASE_URL:'',YANDEX_DISK_TOKEN:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});t.after(async()=>{if(child.exitCode===null){const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped}fs.rmSync(dir,{recursive:true,force:true})});
 await new Promise((resolve,reject)=>{let errors='';const timer=setTimeout(()=>reject(Error(errors||'startup timeout')),7000);child.stderr.on('data',v=>errors+=v);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',v=>{if(String(v).includes('Create Dental:')){clearTimeout(timer);resolve()}})});
 const api=async(id,collection='',value)=>{const res=await fetch(`http://127.0.0.1:${port}/api/portal${collection?'/'+collection:''}`,{method:value?'PUT':'GET',headers:{'X-Portal-Token':'fixture-'+id,'Content-Type':'application/json'},...(value?{body:JSON.stringify(value)}:{})});return {status:res.status,data:await res.json()}},ok=r=>{assert.equal(r.status,200,JSON.stringify(r));return r.data};
 const update=async(id,change)=>{const own=ok(await api(id));own.orderOverrides.PRECAD={...own.orderOverrides.PRECAD,...change};return api(id,'orderOverrides',own.orderOverrides)},acceptCad=()=>update('cad',{stage:'Моделирование',cadOperatorStatus:'В работе',technicianStatus:'В работе',workerAcceptances:{cad:{role:'cad',at:new Date().toISOString()}}});
 assert.equal((await acceptCad()).status,409);ok(await update('chief',{preprodTechnician:'PRE'}));assert.equal((await acceptCad()).status,409);
 ok(await update('pre',{stage:'Препрод',preprodTechnicianStatus:'В работе',technicianStatus:'В работе'}));assert.equal((await acceptCad()).status,409);
 ok(await update('pre',{stage:'Контроль качества',preprodTechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest:{kind:'preprod',employeeId:'pre',requestedAt:new Date().toISOString()}}));assert.equal((await acceptCad()).status,409);
 let chief=ok(await api('chief'));assert.equal(chief.orderOverrides.PRECAD.qualityRequest.kind,'preprod');const change=qualityApprovalChange({...order,...chief.orderOverrides.PRECAD},'preprod',new Date().toISOString());assert(change);ok(await update('chief',change));ok(await acceptCad());chief=ok(await api('chief'));assert.equal(chief.orderOverrides.PRECAD.stage,'Моделирование');assert.equal(chief.orderOverrides.PRECAD.preprodTechnicianStatus,'Работа сдана');assert.equal(chief.orderOverrides.PRECAD.cadOperatorStatus,'В работе');
});
