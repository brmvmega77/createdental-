import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {urgencyPercent,urgencyAmount} from '../urgent-work.js';
import {isoDateLocal,rubles,workCatalog,camMethodLabel,restorationMaterialLabel} from '../work-catalog.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
class FixedDate extends Date{constructor(...args){super(...(args.length?args:['2026-11-16T12:00:00']))}}
function calendar(){
 const state={form:{},datePickerOpen:true,datePickerField:'due',datePickerMonth:'2026-11'},context={state,Date:FixedDate,dateValueParts:value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?new Date(value+'T12:00:00'):null,isoDateLocal,currentEarliestDueIso:()=> '2026-12-31',clinicIntlLocale:()=> 'ru-RU',isWorkingDay:date=>![0,6].includes(date.getDay()),displayIsoDate:value=>value,icon:()=>'',currentUrgencyPercent:()=>30,render:()=>{},document:{addEventListener(){}}};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf("function datePickerControl(field='due'){"),source.indexOf('function positionDatePicker(){')),context);return context;
}
test('urgent calendar enables today and future weekends but disables past dates, months and years',()=>{
 const context=calendar(),normal=context.datePickerControl('due');assert.match(normal,/disabled title="Недоступно для выбранной услуги"/);
 context.state.datePickerField='urgentDue';const urgent=context.datePickerControl('urgentDue');assert.equal((urgent.match(/data-action="date-select"/g)||[]).length,15);assert.equal((urgent.match(/disabled title="Дата не может быть в прошлом"/g)||[]).length,15);
 assert.match(urgent,/data-action="date-select" data-value="2026-11-16"/);assert.match(urgent,/data-action="date-select" data-value="2026-11-22"/);assert.match(urgent,/data-action="date-nav" data-value="-1"[^>]*disabled/);
 context.state.datePickerMonth='2000-01';assert.match(context.datePickerControl('urgentDue'),/Ноябрь/);
 context.state.datePickerYearOpen=true;assert.match(context.datePickerControl('urgentDue'),/data-action="date-year-select" data-value="2025"[^>]*disabled/);
 context.state.datePickerYearOpen=false;context.state.form.urgent=true;context.state.datePickerField='due';assert.equal((context.datePickerControl('due').match(/data-action="date-select"/g)||[]).length,15);
 context.state.datePickerField='birth';context.state.form.birth='2000-01-02';const birth=context.datePickerControl('birth');assert.match(birth,/data-action="date-select" data-value="2000-01-01"/);
});
test('ordinary delivery can fall on either weekend day after the earliest production date',()=>{
 const context=calendar();
 context.currentEarliestDueIso=()=> '2026-11-20';
 const available=date=>context.datePickerControl('due').includes('data-action="date-select" data-value="'+date+'"');
 for(const day of ['20','21','22'])assert.equal(available('2026-11-'+day),true);
 context.currentEarliestDueIso=()=> '2026-11-23';
 for(const day of ['21','22'])assert.equal(available('2026-11-'+day),false);
 assert.equal(available('2026-11-23'),true);
});
test('urgent modal applies only a selected date; cancel preserves the order and removal returns to a normal date flow',()=>{
 const context=calendar(),handlers={};context.document.addEventListener=(type,handler)=>handlers[type]=handler;
 const start=source.indexOf('function urgentWorkDialog(){'),end=source.indexOf('function confirmStep(){');vm.runInContext(source.slice(start,end),context);
 const click=action=>handlers.click({preventDefault(){},stopImmediatePropagation(){},target:{closest:()=>({dataset:{action}})}});
 context.state.form.due='2026-12-31';click('urgent-open');assert.equal(context.state.urgentDialog,true);assert.match(context.urgentWorkDialog(),/\+30%/);
 context.state.form.urgentDue='2000-01-02';click('urgent-cancel');assert.equal(context.state.form.due,'2026-12-31');assert.equal(context.state.form.urgent,undefined);
 click('urgent-open');context.state.form.urgentDue='2000-01-02';click('urgent-apply');assert.equal(context.state.urgentDialog,true);assert.equal(context.state.form.due,'2026-12-31');context.state.form.urgentDue='2026-11-22';click('urgent-apply');assert.equal(context.state.form.due,'2026-11-22');assert.equal(context.state.form.urgent,true);assert.equal(context.state.urgentDialog,false);
 click('urgent-open');click('urgent-remove');assert.equal(context.state.form.urgent,false);assert.equal(context.state.form.due,'');
});
test('checkout displays the same urgency percentage and amount as shared pricing, including clinic overrides',()=>{
 const context={state:{form:{urgent:true}},portalUser:{subjectId:'clinic'},deliverySettings:{urgency:{defaultPercent:30,clinics:{}}},urgencyPercent,urgencyAmount,rubles,serviceSubtotalEstimate:()=>10000,orderDeliveryFee:()=>0,deliveryFeeForSubtotal:()=>0};vm.createContext(context);
 const declarations=source.split('\n').filter(line=>['const currentUrgencyPercent=','const currentUrgencyAmount=','const urgencySummaryMarkup=','const totalOrderEstimate ='].some(prefix=>line.startsWith(prefix))).join('\n');vm.runInContext(declarations+'\nfunction total(){return totalOrderEstimate()}function summary(){return urgencySummaryMarkup()}',context);
 assert.equal(context.total(),13000);assert.match(context.summary(),/\+30%/);assert.match(context.summary(),/3.?000/);
 context.deliverySettings.urgency.clinics.clinic=20;assert.equal(context.total(),12000);context.state.form.urgent=false;assert.equal(context.total(),10000);assert.equal(context.summary(),'');
});
test('worker service cards retain tooth and service data without rendering any order amount',()=>{
 const worker=fs.readFileSync(new URL('../worker.js',import.meta.url),'utf8'),context={restorationMaterialLabel,isCadOperator:()=>false,safe:String,priceUnitsForSelection:(_work,teeth)=>teeth.length,toothChart:()=>'<svg></svg>'};vm.createContext(context);vm.runInContext(worker.slice(worker.indexOf('  function orderServiceCards('),worker.indexOf('  function detailPage(){')),context);
 const html=context.orderServiceCards({variants:[{work:workCatalog[0].name,workOption:workCatalog[0].options[0].name,selectedTeeth:[11,12],restorationMaterialsByTooth:{11:'Дисиликат лития',12:'Диоксид циркония (ZrO2)'},unitPrice:12345,amount:12345}]});assert.match(html,/Зубы/);assert.ok(html.includes('Дисиликат лития (11) · Диоксид циркония (ZrO2) (12)'));assert.match(html,/Количество/);assert.doesNotMatch(html,/Сумма|12.?345|₽/);
 assert.ok(worker.includes('<span>Цвет / оттенок</span><strong>${safe(order.shade'));
});
