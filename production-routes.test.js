import test from 'node:test';
import {workCatalog} from './work-catalog.js';
import {afterProductionStep} from './lab-orders.js';
import assert from 'node:assert/strict';
import {routeForOrder,requiresCategory1AfterCam,isRestorationRoute,isDirectCategory1,normalizeProductionFlow,requiresDoctorCadApproval,cadReadyForProduction,normalizeServiceProductionFlow,normalizeCatalogProductionFlows,productionFlowContexts,defaultProductionFlowForService,configuredProductionFlowForService,nextProductionRole} from './production-routes.js';

test('restorations keep the existing CAM and aesthetic route',()=>{
  const route=routeForOrder({work:'Реставрации',material:'PMMA коронка CAD/CAM',productionType:'digital'});
  assert.equal(isRestorationRoute({work:'Реставрации'}),true);
  assert.deepEqual(route.roles,['cad','cam','esthetic']);
  assert.equal(route.category1,false);
});

test('analog non-restoration work starts with preprod',()=>{
  const route=routeForOrder({work:'Ложки прикуса',material:'Индивидуальная ложка',productionType:'analog'});
  assert.deepEqual(route.roles,['preprod','cad','cam','category1']);
});

test('category one services follow CAM',()=>{
  const order={work:'Балочные конструкции',material:'Цельнофрезерованная балка CoCr за единицу',productionType:'digital'};
  assert.equal(requiresCategory1AfterCam(order),true);
  assert.deepEqual(routeForOrder(order).roles,['cad','cam','category1']);
});

test('direct category one services do not create CAD or CAM steps',()=>{
  const order={work:'Дополнительные работы',material:'Анодирование',productionType:'digital'};
  assert.equal(isDirectCategory1(order),true);
  assert.deepEqual(routeForOrder(order).roles,['category1']);
});

test('production builder keeps required steps and supports a custom order',()=>{
  assert.deepEqual(normalizeProductionFlow(['cam','cad','delivery','done','intake'],[]),['intake','cam','cad','delivery','done']);
  assert.deepEqual(normalizeProductionFlow(['cad','cam'],[]),['intake','cad','cam','delivery','done']);
  assert.deepEqual(normalizeProductionFlow(['quality','cad','cam'],[]),['intake','cad','cam','quality','delivery','done']);
});


test('a shared doctor review gates every service without changing the standalone service route',()=>{
 const work={work:'Протетика',material:'Титановое основание Аналог',productionType:'digital'};
 assert(!routeForOrder(work).flow.includes('doctor'));assert.equal(requiresDoctorCadApproval(work),false);
 const waiting={stage:'Согласование CAD',cadQualityApprovedAt:'2026-11-14T11:00:00Z',cadReview:{status:'pending',sharedFrom:'PARENT_W1'}};
 assert.equal(requiresDoctorCadApproval({...work,...waiting}),true);assert(routeForOrder({...work,...waiting}).flow.includes('doctor'));assert.equal(cadReadyForProduction(work,waiting),false);
 assert.equal(cadReadyForProduction(work,{...waiting,cadReview:{...waiting.cadReview,status:'returned'}}),false);
 assert.equal(cadReadyForProduction(work,{...waiting,cadReview:{...waiting.cadReview,status:'approved'}}),true);
 assert(!routeForOrder(work).flow.includes('doctor'),'shared runtime state must not mutate saved route definitions');
});


test('every catalogue service finishes with its category specialist then final QC in every context',()=>{
 for(const group of workCatalog)for(const option of group.options)for(const context of productionFlowContexts){
  const type=context.id.toLowerCase().endsWith('analog')?'analog':'digital',specialist=group.name==='Реставрации'?'esthetic':'category1';
  const flow=defaultProductionFlowForService(group.name,option.name,type);
  assert.deepEqual(flow.slice(-4),[specialist,'quality','delivery','done'],group.name+' / '+option.name+' / '+context.id);
  if(flow.includes('cam'))assert.deepEqual(flow.slice(flow.indexOf('cam'),-2),['cam',specialist,'quality']);
  assert.equal(flow.includes(specialist==='esthetic'?'category1':'esthetic'),false);
  const order={work:group.name,material:option.name,productionType:type};
  assert.equal(nextProductionRole(order),specialist);
  const afterCam=afterProductionStep(order,'cam','2026-11-15T00:00:00Z');
  assert.equal(afterCam.stage,specialist==='esthetic'?'Изготовление':'Техник первой категории');
  if(specialist==='esthetic')assert.equal(afterCam.manufacturingStatus,'В работе у Красильщика');
  assert.equal(afterProductionStep(order,specialist,'2026-11-15T00:00:00Z').qualityRequest.kind,'final');
 }
});

test('saved custom routes preserve optional stages and their order while retaining enabled final QC',()=>{
 const input=[{id:'planning',name:'Планирование и диагностика',options:[{id:'wax',name:'Wax up цифровой',price:2000,productionDays:5,camMethod:'manufacturing',productionFlows:{digital:['intake','cad','cam','esthetic','quality','delivery','done'],analog:['intake','preprod','cad','category1','cam','quality','delivery','done']}}]},{name:'Реставрации',options:[{name:'Композитная коронка CAD/CAM',price:7000,productionFlows:{digital:['intake','cad','cam','category1','esthetic','quality','delivery','done']}}]},{name:'Дополнительные работы',options:[{name:'Анодирование',price:1000}]}];
 const original=structuredClone(input),updated=normalizeCatalogProductionFlows(input);
 assert.deepEqual(input,original,'normalization must not mutate the caller');
 for(let i=0;i<input.length;i++)for(const context of productionFlowContexts){
  const option=updated[i].options[0],flow=option.productionFlows[context.id];
  assert.equal(flow[0],'intake');assert.deepEqual(flow.slice(-3),['quality','delivery','done']);assert.equal(new Set(flow).size,flow.length);
  const originalFlow=input[i].options[0].productionFlows?.[context.id];
  if(originalFlow)assert.deepEqual(flow,originalFlow,'explicitly ordered stages must not be rearranged');
  assert.equal(option.price,input[i].options[0].price);
 }
 assert.equal(updated[0].options[0].camMethod,'manufacturing');assert.equal(updated[0].options[0].id,'wax');
 assert.deepEqual(updated[0].options[0].productionFlows.analog,['intake','preprod','cad','category1','cam','quality','delivery','done']);
 assert.equal(updated[2].options[0].productionFlows.digital.includes('cam'),false);
 assert.deepEqual(normalizeCatalogProductionFlows(updated),updated,'startup normalization must preserve saved routes');
});

test('stored routes and runtime projection preserve the configured specialist order and optional omissions',()=>{
 const saved=structuredClone(workCatalog);
 try{
  for(const group of workCatalog)for(const option of group.options){
   const context=group.name==='Реставрации'?'restorationDigital':'digital';
   const ordered=['intake','category1','esthetic','cam','cad','doctor','preprod','quality','delivery','done'];
   option.productionFlows={[context]:ordered};
   assert.deepEqual(configuredProductionFlowForService(group.name,option.name,'digital'),ordered);
   assert.deepEqual(routeForOrder({work:group.name,material:option.name,productionType:'digital'}).flow,ordered);
   option.productionFlows[context]=['intake','quality','delivery','done'];
   assert.deepEqual(configuredProductionFlowForService(group.name,option.name,'digital'),option.productionFlows[context]);
   assert.equal(requiresDoctorCadApproval({work:group.name,material:option.name,productionType:'digital'}),false);
  }
 }finally{workCatalog.splice(0,workCatalog.length,...saved)}
 assert.deepEqual(normalizeServiceProductionFlow(['intake','cam','esthetic','cad','delivery'],'Протетика'),['intake','cam','esthetic','cad','delivery','done']);
});
