import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {clinicStatusPhase,clinicStatusTabs} from '../production-stages.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('home preview ignores full-list filters while preserving sorting and filter state',()=>{
 const orders=[{id:'first',status:'Новый',patient:'Первый',sum:'100 ₽'},{id:'second',status:'Готово',patient:'Второй',sum:'200 ₽'}],state={filter:'Новые',query:'нет совпадений',sortKey:'sum',sortDirection:'desc'},before=structuredClone(state),context={state,clinicStatusPhase,currentOrders:()=>orders.map(o=>({...o}))};vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function clinicMatchesQuickStatus('),source.indexOf('function clinicMobileSnapshot(')),context);vm.runInContext(source.slice(source.indexOf('function filteredOrders('),source.indexOf('function clinicOrderFilter(){')),context);
 assert.equal(context.filteredOrders().length,0);assert.deepEqual(Array.from(context.filteredOrders({applyFilters:false}),o=>o.id),['second','first']);assert.deepEqual(state,before);
 state.query='';assert.deepEqual(Array.from(context.filteredOrders(),o=>o.id),['first']);
});
test('home has the preview and all-orders link without status controls; full orders retains filters',()=>{
 let html='',calls=[];const context={clinicStatusTabs,state:{filter:'Все',query:'',dueDateFilter:''},currentOrders:()=>[],filteredOrders:options=>{calls.push(options);return []},shell:value=>html=value,escapeHtml:String,clinicRecord:()=>({name:'Тест'}),title:()=>'',button:()=>'',icon:()=>'',assets:'/assets/',deadlineCalendar:()=>'',recentMessagesCard:()=>'',orderTable:()=>'<table data-preview></table>',clinicMobileUI:{controlsMarkup:()=>{throw Error('Home should not render filter controls')}},orderTabs:()=>[['Все',0,'Все']],clinicOrderFilter:()=>'<button data-full-filter>Фильтр</button>'};vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function dashboard(){'),source.indexOf('function clinicOrderMonthKey(')),context);context.dashboard();assert.match(html,/data-page="orders"/);assert.match(html,/data-preview/);assert.doesNotMatch(html,/clinic-dashboard-status-tabs|data-action="filter"/);assert.equal(calls[0].applyFilters,false);
 context.clinicMobileUI.controlsMarkup=()=>'<button data-mobile-filter>Фильтр</button>';vm.runInContext(source.slice(source.indexOf('function ordersPage(){'),source.indexOf('function toothChart(')),context);context.ordersPage();assert.match(html,/data-action="filter"/);assert.match(html,/data-mobile-filter/);assert.match(html,/data-full-filter/);
});

test('clinic tabs, dashboard and detail filters classify the order once by its real stage', async()=>{
 const {clinicOrderStatus,productionStages}=await import('../production-stages.js');
 const rows=[
   ...Array(5).fill('Моделирование'), 'Изготовление','Изготовление','Изготовление','Согласование CAD'
 ].map((stage,index)=>({id:String(index),clinicId:'own',status:'Новый',stage,...(index===5?{labWorkIds:['w1','w2']}: {})}));
 const state={filter:'В работе'},ctx={orders:rows,portalUser:{subjectId:'own'},localStorage:{getItem:()=>null},clinicOrderStatus,clinicStatusTabs,clinicStatusPhase,state,displayClientStatus:s=>s};
 vm.createContext(ctx);
 const between=(from,to)=>vm.runInContext(source.slice(source.indexOf(from),source.indexOf(to)),ctx);
 between('function currentOrders(){','function clinicVisibleProductionStages(');
 between('function orderTabs(){','function dashboard(){');
 between('function clinicMatchesQuickStatus(','function clinicMobileSnapshot(');
 between('function filteredOrders(','function clinicOrderFilter(){');
 assert.equal(ctx.filteredOrders().length,8);
 assert.equal(ctx.orderTabs().find(row=>row[2]==='В работе')[1],8);
 assert.equal(ctx.currentOrders().filter(o=>o.status==='Моделирование').length,5);
 state.orderStatusFilter='Моделирование';assert.equal(ctx.filteredOrders().length,5);
 state.orderStatusFilter='';
 for(const [,count,key] of ctx.orderTabs()){state.filter=key;assert.equal(ctx.filteredOrders().length,count,key)}
 for(const {matches} of productionStages)for(const stage of matches){
   const status=clinicOrderStatus({status:'Новый'},{stage});
   assert.ok(clinicStatusPhase(status),stage);
 }
 for(const [stage,key] of Object.entries({'Черновик из Telegram':'Новые','Препрод':'В работе','Техник первой категории':'В работе','Контроль качества':'В работе','Согласование CAD':'На согласовании','Работа принята':'Приняты','Готово к выдаче':'Приняты','В доставке':'В пути к вам','На доработке':'На доработке','Принято доктором':'Принято','Отменён':'Отменён'})){
   assert.equal(clinicStatusPhase(clinicOrderStatus({stage:'Новый'},{stage})),key);
 }
 assert.equal(clinicOrderStatus({status:'Отменён'},{stage:'Подготовка'}),'Отменён');
});
