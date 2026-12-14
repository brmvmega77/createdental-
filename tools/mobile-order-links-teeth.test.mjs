import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {orderMessageReference} from '../public/assets/chat-ui.js';
import {resolveOrderId} from '../order-list-utils.js';
import {pathFor} from '../routes.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('clinic message reference is a native parent-order link; reply and chief actions stay separate',()=>{
 const message={orderId:'CD-EXAMPLE_W1',orderParentId:'CD-EXAMPLE',orderLabel:'EXAMPLE_1'};
 const clinic=orderMessageReference(message);assert.match(clinic,/<a href="\/clinic\/orders\/EXAMPLE" data-order="CD-EXAMPLE"/);assert.match(clinic,/data-action="chat-order-reply"/);assert.match(clinic,/<\/a><button/);
 const chief=orderMessageReference(message,true);assert.match(chief,/<button type="button" data-tech-order-parent=/);assert.doesNotMatch(chief,/<a /);assert.match(chief,/data-tech-reply-order=/);
 assert.equal(orderMessageReference({}), '');assert.doesNotMatch(orderMessageReference({orderId:'<bad>',orderLabel:'<img>'}),/<img>/);
});
test('mobile message navigation resolves legacy IDs and does not silently leave the chat for unavailable orders',()=>{
 let handler,rendered=0,scrolls=0,notice='',path='';const orders=[{id:'EXAMPLE'},{id:'CD-SECOND'}];class Element{closest(){return this.link}}
 const context={document:{addEventListener:(_,fn)=>handler=fn},Element,portalUser:{role:'clinic'},state:{page:'messages'},currentOrders:()=>orders,resolveOrderId,pathFor,navigate:value=>path=value,notify:value=>notice=value,render:()=>rendered++,window:{scrollTo:()=>scrolls++}};vm.createContext(context);
 const a=source.indexOf("document.addEventListener('click',event=>{\n  const target=event.target instanceof Element?event.target.closest('.clinic-message-order a[data-order]')");vm.runInContext(source.slice(a,source.indexOf('},true);',a)+9),context);
 const target=new Element();target.link={dataset:{order:'CD-EXAMPLE'}};let prevented=0,stopped=0;const event={target,button:0,preventDefault:()=>prevented++,stopImmediatePropagation:()=>stopped++};handler(event);assert.equal(context.state.orderId,'EXAMPLE');assert.equal(path,'/clinic/orders/EXAMPLE');assert.equal(context.state.detailTab,'Обзор');assert.equal(rendered,1);assert.equal(scrolls,1);assert.equal(prevented,1);assert.equal(stopped,1);
 target.link.dataset.order='MISSING';context.state.page='messages';handler(event);assert.equal(context.state.page,'messages');assert.match(notice,/недоступен/);assert.equal(rendered,1);
 handler({...event,ctrlKey:true});assert.equal(prevented,2);assert.equal(rendered,1);
 assert.equal(resolveOrderId('SECOND',orders),'CD-SECOND');assert.equal(resolveOrderId('CD-EXAMPLE',orders),'EXAMPLE');assert.equal(resolveOrderId('CD-EXAMPLE_W2',[{id:'EXAMPLE_2'}]),'EXAMPLE_2');
 assert.equal(resolveOrderId('EXAMPLE',[{id:'CD-EXAMPLE'},{id:'EXAMPLE'}]),'EXAMPLE');
});
function chartContext(){
 const c=vm.createContext({assets:'/assets/',state:{selectedTeeth:[]}});
 const jaws=source.slice(source.indexOf('const upperTeeth='),source.indexOf(';',source.indexOf('const lowerTeeth='))+1);
 vm.runInContext(jaws+'\n'+source.slice(source.indexOf('function toothChart('),source.indexOf('function stepper()')),c);
 return c;
}
test('service tooth charts have independent native SVG highlights for exactly their selected teeth',()=>{
 const c=chartContext();
 const one=c.toothChart(false,[11,12]),two=c.toothChart(false,[21,22,23],[[21,22,23]]),upper=[11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28];
 assert.equal((one.match(/class="tooth-mobile-highlight"/g)||[]).length,2);assert.equal((two.match(/class="tooth-mobile-highlight"/g)||[]).length,3);assert.match(two,/tooth-bridge-line/);
 const ids=html=>[...html.matchAll(/<mask id="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids(one).some(id=>ids(two).includes(id)),false);for(const id of ids(one))assert.match(one,new RegExp('mask="url\\(#'+id+'\\)"'));
 assert.equal((c.toothChart(false,upper).match(/class="tooth-mobile-highlight"/g)||[]).length,16);assert.doesNotMatch(c.toothChart(false,[]),/class="tooth-mobile-highlight"/);assert.doesNotMatch(c.toothChart(true,[11]),/class="tooth-mobile-highlight"/);
});

test('SVG bridges follow each dental arch even for numerically sorted saved teeth',()=>{
 const chart=chartContext();
 const upper=[11,12,13,14,15,16,21,22,23,24,25];
 function drawnPaths(ranges,interactive=false){
  const svg=chart.toothChart(interactive,ranges.flat(),ranges);
  const numbers=new Map([...svg.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>(\d+)<\/text>/g)]
   .map(([,x,y,number])=>[x+','+y,Number(number)]));
  return [...svg.matchAll(/<polyline class="tooth-bridge-line" points="([^"]+)"/g)]
   .map(([,points])=>points.split(' ').map(point=>numbers.get(point)));
 }
 assert.deepEqual(drawnPaths([upper]),[[16,15,14,13,12,11,21,22,23,24,25]]);
 assert.deepEqual(drawnPaths([['32',31,41,42],[28,27]],true),[[42,41,31,32],[27,28]]);
 assert.deepEqual(drawnPaths([[11,21,31,41]]),[[11,21],[41,31]]);
});
