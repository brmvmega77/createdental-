import {withUrgencyPrice} from './urgent-work.js';
import {resolveWorkSelection,priceUnitsForSelection,rubles,restorationMaterialError,prostheticSelectionError,isSiliconeKeySelection,siliconeKeySelectionError,promoPriceForSelection} from './work-catalog.js';
import {orderServicePricing} from './order-price-display.js';
import {samePortalValue} from './collection-concurrency.js';
export class OrderRevisionError extends Error{constructor(message,code='invalid_revision'){super(message);this.code=code;this.status=400;}}
export function reconcilePayment(previous,next){
 const total=money(next?.sum);
 if(!Number.isFinite(total))return next;
 const hadPayment=Boolean(previous?.paidAt)||previous?.paidAmount!==undefined||String(previous?.paymentStatus||'')==='Оплачено';
 if(!hadPayment)return next;
 const recorded=previous?.paidAmount===undefined&&previous?.paidAt?money(previous.sum):Number(previous?.paidAmount)||0;
 const paid=Math.max(0,Math.min(total,Number.isFinite(recorded)?recorded:0)),fullyPaid=paid>=total;
 return {...next,paidAmount:paid,paidAt:fullyPaid?(previous.paidAt||new Date().toISOString()):'',paymentStatus:fullyPaid?'Оплачено':paid>0?'Частично оплачено':'Не оплачено'};
}
export const hasServiceChanges=changes=>['work','material','teeth','toothMode','bridgeRanges','variants'].some(key=>Object.hasOwn(changes||{},key));
const money=value=>typeof value==='number'?value:!/[0-9]/.test(String(value??''))?NaN:Number(String(value??'').replace(/[^\d,.-]/g,'').replace(',','.'));
const teethOf=v=>[...new Set((v.selectedTeeth||v.teeth||[]).map(Number))].sort((a,b)=>a-b);
export function orderVariants(order){
 const rows=structuredClone(order.variants?.length?order.variants:[{work:order.work,workOption:order.material,selectedTeeth:order.teeth||[],toothMode:order.toothMode||'Одиночка',bridgeRanges:order.bridgeRanges||[]}]);
 // Recover agreed unit prices from snapshots before consulting the current catalogue.
 for(const row of rows){
  if(Number.isFinite(row.unitPrice))continue;
  const pricing=orderServicePricing(order,row,rows.length===1);
  if(pricing.amount!==null)row.unitPrice=Math.round(pricing.amount/pricing.units*100)/100;
 }
 return rows;
}
function sameService(a,b){
 if(a.work===b.work&&a.workOption===b.workOption)return true;
 const before=resolveWorkSelection(a.workId||a.work,a.serviceId||a.workOption),after=resolveWorkSelection(b.work,b.workOption);
 return Boolean(before.option&&after.option&&before.option.id===after.option.id&&before.category.id===after.category.id);
}
export function mergeOrderVariant(previous,next){
 const same=previous&&sameService(previous,next);
 const merged={...(same?previous:{}),...next};
 if(same){for(const key of ['workId','serviceId','unitPrice','pricingUnit'])if(previous[key]!==undefined)merged[key]=previous[key];}
 else for(const key of ['workId','serviceId','unitPrice','pricingUnit','amount','units'])delete merged[key];
 if(previous&&previous.toothMode===next.toothMode&&samePortalValue(teethOf(previous),teethOf(next))&&previous.bridgeRanges?.length)merged.bridgeRanges=structuredClone(previous.bridgeRanges);
 return merged;
}
function shape(v){return {work:v.work,workOption:v.workOption,selectedTeeth:teethOf(v),toothMode:v.toothMode||'Одиночка',units:v.units??null,bridgeRanges:v.bridgeRanges||[],implantSystem:v.implantSystem||''};}
export function reviseOrderVariants(order,incoming,{deliverySettings={freeThreshold:4000,fee:500},promoPrices={},allowUnitPriceEdits=false}={}){
 if(!Array.isArray(incoming)||!incoming.length||incoming.length>10)throw new OrderRevisionError('В заказе должно быть от 1 до 10 услуг');
 const before=orderVariants(order);
 const priceChanges=incoming.map((variant,index)=>{
  if(!allowUnitPriceEdits||variant.unitPrice==null)return false;
  const saved=before[Number.isInteger(variant.sourcePosition)?variant.sourcePosition:index];
  if(saved&&sameService(saved,variant)&&variant.unitPrice===saved.unitPrice)return false;
  const price=variant.unitPrice;
  if(!Number.isFinite(price)||price<0||price>100000000||Math.round(price*100)/100!==price)throw new OrderRevisionError('Укажите цену за единицу от 0 до 100 000 000 ₽ с точностью до копейки');
  return true;
 });
 // No service edit means no recalculation, including delivery and legacy prices.
 if(!priceChanges.includes(true)&&incoming.length===before.length&&incoming.every((v,i)=>samePortalValue(shape(v),shape(before[i]))))return {...Object.fromEntries(['work','material','teeth','quantity','toothMode','bridgeRanges','servicesTotal','deliveryFee','sum'].filter(key=>Object.hasOwn(order,key)).map(key=>[key,structuredClone(order[key])])),variants:before.map((saved,index)=>{
   const raw=incoming[index];
   if(!Object.hasOwn(raw,'restorationMaterial')&&!Object.hasOwn(raw,'restorationMaterialsByTooth'))return structuredClone(order.variants?.[index]||saved);
   const issue=restorationMaterialError([raw]);
   if(issue)throw new OrderRevisionError(issue);
   const updated={...(order.variants?.[index]||saved)};
   delete updated.restorationMaterial;delete updated.restorationMaterialsByTooth;
   if(raw.restorationMaterialsByTooth)updated.restorationMaterialsByTooth=structuredClone(raw.restorationMaterialsByTooth);
   else updated.restorationMaterial=raw.restorationMaterial;
   return updated;
 })};
 const materialIssue=restorationMaterialError(incoming,{allowMissing:true});
 if(materialIssue)throw new OrderRevisionError(materialIssue);
 const prostheticIssue=prostheticSelectionError(incoming);
 if(prostheticIssue)throw new OrderRevisionError(prostheticIssue);
 const siliconeKeyIssue=siliconeKeySelectionError(incoming);
 if(siliconeKeyIssue)throw new OrderRevisionError(siliconeKeyIssue);
 let servicesTotal=0;
 const variants=incoming.map((raw,index)=>{
  const variant=structuredClone(raw),selection=resolveWorkSelection(variant.work,variant.workOption);
  const previous=before[Number.isInteger(variant.sourcePosition)?variant.sourcePosition:index];
  const same=Boolean(previous&&sameService(previous,variant));
  const knownPrice=same&&Number.isFinite(previous?.unitPrice??variant.unitPrice)?previous?.unitPrice??variant.unitPrice:undefined;
  if(!selection.option&&knownPrice===undefined&&!(same&&priceChanges[index]))throw new OrderRevisionError('Услуга больше недоступна. Выберите актуальную услугу из прайса');
  const promo=selection.option?promoPriceForSelection(promoPrices,selection.category.id,selection.option.id):null;
  const unitPrice=priceChanges[index]?variant.unitPrice:knownPrice??(Number.isFinite(promo)?promo:Number(selection.price));
  if(!Number.isFinite(unitPrice)||unitPrice<0)throw new OrderRevisionError('Не удалось определить цену услуги');
  const siliconeKey=isSiliconeKeySelection(selection.category?.id||variant.work,selection.option?.id||variant.workOption);
  const pricingUnit=siliconeKey?'jaw':variant.pricingUnit||selection.category?.pricingUnit,selectedTeeth=teethOf(variant);
  const quantity=priceUnitsForSelection(selection.category?.id||variant.work,selectedTeeth,variant.units,pricingUnit,variant.serviceId||variant.workOption);
  if(siliconeKey){variant.units=quantity;variant.toothMode='Челюсть';variant.bridgeRanges=[]}
  if(pricingUnit==='jaw'&&!variant.units){const selected=new Set(selectedTeeth),jaws=[[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]];if(!jaws.some(jaw=>jaw.every(n=>selected.has(n))))throw new OrderRevisionError('Для этой услуги выберите целую челюсть');}
  const bridgeRanges=variant.toothMode==='Мост'?(variant.bridgeRanges?.length?variant.bridgeRanges:[selectedTeeth]).map(range=>[...new Set(range.map(Number))].sort((a,b)=>a-b)):[];
  if(variant.toothMode==='Мост'&&selectedTeeth.length<2)throw new OrderRevisionError('Для моста выберите не меньше двух зубов');
  if(bridgeRanges.some(range=>range.length<2||range.some(tooth=>!selectedTeeth.includes(tooth))))throw new OrderRevisionError('В мост могут входить только зубы выбранной услуги');
  delete variant.sourcePosition;
  Object.assign(variant,{work:selection.category?.name||variant.work,workOption:selection.option?.name||variant.workOption,workId:selection.category?.id||variant.workId,serviceId:selection.option?.id||variant.serviceId,selectedTeeth,bridgeRanges,unitPrice,pricingUnit,amount:Math.round(unitPrice*quantity*100)/100});
  servicesTotal+=variant.amount;return variant;
 });
 servicesTotal=Math.round(servicesTotal*100)/100;
 const oldSubtotal=Number.isFinite(order.servicesTotal)?order.servicesTotal:order.sum?money(order.sum)-(Number(order.deliveryFee)||0):NaN;
 const deliveryFee=servicesTotal===oldSubtotal&&Number.isFinite(order.deliveryFee)?order.deliveryFee:servicesTotal<Number(deliverySettings.freeThreshold??4000)?Number(deliverySettings.fee??500):0;
 const first=variants[0],teeth=[...new Set(variants.flatMap(v=>v.selectedTeeth))].sort((a,b)=>a-b);
 const revised={variants,work:variants.length>1?`Несколько услуг (${variants.length})`:first.work,material:variants.map(v=>v.workOption).join(' · '),teeth,quantity:variants.reduce((n,v)=>n+priceUnitsForSelection(v.workId||v.work,v.selectedTeeth,v.units,v.pricingUnit,v.serviceId||v.workOption),0),toothMode:variants.length>1?'Несколько услуг':first.toothMode,bridgeRanges:variants.flatMap(v=>v.bridgeRanges),servicesTotal,deliveryFee,sum:rubles(servicesTotal+deliveryFee)};
 const priced=withUrgencyPrice({...order,...revised});
 return {...revised,...(order.urgent?{sum:priced.sum,urgency:priced.urgency}:{})};
}
export function reviseOrderServices(order,changes,options={}){
 const variants=orderVariants(order),position=options.variantIndex===undefined?(variants.length===1?0:-1):Number(options.variantIndex);
 if(!Number.isInteger(position)||position<0||position>=variants.length)throw new OrderRevisionError('Выберите позицию заказа, которую нужно изменить','variant_required');
 let target={...variants[position]};
 if(changes.work!==undefined||changes.material!==undefined)target=mergeOrderVariant(target,{...target,work:changes.work??target.work,workOption:changes.material??target.workOption});
 if(changes.teeth!==undefined)target.selectedTeeth=[...changes.teeth];
 if(changes.toothMode!==undefined)target.toothMode=changes.toothMode;
 target.bridgeRanges=target.toothMode==='Мост'?[teethOf(target)]:[];
 variants[position]=target;
 return reviseOrderVariants(order,variants.map((v,index)=>({...v,sourcePosition:index})),options);
}
export function clientRequestConflict(request,order){
 if(request.baseOrderRevision!==undefined)return request.baseOrderRevision!==(order._revision||0);
 const before=Object.entries(request.before||{});
 // Unversioned legacy requests may only be applied if their touched data still matches.
 return !before.length||before.some(([key,value])=>!samePortalValue(value,order[key]??''));
}
