import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateCompanyPulse} from './company-pulse.js';
import {isValidIsoDate} from './work-catalog.js';

test('Company Pulse preserves decimal payment amounts',()=>{
  const result=calculateCompanyPulse([
    {id:'PAY-1',stage:'В доставке',sum:'1 234,50 ₽',paidAmount:100,createdAt:'2026-10-20T00:00:00Z',date:'31.12.2026'}
  ],[],new Date('2026-10-23T12:00:00Z'));
  assert.equal(result.payments.totalAmount,1234.5);
  assert.equal(result.payments.paidAmount,100);
  assert.equal(result.payments.outstandingAmount,1134.5);
});

test('calendar validation rejects impossible birth dates',()=>{
  assert.equal(isValidIsoDate('2026-02-31'),false);
  assert.equal(isValidIsoDate('2024-02-29'),true);
});

test('Company Pulse counts open orders and skips historical work, even when its events are recent',()=>{
  const at='2026-11-20T12:00:00Z',now=new Date('2026-11-22T12:00:00Z');
  const work={id:'work',parentOrderId:'open',stage:'Моделирование',createdAt:at,date:'30.11.2026'};
  const closed={id:'closed',stage:'Принято доктором',sum:'500 ₽',createdAt:at};
  const cancelled={id:'cancelled',stage:'Ожидает распределения',status:'Отменён',createdAt:at,date:'01.11.2026'};
  const commercial=[{id:'open',stage:'В доставке',sum:'2000 ₽',createdAt:at},closed,cancelled];
  const history=[{orderId:'work',action:'quality_check_approved',kind:'cam',at},
    ...['closed','cancelled','removed-service','deleted-order'].map(orderId=>({orderId,action:'quality_check_rejected',kind:'cam',at}))];
  const requests=['open','closed','deleted-order'].map(orderId=>({orderId,status:'pending',createdAt:at}));
  const result=calculateCompanyPulse([work,closed,cancelled],[],now,history,requests,commercial);
  assert.equal(result.activeCount,1);
  assert.equal(result.quality.sample,1);
  assert.equal(result.quality.rejected,0);
  assert.deepEqual(result.amendments.pending.map(request=>request.orderId),['open']);
  assert.equal(result.amendments.orderCount,1);
  assert.equal(result.payments.totalAmount,2000);
});
