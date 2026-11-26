import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {promoAccordionMarkup,downwardMenuLayout} from '../public/assets/interface-controls.js';
import {workCatalog,rubles,productionBatchRule,camMethodLabel,promoPricingEnabled} from '../work-catalog.js';
import {preparePromoDraft,promoClinicPickerMarkup} from '../promo-clinic-ui.js';
import * as production from '../production-routes.js';
import {pathFor} from '../routes.js';
const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
test('promo cards are collapsed by default, share one accordion group and preserve editing controls',()=>{
  const html=promoAccordionMarkup({code:'TEST',name:'Demo',active:true},0,'<input name="price">');
  assert.match(html,/<details[^>]*name="tech-promo-accordion"/);assert(!/<details[^>]*\sopen(?:\s|>)/.test(html));assert.match(html,/<input name="price">/);
  assert.match(promoAccordionMarkup({code:'<script>'},1,'',true),/ open>/);assert(!promoAccordionMarkup({code:'<script>'},1,'').includes('<script>'));
});
test('dropdown layout always begins below the field including a late selected month and viewport edges',()=>{
  for(const rect of [{left:20,bottom:110,width:220},{left:360,bottom:750,width:210},{left:10,bottom:300,width:800}]){
    const layout=downwardMenuLayout(rect,{width:390,height:844});assert(layout.top>rect.bottom);assert(layout.left>=8);assert(layout.left+layout.width<=382);assert(layout.maxHeight>0);
  }
});
test('actual pricing page uses accordion bodies without losing code, active status or price fields',()=>{
  const start=source.indexOf('  function pricingPage(){'),end=source.indexOf('  function camSettingsPage(){',start);assert(start>0&&end>start);
  const state={pricingDraft:null,deliverySettingsDraft:null,promoCodesDraft:null,promoOpenIndex:-1,pricingEditingRows:{},pricingEditingCategories:{},pricingOrderChanged:false};
  const render=Function('state','workCatalog','deliverySettings','promoCodes','safe','rubles','productionBatchRule','icon','chiefEditIcon','promoAccordionMarkup','promoPricingEnabled','clients','preparePromoDraft','promoClinicPickerMarkup',source.slice(start,end)+';return pricingPage();');
  const html=render(state,structuredClone(workCatalog),()=>({freeThreshold:4000,fee:500}),()=>[{code:'DEMO',name:'Sample',prices:{}}],String,rubles,productionBatchRule,()=>'<svg></svg>','<svg></svg>',promoAccordionMarkup,promoPricingEnabled,[],preparePromoDraft,promoClinicPickerMarkup);
  assert.match(html,/<details[^>]*data-tech-promo-index="0"/);assert.match(html,/data-promo-field="code"/);assert.match(html,/data-promo-price/);assert(!html.includes('Перетаскивайте разделы или услуги'));
  assert.ok(!/data-promo-price disabled/.test(html));assert.match(html,/Выберите клиники и задайте для них специальные цены/);assert.ok(!html.includes('Специальные цены временно отключены'));
  assert.equal((html.match(/data-pricing-field="days"/g)||[]).length,workCatalog.reduce((sum,category)=>sum+category.options.length,0));const deadlines=[...html.matchAll(/<select[^>]*data-pricing-field="days"[^>]*>([\s\S]*?)<\/select>/g)];assert.equal(deadlines.length,workCatalog.reduce((sum,category)=>sum+category.options.length,0));
  assert.ok(deadlines.every(([select])=>/ disabled(?:\s|>)/.test(select)));
  state.pricingEditingRows['0:0']=true;
  const edited=render(state,structuredClone(workCatalog),()=>({freeThreshold:4000,fee:500}),()=>[],String,rubles,productionBatchRule,()=>'', '',promoAccordionMarkup,promoPricingEnabled,[],preparePromoDraft,promoClinicPickerMarkup);
  const editedSelects=[...edited.matchAll(/<select[^>]*data-pricing-field="days"[^>]*>/g)];
  assert.equal(editedSelects.filter(([select])=>!select.includes('disabled')).length,1);
  const css=fs.readFileSync(new URL('../public/assets/chief-restore.css',import.meta.url),'utf8');assert.match(css,/\.tech-pricing-deadline-editor>\.down-select\{display:block\}/);
  for(const [,options] of deadlines){assert.equal((options.match(/<option /g)||[]).length,367);assert.match(options,/<option value="45"[^>]*>45 рабочих дней<\/option>/);assert.match(options,/<option value="365"[^>]*>365 рабочих дней<\/option>/);assert.equal((options.match(/ selected/g)||[]).length,1);}
});
test('clinic, chief, staff and print modules resolve one live catalogue including standard and master',async()=>{
 const consumers=['app.js','technician.js','worker.js','order-print.js','price-print.js','production-routes.js','promo-codes.js','order-revision.js','portal-data.js','telegram-bot.js','server.js'];
 const modules=[];
 for(const consumer of consumers){
  const code=fs.readFileSync(new URL('../'+consumer,import.meta.url),'utf8'),specifier=code.match(/from ['"]([^'"]*work-catalog\.js[^'"]*)['"]/)[1];
  const mod=await import(new URL(specifier,new URL('../'+consumer,import.meta.url)));modules.push(mod);assert.equal(mod.workCatalog,workCatalog,consumer+' must use the same catalogue instance');
 }
 const before=structuredClone(workCatalog);
 try{
  const saved=[{id:'restorations',name:'Реставрации',pricingUnit:'tooth',options:[{id:'standard',name:'Реставрация из дисиликата лития / ZrO2 (Стандарт)',price:10000,productionDays:8},{id:'master',name:'Реставрация из дисиликата лития / ZrO2 (Мастер)',price:12000,productionDays:10}]}];
  workCatalog.splice(0,workCatalog.length,...structuredClone(saved));
  for(const mod of modules)assert.deepEqual(mod.workCatalog,saved);
  const start=source.indexOf('  function pricingPage(){'),end=source.indexOf('  function camSettingsPage(){',start),state={pricingDraft:null,deliverySettingsDraft:null,promoCodesDraft:null,pricingEditingRows:{},pricingEditingCategories:{}};
  const render=()=>Function('state','workCatalog','deliverySettings','promoCodes','safe','rubles','productionBatchRule','icon','chiefEditIcon','promoAccordionMarkup','promoPricingEnabled','clients','preparePromoDraft','promoClinicPickerMarkup',source.slice(start,end)+';return pricingPage();')(state,workCatalog,()=>({freeThreshold:4000,fee:500}),()=>[],String,rubles,productionBatchRule,()=>'', '',promoAccordionMarkup,promoPricingEnabled,[],preparePromoDraft,promoClinicPickerMarkup);
  const html=render();
  const notes=[...html.matchAll(/<small class="tech-pricing-deadline-note">([^<]+)<\/small>/g)].map(match=>match[1]);
  assert.deepEqual(notes,['До 6 ед. включительно — 8 рабочих дней. От 7 ед. — 10 рабочих дней.','До 10 ед. включительно — 10 рабочих дней. От 11 ед. — 14 рабочих дней.']);
  assert.equal((html.match(/disabled data-pricing-field="days"/g)||[]).length,2);
  state.pricingEditingRows['0:0']=true;
  const editing=render();
  assert.match(editing,/<select aria-label="Срок производства" title="8 рабочих дней"\s+data-pricing-field="days"/);
  assert.ok(notes.every(note=>editing.includes(note)));
  assert.match(html,/Стандарт/);assert.match(html,/Мастер/);assert.match(html,/10.?000 ₽/);assert.match(html,/12.?000 ₽/);
 }finally{workCatalog.splice(0,workCatalog.length,...before)}
});
test('settings pages retain controls after the requested explanatory text and back links are removed',()=>{
  const start=source.indexOf('  function camSettingsPage(){'),end=source.indexOf('  function profileField(',start);
  const state={productionRouteContext:'digital',productionRouteSearch:'',productionRouteCategory:'all',productionRouteSelectedKey:''};
  const names=['state','workCatalog','safe','pathFor','camMethodLabel','productionFlowContexts','productionContextForService','defaultProductionFlowForService','normalizeProductionFlow','normalizeServiceProductionFlow','productionFinishingRole','productionStageById','requiredProductionStageIds','productionStageDefinitions'];
  const values=[state,structuredClone(workCatalog),String,pathFor,camMethodLabel,production.productionFlowContexts,production.productionContextForService,production.defaultProductionFlowForService,production.normalizeProductionFlow,production.normalizeServiceProductionFlow,production.productionFinishingRole,production.productionStageById,production.requiredProductionStageIds,production.productionStageDefinitions];
  const ui=Function(...names,source.slice(start,end)+';return {camSettingsPage,productionSettingsPage};')(...values);
  for(const html of [ui.camSettingsPage(),ui.productionSettingsPage()]){assert(!html.includes('← Прайс и сроки'));assert(!html.includes('Выберите, что означает этап CAM'));assert(!html.includes('Выберите услугу и соберите маршрут'));}
  assert.match(ui.camSettingsPage(),/data-cam-method/);assert.match(ui.productionSettingsPage(),/data-tech-production-action="save"/);
});
