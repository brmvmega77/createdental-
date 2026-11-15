import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {workCatalog} from '../work-catalog.js';
import {orderWorkTypes,orderWorkLabel,displayOrderId} from '../order-list-utils.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),helpers=source.slice(source.indexOf('const clinicServiceNames='),source.indexOf('function orderDate(order)'));
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function harness(){const context={workCatalog,orderWorkTypes,orderWorkLabel,displayOrderId,escapeHtml,state:{sortKey:'',sortDirection:'asc'},clinicIntlLocale:()=> 'ru-RU',orderDateLabel:value=>value||'Без фиксированного срока',displayClientStatus:value=>value,badge:value=>`<span class="badge">${value}</span>`};vm.createContext(context);vm.runInContext(helpers,context);return context;}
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
