import test from 'node:test';
import assert from 'node:assert/strict';
import {orderDeadline} from '../order-list-utils.js';

test('Desktop worker deadlines follow Moscow midnight, Russian plural rules and year boundaries',()=>{
  const now=new Date('2026-12-13T21:00:00Z');
  const render=value=>orderDeadline(value,'—',now,{relative:true});
  for(const [date,tone,text] of [
    ['14.12.2026','today','Сегодня'],['2026-12-15','tomorrow','Завтра'],
    ['2026-12-16','soon','Через 2 дня'],['2026-12-17','soon','Через 3 дня'],
    ['2026-12-18','later','Через 4 дня'],['2026-12-19','later','Через 5 дней'],
    ['2026-12-25','later','Через 11 дней'],['2027-01-04','later','Через 21 день']
  ]){
    assert.ok(render(date).includes('due-'+tone));
    assert.ok(render(date).includes('<small>'+text+'</small>'));
  }
  assert.match(render('2027-01-04'),/2027<small>/);
  assert.equal(render(''), '—');
  assert.equal(render('2026-12-13'),orderDeadline('2026-12-13','—',now));
  assert.doesNotMatch(orderDeadline('2026-12-14','—',now),/<small>/);
});
