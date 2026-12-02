import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as surgical from '../public/assets/surgical-template-utils.js';
import {buildClinicPriceCatalog} from '../price-print.js';
import {qualityReturnChange} from '../flow-rules.js';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const app=read('app.js'),chief=read('technician.js'),worker=read('worker.js');

test('adding sockets repeatedly preserves the selected guide, both jaws and the current builder step',()=>{
 const upperTeeth=[11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28],lowerTeeth=upperTeeth.map(n=>n+20);
 const current={work:surgical.SURGICAL_TEMPLATE_CATEGORY,workOption:surgical.SURGICAL_TEMPLATE_OPTION,selectedTeeth:[...upperTeeth,...lowerTeeth],toothMode:'Челюсть',bridgeRanges:[]};
 const state={...structuredClone(current),page:'new',step:1,orderVariants:[]},before=structuredClone(state);
 const code=app.slice(app.indexOf('function addSurgicalSocket('),app.indexOf('function changeCartQuantity('));
 const args={...surgical,state,currentVariantSaved:()=>Boolean(state.orderVariants.length),currentSurgicalGuideIncluded:()=>false,upperTeeth,lowerTeeth,currentVariant:()=>structuredClone(current),workCatalog:[{name:surgical.SURGICAL_TEMPLATE_CATEGORY,options:[{name:surgical.SURGICAL_SOCKET_OPTION}]}],workOptionName:o=>o.name,variantIsComplete:()=>true,orderServiceCount:list=>surgical.groupSurgicalSockets(list).length,notify:()=>{},render:()=>{}};
 const actions=Function(...Object.keys(args),code+';return {addSurgicalSocket,changeSurgicalSocketQuantity};')(...Object.values(args));
 actions.addSurgicalSocket('upper');assert.deepEqual(state.orderVariants,[]);
 state.orderVariants.push(structuredClone(current));
 actions.addSurgicalSocket('upper');actions.addSurgicalSocket('upper');actions.addSurgicalSocket('lower');
 assert.equal(state.orderVariants.filter(surgical.isSurgicalTemplate).length,1);
 const sockets=state.orderVariants.filter(surgical.isSurgicalSocket);assert.equal(sockets.length,2);assert.deepEqual(sockets.map(v=>v.units),[2,1]);
 for(let i=0;i<30;i++)actions.addSurgicalSocket('upper');assert.equal(sockets[0].units,16);
 actions.changeSurgicalSocketQuantity(state.orderVariants.indexOf(sockets[0]),-1);assert.equal(sockets[0].units,15);
 assert.deepEqual({...state,orderVariants:[]},before);
});

test('client counts include new orders, deduplicate suborders and follow clinic IDs after a rename',()=>{
 const groups=chief.slice(chief.indexOf('  function orderGroupKey('),chief.indexOf('  function toast('));
 const count=chief.slice(chief.indexOf('  function clientOrderCount('),chief.indexOf('  function clientsPage('));
 const list=[{id:'A',clinicId:'a',clinic:'Old',status:'Новый'},{id:'A_W1',parentOrderId:'A',clinicId:'a'},{id:'A_W2',parentOrderId:'A',clinicId:'a'},{id:'B_W1',parentOrderId:'B',clinicId:'a'},{id:'B_W2',parentOrderId:'B',clinicId:'a'},{id:'C',clinic:'Renamed'},{id:'D',clinicId:'other',clinic:'Renamed'}];
 const calculate=Function('allOrders',groups+count+';return clientOrderCount;')(()=>list);
 assert.equal(calculate({id:'a',name:'Renamed',originalName:'Old'}),3);assert.equal(calculate({id:'other',name:'Other'}),1);assert.equal(calculate({id:'empty',name:'Empty'}),0);
});

test('locked deadline events cannot change a draft until its pencil enables the row',()=>{
 const start=chief.lastIndexOf("    if(event.target.matches('[data-pricing-field]')){"),end=chief.indexOf("    if(event.target.id==='tech-employee-search')",start);
 const run=Function('state','event',chief.slice(start,end)),state={pricingDraft:[{options:[{productionDays:7}]}],pricingEditingRows:{}};
 const event={target:{matches:()=>true,dataset:{pricingField:'days',category:'0',option:'0'},value:'15'}};
 run(state,event);assert.equal(state.pricingDraft[0].options[0].productionDays,7);
 state.pricingEditingRows['0:0']=true;run(state,event);assert.equal(state.pricingDraft[0].options[0].productionDays,15);
});

test('clinic price sheet preserves saved names and deadlines, applies own zero and special prices without mutating the catalogue',()=>{
 const data={workCatalog:[{name:'Реставрации',options:[{name:'Временная реставрация PMMA',price:4000,productionDays:17},{name:'Композитная реставрация',price:7000,productionDays:6}]}],promoPrices:{'Реставрации|||Временная реставрация PMMA':0,'Реставрации|||Композитная реставрация':5500}},before=structuredClone(data);
 const sheet=buildClinicPriceCatalog(data);assert.deepEqual(sheet[0].options.map(o=>[o.name,o.price,o.productionDays]),[['Временная реставрация PMMA',0,17],['Композитная реставрация',5500,6]]);assert.deepEqual(data,before);
 assert.equal(buildClinicPriceCatalog({...data,promoPrices:{}})[0].options[0].price,4000);
});

test('download fetches current clinic pricing on each click and discards responses after account changes',async()=>{
 const code=app.slice(app.indexOf('async function downloadClinicPrice('),app.indexOf('async function hydratePortal('));
 let token='a',data={clinicId:'a',workCatalog:[{name:'Каппы',options:[{name:'Каппа разобщающая',price:5000,productionDays:5}]}]},loads=0,prints=[],wait=null;
 const user={role:'clinic',subjectId:'a'},run=Function('portalUser','portalToken','loadPortalSection','openPricePrint','buildClinicPriceCatalog','assets','notify','let clinicPriceDownloadInFlight=false;'+code+';return downloadClinicPrice;')(user,()=>token,async section=>{assert.equal(section,'clinic-pricing');loads++;if(wait)await wait;return structuredClone(data)},o=>prints.push(o),buildClinicPriceCatalog,'/assets/',()=>{});
 const button={innerHTML:'Скачать прайс-лист',isConnected:true,setAttribute(){},removeAttribute(){}};
 await run(button);assert.equal(prints[0].catalog[0].options[0].price,5000);
 data.workCatalog[0].options[0].price=6000;await run(button);assert.equal(prints[1].catalog[0].options[0].price,6000);assert.equal(loads,2);assert.equal(button.disabled,false);
 let release;wait=new Promise(resolve=>release=resolve);const pending=run(button);await run(button);assert.equal(loads,3);token='b';release();await pending;assert.equal(prints.length,2);assert.equal(button.disabled,false);
});

test('CAD return identifies chief QC, legacy QC and later doctor decisions independently',()=>{
 const code=worker.slice(worker.indexOf('function workerCadReturnIsChief('),worker.indexOf('const displayWorkerOrderId='));
 const isChief=Function(code+';return workerCadReturnIsChief;')();
 const change=qualityReturnChange({stage:'Контроль качества',qualityRequest:{kind:'cad'},cadReview:{status:'pending',reviewedByRole:'clinic'}},'Посадка','Поправить','2026-11-17T12:00:00Z');
 assert.equal(change.cadReview.returnedByRole,'technician');assert.equal(isChief(change),true);assert.equal(isChief({...change,cadReview:{status:'returned',reviewedAt:change.qualityDecision.at}}),true);
 assert.equal(isChief({...change,cadReview:{status:'returned',reviewedAt:'2026-11-18T12:00:00Z'}}),false);
 assert.equal(isChief({...change,cadReview:{status:'returned',reviewedByRole:'clinic',returnedByRole:'clinic',reviewedAt:change.qualityDecision.at}}),false);
 assert.doesNotMatch(read('telegram-bot.js'),/action==='tgcad'/);
 assert.match(read('server.js'),/returnedByRole:approved\?'':'clinic',reviewedByRole:'clinic'/);
});
