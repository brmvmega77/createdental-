import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {routeFromPath,pathFor} from '../routes.js';
import {clinicOrderStatus} from '../production-stages.js';
import {resolveOrderId} from '../order-list-utils.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
function cabinet(orderId='CD-MWGTKP1F-CBD5'){
 const store=new Map(),user={role:'clinic',subjectId:'own'},orders=[{id:orderId,clinicId:'own'},{id:'CD-SECOND',clinicId:'own'},{id:'CD-OTHER-CLINIC',clinicId:'other'}],view=[];
 const context={clinicOrderStatus,clinicPricingGeneration:0,clinicPricingUpdatedAt:0,document:{visibilityState:'hidden'},state:{role:'clinic',page:'detail',orderId,clinicDrafts:{}},portalUser:user,portalReady:true,portalError:'',portalHistory:[],portalClientRequests:[],portalTasks:[],portalPromoCodes:[],promoPricingEnabled:false,workCatalog:[],defaultDeliverySettings:{fee:500,freeThreshold:4000},clinicDoctorEditId:'',doctorReturnToOrder:false,technicianCabinet:null,workerCabinet:null,orders,location:{pathname:pathFor('clinic','detail',orderId)},localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)},routeFromPath,pathFor,resolveOrderId,navigate:path=>{context.location.pathname=path},loadPortal:async()=>({user,orders:[...orders],orderOverrides:{},clients:[],employees:[]}),refreshNotificationCenter:async()=>{},$:()=>null,render:()=>view.push({page:context.state.page,order:context.currentOrders().find(o=>o.id===context.state.orderId)?.id}),view};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function currentOrders(){'),source.indexOf('function clinicVisibleProductionStages(')),context);
 vm.runInContext(source.slice(source.indexOf('function syncRoute(){'),source.indexOf('function currentOrderDraft(){')),context);
 return context;
}
test('clinic order stays open on initial hydration and return-to-tab refresh of a compact URL',async()=>{
 const c=cabinet();
 // A fresh page starts with the public URL identifier, while opening from the list uses the stored ID.
 c.state.orderId='MWGTKP1F-CBD5';await c.hydratePortal();
 assert.deepEqual(c.view.at(-1),{page:'detail',order:'CD-MWGTKP1F-CBD5'});
 await c.hydratePortal();assert.deepEqual(c.view.at(-1),{page:'detail',order:'CD-MWGTKP1F-CBD5'});
 assert.equal(c.location.pathname,'/clinic/orders/MWGTKP1F-CBD5');
});
test('clinic routes support legacy IDs, service aliases and browser back without choosing another order',()=>{
 for(const id of ['MWDQ9LHW-D98C','CD-MWGTKP1F-CBD5_W1']){const c=cabinet(id);c.syncRoute();assert.equal(c.view.at(-1).order,id);}
 const c=cabinet();c.location.pathname='/clinic/orders/SECOND';c.syncRoute();assert.equal(c.view.at(-1).order,'CD-SECOND');c.location.pathname='/clinic/orders/MWGTKP1F-CBD5';c.syncRoute();assert.equal(c.view.at(-1).order,'CD-MWGTKP1F-CBD5');
 c.location.pathname='/clinic/orders/OTHER-CLINIC';c.syncRoute();assert.equal(c.view.at(-1).order,undefined);
});
test('a background refresh respects the page selected while its response is pending',async()=>{
 const c=cabinet();let finish;const snapshot=await c.loadPortal();c.loadPortal=()=>new Promise(resolve=>finish=resolve);const refresh=c.hydratePortal();c.location.pathname='/clinic/messages';finish(snapshot);await refresh;assert.equal(c.view.at(-1).page,'messages');
});

test('returning to a tab refreshes a list but leaves an open editor intact, including during a pending request',async()=>{
 const c=cabinet();
 c.document.visibilityState='visible';
 c.portalToken=()=> 'session';
 c.refreshClinicPricing=async()=>{};
 let editing=true;
 c.hasCabinetEditor=()=>editing;
 const snapshot=await c.loadPortal();
 let calls=0,finish;
 c.loadPortal=()=>{calls++;return new Promise(resolve=>finish=resolve)};
 await c.loadPortalView(true);
 assert.equal(calls,0);
 editing=false;
 const pending=c.loadPortalView(true);
 editing=true;
 finish(snapshot);await pending;
 assert.equal(c.view.length,0);
 editing=false;
 const idle=c.loadPortalView(true);
 finish(snapshot);await idle;
 assert.equal(c.view.length,1);
});
