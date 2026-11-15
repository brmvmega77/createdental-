import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {assertCapabilities} from './release-core.mjs';
import {routeFromPath,pathFor} from '../routes.js';
import * as production from '../production-routes.js';
import {workCatalog,camMethodLabel} from '../work-catalog.js';
import {isVisibleOrderHistoryEvent} from '../order-list-utils.js';
const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
const root=new URL('../',import.meta.url).pathname;
test('protected cabinet capabilities exist',()=>assert.equal(assertCapabilities(root).length,6));
test('production and CAM pages keep routable URLs',()=>{for(const page of ['production-settings','cam-settings'])assert.equal(routeFromPath(pathFor('technician',page)).page,page)});
test('history hides internal edits in old and future records while preserving work events',()=>{
  for(const action of ['assignee_changed','order_updated'])assert.equal(isVisibleOrderHistoryEvent({action}),false);
  for(const action of ['stage_changed','rework_requested','order_created'])assert.equal(isVisibleOrderHistoryEvent({action}),true);
});
test('settings render services, analogue context and search and save through the catalogue contract',async()=>{
  const state={productionRouteContext:'restorationAnalog',productionRouteSearch:'',productionRouteCategory:'all',productionRouteSelectedKey:''};
  const catalogue=structuredClone(workCatalog);
  const names=['state','workCatalog','safe','pathFor','camMethodLabel','productionFlowContexts','productionContextForService','defaultProductionFlowForService','normalizeProductionFlow','normalizeServiceProductionFlow','productionFinishingRole','productionStageById','requiredProductionStageIds','productionStageDefinitions'];
  const values=[state,catalogue,String,pathFor,camMethodLabel,production.productionFlowContexts,production.productionContextForService,production.defaultProductionFlowForService,production.normalizeProductionFlow,production.normalizeServiceProductionFlow,production.productionFinishingRole,production.productionStageById,production.requiredProductionStageIds,production.productionStageDefinitions];
  const pages=source.slice(source.indexOf('  function camSettingsPage(){'),source.indexOf('  function profileField('));
  const ui=Function(...names,pages+';return {camSettingsPage,productionSettingsPage}')(...values);
  assert.match(ui.camSettingsPage(),/data-cam-method/);assert.match(ui.productionSettingsPage(),/Конструктор маршрутов/);
  assert(state.productionRouteDraft.find(category=>category.name==='Реставрации').options[0].productionFlows.restorationAnalog.includes('preprod'));
  assert.equal(state.productionRouteDraft[0].options[0].productionFlows?.restorationAnalog,undefined);
  state.productionRouteSearch='NO_MATCH_123';assert.match(ui.productionSettingsPage(),/Услуги не найдены/);state.productionRouteSearch='';
  const start=source.indexOf("    const productionContext=event.target.closest('[data-production-context]');"),end=source.indexOf("    const scope=event.target.closest('[data-production-scope]');",start);assert(start>0&&end>start);
  const handler=Function(...names,'event','savePortal','render','toast','return (async()=>{'+source.slice(start,end)+'})();');
  const writes=[];const run=(selector,dataset)=>handler(...values,{target:{closest:s=>s===selector?{dataset}:null}},async(type,payload)=>writes.push({type,payload:structuredClone(payload)}),()=>{},()=>{});
  state.camMethodDraft[0].options[0].camMethod='manufacturing';await run('[data-tech-cam-action]',{techCamAction:'save'});
  assert.equal(writes.at(-1).payload[0].options[0].camMethod,'manufacturing');assert.equal(writes.at(-1).type,'workCatalog');
  await run('[data-tech-production-action]',{techProductionAction:'save'});
  for(const group of writes.at(-1).payload)for(const option of group.options)for(const context of production.productionFlowContexts){const flow=option.productionFlows[context.id],specialist=group.name==='Реставрации'?'esthetic':'category1';assert.equal(flow[0],'intake');assert.deepEqual(flow.slice(-4),[specialist,'quality','delivery','done']);if(flow.includes('cam'))assert.equal(flow[flow.indexOf('cam')+1],specialist)}
});
