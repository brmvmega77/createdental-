import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const action=source.slice(source.indexOf('async function createOrder(){'),source.indexOf('function repeatOrder(',source.indexOf('async function createOrder(){')));
const loading=source.slice(source.indexOf('function showOrderCreationLoading(){'),source.indexOf('async function createOrder(){'));
function harness(options={}){
 const events=[],orders=[],context={orderCreationInFlight:false,state:{form:{doctorId:'doctor'},cart:[],page:'new'},orders,activeClinicDoctors:()=>options.doctors||[],showOrderCreationLoading:()=>{events.push('show');return ()=>events.push('hide')},currentOrderDraft:()=>({}),orderFromDraft:options.orderFromDraft||(()=>({id:'TEST',pendingFiles:options.files||[]})),savePortal:options.savePortal|| (async()=>{}),uploadOrderFile:options.uploadOrderFile|| (async()=>{}),releaseUploadPreview:file=>events.push('release:'+file.name),resetOrderDraft:()=>events.push('reset'),navigate:path=>events.push('navigate:'+path),pathFor:()=>'/clinic/orders/TEST',notify:text=>events.push(text),render:()=>events.push('render')};
 vm.createContext(context);vm.runInContext(action,context);return {context,events,orders};
}
test('creation displays loading immediately, blocks a duplicate submit and clears loading after saving',async()=>{
 let resolve,calls=0;const pending=new Promise(done=>resolve=done),{context,events,orders}=harness({savePortal:()=>{calls++;return pending}});
 const first=context.createOrder();assert.equal(context.orderCreationInFlight,true);assert.deepEqual(events,['show']);
 await context.createOrder();assert.equal(calls,1);resolve();await first;
 assert.equal(context.orderCreationInFlight,false);assert.equal(events.at(-1),'hide');assert.equal(orders.length,1);assert.equal(context.state.page,'detail');
});
test('loading stays visible until attached files finish and is removed even when an upload fails',async()=>{
 let resolve;const pending=new Promise(done=>resolve=done),{context,events}=harness({files:[{name:'model.stl'}],uploadOrderFile:()=>pending});
 const creating=context.createOrder();await Promise.resolve();assert.equal(context.orderCreationInFlight,true);assert(!events.includes('hide'));
 resolve();await creating;assert(events.includes('release:model.stl'));assert.equal(events.at(-1),'hide');
 const failed=harness({files:[{name:'failed.stl'}],uploadOrderFile:async()=>{throw Error('network')}});await failed.context.createOrder();assert.equal(failed.events.at(-1),'hide');assert(failed.events.some(event=>event.includes('не загружены файлы')));
});
test('save and draft conversion failures remove loading, preserve the form and allow another submission',async()=>{
 for(const failure of [{savePortal:async()=>{throw Error('network')}},{orderFromDraft:()=>{throw Error('draft')}}]){
  const {context,events,orders}=harness(failure);await context.createOrder();assert.equal(context.orderCreationInFlight,false);assert.equal(events.at(-1),'hide');assert(!events.includes('reset'));assert.equal(context.state.form.doctorId,'doctor');assert.equal(orders.length,0);
  await context.createOrder();assert.equal(events.filter(event=>event==='show').length,2);
 }
 const invalid=harness({doctors:[{id:'other'}]});await invalid.context.createOrder();assert(!invalid.events.includes('show'));assert.equal(invalid.context.orderCreationInFlight,false);
});
test('loading overlay locks the page, announces its status and restores focus and previous accessibility state',()=>{
 for(const wasInert of [false,true]){
  const attrs=new Map(wasInert?[['aria-busy','false']]:[]),style={overflow:'auto'};let focused=0,removed=false,appended;
  const previous={isConnected:true,focus:()=>focused++},app={inert:wasInert,getAttribute:name=>attrs.get(name)??null,setAttribute:(name,value)=>attrs.set(name,value),removeAttribute:name=>attrs.delete(name)};
  const overlay={querySelector:()=>({focus:()=>{}}),remove:()=>removed=true};
  const document={activeElement:previous,querySelector:()=>app,createElement:()=>overlay,body:{style,append:element=>appended=element}};
  const context={document};vm.createContext(context);vm.runInContext(loading,context);const dismiss=context.showOrderCreationLoading();
  assert.equal(appended,overlay);assert.match(overlay.innerHTML,/role="status"/);assert.match(overlay.innerHTML,/Создаём заказ/);assert.equal(app.inert,true);assert.equal(attrs.get('aria-busy'),'true');assert.equal(style.overflow,'hidden');
  dismiss();assert(removed);assert.equal(app.inert,wasInert);assert.equal(attrs.get('aria-busy'),wasInert?'false':undefined);assert.equal(style.overflow,'auto');assert.equal(focused,1);
 }
});
