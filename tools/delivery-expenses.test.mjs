import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyOwnerChange,createOwnerStore} from '../owner-store.js';
import {deliveryTrips,deliveryRates,missingDeliveryExpenses} from '../delivery-expenses.js';
import {buildAccountingReport} from '../finance-accounting.js';

const stage=(orderId,to,at)=>({action:'stage_changed',orderId,to,at});
const analog={id:'A',productionType:'analog'},digital={id:'D',productionType:'digital'};
const snapshot={
  orders:[analog,digital,{id:'W1',parentOrderId:'A'},{id:'W2',parentOrderId:'A'}],
  orderHistory:[
    stage('W2','Подготовка','2026-12-02T00:00Z'),stage('W1','Подготовка','2026-11-30T21:00Z'),
    stage('D','Подготовка','2026-12-01T10:00Z'),stage('W1','В доставке','2026-12-01T11:00Z'),
    stage('A','В доставке','2026-12-02T08:00Z'),stage('A','В доставке','2026-12-03T08:00Z'),
    stage('D','В доставке','2026-12-02T21:10Z')
  ]
};
const asOf='2026-12-15T10:00:00Z';
const empty={version:0,expenses:[],audit:[]};
test('Delivery is charged once per clinic order and direction on the Moscow day',()=>{
  const trips=deliveryTrips(snapshot);
  const rows=missingDeliveryExpenses(empty,trips,asOf);
  assert.deepEqual(rows.map(r=>[r.autoDelivery.orderId,r.autoDelivery.leg,r.date,r.amount]),[
    ['A','lab','2026-12-01',700],['A','door','2026-12-02',700],['D','door','2026-12-03',700]
  ]);
  assert.ok(rows.every(row=>row.category==='Доставка'));
  assert.equal(missingDeliveryExpenses({expenses:rows},trips,asOf).length,0);
  const orders=new Map([analog,digital].map(row=>[row.id,{...row,price:5000,labor:0,acceptedOn:'2026-12-05'}]));
  const {pnl}=buildAccountingReport({...empty,expenses:rows},orders,{from:'2026-12-01',to:'2026-12-15'});
  assert.equal(pnl.costs.delivery,2100);
  assert.equal(pnl.overhead,0);
  for(const type of ['edit-expense','delete-expense','classify-expense']){
    assert.throws(()=>applyOwnerChange({...empty,expenses:rows},{version:0,type,id:rows[0].id,date:'2026-12-01',amount:700},'test',new Set(),new Date(asOf)),/доставк/i);
  }
});
test('November trips stay excluded even after a repeat and group dispatch can supply the date',()=>{
  const trips=deliveryTrips({...snapshot,orderHistory:[
    stage('A','Подготовка','2026-11-30T20:59:59Z'),stage('W1','Подготовка','2026-12-01T08:00Z'),
    stage('D','В доставке','2026-11-29T12:00Z'),stage('D','В доставке','2026-12-03T10:00Z')
  ],orderOverrides:{A:{groupDeliveryAt:'2026-12-04T12:00Z'}}});
  assert.deepEqual(trips,[{orderId:'A',leg:'door',time:Date.parse('2026-12-04T12:00Z')}]);
});
test('Rate history protects both existing and late-imported expenses',()=>{
  const body={type:'delivery-rates',version:0,lab:650,door:820.25};
  const {next}=applyOwnerChange(empty,body,'chief',new Set(),new Date('2026-12-02T09:00Z'));
  assert.equal(deliveryRates(next).lab,650);
  assert.deepEqual(missingDeliveryExpenses(next,deliveryTrips(snapshot),asOf).map(r=>r.amount),[700,700,820.25]);
  for(const lab of [-10,1.333,null,'700',Infinity])assert.throws(()=>applyOwnerChange(empty,{...body,lab},'chief'),/ставки/);
  assert.throws(()=>applyOwnerChange(next,body,'chief'),{status:409});
});
test('Simultaneous sync and restart preserve manual expenses and a single revision',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'dental-delivery-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'test.json'),store=createOwnerStore({file});
  await store.change({type:'expense',version:0,date:'2026-12-01',category:'Прочее',note:'test',amount:10},'chief');
  const trips=deliveryTrips(snapshot);
  await Promise.all([store.syncDeliveries(trips),store.syncDeliveries(trips)]);
  const restored=createOwnerStore({file});
  await restored.syncDeliveries(trips);
  const ledger=await restored.read();
  assert.equal(ledger.version,2);
  assert.equal(ledger.expenses.length,4);
  assert.equal(ledger.expenses[0].amount,10);
});
