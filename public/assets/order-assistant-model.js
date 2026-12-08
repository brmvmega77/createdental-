import {dentalTranscript,similarSystems,toothWords} from './order-assistant-vocabulary.js?v=voice2';
// Fields are suggestions until the clinician confirms the per-tooth review.
export const toothNumbers=Array.from({length:32},(_,i)=>10*(1+Math.floor(i/8))+1+i%8);
export const noPart='Без комплектующей на этом зубе';
export const blankRow=()=>({tooth:0,service:'',material:'',part:'',system:''});
const normalized=value=>String(value??'').toLowerCase().replace(/ё/g,'е').trim();
export const isRestoration=service=>service?.category==='Реставрации';
export const needsPart=service=>isRestoration(service)&&!/рефрактор/i.test(service.name);
// Common spoken forms. Keep the original transcript visible to the clinician.
const lithiumWord=/дист?иликат(?:а|у|ом|е|ы|ов)?(?![а-яё])/giu;
function catalogWords(value,field=''){
  return normalized(dentalTranscript(String(value??''),field)).replace(lithiumWord,'дисиликат').replace(/альфа[\s-]*био/gu,'alpha bio')
    .replace(/интернал/gu,'internal').replace(/коникал/gu,'conical').replace(/анкилос/gu,'ankylos')
    .replace(/осс?тем/gu,'osstem').replace(/антожир|антогир/gu,'anthogyr').replace(/аксиом/gu,'axiom')
    .replace(/(?:^|\s)адин(?=\s|$)/gu,' adin').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

// Only catalog labels are cached. Dictated text stays with its draft.
const labelKeys=new Map();
function labelKey(value){
  if(!labelKeys.has(value)){
    if(labelKeys.size>=512)labelKeys.clear();
    labelKeys.set(value,catalogWords(value));
  }
  return labelKeys.get(value);
}

export function catalogReplies(field,phrase,values){
  const words=catalogWords(phrase,field);
  if(!words||/(?:^| )(?:не|вместо|или)(?: |$)/u.test(words))return [];
  if(field==='material'&&words.includes('дисиликат')&&!/циркон|zro2/u.test(words))return values.filter(v=>labelKey(v).includes('дисиликат'));
  if(field==='material'&&/циркон|zro2/u.test(words)&&!words.includes('дисиликат'))return values.filter(v=>/циркон|zro2/u.test(labelKey(v)));
  if(field==='material'&&words.includes('дисиликат')&&/циркон|zro2/u.test(words))return [];
  const exact=values.filter(v=>labelKey(v)===words);
  if(exact.length)return exact;
  if(field==='part'&&!words.includes('без')&&/абатмент|основани|аналог/u.test(words)){
    const terms=partFeatures(words);
    if(terms.length)return values.filter(v=>terms.every(feature=>partFeatures(labelKey(v)).includes(feature)));
  }
  const partial=values.filter(v=>labelKey(v).includes(words));
  return partial.length||field!=='system'?partial:similarSystems(phrase,values);
}

function partFeatures(words){
  const features=[];
  for(const [key,pattern] of [
    ['абатмент',/абатмент/],['основание',/основани/],['аналог',/аналог/],
    ['титан',/титан|(?:^| )ti(?: |$)(?!base)/],['цирконий',/циркон|zro2/],
    ['совместимое',/совместим/],['оригинальное',/оригинальн/],['geo',/гео|geo/]
  ])if(pattern.test(words))features.push(key);
  return features;
}

export function definiteCatalogReply(field,phrase,matches){
  if(matches.length!==1)return undefined;
  if(field==='part'&&catalogWords(phrase)!==catalogWords(matches[0]))return undefined;
  if(field!=='system')return matches[0];
  return catalogWords(phrase,field)===catalogWords(matches[0])?matches[0]:undefined;
}

// A short material + FDI list is unambiguous. Any other instruction is sent
// through the full interpreter, rather than discarded by this shortcut.
export function materialOnlyDraft(text,catalog){
  const phrase=normalized(dentalTranscript(text));
  const known=phrase.match(lithiumWord);
  if(!known||known.length!==1||/\d[.,]\d{2}\./u.test(phrase)||/\d\.\d/u.test(phrase))return null;
  const teeth=plainTeeth(phrase), material=catalog.materials.find(v=>normalized(v).includes('дисиликат'));
  if(!teeth.length||!material)return null;
  const rest=phrase.replace(/(?<![а-яё])реставраци(?:я|ю|и)\s+из\s+(?=дист?иликат)/gu,' ').replace(lithiumWord,' ').replace(/(?<![а-яё\d])(?:лития|зуб(?:ы|а|ах|ов)?|на|для|и)(?![а-яё\d])/gu,' ')
    .replace(/(?<![\w\d])[1-4][1-8](?!\d)/gu,' ');
  if(!/^[\s,.]*$/u.test(rest))return null;
  return {rows:teeth.map(tooth=>({...blankRow(),tooth,material})),issues:[],hints:{}};
}
export function plainTeeth(text){
  const words=toothWords(String(text)).replace(/\d{1,2}(?:-го)?\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?!\p{L})/giu,' ').replace(/\d{1,4}[./:]\d{1,2}(?:[./:]\d{2,4})?|\d[\d \u00a0]*(?:₽|руб\p{L}*)/gu,' ');
  return [...new Set((words.match(/(?<![\p{L}\d])[1-4][1-8](?!\d)/gu)||[]).map(Number))];
}

export const requiresScheme=text=>/(?:^|[^а-яё])(?:мост(?:ы|а|ов|ом|ами|у|ик|овидн[а-яё]*)?|(?:вс[юяеё]|цел[а-яё]+|полн[а-яё]+)\s+(?:(?:верхн|нижн)[а-яё]+\s+)?челюст[а-яёь]*)(?![а-яё])/iu.test(text);

function supportedEvidence(field,value,quote,values,text) {
  if(!quote)return false;
  if(field==='part'&&value===noPart)return /без комплектующ|комплектующ[а-яё\s]+не нуж|не нуж[а-яё\s]+комплектующ/.test(quote);
  if(/(?:^|\s)(?:не|вместо)(?:\s|$)/u.test(quote))return false;
  const name=normalized(value);
  if(field==='part'){
    if(!['абатмент','основание','аналог'].some(word=>name.includes(word)&&quote.includes(word)))return false;
    if(name.includes('абатмент')){
      if((name.includes('титан')||/\bti\b/.test(name))&&!/титан|\bti\b/.test(quote))return false;
      if((name.includes('циркон')||name.includes('zro2'))&&!/циркон|zro2/.test(quote))return false;
    }
    if(name.includes('основание')){
      const type=['geo','совместим','оригинальн'].find(w=>name.includes(w));
      if(type&&!quote.includes(type)&&!(type==='geo'&&quote.includes('гео')))return false;
    }
  }
  if(field==='system'){
    // Mixed script or homophones are resolved explicitly in the system picker.
    const key=labelKey(value),quoted=' '+catalogWords(quote)+' ';
    if(!quoted.includes(' '+key+' '))return false;
    let context=' '+catalogWords(text)+' ';
    for(const other of values){
      const longer=labelKey(other);
      if(longer.length>key.length&&(' '+longer+' ').includes(' '+key+' '))context=context.replaceAll(' '+longer+' ',' | ');
    }
    const occurrences=context.split(' '+key+' ');
    return occurrences.slice(0,-1).some(prefix=>!/(?:^| )(?:не|вместо)(?: систем[уы])?$/u.test(prefix));
  }
  if(field==='service'){
    const distinction=['стандарт','мастер','рефрактор','славичек','композит','pmma'].find(w=>name.includes(w));
    if(!distinction&&!quote.includes(name))return false;
    if(distinction&&!quote.includes(distinction)&&!(distinction==='pmma'&&/пмма|временн/.test(quote)))return false;
    if(/^(реставрац(ия|ии|ию)|коронк[аиу]|услуг[аиу])$/.test(quote))return false;
  }
  if(field==='material')return name.includes('лития')?catalogWords(quote).includes('дисиликат'):/циркон|zro2/.test(catalogWords(quote));
  return true;
}

export function proposal(text,data,catalog){
  const issues=new Set();
  for(const item of Array.isArray(data?.unresolved)?data.unresolved:[]){
    if(typeof item==='string'&&item.trim())issues.add(item.slice(0,240));
  }
  const numbers=plainTeeth(text).filter(tooth=>!new RegExp('(?:^|\\s)(?:не|вместо)\\s+(?:зуб(?:а)?\\s+)?'+tooth+'(?!\\d)','iu').test(text));
  for(const clause of text.split(/[;\n]+|(?<=[.!?])\s+/u)){
    if(/(?:срок|доставк|оттенок|комментар|файл|цвет|\d{1,2}[./]\d{1,2}|\b[ABCD][1-4]\b)/iu.test(clause)&&![...issues].some(issue=>clause.includes(issue)))issues.add(clause.trim());
  }
  const hints={};
  const rows=[];
  const rawRows=Array.isArray(data?.rows)?data.rows:[];
  if(rawRows.length>32)issues.add('Слишком много позиций. Проверьте состав вручную.');
  for(const raw of rawRows.slice(0,32)){
    if(!raw||typeof raw!=='object')continue;
    const entry=catalog.parts.includes(raw.service)&&!raw.part?{...raw,part:raw.service,partQuote:raw.serviceQuote,service:'',serviceQuote:''}:raw;
    const row=blankRow();
    const number=Number(entry.tooth);
    if(numbers.includes(number))row.tooth=number;
    else if(number)issues.add('Уточните номер зуба по исходной фразе.');
    for(const [field,values] of Object.entries({service:catalog.services.map(s=>s.name),material:catalog.materials,part:[...catalog.parts,noPart],system:catalog.systems})){
      const value=entry[field],evidence=normalized(entry[field+'Quote']);
      if(!value)continue;
      if(!values.includes(value)||!evidence||!normalized(text).includes(evidence)||!supportedEvidence(field,value,evidence,values,text)||
         (field==='system'&&/^(?:система\s+)?(?:один|1)$/i.test(evidence))){
        const original=String(entry[field+'Quote']||value).slice(0,100);
        hints[rows.length+':'+field]=original;
        continue;
      }
      row[field]=value;
    }
    const svc=catalog.services.find(s=>s.name===row.service);
    if(svc&&((!needsPart(svc)&&row.part&&row.part!==noPart)||(!svc.material&&row.material)))issues.add('Указанные параметры нужно сверить с выбранной услугой.');
    rows.push(row);
  }
  // The provider sometimes returns one row for the restoration and another for
  // its abutment. Only a single unambiguous target may absorb this fragment.
  if(numbers.length===1 && !/(?:друг(?:ой|ого)|ещ[её] один)\s+зуб/iu.test(text)){
    const target=rows.find(r=>r.tooth===numbers[0]);
    if(target&&rows.filter(r=>r.tooth===target.tooth).length===1){
      for(let i=rows.length-1;i>=0;i--){
        const fragment=rows[i];
        if(fragment.tooth||fragment===target||fragment.service&&target.service&&fragment.service!==target.service)continue;
        const fields=['service','material','part','system'];
        if(fields.some(f=>target[f]&&fragment[f]&&target[f]!==fragment[f]))continue;
        const previousHints=Object.entries(hints);
        for(const f of fields)if(fragment[f])target[f]=fragment[f];
        const targetIndex=rows.indexOf(target);
        rows.splice(i,1);
        for(const k of Object.keys(hints))delete hints[k];
        for(const [key,value] of previousHints){
          const [original,field]=key.split(':');let n=Number(original);
          if(n===i)n=targetIndex;
          if(n>i)n--;
          hints[n+':'+field]=value;
        }
      }
    }
  }
  for(const tooth of numbers)if(!rows.some(r=>r.tooth===tooth))rows.push({...blankRow(),tooth});
  if(!rows.length)rows.push(blankRow());
  for(const [key,value] of Object.entries(hints)){
    const [index,field]=key.split(':');const row=rows[index],s=catalog.services.find(s=>s.name===row?.service);
    if(field==='system'&&(!needsPart(s)||row.part===noPart)||field==='part'&&!needsPart(s)||field==='material'&&!s?.material)issues.add(value);
  }
  if(rows.length===1&&needsPart(catalog.services.find(s=>s.name===rows[0].service))&&!rows[0].system){
    for(const issue of issues){
      if(/^систем(?:у|а)(?: имплантат[а-яё]*)?\s+(?:уточню|не указана|позже)[.!?]?$/iu.test(issue.trim())){
        hints['0:system']=issue;issues.delete(issue);
      }
    }
  }
  // The interpreter may report the same material as both understood and unresolved.
  // Drop only that literal duplicate for a single unambiguous tooth.
  if(rows.length===1 && numbers.length===1 && rows[0].tooth===numbers[0] &&
    rows[0].material==='Дисиликат лития' && !/(?:^|[^а-яё])(?:не|вместо|или|кроме)(?![а-яё])/iu.test(text)){
    for(const issue of issues){
      const literal=catalogWords(issue);
      if(literal==='дисиликат лития' && catalogWords(text).includes(literal))issues.delete(issue);
    }
  }
  return {rows,issues:[...issues],hints};
}

export function missing(rows,cat){
  for(const [index,row] of rows.entries()){
    if(!toothNumbers.includes(row.tooth))return {index,field:'tooth'};
    const service=cat.services.find(s=>s.name===row.service);
    if(!service)return {index,field:'service'};
    if(service.material&&!cat.materials.includes(row.material))return {index,field:'material'};
    if(needsPart(service)){
      if(![...cat.parts,noPart].includes(row.part))return {index,field:'part'};
      if(row.part!==noPart&&!cat.systems.includes(row.system))return {index,field:'system'};
    }
  }
  for(const [index,row] of rows.entries()){
    const s=cat.services.find(s=>s.name===row.service);
    if(needsPart(s)&&!rows.some(r=>r.service===row.service&&cat.parts.includes(r.part)))return {index,field:'part',required:true};
  }
  return null;
}
export function buildLines(rows,cat){
  if(!rows.length||missing(rows,cat))throw Error('Заполните обязательные поля.');
  const lines=draftLines(rows,cat);
  if(lines.some(line=>new Set(line.selectedTeeth).size!==line.selectedTeeth.length))throw Error('Одна услуга указана дважды для одного зуба. Исправьте или удалите повтор.');
  return lines;
}

// Price the same grouped lines while a component or implant system is still being chosen.
export function draftLines(rows,cat){
  const result=[];
  for(const service of cat.services){
    const members=rows.filter(r=>r.service===service.name);
    if(!members.length)continue;
    const teeth=members.map(r=>r.tooth).sort((a,b)=>a-b);
    const make=(work,workOption,selectedTeeth)=>({work,workOption,selectedTeeth,toothMode:'Одиночка',bridgeRanges:[]});
    const line=make(service.category,service.name,teeth);
    if(service.material)line.restorationMaterialsByTooth=Object.fromEntries(members.map(r=>[r.tooth,r.material]));
    result.push(line);
    if(!needsPart(service))continue;
    const extras=new Map();
    for(const r of members.filter(r=>cat.parts.includes(r.part))){
      const key=JSON.stringify([r.part,r.system]);
      if(!extras.has(key))extras.set(key,{...make('Протетика',r.part,[]),implantSystem:r.system});
      extras.get(key).selectedTeeth.push(r.tooth);
    }
    result.push(...extras.values());
  }
  return result;
}
