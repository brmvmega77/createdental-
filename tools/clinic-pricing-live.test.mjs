import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const refresh=source.slice(source.indexOf('async function refreshClinicPricing(){'),source.indexOf('async function hydratePortal(){'));
function harness(load){
 let token='clinic-a';const draft={page:'new',step:1,form:{surname:'Пациент',due:'2027-01-15'},selectedTeeth:[11,12],orderVariants:[{work:'Тест',workOption:'Услуга',selectedTeeth:[11,12]}],uploaded:[{name:'scan.stl'}]};
 const context={Date,JSON,structuredClone,portalReady:true,portalUser:{role:'clinic',subjectId:'a'},document:{visibilityState:'visible'},portalToken:()=>token,clinicPricingRequest:null,clinicPricingUpdatedAt:0,clinicPricingGeneration:0,clinicPricingMarkupPending:false,promoPricingEnabled:true,activePromoCode:'',promoPrices:{},workCatalog:[{name:'Тест',options:[]}],deliverySettings:{fee:500},state:draft,loadPortalSection:load,refreshes:0,refreshClinicPricingMarkup:()=>context.refreshes++};
 vm.createContext(context);vm.runInContext(refresh,context);return {context,draft,setToken:value=>token=value};
}
const pricing=(price=900,code='TEST')=>({clinicId:'a',promoCode:code,promoPrices:code?{'Тест|||Услуга':price}:{},workCatalog:[{name:'Тест',options:[{name:'Услуга',price:4000,productionDays:12}]}],deliverySettings:{fee:500,freeThreshold:4000}});
test('an open clinic adopts changed prices and terms without touching draft, files, route or agreed orders',async()=>{
 let response=pricing(),calls=0;const {context,draft}=harness(async section=>{assert.equal(section,'clinic-pricing');calls++;return response});const before=structuredClone(draft);
 await context.refreshClinicPricing();assert.deepEqual(context.promoPrices,response.promoPrices);assert.equal(context.activePromoCode,'TEST');assert.deepEqual(draft,before);assert.equal(context.workCatalog[0].options[0].productionDays,12);assert.equal(context.refreshes,1);
 context.clinicPricingUpdatedAt=0;await context.refreshClinicPricing();assert.equal(context.refreshes,1);assert.equal(calls,2);
 response=pricing(700);context.clinicPricingUpdatedAt=0;await context.refreshClinicPricing();assert.equal(context.promoPrices['Тест|||Услуга'],700);assert.deepEqual(draft,before);
 response=pricing(0,'');context.clinicPricingUpdatedAt=0;await context.refreshClinicPricing();assert.equal(context.activePromoCode,'');assert.deepEqual(context.promoPrices,{});assert.deepEqual(draft,before);
});
test('pricing refresh deduplicates, rejects stale clinic/session/hydration responses, and retries after connection failures',async()=>{
 for(const stale of ['token','clinic','hydration']){
  let resolve,calls=0;const {context,setToken}=harness(()=>{calls++;return new Promise(done=>resolve=done)});const first=context.refreshClinicPricing();const second=context.refreshClinicPricing();assert.equal(calls,1);
  if(stale==='token')setToken('other');else if(stale==='clinic')context.portalUser.subjectId='b';else context.clinicPricingGeneration++;
  resolve(pricing());await Promise.all([first,second]);assert.equal(context.activePromoCode,'');assert.equal(context.refreshes,0);assert.equal(context.clinicPricingRequest,null);
 }
 let calls=0;const {context}=harness(async()=>{if(calls++===0)throw Error('offline');return pricing()});await context.refreshClinicPricing();assert.equal(context.refreshes,0);await context.refreshClinicPricing();assert.equal(context.activePromoCode,'TEST');
 context.clinicPricingUpdatedAt=0;context.portalUser.role='worker';await context.refreshClinicPricing();context.portalUser.role='clinic';context.document.visibilityState='hidden';await context.refreshClinicPricing();assert.equal(calls,2);
});
test('price markup refresh leaves patient forms, upload steps, typing and order submission untouched',()=>{
 const markup=source.slice(source.indexOf('function refreshClinicPricingMarkup(){'),source.indexOf('async function refreshClinicPricing(){'));
 for(const situation of ['patient','files','typing','submitting','detail']){
  const context={clinicPricingMarkupPending:true,state:{page:situation==='detail'?'detail':'new',step:situation==='patient'?0:situation==='files'?2:1},orderCreationInFlight:situation==='submitting',document:{activeElement:{matches:()=>situation==='typing'},querySelector:()=>{throw Error('Form must not be rebuilt')}},window:{}};
  vm.createContext(context);vm.runInContext(markup,context);context.refreshClinicPricingMarkup();assert.equal(context.clinicPricingMarkupPending,true);
 }
 assert.match(source,/setInterval\(\(\)=>\{if\(document.visibilityState!=='visible'\)return;refreshClinicPricing\(\)/);
 assert.match(source,/document.addEventListener\('focusout',\(\)=>queueMicrotask\(refreshClinicPricingMarkup\)\)/);
});
