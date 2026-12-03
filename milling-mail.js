import {createHash} from 'node:crypto';
import {millingScope} from './milling-handoff.js';
import {restorationMaterialGroups} from './work-catalog.js';

const failure=(status,message,code)=>Object.assign(new Error(message),{status,code});
const shadeLabel=value=>{
 const text=String(value||'').trim();
 if(!text||/^(не требуется|не указан[оа]?|нет|none|—|-)$/i.test(text))return '';
 return text.toUpperCase().replace(/[АВСД]/g,char=>({'А':'A','В':'B','С':'C','Д':'D'}[char]));
};
const materialLabel=value=>{
 const text=String(value||'').trim();
 if(/wax|воск/i.test(text))return 'Воск';
 if(/pmma|пмма|временн.*реставрац/i.test(text))return 'PMMA';
 if(/zr[oо0][2₂]|циркон|дисиликат/i.test(text))return 'ЦИРКОН';
 return text||'Материал не указан';
};
const teethOf=value=>[...new Set((Array.isArray(value)?value:String(value||'').match(/\d+/g)||[]).map(Number).filter(number=>Number.isInteger(number)&&number%10>=1&&number%10<=8&&Math.floor(number/10)>=1&&Math.floor(number/10)<=4))].sort((a,b)=>a-b);

export function millingMailPreview(snapshot,id,usesMilling=()=>true){
 const {parent,orders}=millingScope(snapshot,id),groups=new Map(),inputs=[];
 for(const work of orders.filter(usesMilling)){
  if(snapshot.orderOverrides[work.id]?.skippedProductionStages?.cam)continue;
  const detail=snapshot.orderOverrides[work.id]||{},order={...parent,...work,...detail};
  const selectedVariants=detail.variants??work.variants;
  const variants=selectedVariants?.length?selectedVariants:[{workOption:order.material,selectedTeeth:order.teeth}];
  for(const variant of variants){
   const positions=variant.restorationMaterialsByTooth?restorationMaterialGroups(variant):[{material:variant.restorationMaterial||variant.workOption||variant.material||order.material,teeth:variant.selectedTeeth||variant.teeth||order.teeth}];
   for(const position of positions){
    const material=position.material==='Дисиликат лития'?'ДИСИЛИКАТ ЛИТИЯ':materialLabel(position.material),shade=material==='Воск'?'':shadeLabel(variant.shade||order.shade);
    const teeth=teethOf(position.teeth),key=JSON.stringify([material,shade]);
    inputs.push({id:work.id,material,shade,teeth});
    if(!groups.has(key))groups.set(key,{material,shade,teeth:new Set()});
    for(const tooth of teeth)groups.get(key).teeth.add(tooth);
   }
  }
 }
 if(!inputs.length)throw failure(409,'В заказе нет работ для фрезеровки');
 if([...groups.values()].some(group=>!group.teeth.size))throw failure(409,'Для темы письма укажите номера зубов в работах для фрезеровки');
 const subject=[...groups.values()].map(group=>`${group.teeth.size} ед. ${group.material}${group.shade?' '+group.shade:''}`).join('; ');
 const paintSubject=[...groups.values()].map(group=>`${group.teeth.size} ед. ${group.material}${group.shade?' внутри красить '+group.shade:''}`).join('; ');
 const previewToken=createHash('sha256').update(JSON.stringify({scopeId:parent.id,inputs})).digest('hex');
 return {subject,paintSubject,canPaint:paintSubject!==subject,previewToken};
}
export function confirmedMillingMail(snapshot,id,input,usesMilling=()=>true){
 const preview=millingMailPreview(snapshot,id,usesMilling);
 if(!input?.previewToken)throw failure(400,'Перед отправкой проверьте и подтвердите тему письма');
 if(input.previewToken!==preview.previewToken)throw failure(409,'Номера зубов, материал или оттенок изменились. Сформируйте тему заново.','milling_preview_changed');
 if(typeof input.subject!=='string'||!input.subject.trim()||input.subject.trim().length>500||/[\x00-\x1f\x7f]/.test(input.subject))throw failure(400,'Укажите тему письма одной строкой, до 500 символов');
 return {subject:input.subject.trim()};
}
