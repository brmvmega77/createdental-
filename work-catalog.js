const jawPricedNames=new Set(['Каппы','Ложки прикуса','Сплинты','Хирургические шаблоны']);
// Clinic-specific promo prices apply to newly priced services.
export const promoPricingEnabled=true;
export const bleachShades=['BL1','BL2','BL3','BL4'];
export const restorationShadeGroups=[
  ['VITA classical', ['A1','A2','A3','A3.5','A4','B1','B2','B3','B4','C1','C2','C3','C4','D2','D3','D4']],
  ['Bleach (Блич)', bleachShades]
];
// Keep the planning add-ons available even when an older persisted catalogue
// has an empty "Дополнительные работы" section.
const builtInAdditionalWorkOptions=[
  {name:'Силиконовый ключ',price:0,productionDays:null},
  {name:'Прозрачный силиконовый ключ',price:0,productionDays:null}
];
const stableId=(prefix,value)=>prefix+'-'+[...String(value)].reduce((hash,c)=>Math.imul(hash^c.charCodeAt(0),16777619)>>>0,2166136261).toString(36);
// Reordering changes only the position within one section; service records stay intact.
export function reorderCatalogService(catalog,categoryIndex,from,to){
  const options=catalog?.[categoryIndex]?.options;
  if(!Array.isArray(options)||![categoryIndex,from,to].every(Number.isInteger)||from<0||to<0||from>=options.length||to>=options.length||from===to)return catalog;
  const reordered=[...options],service=reordered.splice(from,1)[0];reordered.splice(to,0,service);
  return catalog.map((category,index)=>index===categoryIndex?{...category,options:reordered}:category);
}
export function reorderCatalogCategory(catalog,from,to){
  if(!Array.isArray(catalog)||![from,to].every(Number.isInteger)||from<0||to<0||from>=catalog.length||to>=catalog.length||from===to)return catalog;
  const reordered=[...catalog],category=reordered.splice(from,1)[0];reordered.splice(to,0,category);
  return reordered;
}
export function normalizeWorkCatalog(catalog,previous=[]){
 return catalog.map((category,index)=>{
  const before=previous.find(item=>category.id?item.id===category.id:item.name===category.name);
  const aliases=[...new Set([...(before?.aliases||[]),...(category.aliases||[]),...(before&&before.name!==category.name?[before.name]:[])])];
  const id=category.id||before?.id||stableId('cat',category.name);
  return {...category,id,aliases,position:String(index).padStart(5,'0'),pricingUnit:before?.pricingUnit||category.pricingUnit||(jawPricedNames.has(category.name)?'jaw':'tooth'),options:(category.options||[]).map(option=>{
   if(typeof option==='string')option={name:option,price:null};
   const old=before?.options?.find(item=>option.id?item.id===option.id:item.name===option.name);
   return {...option,id:option.id||old?.id||stableId('svc',id+'|'+option.name),aliases:[...new Set([...(old?.aliases||[]),...(option.aliases||[]),...(old&&old.name!==option.name?[old.name]:[])])]};
  })};
 });
}
export const workCatalog=normalizeWorkCatalog([
  {name:'Планирование и диагностика',price:null,options:[
    {name:'Wax up цифровой',price:2000,productionDays:5},
    {name:'Wax up аналоговый',price:3000,productionDays:10},
    {name:'Wax up по Славичеку',price:5000,productionDays:15}
  ]},
  {name:'Вкладки',price:null,options:[
    {name:'Вкладка культевая',price:4000,productionDays:5},
    {name:'Вкладка культевая ZrO2/Дисиликат лития',price:7000,productionDays:5}
  ]},
  {name:'Реставрации',price:null,options:[
    {name:'PMMA коронка CAD/CAM',price:4000,productionDays:5},
    {name:'Композитная коронка CAD/CAM',price:10000,productionDays:5},
    {name:'Коронка дисиликат лития',price:10000,productionDays:10},
    {name:'Дисиликат лития по Славичеку',price:10000,productionDays:10},
    {name:'Коронка, винир на рефракторе',price:18000,productionDays:15},
    {name:'Одиночная реставрация OPTISHADE/MATISSE',price:25000,productionDays:15}
  ]},
  {name:'Протетика',price:null,options:[
    {name:'Индивидуальный Ti абатмент (Ti-включая вине)',price:8000,productionDays:5},
    {name:'Индивидуальный ZrO2 абатмент (Без Ti-Base)',price:9000,productionDays:5},
    {name:'Титановое основание Geo Medi',price:4500,productionDays:null},
    {name:'Титановое основание Аналог',price:2500,productionDays:null}
  ]},
  {name:'Балочные конструкции',price:null,options:[
    {name:'Цельнофрезерованная балка CoCr за единицу',price:3500,productionDays:5},
    {name:'Цельнофрезерованная балка Ti за единицу',price:6000,productionDays:5}
  ]},
  {name:'Каппы',price:null,options:[
    {name:'Бруксчекер',price:6000,productionDays:5},
    {name:'Каппа для отбеливания',price:5000,productionDays:5},
    {name:'Каппа ретенционная',price:5000,productionDays:5},
    {name:'Каппа разобщающая',price:5000,productionDays:5},
    {name:'Релаксационная шина',price:5000,productionDays:5},
    {name:'Депрограмматор Койса',price:5000,productionDays:5}
  ]},
  {name:'Сплинты',price:null,options:[
    {name:'Каппа-сплинт для завышения прикуса (ORTHOTIC)',price:10000,productionDays:5},
    {name:'Сплинт с функциональными буграми',price:12000,productionDays:5}
  ]},
  {name:'Ложки прикуса',price:null,options:[
    {name:'Индивидуальная ложка',price:2000,productionDays:2},
    {name:'Прикусной шаблон',price:2000,productionDays:2},
    {name:'Прикусной шаблон на жёстком базисе',price:3000,productionDays:2},
    {name:'Прикусной шаблон на жёстком базисе с фиксацией к имплантатам на магнитах',price:4500,productionDays:2}
  ]},
  {name:'Хирургические шаблоны',price:null,options:[
    {name:'Хирургический навигационный шаблон на 1 имплантант',price:7000,productionDays:null},
    {name:'Дополнительное гнездо под имплантант в хирургическом шаблоне',price:1500,productionDays:null},
    {name:'Маркировочный шаблон',price:3500,productionDays:5},
    {name:'Шаблон под КТ рентгеноконтрастный',price:7000,productionDays:5}
  ]},
  {name:'Дополнительные работы',price:null,options:builtInAdditionalWorkOptions}
]);

export function restoreBuiltInAdditionalWorkOptions(catalog){
  if(!Array.isArray(catalog))return catalog;
  return catalog.map(category=>category?.name==='Дополнительные работы'&&(!Array.isArray(category.options)||category.options.length===0)
    ?{...category,options:structuredClone(builtInAdditionalWorkOptions)}
    :category);
}

const jawPricedCategories=new Set(['Каппы','Ложки прикуса','Сплинты','Хирургические шаблоны']);
const upperJawTeeth=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
const lowerJawTeeth=[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];

export function priceUnitsForSelection(work,teeth=[],units,pricingUnit,option=''){
  if(isSiliconeKeySelection(work,option))return Math.max(1,siliconeKeyJaws({work,workOption:option,selectedTeeth:teeth}).length);
  if(units!==undefined&&units!==null&&units!==''&&Number.isFinite(Number(units)))return Math.max(1,Number(units));
  const category=workCatalog.find(item=>item.id===work||item.name===work||item.aliases?.includes(work));
  if((pricingUnit||category?.pricingUnit)==='jaw'||!category&&!pricingUnit&&jawPricedCategories.has(String(work||''))||isAdditionalJawSelection(work,option)){
    const selected=new Set(Array.isArray(teeth)?teeth.map(Number):[]);
    const jaws=[upperJawTeeth,lowerJawTeeth].filter(jaw=>jaw.every(tooth=>selected.has(tooth))).length;
    return Math.max(1,jaws);
  }
  return Math.max(1,Array.isArray(teeth)?teeth.length:1);
}

const normalizeCatalogText=value=>String(value||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/gi,' ').trim();

export function isSiliconeKeySelection(work,option=''){
  const selection=resolveWorkSelection(work,option),names=['Силиконовый ключ','Прозрачный силиконовый ключ'].map(normalizeCatalogText);
  return [selection.option?.name,...(selection.option?.aliases||[]),option].some(value=>value&&names.includes(normalizeCatalogText(value)));
}

const additionalWorkName=value=>normalizeCatalogText(value);
export function isAdditionalJawSelection(work,option=''){
  if(additionalWorkName(work)!=='дополнительные работы')return false;
  const value=additionalWorkName(option);
  return /заживляющ.*протез|шаблон.*(?:гингивопласт|гигнивопласт)|силиконов.*ключ/.test(value);
}
export function isQuantityOnlyAdditionalWork(work,option=''){
  if(additionalWorkName(work)!=='дополнительные работы')return false;
  const value=additionalWorkName(option);
  return /^армирован/.test(value)||/^анодирован/.test(value);
}

// Compatibility for callers that previously detected these two services as a
// fixed single item. Their unit is now one key per selected jaw.
export function isFixedQuantityService(work,option=''){return isSiliconeKeySelection(work,option)}

export function siliconeKeyJaws(variant,{completeOnly=false}={}){
  if(!isSiliconeKeySelection(variant?.workId||variant?.work,variant?.serviceId||variant?.workOption)&&!isSiliconeKeySelection(variant?.work,variant?.workOption))return [];
  const values=variant?.selectedTeeth||variant?.teeth||[],selected=new Set((Array.isArray(values)?values:[]).map(Number));
  return [['upper',upperJawTeeth],['lower',lowerJawTeeth]].filter(([,teeth])=>completeOnly?teeth.every(tooth=>selected.has(tooth)):teeth.some(tooth=>selected.has(tooth))).map(([jaw])=>jaw);
}

export function siliconeKeySelectionError(variants,{requireComplete=true}={}){
  const occupied=new Set(),allTeeth=new Set([...upperJawTeeth,...lowerJawTeeth]);
  for(const variant of variants||[]){
    if(!isSiliconeKeySelection(variant?.workId||variant?.work,variant?.serviceId||variant?.workOption)&&!isSiliconeKeySelection(variant?.work,variant?.workOption))continue;
    const values=variant?.selectedTeeth||variant?.teeth||[],teeth=Array.isArray(values)?values.map(Number):[],jaws=siliconeKeyJaws(variant);
    if(requireComplete&&(!jaws.length||siliconeKeyJaws(variant,{completeOnly:true}).length!==jaws.length||teeth.some(tooth=>!allTeeth.has(tooth))))return 'Для силиконового ключа выберите верхнюю или нижнюю челюсть целиком.';
    for(const jaw of jaws){
      if(occupied.has(jaw))return `На ${jaw==='upper'?'верхнюю':'нижнюю'} челюсть уже добавлен силиконовый ключ. Удалите его, чтобы выбрать другой вид.`;
      occupied.add(jaw);
    }
  }
  return '';
}

export const implantSystems=Object.freeze([
  'AB Dental', 'ADIN', 'Alpha-Bio Conical', 'Alpha-Bio Internal',
  'Ankylos', 'Ankylos Multi-Unit', 'Anthogyr Axiom', 'Astra Tech EV',
  'Astra Tech OsseoSpeed TX', 'BEGO Semados Platform Match', 'BioHorizons', 'Biomet 3i Certain',
  'Biotech Kontact', 'BoneTrust HEX', 'CSM Implant', 'DIO SM',
  'Dentis', 'Dentium Implantium', 'Dentium Implantium Multi-Unit', 'ICX',
  'INNO', 'Impro', 'MIS', 'MIS C1',
  'Medentika IPS', 'MegaGen AnyOne', 'MegaGen AnyRidge', 'MegaGen MiNi',
  'NIKO', 'Neobiotech IS/CMI', 'Neodent Grand Morse', 'NobelActive',
  'Nobel Multi-Unit', 'NobelParallel Conical Connection', 'NobelReplace', 'NobelReplace Conical Connection',
  'Osstem', 'Osstem Comocta', 'Osstem Multi-Unit', 'SIC',
  'SKY', 'Straumann Bone Level', 'Straumann SynOcta', 'Superline',
  'Superline Multi-Unit', 'XiVE', 'Zimmer', 'КОНМЕТ',
]);

export function isProstheticVariant(variant){
  const category=resolveWorkSelection(variant?.workId||variant?.work,variant?.serviceId||variant?.workOption).category;
  return Boolean(category&&category===workCatalog.find(item=>item.name==='Протетика'||item.aliases?.includes('Протетика')));
}

export function requiresImplantSystem(optionValue){
  return normalizeCatalogText(optionValue)===normalizeCatalogText('Титановое основание (Geo, Корея)')||Boolean(resolveWorkSelection('Протетика',optionValue).option);
}

export function isLabImplantAnalog(optionValue){
  const {option}=resolveWorkSelection('Протетика',optionValue);
  return [optionValue,option?.name,...(option?.aliases||[])].some(name=>
    /^(?:лабораторный )?аналог имплант(?:а|ата|анта)(?: лабораторный)?$/.test(normalizeCatalogText(name))
  );
}

export function implantAnalogRestorationTeeth(variants){
  return new Set((variants||[]).filter(variant=>{
    if(!requiresRestorationShade(variant))return false;
    const option=variant.serviceId||variant.workOption||variant.material;
    return !/рефрактор/iu.test(resolveWorkSelection(variant.workId||variant.work,option).option?.name||option||'');
  }).flatMap(variant=>(variant.selectedTeeth||variant.teeth||[]).map(Number)));
}
export function prostheticSelectionError(variants,{requireTeeth=false,requireSystem=false,requireRestoration=false}={}){
  const components=new Set(),analogs=new Set();
  const restorationTeeth=requireRestoration?implantAnalogRestorationTeeth(variants):null;
  for(const variant of variants||[]){
    if(!isProstheticVariant(variant))continue;
    const analog=isLabImplantAnalog(variant.serviceId||variant.workOption);
    const occupied=analog?analogs:components;
    const teeth=[...new Set((variant.selectedTeeth||[]).map(Number))];
    if(requireSystem&&!implantSystems.includes(variant.implantSystem))return 'Выберите систему имплантатов для каждой комплектующей.';
    if(requireTeeth&&!teeth.length)return 'Выберите зубы для каждой комплектующей.';
    for(const tooth of teeth){
      if(analog&&restorationTeeth&&!restorationTeeth.has(tooth))return `Аналог имплантата можно выбрать только для зубов реставрации. Проверьте зуб ${tooth}.`;
      if(occupied.has(tooth)&&analog)return `Для зуба ${tooth} уже выбран аналог имплантата.`;
      if(occupied.has(tooth))return `Для зуба ${tooth} уже выбрана комплектующая. Удалите её, чтобы выбрать другую.`;
      occupied.add(tooth);
    }
  }
  return '';
}

export function isValidIsoDate(value){
 const raw=String(value||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return false;
 const [year,month,day]=raw.split('-').map(Number),date=new Date(year,month-1,day);
 return date.getFullYear()===year&&date.getMonth()===month-1&&date.getDate()===day;
}

export function resolveWorkSelection(workValue,optionValue='',catalog=workCatalog){
 const matches=(item,value)=>[item.id,item.name,...(item.aliases||[])].some(name=>normalizeCatalogText(name)===normalizeCatalogText(value));
 let category=catalog.find(item=>matches(item,workValue))||null;
 let option=category?.options.find(item=>matches(item,optionValue))||null;
 if(!option){
  for(const item of catalog){
   if(category&&item!==category)continue;
   const found=item.options.find(candidate=>matches(candidate,optionValue||workValue));
   if(found){category=item;option=found;break;}
  }
 }
 return {category,option,price:option?.price??category?.price??null};
}

export function promoPriceForSelection(prices,workValue,optionValue=''){
 if(!promoPricingEnabled||!prices||typeof prices!=='object')return null;
 const selection=resolveWorkSelection(workValue,optionValue),canonical=`${selection.category?.name||workValue}|||${selection.option?.name||optionValue}`,raw=`${workValue}|||${optionValue}`;
 const value=prices[Object.hasOwn(prices,canonical)?canonical:raw];
 if(!['number','string'].includes(typeof value)||typeof value==='string'&&!value.trim())return null;
 const price=Number(value);return Number.isFinite(price)&&price>=0&&price<=100000000?price:null;
}

// Existing services used the milling handoff before CAM methods became configurable.
// Keep that behaviour for legacy catalog entries and let the chief technician opt a
// service into the generic manufacturing route explicitly.
export const camMethodLabel=value=>value==='manufacturing'?'Процесс изготовления':'Фрезеровка';
export function camMethodForSelection(workValue,optionValue=''){
  const method=resolveWorkSelection(workValue,optionValue).option?.camMethod;
  return method==='manufacturing'?'manufacturing':'milling';
}
export function camMethodForOrder(order={}){
  const variants=Array.isArray(order.variants)&&order.variants.length
    ?order.variants
    :[{work:order.work,workOption:order.workOption||order.material,camMethod:order.camMethod}];
  return variants.some(variant=>{
    const method=variant?.camMethod==='manufacturing'||variant?.camMethod==='milling'
      ?variant.camMethod
      :camMethodForSelection(variant?.work,variant?.workOption);
    return method==='milling';
  })?'milling':'manufacturing';
}

export function catalogForPrompt(){
  return workCatalog.map(category=>({category:category.name,services:category.options.map(option=>({name:option.name,price:option.price,productionDays:option.productionDays??null}))}));
}

const catalogText=value=>String(value||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/gi,' ').trim();

export function requiresRestorationShade(variant){
  const {category}=resolveWorkSelection(variant.workId||variant.work,variant.serviceId||variant.workOption||variant.material);
  return [category?.name,...(category?.aliases||[])].some(name=>catalogText(name)==='реставрации');
}
export function normalizeOrderShade(variants,shade){
  if(!variants.some(requiresRestorationShade))return 'Не требуется';
  const value=typeof shade==='string'?shade.trim():'';
  return catalogText(value)==='не требуется'?'':value;
}
export function restorationShadeError(variants,shade){
  return variants.some(requiresRestorationShade)&&!normalizeOrderShade(variants,shade)?'Выберите цвет / оттенок для реставрации.':'';
}
export function restorationToothConflict(variants){
  const occupied=new Set();
  for(const line of variants.filter(requiresRestorationShade)){
    const teeth=Array.isArray(line.selectedTeeth)?line.selectedTeeth:line.teeth;
    for(const tooth of new Set((Array.isArray(teeth)?teeth:[]).map(Number))){
      if(occupied.has(tooth))return `Для зуба ${tooth} выбраны две реставрации. Оставьте одну позицию.`;
      occupied.add(tooth);
    }
  }
  return '';
}

export const restorationMaterials=Object.freeze(['Дисиликат лития','Диоксид циркония (ZrO2)']);
function restorationOptions(variant){
  const work=variant.workId||variant.work, option=variant.serviceId||variant.workOption||variant.material;
  const selection=resolveWorkSelection(work,option);
  if(!catalogText(selection.category?.name||work).includes('реставрац'))return [];
  const name=catalogText(selection.option?.name||option);
  return restorationMaterials.filter((_,index)=>index===0?name.includes('дисиликат'):/zro2|циркони/.test(name));
}
export function requiresRestorationMaterial(variant){
  if(restorationOptions(variant).length!==2)return false;
  const option=variant.serviceId||variant.workOption||variant.material;
  const resolved=resolveWorkSelection(variant.workId||variant.work,option).option;
  return [resolved?.name,...(resolved?.aliases||[]),option].some(name=>
    /^(?:реставрация из )?дисиликат(?:а)? лития zro2 (?:стандарт(?: техника окрашивания)?|мастер(?: техника облицовки)?|по славичеку)$/.test(catalogText(name)));
}
export function restorationMaterialGroups(variant){
  if(!variant.restorationMaterialsByTooth)return variant.restorationMaterial?[{material:variant.restorationMaterial,teeth:variant.selectedTeeth||[]}]:[];
  return restorationMaterials.map(material=>({material,teeth:(variant.selectedTeeth||[]).filter(tooth=>variant.restorationMaterialsByTooth[tooth]===material)})).filter(group=>group.teeth.length);
}
export function restorationMaterialLabel(variant){
  if(!variant.restorationMaterialsByTooth)return variant.restorationMaterial||'';
  return restorationMaterialGroups(variant).map(({material,teeth})=>`${material} (${teeth.join(', ')})`).join(' · ');
}
export function restorationMaterialError(variants,{allowMissing=false}={}){
  for(const variant of variants){
    const options=restorationOptions(variant),chosen=variant.restorationMaterial;
    if(chosen&&!options.includes(chosen))return 'Проверьте материал выбранной услуги.';
    const assigned=variant.restorationMaterialsByTooth,teeth=variant.selectedTeeth||[];
    if(assigned!==undefined){
      if(!assigned||typeof assigned!=='object'||Array.isArray(assigned)||chosen||!requiresRestorationMaterial(variant)||
         !Array.isArray(teeth)||!teeth.length||Object.keys(assigned).length!==new Set(teeth).size||teeth.some(tooth=>!Object.hasOwn(assigned,tooth)||!options.includes(assigned[tooth])))return 'Укажите материал для каждого выбранного зуба.';
    }else if(!allowMissing&&!chosen&&requiresRestorationMaterial(variant))return 'Укажите материал для каждого выбранного зуба.';
  }
  return '';
}

export function isHighVolumeLithiumRestoration(workValue,optionValue=''){
  const selection=resolveWorkSelection(workValue,optionValue);
  const categoryName=catalogText(selection.category?.name||workValue);
  const optionName=catalogText(selection.option?.name||optionValue);
  return categoryName.includes('реставрац')&&optionName.includes('дисиликат')&&optionName.includes('лития');
}

const restorationTiers={
  standard:{group:'standard',limit:6,regularDays:8,largeDays:10},
  master:{group:'master',limit:10,regularDays:10,largeDays:14}
};

export function productionBatchRule(workValue,optionValue=''){
  const {category,option}=resolveWorkSelection(workValue,optionValue);
  if(!catalogText(category?.name||workValue).includes('реставрац'))return null;
  const name=catalogText(option?.name||optionValue);
  if(/дисиликат|zro2|циркони/.test(name)){
    const words=name.split(' ');
    if(words.includes('стандарт'))return restorationTiers.standard;
    if(words.includes('мастер'))return restorationTiers.master;
  }
  if(isHighVolumeLithiumRestoration(workValue,optionValue)){
    return {group:option?.id||name,limit:10,largeDays:14};
  }
  return null;
}

function productionTerm(option,rule,units){
  if(rule&&units>rule.limit)return rule.largeDays;
  return option?option.productionDays??null:rule?.regularDays??null;
}

export function productionDaysForSelection(workValue,optionValue='',teeth=[],units,pricingUnit){
  const selection=resolveWorkSelection(workValue,optionValue);
  const quantity=priceUnitsForSelection(workValue,teeth,units,pricingUnit||selection.category?.pricingUnit,optionValue);
  return productionTerm(selection.option,productionBatchRule(workValue,optionValue),quantity);
}

export function productionDaysForOrder(order={}){
  const variants=Array.isArray(order.variants)&&order.variants.length?order.variants:[{...order,units:order.units??order.quantity}];
  const batchUnits=new Map();
  const lines=variants.map(variant=>{
    const work=variant.workId||variant.work,service=variant.serviceId||variant.workOption||variant.material;
    const {category,option}=resolveWorkSelection(work,service);
    const rule=productionBatchRule(work,service);
    if(rule){
      const units=priceUnitsForSelection(work,variant.selectedTeeth||variant.teeth||[],variant.units,variant.pricingUnit||category?.pricingUnit,service);
      batchUnits.set(rule.group,(batchUnits.get(rule.group)||0)+units);
    }
    return {option,rule};
  });
  const terms=lines.map(({option,rule})=>productionTerm(option,rule,batchUnits.get(rule?.group))).filter(Number.isFinite);
  return terms.length?Math.max(...terms):null;
}

export function isWorkingDay(value){
  const date=value instanceof Date?value:new Date(value);
  return !Number.isNaN(date.getTime())&&date.getDay()!==0&&date.getDay()!==6;
}

export function addWorkingDays(value,days){
  const date=value instanceof Date?new Date(value):new Date(value);
  if(Number.isNaN(date.getTime()))return null;
  let remaining=Math.max(0,Number(days)||0);
  while(remaining>0){
    date.setDate(date.getDate()+1);
    if(isWorkingDay(date))remaining--;
  }
  while(!isWorkingDay(date))date.setDate(date.getDate()+1);
  return date;
}

export function earliestDueDateForOrder(order={},acceptedAt=new Date()){
  const days=productionDaysForOrder(order);
  return Number.isFinite(days)?addWorkingDays(acceptedAt,days+1):null;
}

export function isoDateLocal(value){
  const date=value instanceof Date?value:new Date(value);
  if(Number.isNaN(date.getTime()))return '';
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

export function rubles(amount){return new Intl.NumberFormat('ru-RU').format(amount)+' ₽'}

export function estimateWork({work='',option='',teeth=[],units}={}){
  const selection=resolveWorkSelection(work,option);
  const quantity=priceUnitsForSelection(selection.category?.name||work,teeth,units,selection.option?.pricingUnit||selection.category?.pricingUnit,option);
  const amount=Number.isFinite(selection.price)?selection.price*quantity:null;
  return {...selection,units:quantity,amount,text:amount===null?'Стоимость уточняется':rubles(amount)};
}

export function orderDeadlineError(order,dateValue=order.date,{referenceDate=order.acceptedAt||order.createdAt||new Date(),notBefore,unrestricted=order.urgent===true||order.deadlineOverride===true}={}){
 const raw=String(dateValue||''),parts=/^\d{4}-\d{2}-\d{2}$/.test(raw)?raw.split('-').map(Number):/^\d{2}\.\d{2}\.\d{4}$/.test(raw)?raw.split('.').reverse().map(Number):[];
 if(parts.length!==3)return 'Укажите корректную дату срока';
 const due=new Date(parts[0],parts[1]-1,parts[2]);
 if(due.getFullYear()!==parts[0]||due.getMonth()!==parts[1]-1||due.getDate()!==parts[2])return 'Укажите корректную дату срока';
 if(notBefore&&isoDateLocal(due)<isoDateLocal(notBefore))return 'Срок заказа не может быть в прошлом';
 if(unrestricted)return '';
 const minimum=earliestDueDateForOrder(order,referenceDate);
 return minimum&&isoDateLocal(due)<isoDateLocal(minimum)?`Минимальный срок для выбранных услуг — ${isoDateLocal(minimum).split('-').reverse().join('.')}`:'';
}
