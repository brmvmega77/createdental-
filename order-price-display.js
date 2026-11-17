import {estimateWork,priceUnitsForSelection,rubles} from './work-catalog.js';

const savedMoney=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
function legacyOrderSubtotal(order){
  const subtotal=savedMoney(order.servicesTotal);
  if(subtotal!==null)return subtotal;
  if(order.urgent&&!Number.isFinite(order.urgency?.amount))return null;
  const text=String(order.sum??'');
  if(!/\d/.test(text))return null;
  const total=Number(text.replace(/[^\d,.-]/g,'').replace(',','.'));
  return savedMoney(total-(savedMoney(order.deliveryFee)??0)-(savedMoney(order.urgency?.amount)??0));
}

// Saved line amounts are authoritative. Never reapply today's clinic promo to
// an agreed order, or distribute a multi-service total between unknown lines.
export function orderServicePricing(order,variant,singleService=false){
  const work=variant.workId||variant.work,option=variant.serviceId||variant.workOption;
  const teeth=variant.selectedTeeth||variant.teeth||[];
  const units=priceUnitsForSelection(work,teeth,variant.units??variant.quantity??(singleService?order.quantity:undefined),variant.pricingUnit,option);
  const estimate=estimateWork({work,option,teeth,units});
  const snapshotBase=savedMoney(variant.baseAmount)??(savedMoney(variant.baseUnitPrice)!==null?variant.baseUnitPrice*units:null);
  const baseAmount=snapshotBase??estimate.amount;
  const amount=(singleService?legacyOrderSubtotal(order):null)??savedMoney(variant.amount)??(savedMoney(variant.unitPrice)!==null?variant.unitPrice*units:null);
  return {units,amount,baseAmount,baseIsSnapshot:snapshotBase!==null};
}

export function orderServicePriceMarkup(pricing){
  if(pricing.amount===null)return 'Стоимость уточняется';
  if(Number.isFinite(pricing.baseAmount)&&pricing.baseAmount>pricing.amount){
    const label=pricing.baseIsSnapshot?'Цена без скидки':'Цена по текущему прайсу';
    return `<span class="promo-price" aria-label="${label}: ${rubles(pricing.baseAmount)}. Согласованная сумма: ${rubles(pricing.amount)}"><del title="${label}">${rubles(pricing.baseAmount)}</del><strong>${rubles(pricing.amount)}</strong></span>`;
  }
  return rubles(pricing.amount);
}
