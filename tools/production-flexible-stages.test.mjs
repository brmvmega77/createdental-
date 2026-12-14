import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import * as production from '../production-routes.js';
import {workCatalog} from '../work-catalog.js';
const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8'),root=fileURLToPath(new URL('../',import.meta.url));
function harness(){
 const catalog=structuredClone(workCatalog),state={productionRouteDraft:catalog,productionRouteContext:'digital',productionRouteCategory:'all',productionRouteSearch:'',productionRouteSelectedKey:'0:0'};
 const option=catalog[0].options[0];option.productionFlows={digital:['intake','preprod','cad','doctor','cam','category1','esthetic','quality','delivery','done']};
 const bindings={state,workCatalog:catalog,safe:String,...production};
 const render=Function(...Object.keys(bindings),source.slice(source.indexOf('  function productionSettingsPage(){'),source.indexOf('  function profileField('))+';return productionSettingsPage;')(...Object.values(bindings));
 const start=source.indexOf("    const productionContext=event.target.closest('[data-production-context]');"),end=source.indexOf("    const scope=event.target.closest('[data-production-scope]');",start);
 const action=Function(...Object.keys(bindings),'event','savePortal','render','toast','return (async()=>{'+source.slice(start,end)+'})();');
 const run=(stage,actionName)=>action(...Object.values(bindings),{target:{closest:s=>s==='[data-production-route-action]'?{dataset:{category:'0',option:'0',stage,productionRouteAction:actionName}}:null}},async()=>{},()=>{},()=>{});
 const move=Function(...Object.keys(bindings),'clearProductionDrag','render',source.slice(source.indexOf('  const moveProductionStage='),source.indexOf('  let messagesRequest='))+';return moveProductionStage;')(...Object.values(bindings),()=>{},()=>{});
 return {catalog,state,option,render,run,move};
}
test('intake, delivery and done are required; optional final QC keeps its final position',()=>{
 const h=harness(),html=h.render();assert.deepEqual(production.requiredProductionStageIds,['intake','delivery','done']);
 for(const id of h.option.productionFlows.digital){
  const tag=[...html.matchAll(/<span class="production-route-stage [^"]*"[^>]+>/g)].map(m=>m[0]).find(tag=>tag.includes(`data-stage="${id}"`));assert.ok(tag,id);
  const fixed=production.requiredProductionStageIds.includes(id)||id==='quality';assert.ok(tag.includes(`draggable="${!fixed}"`),id);
 }
});
test('arrows, drag and removal preserve custom CAM and specialist order; required stages remain fixed',async()=>{
 const h=harness();await h.run('cam','up');assert.deepEqual(h.option.productionFlows.digital.slice(1,6),['preprod','cad','cam','doctor','category1']);
 h.move({category:0,option:0,stage:'category1'},{category:0,option:0,stage:'cad'});assert.deepEqual(h.option.productionFlows.digital.slice(1,6),['preprod','category1','cad','cam','doctor']);
 const before=structuredClone(h.option.productionFlows.digital);
 for(const stage of production.requiredProductionStageIds){await h.run(stage,'toggle');await h.run(stage,'up');h.move({category:0,option:0,stage},{category:0,option:0,stage:'cad'});assert.deepEqual(h.option.productionFlows.digital,before)}
 for(const stage of ['cam','category1','esthetic']){await h.run(stage,'toggle');assert.equal(h.option.productionFlows.digital.includes(stage),false);assert.ok(h.render().includes(`data-stage="${stage}">+ `));await h.run(stage,'toggle');assert.ok(h.option.productionFlows.digital.includes(stage))}
 assert.deepEqual(h.option.productionFlows.digital.slice(-3),['quality','delivery','done']);
});
test('final QC can be removed and re-added but cannot be moved ahead of production',async()=>{
 const h=harness(),original=structuredClone(h.option.productionFlows.digital);
 await h.run('quality','up');h.move({category:0,option:0,stage:'quality'},{category:0,option:0,stage:'cad'});assert.deepEqual(h.option.productionFlows.digital,original);
 await h.run('quality','toggle');assert.equal(h.option.productionFlows.digital.includes('quality'),false);assert.deepEqual(h.option.productionFlows.digital.slice(-2),['delivery','done']);
 assert.match(h.render(),/data-stage="quality">\+ ОТК/);
 await h.run('quality','toggle');assert.deepEqual(h.option.productionFlows.digital,original);
});
test('saved optional order and omissions survive catalogue persistence and server restart',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-flexible-route-')),file=path.join(dir,'portal.json');
 fs.writeFileSync(file,JSON.stringify({orders:[],clients:[],employees:[],tasks:[],orderOverrides:{},orderHistory:[]}));
 const env={...process.env,PORTAL_DATA_FILE:file,PORTAL_DATABASE_URL:'',DATABASE_URL:''},store=JSON.stringify(pathToFileURL(path.join(root,'portal-data.js')).href),routes=JSON.stringify(pathToFileURL(path.join(root,'production-routes.js')).href);
 const flow=['intake','esthetic','cam','cad','preprod','doctor','delivery','done'];
 try{
  const edit=`const {portalSnapshot,replacePortalCollection}=await import(${store});const s=portalSnapshot(),c=s.workCatalog.find(c=>c.name==='Реставрации'),o=c.options[0];o.productionFlows.restorationDigital=${JSON.stringify(flow)};await replacePortalCollection('workCatalog',s.workCatalog,{role:'technician'});console.log(JSON.stringify({work:c.name,service:o.name,flow:portalSnapshot().workCatalog.find(c=>c.name==='Реставрации').options[0].productionFlows.restorationDigital}));`;
  const saved=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',edit],{cwd:dir,env,encoding:'utf8',timeout:10000}));assert.deepEqual(saved.flow,flow);
  const inspect=`await import(${store});const {configuredProductionFlowForService,routeForOrder}=await import(${routes});console.log(JSON.stringify({flow:configuredProductionFlowForService(${JSON.stringify(saved.work)},${JSON.stringify(saved.service)},'digital'),runtime:routeForOrder({work:${JSON.stringify(saved.work)},material:${JSON.stringify(saved.service)}}).flow}));`;
  const restored=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',inspect],{cwd:dir,env,encoding:'utf8',timeout:10000}));assert.deepEqual(restored.flow,flow);assert.deepEqual(restored.runtime,flow);assert.equal(restored.flow.includes('category1'),false);assert.equal(restored.flow.includes('quality'),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
