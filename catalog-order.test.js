import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isLabImplantAnalog,implantAnalogRestorationTeeth,requiresRestorationShade,restorationToothConflict,requiresRestorationMaterial,restorationMaterialError,restorationMaterialLabel,requiresImplantSystem,implantSystems,prostheticSelectionError,workCatalog,productionDaysForOrder,productionDaysForSelection,normalizeWorkCatalog,reorderCatalogService,reorderCatalogCategory,restoreBuiltInAdditionalWorkOptions,isAdditionalJawSelection,isQuantityOnlyAdditionalWork,priceUnitsForSelection,estimateWork,siliconeKeySelectionError} from './work-catalog.js';
import {orderVariantConstructionLabel,orderWorkLabel,displayOrderId} from './order-list-utils.js';

test('human-facing order ids use compact format while preserving readable suffix',()=>{
 assert.equal(displayOrderId('CD-MVON8QHG-5793_W2'), 'MVON8QHG-5793_2');
 assert.equal(displayOrderId('CD-MVON8QHG-5793'), 'MVON8QHG-5793');
 assert.equal(displayOrderId({id:'CD-TEST_W12'}), 'TEST_12');
});

test('surgical socket quantity stays visible in service labels',()=>{
 const socket={work:'Хирургические шаблоны',workOption:'Дополнительное гнездо под имплантант в хирургическом шаблоне',selectedTeeth:[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],units:9};
 assert.equal(orderVariantConstructionLabel(socket), 'Дополнительное гнездо под имплантант в хирургическом шаблоне (9)');
 assert.equal(orderWorkLabel({work:'Хирургические шаблоны',variants:[socket]}), 'Хирургические шаблоны · Дополнительное гнездо под имплантант в хирургическом шаблоне (9)');
});

test('catalog reorder preserves service identity, prices, units and route metadata within a section',()=>{
 const catalog=structuredClone(workCatalog),original=structuredClone(catalog);
 catalog[0].options[0].camMethod='manufacturing';catalog[0].options[0].productionFlows={digital:['intake','cad','doctor','cam','quality','delivery','done']};
 const service=catalog[0].options[0],moved=reorderCatalogService(catalog,0,0,2);
 assert.equal(moved[0].options[2],service);assert.deepEqual(catalog[0].options.map(o=>o.id),original[0].options.map(o=>o.id));
 assert.equal(moved[1],catalog[1]);assert.equal(moved[0].options[2].price,service.price);assert.deepEqual(moved[0].options[2].productionFlows,service.productionFlows);
 const normalized=normalizeWorkCatalog(moved,catalog);assert.deepEqual(normalized[0].options.map(o=>o.id),moved[0].options.map(o=>o.id));
 assert.equal(normalized[0].pricingUnit,catalog[0].pricingUnit);
 assert.deepEqual(reorderCatalogService(moved,0,2,0),catalog);
 for(const args of [[0,-1,0],[0,0,20],[500,0,1],[0,0,0],[0,.5,1]])assert.equal(reorderCatalogService(catalog,...args),catalog);
});

test('catalog section reorder preserves each section and its services',()=>{
 const catalog=structuredClone(workCatalog),original=structuredClone(catalog),moved=reorderCatalogCategory(catalog,0,2);
 assert.equal(moved[2],catalog[0]);assert.equal(moved[0],catalog[1]);assert.equal(moved[0].options[0].id,original[1].options[0].id);
 assert.deepEqual(reorderCatalogCategory(moved,2,0),catalog);
 for(const args of [[-1,0],[0,500],[0,0],[0,.5]])assert.equal(reorderCatalogCategory(catalog,...args),catalog);
});

test('empty persisted additional-work section restores planning add-ons',()=>{
 const catalog=restoreBuiltInAdditionalWorkOptions(structuredClone(workCatalog).map(category=>category.name==='Дополнительные работы'?{...category,options:[]}:category));
 const extra=catalog.find(category=>category.name==='Дополнительные работы');
 assert.deepEqual(extra.options.map(option=>option.name),['Силиконовый ключ','Прозрачный силиконовый ключ']);
 assert.ok(extra.options.every(option=>option.price===0));
});

test('renamed jaw categories keep jaw-only selection before and after choosing each service',()=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const category=workCatalog.find(item=>item.name==='Ложки прикуса');
 const renamed={...structuredClone(category),name:'Ложки/прикуса',aliases:['Ложки прикуса']};
 const context={workCatalog:[renamed],isAdditionalJawSelection};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('const jawSplitCategories='),source.indexOf('const isQuantityOnlySelection=')),context);
 for(const name of [renamed.name,category.name,renamed.id]){
  assert.equal(vm.runInContext(`isJawSplitSelection(${JSON.stringify(name)},'')`,context),true);
  for(const option of category.options)assert.equal(vm.runInContext(`isJawSplitSelection(${JSON.stringify(name)},${JSON.stringify(option.name)})`,context),true);
 }
 const upper=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],lower=[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
 assert.equal(priceUnitsForSelection(renamed.name,upper,undefined,renamed.pricingUnit),1);
 assert.equal(priceUnitsForSelection(renamed.name,[...upper,...lower],undefined,renamed.pricingUnit),2);
});

test('additional work flow uses jaws or quantity only',()=>{
 const upper=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
 assert.equal(isAdditionalJawSelection('Дополнительные работы','Заживляющий протез (3D-печать), без учёта WAX UP'),true);
 assert.equal(isAdditionalJawSelection('Дополнительные работы','Шаблон для гингивопластики (без учёта WAX UP)'),true);
 assert.equal(isAdditionalJawSelection('Дополнительные работы','Силиконовый ключ'),true);
 assert.equal(isAdditionalJawSelection('Дополнительные работы','Прозрачный силиконовый ключ'),true);
 assert.equal(isQuantityOnlyAdditionalWork('Дополнительные работы','Армирование CоCr'),true);
 assert.equal(isQuantityOnlyAdditionalWork('Дополнительные работы','Анодирование'),true);
 assert.equal(priceUnitsForSelection('Дополнительные работы',upper,undefined,undefined,'Заживляющий протез (3D-печать), без учёта WAX UP'),1);
 assert.equal(priceUnitsForSelection('Дополнительные работы',[],3,undefined,'Армирование CоCr'),3);
});

test('new clinic components require a listed system, while historical variants stay readable',()=>{
 const component={work:'Протетика',workOption:'Титановое основание Geo Medi',selectedTeeth:[22,23]};
 assert.ok(requiresImplantSystem('Титановое основание (Geo, Корея)'));
 for(const option of workCatalog.find(category=>category.name==='Протетика').options){
  assert.ok(requiresImplantSystem(option.name));
  const variant={...component,workOption:option.name};
  assert.match(prostheticSelectionError([variant],{requireSystem:true}),/систему/);
  assert.equal(prostheticSelectionError([{...variant,implantSystem:'ADIN'}],{requireSystem:true}),'');
 }
 assert.equal(implantSystems.length,48);assert.equal(new Set(implantSystems).size,48);
 assert.equal(prostheticSelectionError([component]),'');
 for(const implantSystem of ['',undefined,'unknown'])assert.match(prostheticSelectionError([{...component,implantSystem}],{requireSystem:true}),/систему/);
 for(const implantSystem of implantSystems)assert.equal(prostheticSelectionError([{...component,implantSystem}],{requireSystem:true}),'');
});

test('titanium base add-ons are complete visible cart items with an initial quantity',()=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const names=['prostheticNoTeethOptions','isQuantityOnlySelection','isNoTeethSelection','variantNeedsNoTeeth','variantQuantityOnly','variantIsComplete','variantSignature'];
 const declarations=names.map(name=>source.split('\n').find(line=>line.startsWith(`const ${name}=`)||line.startsWith(`const ${name} =`))).join('\n');
 const action=source.slice(source.indexOf('function activeProstheticAddon('),source.indexOf('function addPlanningAddon('));
 for(const optionName of ['Титановое основание Geo Medi','Титановое основание Аналог']){
  const crown={work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[23,24],bridgeRanges:[],toothMode:'Одиночка'};
  const context={isLabImplantAnalog,requiresImplantSystem,implantSystems,workCatalog:structuredClone(workCatalog),isQuantityOnlyAdditionalWork,state:{orderVariants:[structuredClone(crown)]},currentVariantSaved:()=>true,currentVariant:()=>structuredClone(crown),workOptionName:o=>o.name,orderServiceCount:v=>v.length,allVariants:()=>context.state.orderVariants.length?context.state.orderVariants:[crown],notify:()=>{},resetCurrentVariant:()=>{},persistCurrentVariant:()=>{context.state.orderVariants.push(structuredClone(crown));return true}};
  vm.createContext(context);vm.runInContext(declarations+'\n'+action,context);context.addProstheticAddon(optionName);assert.equal(context.state.orderVariants.length,1);context.toggleProstheticAddonTooth(23);context.state.prostheticAddonDraft.implantSystem='ADIN';context.confirmProstheticAddon();
  const cart=JSON.parse(vm.runInContext('JSON.stringify(state.orderVariants.filter(variantIsComplete))',context));
  assert.equal(cart.length,2);assert.deepEqual(cart[0],crown);assert.equal(cart[1].workOption,optionName);assert.equal(cart[1].units,1);assert.deepEqual(cart[1].selectedTeeth,[23]);
  assert.equal(estimateWork({work:cart[1].work,option:optionName,units:cart[1].units}).amount,optionName.endsWith('Geo Medi')?4500:2500);
 }
});

test('titanium upsell cart displays chosen teeth with a fixed quantity; standalone items retain quantity controls',()=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('function variantCard('),source.indexOf('function orderDraft(){'));
 const context={restorationMaterialLabel,estimateWithPromo:()=>({amount:9000,baseAmount:9000}),variantNeedsNoTeeth:()=>true,variantUsesJawSplit:()=>false,variantQuantityOnly:()=>true,variantUnits:v=>v.units,escapeHtml:String,icon:()=>'',isSurgicalSocket:()=>false,isSurgicalTemplate:()=>false,promoPriceMarkup:()=> '9 000 ₽'};
 vm.createContext(context);vm.runInContext(body,context);
 const html=context.variantCard({work:'Протетика',workOption:'Титановое основание Geo Medi',selectedTeeth:[21,27],units:2,toothMode:'Одиночка'},1);
 assert.match(html,/Зубы: 21, 27/);assert(!html.includes('data-cart-quantity'));assert.match(html,/<dd>2<\/dd>/);
 const standalone=context.variantCard({work:'Протетика',workOption:'Титановое основание Geo Medi',selectedTeeth:[],units:2},1);
 assert(!standalone.includes('Зубы:'));assert.match(standalone,/data-cart-quantity="1"/);
});

test('titanium bases preserve selected quantities and price each element',()=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const declarations=['prostheticNoTeethOptions','isQuantityOnlySelection'].map(name=>source.split('\n').find(line=>line.startsWith(`const ${name}=`)||line.startsWith(`const ${name} =`))).join('\n');
 for(const [option,price] of [['Титановое основание Geo Medi',4500],['Титановое основание Аналог',2500]]){
  const context={isQuantityOnlyAdditionalWork,currentUsesJawSplit:()=>false,state:{work:'Протетика',workOption:option,toothMode:'Одиночка',selectedTeeth:[],bridgeRanges:[],form:{quantity:'3'}}};
  vm.createContext(context);vm.runInContext(declarations+'\n'+source.slice(source.indexOf('const currentVariant ='),source.indexOf('const variantSignature')),context);
  const variant=JSON.parse(vm.runInContext('JSON.stringify(currentVariant())',context));
  assert.equal(variant.units,3);assert.deepEqual(variant.selectedTeeth,[]);
  assert.equal(estimateWork({work:variant.work,option:variant.workOption,teeth:[],units:variant.units}).amount,price*3);
 }
});

test('cart quantity edits keep one current line and preserve other service quantities',()=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const action=source.slice(source.indexOf('function changeCartQuantity('),source.indexOf('function removeOrderVariant('));
 const current={work:'Дополнительные работы',workOption:'Армирование CоCr',units:1,selectedTeeth:[],bridgeRanges:[]};
 const sibling={...current,workOption:'Анодирование',units:3};
 const context={state:{orderVariants:[structuredClone(current),structuredClone(sibling)],form:{quantity:'1'}},render:()=>{},currentVariant:()=>({...current,units:Number(context.state.form.quantity)}),currentVariantBaseIndex:()=>0,variantQuantityOnly:v=>isQuantityOnlyAdditionalWork(v.work,v.workOption),variantSignature:JSON.stringify,variantUnits:v=>Number(v.units)||1,persistCurrentVariant:()=>{context.state.orderVariants[0]=context.currentVariant()}};
 vm.createContext(context);vm.runInContext(action,context);
 context.changeCartQuantity(0,1);assert.equal(context.state.orderVariants[0].units,2);assert.equal(context.state.form.quantity,'2');assert.equal(context.state.orderVariants.length,2);
 context.changeCartQuantity(1,1);assert.equal(context.state.orderVariants[1].units,4);assert.equal(context.state.form.quantity,'2');
 context.changeCartQuantity(0,-1);context.changeCartQuantity(0,-1);assert.equal(context.state.orderVariants[0].units,1);
 context.state.form.quantity='99';context.state.orderVariants[0].units=99;context.changeCartQuantity(0,1);assert.equal(context.state.orderVariants[0].units,99);
 context.variantQuantityOnly=()=>true;
 const bound={work:'Протетика',workOption:'Титановое основание Аналог',selectedTeeth:[37,38],units:2};context.state.orderVariants.push(bound);
 context.changeCartQuantity(2,1);context.changeCartQuantity(2,-1);assert.equal(context.state.orderVariants[2].units,2);assert.deepEqual(context.state.orderVariants[2].selectedTeeth,[37,38]);
});

test('saved service order reaches the clinic, survives restart and preserves commercial data and privileges',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cd-catalog-order-')),data=path.join(temp,'.data');fs.mkdirSync(data);
 const order={id:'OLD',work:'Планирование и диагностика',material:'Wax up цифровой',patient:'Пациент Тестовый',clinic:'Тестовая клиника',clinicId:'clinic',teeth:[11],status:'Новый',productionType:'digital',sum:'2 000 ₽',servicesTotal:2000,deliveryFee:0,createdAt:'2026-10-26T10:00:00Z',date:'30.11.2026',variants:[{work:'Планирование и диагностика',workOption:'Wax up цифровой',selectedTeeth:[11],unitPrice:2000}]};
 const catalog=structuredClone(workCatalog);catalog[0].options[0].camMethod='manufacturing';catalog[0].options[0].productionFlows={digital:['intake','cad','doctor','cam','quality','delivery','done']};
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders:[order],clients:[{id:'clinic',name:'Тестовая клиника',approved:true,promoCode:'SAME'}],employees:[{id:'worker',name:'Тестовый техник',status:'active',specialty:'CAD оператор'}],workCatalog:catalog,promoCodes:[{code:'SAME',active:true,name:'',prices:{'Планирование и диагностика|||Wax up цифровой':1500}}],orderOverrides:{},collectionVersions:{}}));
 fs.writeFileSync(path.join(data,'accounts.json'),'[]');fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','clinic','worker'].map(id=>['sha256:'+createHash('sha256').update(id).digest('hex'),{role:id==='chief'?'technician':id==='clinic'?'clinic':'worker',subjectId:id,expires:Date.now()+3600000}])));
 let child,errors='';const port=49000+Math.floor(Math.random()*1000);
 const start=async()=>{child=spawn(process.execPath,[path.resolve('server.js')],{cwd:temp,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATABASE_URL:process.env.CATALOG_TEST_DATABASE_URL||'',DATABASE_URL:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});child.stderr.on('data',c=>errors+=c);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(errors)),7000);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',c=>{if(String(c).includes('Create Dental:')){clearTimeout(timer);resolve()}})});};
 const stop=async()=>{if(child?.exitCode===null){const done=new Promise(resolve=>child.once('exit',resolve));child.kill();await done;}};
 t.after(async()=>{await stop();fs.rmSync(temp,{recursive:true,force:true});});await start();
 const api=async(user,body,version)=>{const r=await fetch(`http://127.0.0.1:${port}/api/portal${body?'/workCatalog':''}`,{method:body?'PUT':'GET',headers:{'X-Portal-Token':user,'Content-Type':'application/json',...(version===undefined?{}:{'X-Portal-Version':String(version)})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const ok=r=>{assert.ok(r.status>=200&&r.status<300,JSON.stringify(r));return r.body;};
 const before=ok(await api('chief')),clinicBefore=ok(await api('clinic')),next=reorderCatalogService(before.workCatalog,0,0,2),expected=next[0].options.map(o=>o.id);
 assert.equal((await api('clinic',next)).status,403);assert.equal((await api('worker',next)).status,403);
 ok(await api('chief',next,before.collectionVersions.workCatalog||0));
 const after=ok(await api('chief')),clinic=ok(await api('clinic'));
 assert.deepEqual(after.workCatalog[0].options.map(o=>o.id),expected);assert.deepEqual(clinic.workCatalog[0].options.map(o=>o.id),expected);
 assert.deepEqual(clinic.orders,clinicBefore.orders);assert.deepEqual(clinic.orderOverrides,clinicBefore.orderOverrides);assert.deepEqual(clinic.promoPrices,clinicBefore.promoPrices);
 assert.deepEqual(after.workCatalog[0].options.find(o=>o.id===before.workCatalog[0].options[0].id),before.workCatalog[0].options[0]);
 const businessData=items=>items.map(({_revision,...category})=>category);assert.deepEqual(businessData(after.workCatalog.slice(1)),businessData(before.workCatalog.slice(1)));
 assert.equal((await api('chief',before.workCatalog,before.collectionVersions.workCatalog||0)).status,409);
 await stop();await start();assert.deepEqual(ok(await api('clinic')).workCatalog[0].options.map(o=>o.id),expected);
});


test('clinic cart removes the first saved or current service without deleting siblings',()=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const removal=source.slice(source.indexOf('function reconcileImplantAnalogTeeth('),source.indexOf('function addCurrentOrderToCart()'));
 const service=name=>({work:'Реставрации',workOption:name,selectedTeeth:[21],bridgeRanges:[],toothMode:'Одиночка'});
 const first=service('Первая'),second=service('Вторая'),third=service('Третья');
 const harness=(saved,current)=>{
  const context={isLabImplantAnalog,implantAnalogRestorationTeeth,state:{orderVariants:structuredClone(saved)},current:structuredClone(current),resetCount:0};
  context.currentVariant=()=>context.current;
  context.variantSignature=v=>JSON.stringify(v);
  context.variantIsComplete=v=>Boolean(v?.work&&v?.workOption&&v?.selectedTeeth?.length);
  context.currentVariantSaved=()=>context.state.orderVariants.some(v=>JSON.stringify(v)===JSON.stringify(context.current));
  context.currentSurgicalGuideIncluded=()=>false;
  context.isSurgicalTemplate=()=>false;
  context.resetCurrentVariant=()=>{context.current={};context.resetCount++};
  vm.createContext(context);vm.runInContext(removal,context);
  return context;
 };
 const unsaved=harness([],first);unsaved.removeOrderVariant(0);
 assert.deepEqual(unsaved.state.orderVariants,[]);assert.equal(unsaved.resetCount,1);assert.deepEqual(unsaved.current,{});
 const selectedFirst=harness([first,second],first);selectedFirst.removeOrderVariant(0);
 assert.deepEqual(selectedFirst.state.orderVariants,[second]);assert.equal(selectedFirst.resetCount,1);
 const otherCurrent=harness([first,second],third);otherCurrent.removeOrderVariant(0);
 assert.deepEqual(otherCurrent.state.orderVariants,[second]);assert.deepEqual(otherCurrent.current,third);assert.equal(otherCurrent.resetCount,0);
 const unsavedLast=harness([second],third);unsavedLast.removeOrderVariant(1);
 assert.deepEqual(unsavedLast.state.orderVariants,[second]);assert.equal(unsavedLast.resetCount,1);
 const invalid=harness([first],third);invalid.removeOrderVariant(9);
 assert.deepEqual(invalid.state.orderVariants,[first]);assert.deepEqual(invalid.current,third);
});

test('different restorations keep independent teeth in either selection order',async t=>{
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const constants=['prostheticNoTeethOptions','isQuantityOnlySelection','variantSignature','currentVariantSaved','cloneVariant'].map(name=>source.split('\n').find(line=>line.startsWith(`const ${name} =`)||line.startsWith(`const ${name}=`))).join('\n');
 const projection=source.slice(source.indexOf('const currentVariantBaseIndex ='),source.indexOf('const serviceSubtotalEstimate ='));
 const actions=source.slice(source.indexOf('function persistCurrentVariant(){'),source.indexOf('function addProstheticAddon('));
 const addons=source.slice(source.indexOf('function activeProstheticAddon('),source.indexOf('function addSurgicalSocket('));
 const teethActions=source.slice(source.indexOf('function syncBridgeSelection(){'),source.indexOf('function advanceOrderStep(){'));
 const reset=source.slice(source.indexOf('function resetCurrentVariant('),source.indexOf('function resetOrderDraft('));
 const removal=source.slice(source.indexOf('function reconcileImplantAnalogTeeth('),source.indexOf('function addCurrentOrderToCart()'));
 const create=()=>{
  const context={isLabImplantAnalog,implantAnalogRestorationTeeth,state:{work:'Реставрации',workOption:'',selectedTeeth:[],bridgeRanges:[],bridgeStart:null,toothMode:'Одиночка',currentVariantBase:null,orderVariants:[],form:{}},upperTeeth:[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],lowerTeeth:[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38],variantIsComplete:v=>Boolean(v?.work&&v?.workOption&&v?.selectedTeeth?.length),currentSurgicalGuideIncluded:()=>false,isNoTeethSelection:()=>false,currentUsesJawSplit:()=>false,isSurgicalTemplate:()=>false,orderServiceCount:vs=>vs.length,notify:()=>{},render:()=>{},currentProductionDays:()=>7,escapeHtml:String,workCatalog:[{name:'Протетика',options:['Аналог имплантата (лабораторный)','Абатмент','Другой абатмент','Титановое основание Geo Medi','Титановое основание Аналог']},{name:'Дополнительные работы',options:['Силиконовый ключ']}],workOptionName:o=>o,refreshOrderBuilder:()=>{},notifyWithoutRender:()=>{}};
  context.requiresRestorationShade=requiresRestorationShade;context.requiresRestorationMaterial=requiresRestorationMaterial;context.restorationMaterialError=restorationMaterialError;context.requiresImplantSystem=requiresImplantSystem;context.implantSystems=implantSystems;context.isQuantityOnlyAdditionalWork=isQuantityOnlyAdditionalWork;
  context.siliconeKeySelectionError=siliconeKeySelectionError;
  vm.createContext(context);vm.runInContext(constants+'\n'+source.slice(source.indexOf('const currentVariant ='),source.indexOf('const variantSignature'))+projection+'\n'+reset+'\n'+actions+'\n'+addons+'\n'+teethActions+'\n'+removal,context);
  context.cart=()=>JSON.parse(vm.runInContext('JSON.stringify(allVariants().filter(variantIsComplete))',context));
  context.clickTooth=n=>context.selectOrderTooth(n);
  return context;
 };
 const slav='Реставрация по Славичеку',zirconia='Цирконий';
 const browsed=create();browsed.clickTooth(26);
 browsed.chooseOrderWorkOption(slav);assert.deepEqual(browsed.cart(),[]);assert.equal(browsed.state.workOptionCollapsed,false);
 browsed.chooseOrderWorkOption(slav);assert.equal(browsed.state.workOptionCollapsed,true);
 browsed.chooseOrderWorkOption(slav);assert.equal(browsed.state.workOptionCollapsed,false);
 browsed.chooseOrderWorkOption(zirconia);assert.deepEqual(browsed.cart(),[]);
 browsed.addPriceOptionToCart(zirconia);browsed.addPriceOptionToCart(zirconia);
 assert.deepEqual(browsed.cart().map(v=>[v.workOption,v.selectedTeeth]),[[zirconia,[26]]]);
 // The formula survives category navigation, including quantity-only and per-jaw items.
 const navigation=create();navigation.clickTooth(26);navigation.addPriceOptionToCart(slav);
 navigation.chooseOrderWork('Дополнительные работы');navigation.chooseOrderWorkOption('Анодирование');
 assert.deepEqual(Array.from(navigation.state.selectedTeeth),[26]);
 assert.deepEqual(Array.from(vm.runInContext('currentVariant().selectedTeeth',navigation)),[]);
 navigation.chooseOrderWork('Каппы');navigation.currentUsesJawSplit=()=>true;
 assert.deepEqual(Array.from(vm.runInContext('currentVariant().selectedTeeth',navigation)),navigation.upperTeeth);
 navigation.chooseOrderWork('Реставрации');navigation.currentUsesJawSplit=()=>false;
 assert.deepEqual(Array.from(navigation.state.selectedTeeth),[26]);
 navigation.chooseOrderWorkOption(zirconia);navigation.clickTooth(26);
 assert.deepEqual(Array.from(navigation.state.selectedTeeth),[]);assert.deepEqual(navigation.cart()[0].selectedTeeth,[26]);
 const jaws=create();jaws.state.toothMode='Челюсть';jaws.selectWorkOption(slav);jaws.clickTooth(11);jaws.clickTooth(41);assert.deepEqual(jaws.cart(),[]);jaws.addPriceOptionToCart(slav);jaws.selectWorkOption(zirconia);assert.equal(jaws.state.orderVariants[0].selectedTeeth.length,32);
 const clearedJaw=create();clearedJaw.state.toothMode='Челюсть';clearedJaw.selectWorkOption(slav);clearedJaw.clickTooth(11);clearedJaw.clickTooth(11);clearedJaw.addPriceOptionToCart(slav);assert.equal(clearedJaw.state.orderVariants.length,0);
 const freshQuantity=create();freshQuantity.state.form.quantity='4';freshQuantity.selectWorkOption(slav);assert.equal(freshQuantity.state.form.quantity,'1');
 const assertSeparate=c=>assert.deepEqual(c.cart().map(v=>[v.workOption,v.selectedTeeth]),[[slav,[26]],[zirconia,[25]]]);
 const teethFirst=create();teethFirst.clickTooth(26);teethFirst.addPriceOptionToCart(slav);teethFirst.clickTooth(25);teethFirst.addPriceOptionToCart(zirconia);assertSeparate(teethFirst);
 const serviceFirst=create();serviceFirst.selectWorkOption(slav);serviceFirst.clickTooth(26);assert.deepEqual(serviceFirst.cart(),[]);serviceFirst.addPriceOptionToCart(slav);serviceFirst.selectWorkOption(zirconia);assert.deepEqual(Array.from(serviceFirst.state.selectedTeeth),[26]);serviceFirst.clickTooth(25);serviceFirst.addPriceOptionToCart(zirconia);assertSeparate(serviceFirst);
 const multi=create();multi.clickTooth(26);multi.addPriceOptionToCart(slav);multi.clickTooth(25);assert.deepEqual(multi.cart()[0].selectedTeeth,[26]);multi.addPriceOptionToCart(slav);
 assert.deepEqual(multi.cart().map(v=>[v.workOption,v.selectedTeeth]),[[slav,[25,26]]]);
 multi.clickTooth(24);multi.removeOrderVariant(0);assert.deepEqual(multi.cart(),[]);
 const next=create();next.clickTooth(26);next.addPriceOptionToCart(slav);next.addOrderVariant();next.state.work='Реставрации';next.clickTooth(25);next.addPriceOptionToCart(zirconia);assertSeparate(next);
 const added=create();added.clickTooth(21);added.addPriceOptionToCart(slav);added.addOrderVariant();
 assert.equal(added.state.work,'Реставрации');assert.equal(added.state.workOption,'');assert.deepEqual(Array.from(added.state.selectedTeeth),[21]);
 added.clickTooth(28);added.addPriceOptionToCart(zirconia);
 assert.deepEqual(added.cart().map(v=>v.selectedTeeth),[[21],[28]]);
 // An upsell remains a draft until its target teeth are explicitly confirmed.
 const accessory=create();accessory.clickTooth(21);accessory.clickTooth(26);accessory.addPriceOptionToCart(slav);accessory.addProstheticAddon('Титановое основание Geo Medi');
 assert.equal(accessory.cart().length,1);assert.deepEqual(Array.from(accessory.state.prostheticAddonDraft.selectedTeeth),[]);
 accessory.confirmProstheticAddon();assert.equal(accessory.cart().length,1);
 accessory.toggleProstheticAddonTooth(21);accessory.confirmProstheticAddon();assert.equal(accessory.cart().length,1);accessory.state.prostheticAddonDraft.implantSystem='Astra Tech EV';accessory.confirmProstheticAddon();
 assert.deepEqual(accessory.cart().map(v=>v.selectedTeeth),[[21,26],[21]]);
 assert.deepEqual(Array.from(accessory.state.selectedTeeth),[21,26]);assert.equal(accessory.state.workOption,slav);
 assert.equal(accessory.activeProstheticAddon().optionName,'Титановое основание Geo Medi');
 assert.deepEqual(Array.from(accessory.activeProstheticAddon().selectedTeeth),[]);
 accessory.confirmProstheticAddon();assert.equal(accessory.cart().length,2);
 accessory.addProstheticAddon('Титановое основание Geo Medi');assert.equal(accessory.activeProstheticAddon(),null);
 // A second component can target another tooth without modifying the restoration.
 accessory.addProstheticAddon('Другой абатмент');accessory.toggleProstheticAddonTooth(21);
 assert.deepEqual(Array.from(accessory.state.prostheticAddonDraft.selectedTeeth),[]);
 assert.match(accessory.prostheticAddonEditor('Другой абатмент',1),/disabled title="Для этого зуба уже добавлена комплектующая"/);
 accessory.toggleProstheticAddonTooth(26);assert.match(accessory.prostheticAddonEditor('Другой абатмент',1),/implant-system-select/);accessory.confirmProstheticAddon();assert.equal(accessory.cart().length,2);accessory.state.prostheticAddonDraft.implantSystem='ADIN';accessory.confirmProstheticAddon();
 assert.deepEqual(accessory.cart().map(v=>v.selectedTeeth),[[21,26],[21],[26]]);
 assert.deepEqual(accessory.cart().slice(1).map(v=>v.implantSystem),['Astra Tech EV','ADIN']);
 const analog='Аналог имплантата (лабораторный)';
 // The direct menu entry cannot add analogs without selected restorations.
 const independent=create();independent.chooseOrderWork('');
 independent.addProstheticAddon(analog);independent.toggleProstheticAddonTooth(37);
 independent.setProstheticAddonSystem('ADIN',37);independent.confirmProstheticAddon();
 assert.deepEqual(Array.from(independent.prostheticAddonTeeth(analog)),[]);
 assert.deepEqual(independent.cart(),[]);
 const overlap=create();overlap.clickTooth(21);overlap.addPriceOptionToCart(slav);
 overlap.addProstheticAddon('Абатмент');overlap.toggleProstheticAddonTooth(21);overlap.activeProstheticAddon().implantSystem='ADIN';overlap.confirmProstheticAddon();
 overlap.addProstheticAddon(analog);overlap.toggleProstheticAddonTooth(21);overlap.toggleProstheticAddonTooth(37);
 assert.deepEqual(Array.from(overlap.activeProstheticAddon().selectedTeeth),[21]);
 assert.equal(overlap.prostheticAddonSystem(overlap.activeProstheticAddon(),21),'ADIN');
 overlap.confirmProstheticAddon();
 assert.deepEqual(overlap.cart().at(-1).selectedTeeth,[21]);
 assert.equal(prostheticSelectionError(overlap.cart(),{requireTeeth:true,requireSystem:true}),'');
 assert.match(prostheticSelectionError([...overlap.cart(),overlap.cart().at(-1)]),/уже выбран аналог/);
 overlap.toggleProstheticAddonTooth(21);assert.deepEqual(Array.from(overlap.activeProstheticAddon().selectedTeeth),[]);
 // Systems are inherited by tooth, never from another tooth or for the whole order.
 const scoped=create();[13,14,26].forEach(tooth=>scoped.clickTooth(tooth));scoped.addPriceOptionToCart(slav);
 scoped.addProstheticAddon('Титановое основание Geo Medi');scoped.toggleProstheticAddonTooth(26);scoped.setProstheticAddonSystem('Ankylos');scoped.confirmProstheticAddon();
 scoped.addProstheticAddon('Другой абатмент');scoped.toggleProstheticAddonTooth(13);scoped.setProstheticAddonSystem('ADIN');scoped.confirmProstheticAddon();
 scoped.addProstheticAddon(analog);
 assert.deepEqual(Array.from(scoped.prostheticAddonTeeth(analog)),[13,14,26]);
 assert.deepEqual(Array.from(scoped.prostheticAddonEditor(analog,1).matchAll(/data-action="prosthetic-addon-tooth" data-value="(\d+)"/g),match=>Number(match[1])),[13,14,26]);
 assert.equal(scoped.cart().length,3);assert.deepEqual(Array.from(scoped.activeProstheticAddon().selectedTeeth),[]);
 [26,13,14,37].forEach(tooth=>scoped.toggleProstheticAddonTooth(tooth));
 assert.deepEqual(Array.from(scoped.activeProstheticAddon().selectedTeeth),[13,14,26]);
 assert.equal(scoped.prostheticAddonSystem(scoped.activeProstheticAddon(),26),'Ankylos');
 assert.equal(scoped.prostheticAddonSystem(scoped.activeProstheticAddon(),13),'ADIN');
 assert.equal(scoped.prostheticAddonSystem(scoped.activeProstheticAddon(),14),'');
 scoped.confirmProstheticAddon();assert.equal(scoped.cart().length,3);
 scoped.setProstheticAddonSystem('Ankylos',14);scoped.confirmProstheticAddon();
 const mixedAnalogs=scoped.cart().filter(variant=>isLabImplantAnalog(variant.workOption));
 assert.deepEqual(mixedAnalogs.map(variant=>[variant.implantSystem,variant.selectedTeeth]).sort(),[['ADIN',[13]],['Ankylos',[14,26]]]);
 assert.ok(mixedAnalogs.every(variant=>variant.toothMode==='Одиночка'&&variant.bridgeRanges.length===0));
 assert.equal(prostheticSelectionError(scoped.cart(),{requireTeeth:true,requireSystem:true}),'');
 assert.deepEqual(scoped.cart().filter(variant=>!isLabImplantAnalog(variant.workOption)).map(variant=>variant.selectedTeeth),[[13,14,26],[26],[13]]);
 // Manual corrections survive rendering and deselection/reselection of the tooth.
 const overridden=create();[13,26].forEach(tooth=>overridden.clickTooth(tooth));overridden.addPriceOptionToCart(slav);
 overridden.addProstheticAddon('Абатмент');overridden.toggleProstheticAddonTooth(26);overridden.setProstheticAddonSystem('Ankylos');overridden.confirmProstheticAddon();
 overridden.addProstheticAddon(analog);overridden.toggleProstheticAddonTooth(26);overridden.setProstheticAddonSystem('Osstem',26);
 overridden.prostheticAddonEditor(analog,1);overridden.toggleProstheticAddonTooth(26);overridden.toggleProstheticAddonTooth(26);overridden.toggleProstheticAddonTooth(13);
 assert.equal(overridden.prostheticAddonSystem(overridden.activeProstheticAddon(),26),'Osstem');
 assert.equal(overridden.prostheticAddonSystem(overridden.activeProstheticAddon(),13),'');
 overridden.toggleProstheticAddonTooth(13);overridden.confirmProstheticAddon();
 assert.equal(overridden.cart().at(-1).implantSystem,'Osstem');assert.equal(overridden.cart()[1].implantSystem,'Ankylos');
 // A stale tooth in the draft cannot bypass the visible selection boundary.
 const stale=create();stale.clickTooth(26);stale.addPriceOptionToCart(slav);stale.addProstheticAddon(analog);stale.toggleProstheticAddonTooth(26);stale.setProstheticAddonSystem('Ankylos',26);
 stale.activeProstheticAddon().selectedTeeth.push(37);stale.confirmProstheticAddon();
 assert.deepEqual(stale.cart().at(-1).selectedTeeth,[26]);
 // Splitting an analog by system observes the ten-service limit atomically.
 const limited=create();[13,26].forEach(tooth=>limited.clickTooth(tooth));limited.addPriceOptionToCart(slav);
 for(let index=0;index<8;index++)limited.state.orderVariants.push({work:'Планирование и диагностика',workOption:'Wax up '+index,selectedTeeth:[11],bridgeRanges:[],toothMode:'Одиночка'});
 limited.addProstheticAddon(analog);limited.toggleProstheticAddonTooth(13);limited.toggleProstheticAddonTooth(26);limited.setProstheticAddonSystem('ADIN',13);limited.setProstheticAddonSystem('Ankylos',26);
 limited.confirmProstheticAddon();assert.equal(limited.cart().length,9);assert.ok(limited.cart().every(variant=>!isLabImplantAnalog(variant.workOption)));
 limited.setProstheticAddonSystem('Ankylos',13);limited.confirmProstheticAddon();assert.equal(limited.cart().length,10);assert.deepEqual(limited.cart().at(-1).selectedTeeth,[13,26]);
 // The removed main entry cannot create an analog without an active restoration.
 const direct=create();direct.clickTooth(26);direct.addPriceOptionToCart(slav);direct.clickTooth(13);direct.addPriceOptionToCart(zirconia);direct.chooseOrderWork('');
 direct.addProstheticAddon(analog);assert.equal(direct.activeProstheticAddon(),null);assert.deepEqual(Array.from(direct.prostheticAddonTeeth(analog)),[]);
 direct.toggleProstheticAddonTooth(26);direct.confirmProstheticAddon();assert.equal(direct.cart().length,2);
 await t.test('saving narrowed restoration teeth updates its analog quantity and preserves the manual system',()=>{
  const edited=create();[13,26].forEach(tooth=>edited.clickTooth(tooth));edited.addPriceOptionToCart(slav);
  edited.addProstheticAddon(analog);[13,26].forEach(tooth=>{edited.toggleProstheticAddonTooth(tooth);edited.setProstheticAddonSystem('Osstem',tooth)});edited.confirmProstheticAddon();
  Object.assign(edited.state.orderVariants[1],{units:2,unitPrice:500,amount:1000});
  edited.clickTooth(26);
  assert.deepEqual(edited.cart()[1].selectedTeeth,[13,26],'unsaved formula changes must not change the cart');
  assert.equal(edited.persistCurrentVariant(),true);
  const [crown,component]=edited.cart();
  assert.deepEqual(crown.selectedTeeth,[13]);assert.deepEqual(component.selectedTeeth,[13]);
  assert.equal(component.units,1);assert.equal(component.unitPrice,500);assert.equal(component.amount,500);assert.equal(component.implantSystem,'Osstem');
 });
 await t.test('removing a restoration prunes only its teeth from a previously shared analog line',()=>{
  const removed=create();removed.clickTooth(13);removed.addPriceOptionToCart(slav);removed.clickTooth(26);removed.addPriceOptionToCart(zirconia);
  // The old main-menu flow could save one analog line spanning several restorations.
  removed.state.orderVariants.push({work:'Протетика',workOption:analog,selectedTeeth:[13,26],toothMode:'Одиночка',bridgeRanges:[],implantSystem:'Ankylos',units:2,unitPrice:500,amount:1000});
  removed.removeOrderVariant(0);
  const [sibling,component]=removed.cart();
  assert.equal(sibling.workOption,zirconia);assert.deepEqual(sibling.selectedTeeth,[26]);
  assert.deepEqual(component.selectedTeeth,[26]);assert.equal(component.units,1);assert.equal(component.amount,500);assert.equal(component.implantSystem,'Ankylos');
  removed.removeOrderVariant(0);assert.deepEqual(removed.cart(),[],'removing the last parent must remove the now-empty analog');
 });
 await t.test('unrelated service edits preserve legacy standalone analogs and still prune newly orphaned teeth',()=>{
  const legacy=create();legacy.clickTooth(26);legacy.addPriceOptionToCart(slav);
  legacy.addProstheticAddon(analog);legacy.toggleProstheticAddonTooth(26);legacy.setProstheticAddonSystem('Ankylos',26);legacy.confirmProstheticAddon();
  const historical={work:'Протетика',workOption:analog,selectedTeeth:[37],toothMode:'Одиночка',bridgeRanges:[],implantSystem:'ADIN',units:1,unitPrice:500,amount:500};
  legacy.state.orderVariants.push(structuredClone(historical));
  legacy.chooseOrderWork('Планирование и диагностика');legacy.addPriceOptionToCart('Wax up цифровой');legacy.clickTooth(11);assert.equal(legacy.persistCurrentVariant(),true);
  assert.deepEqual(legacy.cart().filter(v=>isLabImplantAnalog(v.workOption)).map(v=>v.selectedTeeth),[[26],[37]]);
  assert.deepEqual(legacy.cart().find(v=>v.selectedTeeth.includes(37)),historical);
  legacy.removeOrderVariant(legacy.cart().findIndex(v=>v.work==='Планирование и диагностика'));
  assert.deepEqual(legacy.cart().find(v=>v.selectedTeeth.includes(37)),historical);
  legacy.removeOrderVariant(0);assert.deepEqual(legacy.cart(),[historical]);
 });
 const pmma='PMMA коронка CAD/CAM';
 for(const tooth of [17,11])accessory.clickTooth(tooth);
 accessory.addPriceOptionToCart(pmma);
 assert.deepEqual(accessory.cart().at(-1).selectedTeeth,[11,17]);
 assert.deepEqual(Array.from(accessory.state.selectedTeeth),[11,17,21,26]);
 assert.equal(restorationToothConflict(accessory.cart()),'');
 accessory.addPriceOptionToCart('Ещё одна реставрация');
 assert.equal(accessory.cart().length,4);
 assert.ok(restorationToothConflict([...accessory.cart(),{work:'Реставрации',selectedTeeth:[26]}]));
 accessory.removeOrderVariant(0);accessory.addPriceOptionToCart('Ещё одна реставрация');
 assert.deepEqual(accessory.cart().at(-1).selectedTeeth,[21,26]);
 const bridge=create();bridge.clickTooth(26);bridge.addPriceOptionToCart(slav);
 bridge.state.toothMode='Мост';bridge.state.bridgeRanges=[[25,26,27]];bridge.state.selectedTeeth=[25,26,27];
 bridge.addPriceOptionToCart(pmma);assert.equal(bridge.cart().length,1);
 bridge.state.bridgeRanges=[[11,12]];bridge.state.selectedTeeth=[11,12];
 bridge.addPriceOptionToCart(pmma);assert.deepEqual(bridge.cart().at(-1).bridgeRanges,[[11,12]]);
 // Cancelling or changing the source selection must not add an unintended item.
 const cancelled=create();cancelled.clickTooth(21);cancelled.addPriceOptionToCart(slav);cancelled.addProstheticAddon('Абатмент');cancelled.state.prostheticAddonDraft=null;cancelled.confirmProstheticAddon();assert.equal(cancelled.cart().length,1);
 const changed=create();changed.clickTooth(21);changed.addPriceOptionToCart(slav);changed.addProstheticAddon('Абатмент');changed.toggleProstheticAddonTooth(21);changed.clickTooth(26);changed.confirmProstheticAddon();assert.equal(changed.cart().length,1);
 for(const name of ['Титановое основание Geo Medi','Титановое основание Аналог']){
  const base=create();base.clickTooth(21);base.clickTooth(26);base.clickTooth(27);base.addPriceOptionToCart(slav);base.addProstheticAddon(name);base.toggleProstheticAddonTooth(21);base.toggleProstheticAddonTooth(27);base.state.prostheticAddonDraft.implantSystem='Osstem';base.confirmProstheticAddon();
  const item=base.cart()[1];assert.deepEqual(item.selectedTeeth,[21,27]);assert.equal(item.units,2);assert.equal(item.toothMode,'Одиночка');assert.deepEqual(item.bridgeRanges,[]);
 }
 // Refractory restorations never offer or confirm crown components, including stale drafts.
 for(const name of ['Реставрация на рефракторе','Коронка, винир на рефракторе']){
  const refractory=create();refractory.clickTooth(21);refractory.addPriceOptionToCart(name);refractory.addProstheticAddon('Абатмент');
  assert.equal(refractory.state.prostheticAddonDraft,null);assert.equal(refractory.cart().length,1);
  refractory.state.prostheticAddonDraft={optionName:'Абатмент',sourceSignature:JSON.stringify(refractory.cart()[0]),selectedTeeth:[21]};
  assert.equal(refractory.activeProstheticAddon(),null);refractory.confirmProstheticAddon();assert.equal(refractory.cart().length,1);
 }
 const bridgeAddon=create();bridgeAddon.state.toothMode='Мост';bridgeAddon.selectWorkOption(slav);bridgeAddon.clickTooth(21);bridgeAddon.clickTooth(23);bridgeAddon.addPriceOptionToCart(slav);bridgeAddon.addProstheticAddon('Абатмент');bridgeAddon.toggleProstheticAddonTooth(21);bridgeAddon.state.prostheticAddonDraft.implantSystem='Straumann Bone Level';bridgeAddon.confirmProstheticAddon();
 assert.deepEqual(bridgeAddon.cart()[0].selectedTeeth,[21,22,23]);assert.deepEqual(bridgeAddon.cart()[1].selectedTeeth,[21]);assert.deepEqual(bridgeAddon.cart()[1].bridgeRanges,[]);
 const planning=create();planning.state.work='Планирование и диагностика';planning.clickTooth(21);planning.addPriceOptionToCart('Wax up');planning.addPlanningAddon('Силиконовый ключ');
 assert.equal(planning.state.work,'Планирование и диагностика');assert.deepEqual(Array.from(planning.state.selectedTeeth),[21]);assert.deepEqual(planning.cart().map(v=>v.selectedTeeth),[[21],planning.upperTeeth]);
 for(const [teeth,jaws] of [[[46,47,48],['lower']],[[11,46],['upper','lower']]]){
  const p=create();p.state.work='Планирование и диагностика';teeth.forEach(tooth=>p.clickTooth(tooth));p.addPriceOptionToCart('Wax up');p.addPlanningAddon('Силиконовый ключ');
  const [wax,key]=p.cart();assert.deepEqual(wax.selectedTeeth,teeth);assert.deepEqual(key.selectedTeeth,jaws.flatMap(jaw=>jaw==='upper'?p.upperTeeth:p.lowerTeeth));assert.equal(key.toothMode,'Челюсть');assert.deepEqual(key.bridgeRanges,[]);assert.equal(siliconeKeySelectionError([key]),'');
  p.state.work='Планирование и диагностика';p.addPriceOptionToCart('Wax up');p.addPlanningAddon('Силиконовый ключ');assert.equal(p.cart().filter(v=>v.workOption==='Силиконовый ключ').length,1);
 }
 const bridges=create();bridges.state.toothMode='Мост';bridges.selectWorkOption(slav);bridges.clickTooth(26);assert.equal(bridges.state.orderVariants.length,0);bridges.clickTooth(24);bridges.addPriceOptionToCart(slav);bridges.selectWorkOption(zirconia);bridges.clickTooth(14);bridges.clickTooth(12);bridges.addPriceOptionToCart(zirconia);
 assert.deepEqual(bridges.cart().map(v=>[v.workOption,v.selectedTeeth]),[[slav,[24,25,26]],[zirconia,[12,13,14]]]);
 assert.deepEqual(bridges.cart()[1].bridgeRanges,[[14,13,12]]);
});

test('restoration production terms count units by tier across service lines of the same material',()=>{
  const work='Реставрации';
  const position=(tier,material,units)=>({work,workOption:`Реставрация из ${material} (${tier})`,units});
  for(const material of ['дисиликата лития','ZrO2','дисиликата лития / ZrO2']){
    for(const [tier,units,days] of [['стандарт',6,8],['стандарт',7,10],['мастер',10,10],['мастер',11,14]]){
      const row=position(tier,material,units);
      assert.equal(productionDaysForOrder({variants:[row]}),days);
      assert.equal(productionDaysForSelection(work,row.workOption,[],units),days);
      assert.equal(productionDaysForOrder({work,material:row.workOption,quantity:units}),days);
    }
  }
  const lines=[position('стандарт','ZrO2',4),position('стандарт','ZrO2',3)];
  assert.equal(productionDaysForOrder({variants:lines}),10);
  lines.push(position('мастер','ZrO2',5));
  assert.equal(productionDaysForOrder({variants:lines}),10);
  lines.push(position('мастер','ZrO2',6));
  assert.equal(productionDaysForOrder({variants:lines}),14);
});
