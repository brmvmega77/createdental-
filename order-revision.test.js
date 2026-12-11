import test from 'node:test';import assert from 'node:assert/strict';
import {mergeOrderVariant,reviseOrderServices,reviseOrderVariants,clientRequestConflict,reconcilePayment} from './order-revision.js';
import {assignmentChange,workerTransitionAllowed} from './flow-rules.js';
import {qualityApprovalChange} from './technician.js';
import {workCatalog,normalizeWorkCatalog,orderDeadlineError} from './work-catalog.js';
import {telegramInternals} from './telegram-bot.js';
const variant={work:'Вкладки',workOption:'Вкладка культевая',selectedTeeth:[11],toothMode:'Одиночка',unitPrice:3500};
test('non-service edits preserve total, delivery, agreed unit prices and legacy snapshots',()=>{
 const order={work:variant.work,material:variant.workOption,variants:[variant],servicesTotal:3500,deliveryFee:500,sum:'4 000 ₽'};
 const result=reviseOrderVariants(order,[{...variant,unitPrice:4000}]);assert.equal(result.sum,order.sum);assert.equal(result.deliveryFee,500);assert.equal(result.variants[0].unitPrice,3500);
 const legacy={work:variant.work,material:variant.workOption,teeth:[11],sum:'3 500 ₽',deliveryFee:0};const revised=reviseOrderServices(legacy,{teeth:[11,21]});assert.equal(revised.variants[0].unitPrice,3500);assert.equal(revised.servicesTotal,7000);
});
test('a revised lab analog may cover a tooth with a base and another tooth alone',()=>{
 const base={work:'Протетика',workOption:'Титановое основание Geo Medi',selectedTeeth:[36],unitPrice:4500,toothMode:'Одиночка'};
 const analog={...base,workOption:'Аналог имплантата (лабораторный)',selectedTeeth:[37],unitPrice:1850};
 const order={variants:[base,analog],servicesTotal:6350,deliveryFee:0};
 for(const variants of [[base,analog],[analog,base]]){
  const edited=variants.map(line=>line===analog?{...line,selectedTeeth:[36,37]}:line);
  const revised=reviseOrderVariants({...order,variants},edited);
  assert.deepEqual(revised.variants.find(line=>line.workOption===analog.workOption).selectedTeeth,[36,37]);
  assert.equal(revised.servicesTotal,8200);
 }
});
test('tooth and bridge edits keep agreed prices even after a promotion is removed',()=>{
 const order={variants:[variant],servicesTotal:3500,deliveryFee:500,sum:'4 000 ₽'};
 const revised=reviseOrderServices(order,{teeth:[11,21]});assert.equal(revised.variants[0].unitPrice,3500);assert.equal(revised.servicesTotal,7000);assert.equal(revised.quantity,2);
 const changed=reviseOrderServices(order,{work:'Вкладки',material:'Вкладка культевая ZrO2/Дисиликат лития'});assert.equal(changed.variants[0].unitPrice,7000);
});
test('promo prices apply to newly chosen services and preserve agreed lines',()=>{
 const order={variants:[variant],servicesTotal:3500,deliveryFee:500,sum:'4 000 ₽'};
 const promoPrices={'Вкладки|||Вкладка культевая':1,'Вкладки|||Вкладка культевая ZrO2/Дисиликат лития':1};
 const same=reviseOrderServices(order,{teeth:[11,21]},{promoPrices});assert.equal(same.variants[0].unitPrice,3500);
 const changed=reviseOrderServices(order,{material:'Вкладка культевая ZrO2/Дисиликат лития'},{promoPrices});assert.equal(changed.variants[0].unitPrice,1);
});
test('merging a chief edit retains service identity and price until its service actually changes',()=>{
 const original={...variant,workId:'category',serviceId:'service',pricingUnit:'tooth'};
 const same=mergeOrderVariant(original,{...variant,selectedTeeth:[11,21]});assert.equal(same.unitPrice,3500);assert.equal(same.serviceId,'service');
 const changed=mergeOrderVariant(original,{...original,workOption:'Вкладка культевая ZrO2/Дисиликат лития'});assert.equal(changed.unitPrice,undefined);assert.equal(changed.serviceId,undefined);
});
test('multi-service bridges contain only teeth belonging to their own position',()=>{
 const order={variants:[{...variant,selectedTeeth:[11,12]},{...variant,selectedTeeth:[21]}]};
 const revised=reviseOrderServices(order,{toothMode:'Мост',bridgeRanges:[[11,12,21]]},{variantIndex:0});assert.deepEqual(revised.variants[0].bridgeRanges,[[11,12]]);assert.deepEqual(revised.variants[1].selectedTeeth,[21]);
 assert.throws(()=>reviseOrderServices(order,{toothMode:'Мост'},{variantIndex:1}),/двух зубов/);
 assert.throws(()=>reviseOrderServices(order,{teeth:[11]}),error=>error.code==='variant_required');
});
test('old Telegram requests cannot overwrite newer data; legacy touched fields must still match',()=>{
 assert.equal(clientRequestConflict({baseOrderRevision:2},{_revision:3}),true);
 assert.equal(clientRequestConflict({before:{patient:'Старое Имя'}},{patient:'Новое Имя'}),true);
 assert.equal(clientRequestConflict({before:{patient:'Старое Имя'}},{patient:'Старое Имя'}),false);
 assert.equal(clientRequestConflict({before:{}},{}),true);
});
test('reassigned employees must accept their own work before submitting quality',()=>{
 const old={stage:'Изготовление',manufacturingStatus:'В работе у Красильщика',painter:'old',ceramicist:'old',painterStatus:'В работе',ceramicistStatus:'В работе',workerAcceptances:{old:{role:'painter'}}};
 const next=assignmentChange(old,{...old,painter:'new',ceramicist:'new'});assert.equal(next.painterStatus,'');assert.deepEqual(next.workerAcceptances,{});
 const employee={id:'new-id',originalName:'new',specialty:'Эстетист'};
 assert.equal(workerTransitionAllowed(next,{...next,stage:'Контроль качества',painterStatus:'ОТК',ceramicistStatus:'ОТК',qualityRequest:{kind:'esthetic',employeeId:employee.id}},employee),false);
 assert.equal(workerTransitionAllowed(next,{...next,painterStatus:'В работе',ceramicistStatus:'В работе'},employee),true);
 for(const [role,field,stage] of [['cad','cadOperator','Моделирование'],['preprod','preprodTechnician','Препрод']]){const before={stage,[field]:'old'};assert.equal(assignmentChange(before,{...before,[field]:'new'}).stage,'Подготовка',role);}
});
test('reassignment cannot erase a pending quality review and an untyped review cannot pass as final',()=>{
 const order={stage:'Контроль качества',frameTechnician:'old',qualityRequest:{kind:'cam'},frameTechnicianStatus:'ОТК'};
 assert.throws(()=>assignmentChange(order,{...order,frameTechnician:'new',qualityRequest:null}),/assignment_under_review/);
 assert.equal(qualityApprovalChange({...order,qualityRequest:null},'',new Date().toISOString()),null);
});
test('deadline edits allow weekends once the production term has elapsed and reject early or invalid dates',()=>{
 const order={variants:[variant],createdAt:'2026-10-22T12:00:00Z'};
 for(const date of ['24.10.2026','31.02.2027','23.10.2026'])assert.ok(orderDeadlineError(order,date));
 assert.ok(orderDeadlineError(order,'01.10.2026',{notBefore:new Date('2026-10-23T12:00:00Z')}));
 for(const date of ['28.11.2026','29.11.2026','30.11.2026'])assert.equal(orderDeadlineError(order,date),'');
});
test('renamed jaw categories keep the Telegram jaw picker instead of ordinary tooth mode',()=>{
 const previous=structuredClone(workCatalog),renamed=structuredClone(workCatalog);renamed.find(c=>c.name==='Каппы').name='Шины и каппы';
 try{workCatalog.splice(0,workCatalog.length,...normalizeWorkCatalog(renamed,previous));assert.equal(telegramInternals.isJawSplitSelection('Шины и каппы','Каппа для отбеливания'),true);
 const analysis=telegramInternals.normalizeAnalysis({intent:'create_order',fields:{patient:'Тестовый Пациент',work:'Шины и каппы',material:'Каппа для отбеливания',dueDate:'2026-11-30',shade:'A2'}});
 assert.ok(telegramInternals.missingCreateFields(analysis).includes('челюсть для шаблона'));assert.ok(telegramInternals.createOrderChoiceMarkup(analysis).inline_keyboard.flat().some(b=>b.callback_data==='tgnew:jaw:upper'));
 }finally{workCatalog.splice(0,workCatalog.length,...previous);}
});

test('editing another field preserves separate bridges; replacing a socket service drops old explicit units',()=>{
 const original={...variant,toothMode:'Мост',selectedTeeth:[11,12,21,22],bridgeRanges:[[11,12],[21,22]]};
 const merged=mergeOrderVariant(original,{...original,bridgeRanges:[[11,12,21,22]]});assert.deepEqual(merged.bridgeRanges,original.bridgeRanges);
 const replacement=mergeOrderVariant({work:'Хирургические шаблоны',workOption:'Дополнительное гнездо под имплантант в хирургическом шаблоне',units:4},{work:variant.work,workOption:variant.workOption,selectedTeeth:[11]});assert.equal(replacement.units,undefined);
});
test('payment state is reconciled when an agreed order total changes',()=>{
 const previous={sum:'2 500 ₽',paidAmount:2500,paidAt:'2026-10-22T12:00:00Z',paymentStatus:'Оплачено'};
 const increased=reconcilePayment(previous,{...previous,sum:'4 000 ₽'});assert.equal(increased.paidAmount,2500);assert.equal(increased.paidAt,'');assert.equal(increased.paymentStatus,'Частично оплачено');
 const reduced=reconcilePayment(previous,{...previous,sum:'2 000 ₽'});assert.equal(reduced.paidAmount,2000);assert.equal(reduced.paymentStatus,'Оплачено');
});

test('chief unit price applies only to its line and survives subsequent revisions',()=>{
 const first={...variant,selectedTeeth:[11,12]},second={...variant,selectedTeeth:[21],unitPrice:900};
 const order={variants:[first,second],servicesTotal:7900,deliveryFee:0,urgent:true,urgency:{percent:20}};
 const options={allowUnitPriceEdits:true};
 const result=reviseOrderVariants(order,[{...first,unitPrice:1234.56},second],options);
 assert.deepEqual(result.variants.map(row=>row.amount),[2469.12,900]);
 assert.equal(result.servicesTotal,3369.12);
 assert.equal(result.deliveryFee,500);
 assert.equal(result.urgency.amount,773.82);
 assert.equal(reviseOrderServices({...order,...result},{teeth:[11,12,13]},{variantIndex:0}).variants[0].amount,3703.68);
 assert.equal(reviseOrderVariants(order,[{...first,unitPrice:0},second],options).servicesTotal,900);
 for(const price of [-1,1.234,'125',Infinity])assert.throws(()=>reviseOrderVariants(order,[{...first,unitPrice:price},second],options),/цену за единицу/);
 assert.equal(reconcilePayment({paidAt:'2026-01-01',sum:'100 ₽'},{sum:'150 ₽'}).paidAmount,100);
});
