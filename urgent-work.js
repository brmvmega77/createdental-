import {rubles} from './work-catalog.js';
const round=value=>Math.round((Number(value)+Number.EPSILON)*100)/100;
export function urgencyPercent(settings={},clinicId=''){
 const value=settings.urgency?.clinics?.[clinicId]??settings.urgency?.defaultPercent??30;
 return Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=1000?Number(value):30;
}
export function validUrgencySettings(value){
 if(value===undefined)return true;
 return value&&typeof value==='object'&&!Array.isArray(value)&&Number.isFinite(value.defaultPercent)&&value.defaultPercent>=0&&value.defaultPercent<=1000&&value.clinics&&typeof value.clinics==='object'&&!Array.isArray(value.clinics)&&Object.entries(value.clinics).length<=2000&&Object.entries(value.clinics).every(([id,percent])=>/^[A-Za-z0-9_-]{1,80}$/.test(id)&&Number.isFinite(percent)&&percent>=0&&percent<=1000);
}
export function urgencyAmount(total,percent=30){return round(Number(total)*Number(percent)/100)}
export function withUrgencyPrice(order,settings={},fresh=false){
 if(order.urgent!==true){const result={...order};delete result.urgency;return result;}
 const base=round((Number(order.servicesTotal)||0)+(Number(order.deliveryFee)||0));
 const percent=fresh?urgencyPercent(settings,order.clinicId):Number.isFinite(order.urgency?.percent)?order.urgency.percent:urgencyPercent(settings,order.clinicId),amount=urgencyAmount(base,percent);
 return {...order,urgency:{percent,amount,requestedDate:order.urgency?.requestedDate||order.date},sum:rubles(round(base+amount))};
}
export function clinicDeliverySettings(settings={},clinicId=''){
 return {...settings,urgency:{defaultPercent:urgencyPercent(settings,clinicId),clinics:{}}};
}
