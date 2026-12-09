import {catalogReplies, needsPart, noPart, toothNumbers} from './order-assistant-model.js?v=mixed1';
import {dentalTranscript} from './order-assistant-vocabulary.js?v=terms5';

export const editLabels={material:'Материал',service:'Услуга',part:'Комплектующая',system:'Система имплантатов'};
export function editableValues(row,field,cat){
  const service=cat.services.find(item=>item.name===row.service);
  if(field==='service')return cat.services.filter(s=>!row.bridgeRange||s.category==='Реставрации').map(item=>item.name);
  if(field==='material'&&(service?.material||!service&&(row.serviceCategory==='Реставрации'||row.material)))return cat.materials;
  if(field==='part'&&needsPart(service))return [...cat.parts,noPart];
  if(field==='system'&&needsPart(service)&&cat.parts.includes(row.part))return cat.systems;
  return [];
}

export function assignField(row,field,value,cat){
  if(field==='service'&&row.service!==value){
    const service=cat.services.find(item=>item.name===value);
    if(!service?.material)row.material='';
    if(!needsPart(service)){row.part='';row.system='';}
  }
  if(field==='part'&&row.part!==value)row.system='';
  if(row.suggestions){
    delete row.suggestions[field];
    if(field==='part'&&value===noPart)delete row.suggestions.system;
  }
  row[field]=value;
}

// Only an entire, affirmative, single-target command may bypass a proposed change.
export function materialCommand(text,rows,cat){
  const phrase=dentalTranscript(text).toLowerCase().trim().replace(/[.!?]+$/u,'');
  const tooth='([1-4][1-8])(?:[-‐‑–](?:м|ом|й|ый))?(?:\\s+зуб(?:е)?)?';
  const keep=new RegExp('(?:,?\\s+а\\s+на\\s+'+tooth+'\\s+оставь(?:те)?\\s+как\\s+было)$','u');
  const preserve=phrase.match(keep);
  const main=preserve?phrase.slice(0,preserve.index):phrase;
  const command=new RegExp('^на\\s+'+tooth+'\\s+(?:поменяй(?:те)?|замени(?:те)?|измени(?:те)?)\\s+(?:только\\s+)?материал(?:\\s+на\\s+(.+))?$','u');
  const match=main.match(command);
  if(!match||preserve&&match[1]===preserve[1])return null;
  const targets=rows.flatMap((row,index)=>row.tooth===Number(match[1])?[index]:[]);
  if(targets.length!==1)return null;
  const index=targets[0],options=editableValues(rows[index],'material',cat);
  if(!options.length)return null;
  if(!match[2])return {index,field:'material',question:'Какой материал выбрать для зуба '+match[1]+'?'};
  const named=match[2];
  if(!/^(?:цирконий|диоксид циркония(?: \(zro2\))?|zro2|дисиликат(?: лития)?)$/iu.test(named))return null;
  const [value]=catalogReplies('material',named,options);
  return value?{changes:[{index,field:'material',value}]}:null;
}

// Apply the complete proposal to copies. A conflicting or unknown edit invalidates the batch.
export function previewEdits(rows,changes,cat){
  if(!Array.isArray(changes)||!changes.length||changes.length>128)throw Error('Уточните, что изменить.');
  const result=rows.map(row=>({...row,...(row.suggestions?{suggestions:{...row.suggestions}}:{})}));
  const seen=new Set(),fields=['service','material','part','system'];
  for(const item of changes){
    if(!item||!Number.isInteger(item.index)||!rows[item.index]||!toothNumbers.includes(rows[item.index].tooth)||!fields.includes(item.field))throw Error('Уточните зуб и параметр.');
    const key=item.index+':'+item.field;
    if(seen.has(key))throw Error('Для одного параметра получено несколько значений.');
    seen.add(key);
  }
  // A bridge has one service, while its materials and components can vary by tooth.
  const expanded=[...changes];
  for(const {index,field,value} of changes){
    const range=rows[index].bridgeRange;
    if(field!=='service'||!range)continue;
    for(const [i,row] of rows.entries()){
      if(String(row.bridgeRange)!==String(range))continue;
      const previous=expanded.find(c=>c.index===i&&c.field===field);
      if(previous&&previous.value!==value)throw Error('Для одного моста выберите одну услугу.');
      if(!previous)expanded.push({index:i,field,value});
    }
  }
  for(const field of fields){
    for(const {index,value} of expanded.filter(item=>item.field===field)){
      if(!editableValues(result[index],field,cat).includes(value))throw Error('Проверьте вариант по каталогу.');
      assignField(result[index],field,value,cat);
    }
  }
  const differences=[];
  result.forEach((row,index)=>{
    for(const field of fields)if(rows[index][field]!==row[field]){
      differences.push({index,tooth:row.tooth,field,before:rows[index][field],after:row[field]});
    }
  });
  return {result,differences};
}
