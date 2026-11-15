import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('home preview ignores full-list filters while preserving sorting and filter state',()=>{
 const orders=[{id:'first',status:'Новый',patient:'Первый',sum:'100 ₽'},{id:'second',status:'Готово',patient:'Второй',sum:'200 ₽'}],state={filter:'Новые',query:'нет совпадений',sortKey:'sum',sortDirection:'desc'},before=structuredClone(state),context={state,currentOrders:()=>orders.map(o=>({...o}))};vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function filteredOrders('),source.indexOf('function clinicOrderFilter(){')),context);
 assert.equal(context.filteredOrders().length,0);assert.deepEqual(Array.from(context.filteredOrders({applyFilters:false}),o=>o.id),['second','first']);assert.deepEqual(state,before);
 state.query='';assert.deepEqual(Array.from(context.filteredOrders(),o=>o.id),['first']);
});
test('home has the preview and all-orders link without status controls; full orders retains filters',()=>{
 let html='',calls=[];const context={state:{filter:'Все',query:'',dueDateFilter:''},currentOrders:()=>[],filteredOrders:options=>{calls.push(options);return []},shell:value=>html=value,escapeHtml:String,clinicRecord:()=>({name:'Тест'}),title:()=>'',button:()=>'',icon:()=>'',assets:'/assets/',deadlineCalendar:()=>'',recentMessagesCard:()=>'',orderTable:()=>'<table data-preview></table>',clinicMobileUI:{controlsMarkup:()=>{throw Error('Home should not render filter controls')}},orderTabs:()=>[['Все',0,'Все']],clinicOrderFilter:()=>'<button data-full-filter>Фильтр</button>'};vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function dashboard(){'),source.indexOf('function clinicOrderMonthKey(')),context);context.dashboard();assert.match(html,/data-page="orders"/);assert.match(html,/data-preview/);assert.doesNotMatch(html,/clinic-dashboard-status-tabs|data-action="filter"/);assert.equal(calls[0].applyFilters,false);
 context.clinicMobileUI.controlsMarkup=()=>'<button data-mobile-filter>Фильтр</button>';vm.runInContext(source.slice(source.indexOf('function ordersPage(){'),source.indexOf('function toothChart(')),context);context.ordersPage();assert.match(html,/data-action="filter"/);assert.match(html,/data-mobile-filter/);assert.match(html,/data-full-filter/);
});
