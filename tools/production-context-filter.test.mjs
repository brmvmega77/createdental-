import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as production from '../production-routes.js';
import {workCatalog} from '../work-catalog.js';
const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
function setup(){
 const state={productionRouteContext:'digital',productionRouteSearch:'',productionRouteCategory:'all',productionRouteSelectedKey:''},catalog=structuredClone(workCatalog);
 const bindings={state,workCatalog:catalog,safe:String,...production};
 const render=Function(...Object.keys(bindings),source.slice(source.indexOf('  function productionSettingsPage(){'),source.indexOf('  function profileField('))+';return productionSettingsPage;')(...Object.values(bindings));
 return {state,catalog,render};
}
const serviceKeys=html=>[...html.matchAll(/data-production-route-service data-category="(\d+)" data-option="(\d+)" data-key="([^"]+)"/g)].map(([,category,option,key])=>({category:Number(category),option:Number(option),key}));
test('each route tab lists only its applicable services with original catalogue indexes and matching counts',()=>{
 const {state,catalog,render}=setup(),before=structuredClone(catalog);
 for(const {id:context} of production.productionFlowContexts){
  state.productionRouteContext=context;state.productionRouteSelectedKey='0:0';
  const html=render(),keys=serviceKeys(html),type=context.endsWith('Analog')||context==='analog'?'analog':'digital';
  const expected=catalog.flatMap((category,ci)=>category.options.map((option,oi)=>({category,option,ci,oi}))).filter(({category,option})=>production.productionContextForService(category.name,option.name,type)===context);
  assert.deepEqual(keys.map(item=>item.key),expected.map(({ci,oi})=>`${ci}:${oi}`));assert.ok(keys.length);
  assert.match(html,new RegExp(`${keys.length} из ${keys.length}`));assert.ok(html.includes(`${keys.length} услуг`));
  for(const {category,option} of keys)assert.equal(catalog[category].options[option].id,before[category].options[option].id);
  const selected=keys.find(item=>item.key===state.productionRouteSelectedKey);assert.ok(selected);
  if(context.startsWith('restoration')){
   assert.ok(keys.every(item=>catalog[item.category].name==='Реставрации'));
   assert.doesNotMatch(html,/<h2>Wax up<\/h2>|<strong>Wax up<\/strong>|<option[^>]*>Планирование и диагностика<\/option>/);
  }else assert.ok(keys.every(item=>catalog[item.category].name!=='Реставрации'));
 }
 assert.deepEqual(catalog,before);
});
test('switching to restoration clears an inapplicable category and selection, while searches stay within the tab',()=>{
 const {state,render}=setup();state.productionRouteCategory='0';render();
 state.productionRouteContext='restorationDigital';const html=render();
 assert.equal(state.productionRouteCategory,'all');assert.notEqual(state.productionRouteSelectedKey,'0:0');assert.ok(serviceKeys(html).length);
 state.productionRouteSearch='Wax up';const empty=render();assert.match(empty,/Услуги не найдены/);assert.equal(serviceKeys(empty).length,0);assert.equal(state.productionRouteSelectedKey,'');assert.doesNotMatch(empty,/<h2>Wax up<\/h2>/);
 state.productionRouteSearch='';assert.ok(serviceKeys(render()).length);
});
test('browsing restoration routes preserves routes and metadata of hidden services',()=>{
 const {state,catalog,render}=setup();state.productionRouteDraft=structuredClone(catalog);
 const planning=state.productionRouteDraft.find(category=>category.name==='Планирование и диагностика').options[0];
 planning.productionFlows={digital:['intake','cad','doctor','cam','category1','quality','delivery','done'],analog:['intake','preprod','cad','doctor','cam','category1','quality','delivery','done']};
 const before=structuredClone(planning);
 for(const context of ['restorationDigital','restorationAnalog']){state.productionRouteContext=context;render();assert.deepEqual(planning,before)}
});
