import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {workCatalog} from '../work-catalog.js';
import {orderDeadline,orderWorkTypes,orderWorkLabel,displayOrderId} from '../order-list-utils.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),helpers=source.slice(source.indexOf('const clinicServiceNames='),source.indexOf('function orderDate(order)'));
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function harness(){const context={workCatalog,orderDeadline,orderWorkTypes,orderWorkLabel,displayOrderId,escapeHtml,state:{sortKey:'',sortDirection:'asc'},clinicIntlLocale:()=> 'ru-RU',orderDateLabel:value=>value||'Без фиксированного срока',displayClientStatus:value=>value,badge:value=>`<span class="badge">${value}</span>`};vm.createContext(context);vm.runInContext(helpers,context);return context;}
const lines=()=>Array.from({length:6},(_,i)=>({work:['Планирование и диагностика','Реставрации','Протетика','Протетика','Протетика','Дополнительные работы'][i],workOption:'Услуга '+i,serviceId:'service-'+i,selectedTeeth:[11,12],units:2}));
test('multi-service list labels show the service count rather than catalogue categories or item quantities',()=>{
 const h=harness(),variants=lines();assert.equal(h.clinicOrderWorkLabel({variants}),'Несколько услуг (6)');assert.equal(h.clinicOrderWorkLabel({variants:variants.slice(0,3)}),'Несколько услуг (3)');
 assert.equal(h.clinicOrderWorkLabel({variants:[{work:'Реставрации',workOption:'Композитная коронка CAD/CAM',selectedTeeth:[11,12,13],units:3}]}),'Реставрации');
 assert.equal(h.clinicOrderServiceCount({variants:[variants[0],{...variants[0],selectedTeeth:[21]}]}),1);
 assert.equal(h.clinicOrderWorkLabel({labWorkIds:['a','b','c','d','e','f'],work:'Несколько услуг'}),'Несколько услуг (6)');
 assert.equal(h.clinicOrderWorkLabel({work:'Несколько услуг (4)'}),'Несколько услуг (4)');
 assert.equal(h.clinicOrderWorkLabel({work:'Несколько услуг'}),'Несколько услуг');
 vm.runInContext("clinicServiceNames.add('Коронка, винир на рефракторе')",h);assert.equal(h.clinicOrderServiceCount({work:'Реставрации',material:'Коронка, винир на рефракторе'}),1);
});
test('table preserves complete IDs, amounts, status labels and order navigation without mutating service data',()=>{
 const h=harness(),order={id:'CD-MWGTKP1F-CBD5',patient:'Пациент <Тест>',variants:lines(),sum:'135 500 ₽',status:'В работе',createdAt:'2026-11-14T00:00:00Z',date:'30.11.2026'},before=structuredClone(order),html=h.orderTable([order]);
 assert.match(html,/class="orders-table clinic-order-list-table"/);assert.match(html,/data-order="CD-MWGTKP1F-CBD5" tabindex="0"/);assert.match(html,/<strong>MWGTKP1F-CBD5<\/strong>/);assert.match(html,/135 500 ₽/);assert.match(html,/Пациент &lt;Тест&gt;/);assert.match(html,/Несколько услуг \(6\)/);assert.match(html,/<span class="badge">В работе<\/span>/);assert.equal((html.match(/data-order-sort=/g)||[]).length,5);assert.deepEqual(order,before);
});
test('home preview has five columns with a service count under the patient; the full list keeps seven',()=>{
 const h=harness(),order={id:'CD-MWGTKP1F-CBD5',patient:'Пациент <Тест>',variants:lines(),sum:'135 500 ₽',status:'В работе',createdAt:'2026-11-14T00:00:00Z',date:'30.11.2026'},before=structuredClone(order);
 const compact=h.orderTable([order],{compact:true});assert.match(compact,/orders-table clinic-dashboard-order-table/);assert.equal((compact.match(/<th(?: |>)/g)||[]).length,5);assert.doesNotMatch(compact,/Тип работы|Создан|14\.11\.2026/);assert.match(compact,/<span>Пациент &lt;Тест&gt;<\/span><small>6 услуг<\/small>/);assert.match(compact,/data-order="CD-MWGTKP1F-CBD5"/);assert.match(compact,/135 500 ₽/);assert.match(h.orderTable([],{compact:true}),/colspan="5"/);
 for(const [count,label] of [[1,'1 услуга'],[2,'2 услуги'],[5,'5 услуг'],[11,'11 услуг'],[21,'21 услуга']])assert.equal(h.clinicOrderServiceSummary({labWorkIds:Array.from({length:count},(_,i)=>String(i))}),label);
 const full=h.orderTable([order]);assert.equal((full.match(/<th(?: |>)/g)||[]).length,7);assert.match(full,/Тип работы/);assert.match(full,/Создан/);assert.doesNotMatch(full,/clinic-dashboard-patient/);assert.deepEqual(order,before);
 // Exercise the actual delegated sort handler: the compact preview survives a redraw.
 let handler;const table={outerHTML:''};Object.assign(h,{document:{addEventListener:(_,fn)=>handler=fn},$:()=>table,filteredOrders:()=>[order]});h.state.role='clinic';h.state.page='home';
 vm.runInContext(source.split('\n').find(line=>line.startsWith("document.addEventListener('click',event=>{const sort=")),h);
 handler({target:{closest:()=>({dataset:{orderSort:'sum'}})}});assert.match(table.outerHTML,/clinic-dashboard-order-table/);assert.equal((table.outerHTML.match(/<th(?: |>)/g)||[]).length,5);
 h.state.page='orders';handler({target:{closest:()=>({dataset:{orderSort:'date'}})}});assert.match(table.outerHTML,/clinic-order-list-table/);assert.equal((table.outerHTML.match(/<th(?: |>)/g)||[]).length,7);
});
