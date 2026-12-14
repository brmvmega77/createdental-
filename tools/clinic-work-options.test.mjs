import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {workCatalog,isLabImplantAnalog,requiresRestorationMaterial,restorationMaterialError} from '../work-catalog.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
function chooser(work='',workOption='',extraPart,savedVariants=[]){
 const state={work,workOption,orderVariants:structuredClone(savedVariants)},catalog=structuredClone(workCatalog),category=catalog.find(item=>item.name===work);
 if(workOption&&category&&!category.options.some(option=>option.name===workOption))category.options.push({name:workOption,price:18000});
 if(extraPart)catalog.find(item=>item.name==='Протетика').options.push(extraPart);
 const before=structuredClone(catalog);
 const context={state,isLabImplantAnalog,requiresRestorationMaterial,restorationMaterialError,icon:()=>'<svg></svg>',currentVariantSaved:()=>false,currentSurgicalGuideIncluded:()=>false,workCatalog:catalog,selectedWork:()=>catalog.find(item=>item.name===state.work),currentVariant:()=>({...state,selectedTeeth:[21]}),escapeHtml:String,workOptionName:option=>option.name,variantIsComplete:()=>true,orderServiceCount:items=>items.length,allVariants:()=>state.orderVariants,isSurgicalTemplate:()=>false,variantJawCount:()=>0,hasSurgicalJaw:()=>false,SURGICAL_SOCKETS_PER_JAW:16,SURGICAL_TEMPLATE_CATEGORY:'Хирургические шаблоны',SURGICAL_SOCKET_OPTION:'Гнездо',promoPriceFor:()=>null,promoPriceMarkup:(_base,price)=>String(price),activePromoCode:'',activeProstheticAddon:()=>null,prostheticAddonEditor:()=>''};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function allowsProstheticAddons('),source.indexOf('function prostheticOccupiedTeeth('))+'\n'+source.slice(source.indexOf('function workChooser(){'),source.indexOf('function variantCard(')),context);
 const html=context.workChooser();assert.deepEqual(catalog,before);return {html,catalog,context};
}
test('clinic work menu hides standalone prosthetics without removing its shared catalogue',()=>{
 const {html,catalog}=chooser();
 assert.doesNotMatch(html,/data-value="Протетика"/);
 for(const category of catalog.filter(item=>item.name!=='Протетика'))assert.ok(html.includes(`data-value="${category.name}"`));
 assert.ok(catalog.find(item=>item.name==='Протетика').options.length);
});
test('a configured lab analog is available as a crown addition but not a main work category',()=>{
 const name='Аналог имплантата (лабораторный)';
 const {html,context}=chooser('','',{name,price:1850});
 assert.doesNotMatch(html,/data-action="add-prosthetic-addon"/);
 assert.doesNotMatch(html,/data-value="Титановое основание Аналог"/);
 assert.deepEqual(Array.from(context.prostheticAddonTeeth(name)),[]);
 const addition=chooser('Реставрации','PMMA коронка CAD/CAM',{name,price:1850});
 assert.ok(addition.html.includes('data-action="add-prosthetic-addon" data-value="'+name+'"'));
});
test('main work selection does not expose an analog editor even when restorations are saved',()=>{
 const saved=[
  {work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[13,26]},
  {work:'Реставрации',workOption:'Цирконий',selectedTeeth:[14]},
  {work:'Реставрации',workOption:'Реставрация на рефракторе',selectedTeeth:[11]},
  {work:'Планирование и диагностика',workOption:'Wax up',selectedTeeth:[37]},
 ];
 const {context}=chooser('','',undefined,saved);
 assert.deepEqual(Array.from(context.prostheticAddonTeeth('Аналог имплантата (лабораторный)')),[]);
 assert.doesNotMatch(context.workChooser(),/data-action="add-prosthetic-addon"|prosthetic-tooth-editor/);
});
test('refractory restoration has no crown additions; other restorations still offer components',()=>{
 for(const name of ['Реставрация на рефракторе','Коронка, винир на рефракторе']){
  // Include both the live label and its legacy catalogue label.
  const {html}=chooser('Реставрации',name);
  assert.doesNotMatch(html,/Дополните выбранную коронку|data-action="add-prosthetic-addon"/);
 }
 const regular=workCatalog.find(item=>item.name==='Реставрации').options.find(option=>!/рефрактор/iu.test(option.name));
 const {html,catalog}=chooser('Реставрации',regular.name);
 assert.match(html,/Дополните выбранную коронку/);
 for(const option of catalog.find(item=>item.name==='Протетика').options)assert.ok(html.includes(`data-value="${option.name}"`));
});
