import test from 'node:test';
import assert from 'node:assert/strict';
import {urgencyPercent,urgencyAmount,withUrgencyPrice,validUrgencySettings,clinicDeliverySettings} from '../urgent-work.js';
import {priceNewClinicOrder} from '../promo-codes.js';
import {reviseOrderVariants} from '../order-revision.js';
import {orderDeadlineError,workCatalog,rubles} from '../work-catalog.js';
import {reconcileLabOrders} from '../lab-orders.js';
const category=workCatalog.find(c=>c.name==='Планирование и диагностика'),service=category.options[0],variant={work:category.name,workOption:service.name,selectedTeeth:[11],toothMode:'Одиночка',unitPrice:2000};
test('urgent pricing defaults to 30%, supports clinic overrides including zero, rounds once and never trusts supplied totals',()=>{
 const settings={freeThreshold:4000,fee:500,urgency:{defaultPercent:30,clinics:{a:15,b:0}}};
 assert.equal(urgencyPercent({},'a'),30);assert.equal(urgencyPercent(settings,'a'),15);assert.equal(urgencyPercent(settings,'b'),0);assert.equal(urgencyPercent(settings,'c'),30);assert.equal(urgencyAmount(1234.56,30),370.37);
 for(const [id,percent] of [['a',15],['b',0],['c',30]]){
  const order=priceNewClinicOrder({id:'NEW',clinicId:id,date:'02.01.2000',urgent:true,sum:'1 ₽',urgency:{percent:999,amount:0},variants:[variant]},{id},[],settings);
  const base=order.servicesTotal+order.deliveryFee;assert.equal(order.urgency.percent,percent);assert.equal(order.urgency.amount,urgencyAmount(base,percent));assert.equal(order.sum,withUrgencyPrice(order).sum);assert.equal(order.urgency.requestedDate,order.date);
 }
 assert.deepEqual(clinicDeliverySettings(settings,'a').urgency,{defaultPercent:15,clinics:{}});assert.ok(validUrgencySettings(settings.urgency));assert.equal(validUrgencySettings({defaultPercent:30,clinics:{a:-1}}),false);assert.equal(validUrgencySettings({defaultPercent:30,clinics:{a:'20'}}),false);
});
test('urgent calendar dates and chief overrides bypass production limits but never accept impossible dates',()=>{
 const order={work:category.name,material:service.name,createdAt:'2026-11-16T00:00:00Z'};
 assert.ok(orderDeadlineError(order,'02.01.2000'));assert.equal(orderDeadlineError({...order,urgent:true},'02.01.2000'),'');assert.equal(orderDeadlineError({...order,urgent:true},'02.01.2000',{notBefore:new Date('2026-11-16T12:00:00')}),'Срок заказа не может быть в прошлом');assert.equal(orderDeadlineError({...order,deadlineOverride:true},'02.01.2000'),'');assert.ok(orderDeadlineError({...order,urgent:true},'31.02.2026'));
});
test('service edits retain agreed urgency rate and recalculate its amount without double charging',()=>{
 const original=withUrgencyPrice({id:'U',clinicId:'a',date:'02.01.2000',urgent:true,variants:[variant],servicesTotal:2000,deliveryFee:500},{},true);
 const revised=reviseOrderVariants(original,[{...variant,selectedTeeth:[11,12]}],{deliverySettings:{freeThreshold:4000,fee:500,urgency:{defaultPercent:90,clinics:{}}}});
 assert.equal(revised.servicesTotal,4000);assert.equal(revised.deliveryFee,0);assert.equal(revised.urgency.percent,30);assert.equal(revised.urgency.amount,1200);assert.equal(revised.sum,rubles(5200));assert.equal(withUrgencyPrice({...original,...revised}).sum,rubles(5200));
});
test('group editing keeps urgency on the commercial total and propagates a chief unrestricted date to all works',()=>{
 const restoration=workCatalog.find(c=>c.name==='Реставрации').options[0];
 const parent=withUrgencyPrice({id:'GROUP-U',clinicId:'a',clinic:'A',patient:'Тест',work:'Несколько услуг',date:'30.11.2026',status:'Новый',urgent:true,servicesTotal:6000,deliveryFee:0,variants:[variant,{work:'Реставрации',workOption:restoration.name,selectedTeeth:[12],unitPrice:4000,toothMode:'Одиночка'}]},{},true);
 const before=reconcileLabOrders({orders:[parent],orderOverrides:{},orderHistory:[],employees:[]}),next=structuredClone(before),child=next.orders.find(o=>o.parentOrderId&&o.work===category.name);
 child.variants[0].selectedTeeth=[11,21];child.date='02.01.2000';child.deadlineOverride=true;
 const after=reconcileLabOrders(next,before,'orders'),group=after.orders.find(o=>o.id===parent.id);
 assert.equal(group.servicesTotal,8000);assert.equal(group.sum,rubles(10400));assert.equal(group.deadlineOverride,true);assert.ok(after.orders.filter(o=>o.parentOrderId).every(o=>o.date==='02.01.2000'&&o.deadlineOverride));
});
