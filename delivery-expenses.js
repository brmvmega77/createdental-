import {createHash} from 'node:crypto';
import {dateKey} from './owner-metrics.js';

const start=Date.parse('2026-12-01T00:00:00+03:00');
const initialRates={lab:700,door:700};
export function deliveryRates(state,time=Infinity){
  return state.deliveryRateHistory?.findLast(row=>Date.parse(row.at)<=time)??initialRates;
}

export const deliveryStage=event=>event.action==='stage_changed'&&['Подготовка','В доставке'].includes(event.to);

// One trip per direction for the clinic order, even when its works move independently.
export function deliveryTrips({orders,orderOverrides={},orderHistory=[]}){
  const byId=new Map(orders.map(order=>[order.id,order]));
  const first=new Map();
  function remember(orderId,leg,at){
    const order=byId.get(orderId),time=Date.parse(at);
    if(!order||!Number.isFinite(time)||order.parentOrderId&&leg==='door')return;
    const parent=byId.get(order.parentOrderId||orderId);
    if(!parent||parent.deleted)return;
    if(leg==='lab'&&(orderOverrides[parent.id]?.productionType??parent.productionType)!=='analog')return;
    const key=leg+':'+parent.id;
    if(first.has(key)&&first.get(key).time<=time)return;
    first.set(key,{orderId:parent.id,leg,time});
  }
  for(const event of orderHistory){
    if(deliveryStage(event))remember(event.orderId,event.to==='Подготовка'?'lab':'door',event.at);
  }
  for(const [id,row] of Object.entries(orderOverrides)){
    if(row.groupDeliveryAt)remember(id,'door',row.groupDeliveryAt);
  }
  // Apply the cut-off after selecting the first transition, including November history.
  return [...first.values()].filter(trip=>trip.time>=start).sort((a,b)=>a.time-b.time);
}

export function missingDeliveryExpenses(state,trips,at){
  const seen=new Set(state.expenses.map(entry=>entry.id)),records=[];
  for(const {orderId,leg,time} of trips){
    if(time<start||time>Date.parse(at))continue;
    // Stable UUID in the same format as expenses used by cash allocations.
    const hash=createHash('sha256').update('delivery:'+leg+':'+orderId).digest('hex');
    const id=[hash.slice(0,8),hash.slice(8,12),'8'+hash.slice(13,16),'a'+hash.slice(17,20),hash.slice(20,32)].join('-');
    if(seen.has(id))continue;
    seen.add(id);
    const amount=deliveryRates(state,time)[leg],eventAt=new Date(time).toISOString();
    records.push({id,date:dateKey(eventAt),category:'Доставка',amount,createdAt:at,
      note:(leg==='lab'?'До лаборатории':'До двери')+' · заказ '+orderId,
      autoDelivery:{orderId,leg,eventAt}});
  }
  return records;
}
