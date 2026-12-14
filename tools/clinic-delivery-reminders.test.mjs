import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingClinicShipments} from '../portal-data.js';
import {deliveryNotice,nextClinicNotificationTime} from '../telegram-bot.js';

const day=86400000, start=Date.parse('2026-12-01T10:00:00Z');
const shipment={id:'CD-123',clinicId:'c',sentAt:start};
const notice=(days,previous=null,enabled=start,order=shipment)=>deliveryNotice(order,previous,enabled,start+days*day,'https://example.test');
test('clinic gets dispatch and exactly three scheduled reminders per delivery',()=>{
  let previous=null;
  for(const days of [0,2,5,7]){
    const card=notice(days,previous);
    assert.equal(card.day,days);
    assert.match(card.text,/Заказ №123/);
    assert.equal(card.extra.reply_markup.inline_keyboard[0][0].url,'https://example.test/clinic/orders/123');
    previous={sentAt:start,day:days};
    assert.equal(notice(days+0.99,previous),null);
  }
  assert.equal(notice(15,previous),null);
  assert.equal(notice(15,previous,start,{...shipment,sentAt:start+15*day}).day,0);
  assert.equal(notice(6,null,start+day*5.5),null);
  assert.equal(notice(7,null,start+day*5.5).day,7);
  assert.equal(notice(6,{sentAt:start,day:0}).day,5);
});
test('only the dispatched parent goes to the clinic, until acceptance or rework',()=>{
  const snapshot={clients:[{id:'c'}],orders:[shipment,{...shipment,id:'child',parentOrderId:'CD-123'}],orderOverrides:{},orderHistory:[]};
  const detail=snapshot.orderOverrides['CD-123']={stage:'В доставке',groupDeliveryAt:new Date(start).toISOString()};
  snapshot.orderOverrides.child={...detail};
  assert.deepEqual(pendingClinicShipments(snapshot),[shipment]);
  detail.stage='На доработке';
  assert.deepEqual(pendingClinicShipments(snapshot),[]);
  detail.stage='В доставке';
  delete detail.groupDeliveryAt;
  snapshot.orderHistory.push({orderId:'CD-123',action:'stage_changed',to:detail.stage,at:new Date(start+day).toISOString()});
  assert.equal(pendingClinicShipments(snapshot)[0].sentAt,start+day);
  detail.doctorAcceptedAt=new Date(start+2*day).toISOString();
  assert.deepEqual(pendingClinicShipments(snapshot),[]);
});

test('Moscow quiet hours defer an overnight shipment until 09:00 including across New Year',()=>{
  const at=text=>Date.parse(text+'+03:00');
  const evening=at('2026-12-31T22:59:59.999'),morning=at('2027-01-01T09:00:00');
  for(const now of [at('2026-12-31T20:59:59.999'),at('2026-12-31T21:00:00'),evening]){
    assert.equal(nextClinicNotificationTime(now),now);
    assert.equal(deliveryNotice({...shipment,sentAt:now},null,now,now,'https://example.test').day,0);
  }
  const overnight={...shipment,sentAt:evening+1};
  for(const now of [evening+1,at('2027-01-01T00:00:00'),at('2027-01-01T04:19:00'),morning-1]){
    assert.equal(nextClinicNotificationTime(now),morning);
    assert.equal(deliveryNotice(overnight,null,evening,now,'https://example.test'),null);
  }
  assert.equal(deliveryNotice(overnight,null,evening,morning,'https://example.test').day,0);
  assert.equal(deliveryNotice(overnight,{sentAt:overnight.sentAt,day:0},evening,morning+60000,'https://example.test'),null);
});
