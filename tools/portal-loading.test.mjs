import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const client=fs.readFileSync(new URL('../portal-client.js',import.meta.url),'utf8');
function harness(fetch){
 const timeouts=[],storage=new Map([['create-dental-portal-token','fixture-token']]),context={fetch,AbortController,localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem:()=>''},setTimeout:(fn,ms)=>{timeouts.push(ms);return setTimeout(fn,ms===15000?5:0)},clearTimeout};
 vm.createContext(context);vm.runInContext(client.slice(0,client.indexOf('export const loadPortal=')).replaceAll('export function ','function '),context);return {request:context.request,timeouts};
}
const ok=()=>({ok:true,status:200,json:async()=>({ok:true,collectionVersions:{orders:1}})});
const stuck=signal=>new Promise((_,reject)=>{if(signal.aborted)reject(Error('aborted'));else signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true})});
test('stalled GET headers time out and retry once, then return the recovered response',async()=>{
 let calls=0;const h=harness(async(_,options)=>++calls===1?stuck(options.signal):ok());const result=await h.request('/api/portal?view=compact');assert.equal(result.ok,true);assert.equal(calls,2);assert.equal(h.timeouts.filter(ms=>ms===15000).length,2);
});
test('a stalled JSON body also times out and reports a readable error after two attempts',async()=>{
 let calls=0;const h=harness(async(_,options)=>{calls++;return {ok:true,status:200,json:()=>stuck(options.signal)}});await assert.rejects(h.request('/api/portal'),/Сервер не ответил вовремя/);assert.equal(calls,2);
});
test('authentication failures and writes are never retried; caller cancellation is respected',async()=>{
 let calls=0;const unauthorized=harness(async()=>{calls++;return {ok:false,status:401,json:async()=>({error:'Войдите в кабинет'})}});await assert.rejects(unauthorized.request('/api/portal'),error=>error.status===401);assert.equal(calls,1);
 calls=0;const mutation=harness(async()=>{calls++;throw Error('connection lost')});await assert.rejects(mutation.request('/api/portal/orders',{method:'PUT'}),/connection lost/);assert.equal(calls,1);assert.equal(mutation.timeouts.includes(15000),false);
 calls=0;const controller=new AbortController();controller.abort();const cancelled=harness(async(_,options)=>{calls++;return stuck(options.signal)});await assert.rejects(cancelled.request('/api/portal',{signal:controller.signal}),/aborted/);assert.equal(calls,1);
});
test('startup failure shows a retry action instead of another endless loading notice',()=>{
 const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),app={innerHTML:''},context={portalReady:false,portalError:'Ответ <прерван>',portalToken:()=> 'fixture-token',$:()=>app,escapeHtml:value=>value.replaceAll('<','&lt;').replaceAll('>','&gt;')};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function render(){'),source.indexOf('function syncRoute(){')),context);context.render();assert.match(app.innerHTML,/data-startup-retry/);assert.match(app.innerHTML,/Ответ &lt;прерван&gt;/);assert.doesNotMatch(app.innerHTML,/Загрузка кабинета\.\.\./);
 context.portalError='';context.render();assert.match(app.innerHTML,/Загрузка кабинета/);
 let retry;context.document={addEventListener:(_,fn)=>retry=fn};let reloads=0;context.location={reload:()=>reloads++};vm.runInContext(source.split('\n').find(line=>line.startsWith("document.addEventListener('click',event=>{if(event.target.closest('[data-startup-retry]'))")),context);retry({target:{closest:()=>true}});assert.equal(reloads,1);
});
