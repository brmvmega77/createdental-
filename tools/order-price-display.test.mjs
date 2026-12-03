import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {orderServicePricing,orderServicePriceMarkup} from '../order-price-display.js';
import {workCatalog,normalizeWorkCatalog,restorationMaterialLabel} from '../work-catalog.js';
import {compactStageLabel,productionStageLabel,productionStageIndex} from '../production-stages.js';
import {productionStageById} from '../production-routes.js';
const variant={work:'Реставрации',workOption:'Стандарт',selectedTeeth:[46,47],unitPrice:9000,amount:18000};
const original=structuredClone(workCatalog);
test.before(()=>workCatalog.splice(0,workCatalog.length,...normalizeWorkCatalog([{name:'Реставрации',options:[{name:'Стандарт',price:10000,productionDays:10}]},{name:'Дополнительные работы',options:[{name:'Анодирование',price:1000,pricingUnit:'quantity'}]}])));
test.after(()=>workCatalog.splice(0,workCatalog.length,...original));

test('saved agreed price replaces catalogue calculation and shows the same crossed-out/current treatment as the clinic',()=>{
 const pricing=orderServicePricing({servicesTotal:18000,sum:'18 000 ₽'},variant,true),html=orderServicePriceMarkup(pricing);
 assert.equal(pricing.units,2);assert.equal(pricing.amount,18000);assert.equal(pricing.baseAmount,20000);
 assert.match(html,/<span class="promo-price"/);assert.match(html,/<del[^>]*>20.?000 ₽<\/del>/);assert.match(html,/<strong>18.?000 ₽<\/strong>/);
 assert.match(html,/Цена по текущему прайсу/);
});
test('single-service totals repair legacy lines and exclude delivery and urgency from the service amount',()=>{
 const legacy={...variant};delete legacy.amount;delete legacy.unitPrice;
 for(const order of [{servicesTotal:18000,sum:'18 000 ₽'},{sum:'18 500 ₽',deliveryFee:500},{sum:'24 050 ₽',deliveryFee:500,urgent:true,urgency:{amount:5550}}])assert.equal(orderServicePricing(order,legacy,true).amount,18000);
 assert.equal(orderServicePricing({servicesTotal:18000},{...variant,unitPrice:10000,amount:20000},true).amount,18000);
 assert.equal(orderServicePricing({sum:'Уточняется'},legacy,true).amount,null);
 assert.equal(orderServicePricing({sum:'24 050 ₽',urgent:true},legacy,true).amount,null);
});
test('multi-service lines keep their own amounts, quantities and zero prices without allocating the order total',()=>{
 const order={servicesTotal:20000},before=structuredClone(order),line=structuredClone(variant);
 assert.equal(orderServicePricing(order,line,false).amount,18000);assert.deepEqual(order,before);assert.deepEqual(line,variant);
 assert.equal(orderServicePricing(order,{...line,amount:0,unitPrice:0},false).amount,0);
 const quantity=orderServicePricing({}, {work:'Дополнительные работы',workOption:'Анодирование',selectedTeeth:[],units:5,unitPrice:700},false);
 assert.equal(quantity.units,5);assert.equal(quantity.amount,3500);assert.equal(quantity.baseAmount,5000);
 const unknown={...line};delete unknown.amount;delete unknown.unitPrice;assert.equal(orderServicePriceMarkup(orderServicePricing(order,unknown,false)),'Стоимость уточняется');
});
test('catalogue and promo changes cannot reprice agreed work, and historical base snapshots take precedence',()=>{
 const category=workCatalog[0],service=category.options[0],oldPrice=service.price;service.price=15000;
 try{
  const pricing=orderServicePricing({promoCode:'DELETED'},variant,false);assert.equal(pricing.amount,18000);assert.equal(pricing.baseAmount,30000);assert.equal(pricing.baseIsSnapshot,false);
  const historical=orderServicePricing({}, {...variant,baseAmount:20000},false);assert.equal(historical.baseAmount,20000);assert.equal(historical.baseIsSnapshot,true);assert.match(orderServicePriceMarkup(historical),/Цена без скидки/);
 }finally{service.price=oldPrice}
 assert.doesNotMatch(orderServicePriceMarkup({amount:20000,baseAmount:20000}),/<del/);assert.doesNotMatch(orderServicePriceMarkup({amount:21000,baseAmount:20000}),/<del/);
 assert.equal(orderServicePriceMarkup({amount:null,baseAmount:20000}),'Стоимость уточняется');
});
test('the actual chief service card renders the agreed amount and leaves employee cards without financial information',()=>{
 const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8'),start=source.indexOf('  function orderServiceCards('),end=source.indexOf('  function qualityApproveButton(',start);
 const render=Function('restorationMaterialLabel','orderServicePricing','orderServicePriceMarkup','safe','toothChart','isSurgicalSocket','isSurgicalTemplate',source.slice(start,end)+';return orderServiceCards;')(restorationMaterialLabel,orderServicePricing,orderServicePriceMarkup,String,()=>'<svg></svg>',()=>false,()=>false);
 const mixed={...variant,restorationMaterialsByTooth:{46:'Дисиликат лития',47:'Диоксид циркония (ZrO2)'}};
 assert.ok(render({variants:[mixed]}).includes('Дисиликат лития (46) · Диоксид циркония (ZrO2) (47)'));
 assert.match(render({variants:[variant],servicesTotal:18000}),/<strong>18.?000 ₽<\/strong>/);
 assert.match(render({variants:[],work:variant.work,material:variant.workOption,teeth:[46,47],sum:'18 000 ₽'}),/<strong>18.?000 ₽<\/strong>/);
 const worker=fs.readFileSync(new URL('../worker.js',import.meta.url),'utf8');assert.doesNotMatch(worker.slice(worker.indexOf('  function orderServiceCards('),worker.indexOf('  function detailPage(){')),/orderServicePriceMarkup|<dt>Сумма/);
});
test('order intake has a consistent display label while the stored stage and stage index remain unchanged',()=>{
 assert.equal(compactStageLabel('Подготовка'),'Прием заказа');assert.equal(compactStageLabel('Приём / Доставка'),'Прием заказа');assert.equal(productionStageLabel('Подготовка'),'Прием заказа');assert.equal(productionStageIndex('Подготовка'),1);assert.equal(productionStageById.intake.label,'Прием заказа');
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(app,/intake:'Прием заказа'/);
});
