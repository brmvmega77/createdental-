import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {workCatalog,estimateWork,promoPriceForSelection,rubles,earliestDueDateForOrder} from '../work-catalog.js';
import {priceNewClinicOrder} from '../promo-codes.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),chief=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
const work='Реставрации',option='PMMA коронка CAD/CAM',key=work+'|||'+option;
test('the actual clinic basket calculator matches authoritative promo prices, including zero and fallback',()=>{
 const source=app.slice(app.indexOf('const promoPriceFor='),app.indexOf('const orderEstimate ='));
 for(const prices of [{[key]:900},{[key]:0},{},{[key]:null},{[key]:''},{[key]:-1},{[key]:false},{[key]:[]}]){
  const calculate=Function('promoPriceForSelection','promoPrices','estimateWork','variantQuantityOnly','surgicalVariantUnits',source+';return estimateWithPromo;')(promoPriceForSelection,prices,estimateWork,()=>false,()=>undefined);
  const variant={work,workOption:option,selectedTeeth:[11,12]},browser=calculate(variant),server=priceNewClinicOrder({variants:[variant]},{promoCode:'CODE'},[{code:'CODE',active:true,prices}]);
  assert.equal(browser.amount,server.servicesTotal);assert.equal(server.variants[0].amount,server.servicesTotal);
 }
});
test('promo lookup follows canonical service IDs and aliases without treating blank values as a free service',()=>{
 const category=workCatalog.find(item=>item.name===work),service=category.options.find(item=>item.name===option);
 assert.equal(promoPriceForSelection({[key]:900},category.id,service.id),900);assert.equal(priceNewClinicOrder({variants:[{workId:category.id,serviceId:service.id,selectedTeeth:[11,12]}]},{promoCode:'TEST'},[{code:'TEST',active:true,prices:{[key]:900}}]).servicesTotal,1800);assert.equal(promoPriceForSelection({[key]:0},work,option),0);
 for(const invalid of [null,undefined,'',' ',true,[],{},-1,Infinity,100000001])assert.equal(promoPriceForSelection({[key]:invalid},work,option),null);
 const old=service.aliases;service.aliases=[...(old||[]),'Старое название PMMA'];try{assert.equal(promoPriceForSelection({[key]:900},work,'Старое название PMMA'),900)}finally{if(old)service.aliases=old;else delete service.aliases}
});
test('the actual price save handler persists edited production days and blocks fractional or out-of-range terms',async()=>{
 const start=chief.indexOf("    if(pricingAction&&pricingAction.dataset.techPricingAction==='save'){"),end=chief.indexOf("    if(pricingAction&&pricingAction.dataset.techPricingAction==='save-delivery'){",start);
 assert.ok(start>0&&end>start);const run=Object.getPrototypeOf(async function(){}).constructor('pricingAction','state','root','savePortal','workCatalog','toast','render',chief.slice(start,end));
 const before=structuredClone(workCatalog);try{
  const draft=structuredClone(workCatalog),categoryIndex=draft.findIndex(item=>item.name===work),optionIndex=draft[categoryIndex].options.findIndex(item=>item.name===option),inputStart=chief.lastIndexOf("    if(event.target.matches('[data-pricing-field]')){"),inputEnd=chief.indexOf("    if(event.target.id==='tech-employee-search')",inputStart);
  Function('state','event',chief.slice(inputStart,inputEnd))({pricingDraft:draft,pricingEditingRows:{[categoryIndex+':'+optionIndex]:true}},{target:{matches:()=>true,dataset:{pricingField:'days',category:categoryIndex,option:optionIndex},value:'45'}});assert.equal(draft[categoryIndex].options[optionIndex].productionDays,45);
  let saved,notice;const state={pricingDraft:draft,pricingEditingRows:{},pricingEditingCategories:{}};
  await run({dataset:{techPricingAction:'save'}},state,()=>({querySelectorAll:()=>[]}),async(key,value)=>{assert.equal(key,'workCatalog');saved=structuredClone(value)},workCatalog,value=>notice=value,()=>{});
  assert.equal(saved.find(item=>item.name===work).options.find(item=>item.name===option).productionDays,45);assert.match(notice,/сроки сохранены/);
  const order={variants:[{work,workOption:option,selectedTeeth:[11]}]};const reference=new Date('2026-11-17T12:00:00');assert.ok(earliestDueDateForOrder(order,reference)>new Date('2027-01-01'));
  for(const value of [-1,1.5,366]){let called=false;const state={pricingDraft:structuredClone(draft)};state.pricingDraft.find(item=>item.name===work).options.find(item=>item.name===option).productionDays=value;await run({dataset:{techPricingAction:'save'}},state,()=>({querySelectorAll:()=>[]}),async()=>called=true,workCatalog,value=>notice=value,()=>{});assert.equal(called,false);assert.match(notice,/целое число/)}
 }finally{workCatalog.splice(0,workCatalog.length,...before)}
});
