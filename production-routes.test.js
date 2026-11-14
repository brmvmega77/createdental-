import test from 'node:test';
import assert from 'node:assert/strict';
import {routeForOrder,requiresCategory1AfterCam,isRestorationRoute,isDirectCategory1,normalizeProductionFlow,requiresDoctorCadApproval,cadReadyForProduction} from './production-routes.js';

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
