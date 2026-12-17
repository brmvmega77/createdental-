import {isWaxService,priceIndex,speechKey,waxHomophones} from './order-price-lexicon.js?v=1';
import {dentalTranscript,similarSystems,similarServiceWord,toothWords} from './order-assistant-vocabulary.js?v=terms5';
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
  if(field==='tooth'){
    const answer=normalized(dentalTranscript(phrase,'tooth')).match(/^(?:(?:на|для)\s+)?(?:зуб(?:а)?\s+)?№?\s*([1-4][1-8])(?:[-‐‑](?:й|ый|ой|го|м))?(?:\s+зуб(?:а|е)?)?[.!]?$/u);
    if(answer)return values.filter(v=>Number(v)===Number(answer[1]));
  }
  if(field==='material'&&words.includes('дисиликат')&&!/циркон|zro2/u.test(words))return values.filter(v=>labelKey(v).includes('дисиликат'));
  if(field==='material'&&/циркон|zro2/u.test(words)&&!words.includes('дисиликат'))return values.filter(v=>/циркон|zro2/u.test(labelKey(v)));
  if(field==='material'&&words.includes('дисиликат')&&/циркон|zro2/u.test(words))return [];
  const exact=values.filter(v=>labelKey(v)===words);
  if(exact.length)return exact;
  if(field==='service'&&waxHomophones.some(alias=>speechKey(alias)===speechKey(phrase)))return values.filter(isWaxService);
  const priceMatches=priceIndex(field,values).get(speechKey(phrase));
  if(priceMatches)return [...priceMatches];
  if(field==='part'&&!words.includes('без')&&/абатмент|основани|аналог/u.test(words)){
    const terms=partFeatures(words);
    if(terms.length)return values.filter(v=>terms.every(feature=>partFeatures(labelKey(v)).includes(feature)));
  }
  const partial=values.filter(v=>labelKey(v).includes(words));
  if(partial.length)return partial;
  if(field==='service')return values.filter(value=>similarServiceWord(words,labelKey(value)));
  return field==='system'?similarSystems(phrase,values):[];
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
  if(field==='service'&&!labelKey(matches[0]).includes(catalogWords(phrase)))return undefined;
  if(field==='part'&&catalogWords(phrase)!==catalogWords(matches[0]))return undefined;
  if(field!=='system')return matches[0];
  return catalogWords(phrase,field)===catalogWords(matches[0])?matches[0]:undefined;
}

// A short material + FDI list is unambiguous. Any other instruction is sent
// through the full interpreter, rather than discarded by this shortcut.
const requestPrefix=/(?<!\S)(?:(?:мне|нам)\s+)?(?:нуж(?:ен|на|но|ны)|хочу|хотим|сделайте|сделать|закажите|заказать|поставьте|можно)(?=[\s,])/gu;
const toothToken=/(?<![\p{L}\p{N}])№?\s*([1-4][1-8])(?:[-‐‑](?:й|ый|ой|го|ому|м|ом))?(?![\p{L}\p{N}])/gu;
export const restorationNoun=/(?<![\p{L}\d])(?:корон(?:к[аеиуы]|ок)|в[ие]н[ие]р(?:ами|ов|ам|ах|ом|а|у|е|ы)?|р[иеэ]ст[ао][вф]р[ао]ци(?:ями|ях|ей|ям|[яиюй]))(?![\p{L}\d])/iu;
const waxName=/(?<![\p{L}\d])wax[\s-]*up(?![\p{L}\d])/iu;
const messengerName=new RegExp('(?<![\\p{L}\\d])(?:whats?[ -]?app|в[ао]тс[ -]?апп?|'+waxHomophones.join('|')+')(?![\\p{L}\\d])','iu');
function simpleWorkTeeth(phrase,noun){
  const teeth=[];
  const rest=phrase.replace(noun,' ').replace(requestPrefix,' ')
    .replace(/(?<=\d)\s+и\s+(?=[1-4][1-8](?!\d))/gu,' ')
    .replace(toothToken,(_,number)=>{teeth.push(Number(number));return ' ';})
    .replace(/(?<![\p{L}\d])(?:слушай(?:те)?|ну|пожалуйста|давай(?:те)?|мне|нам|на|для|зуб(?:ы|а|ов|ах|е)?)(?![\p{L}\d])/gu,' ');
  if(!/^[\s,]*[.!?]?$/u.test(rest.trim()))return null;
  return [...new Set(teeth.length?teeth:[0])];
}
export function restorationRequest(text,catalog){
  const phrase=normalized(dentalTranscript(text,'tooth'));
  if(!restorationNoun.test(phrase)||!catalog.services.some(isRestoration))return null;
  const teeth=simpleWorkTeeth(phrase,restorationNoun);
  return teeth&&{rows:teeth.map(tooth=>({...blankRow(),tooth,serviceCategory:'Реставрации'})),issues:[],hints:{}};
}
// A complete service nickname with an explicit target can be resolved offline.
// Keep the service as a suggestion until the doctor selects it.
export function priceServiceRequest(text,catalog){
  const spoken=toothWords(text).trim().replace(/[.!?]$/u,'');
  const match=spoken.match(/^(?:(?:мне |нам )?(?:нужен|нужна|нужно|нужны|хочу|сделайте|закажите)\s+)?(.+?)\s+(?:на|для)\s+(?:зуб(?:ы|а)?\s+)?([1-4][1-8](?:[-‐‑](?:й|м|ый|ой))?(?:(?:\s*,\s*|\s+и\s+)[1-4][1-8](?:[-‐‑](?:й|м|ый|ой))?)*)(?:\s+зуб(?:ы|а)?)?$/iu);
  if(!match||messengerName.test(spoken))return null;
  const quote=match[1],values=catalog.services.map(service=>service.name);
  const candidates=priceIndex('service',values).get(speechKey(quote));
  if(candidates?.size!==1)return null;
  const [value]=candidates;
  const rows=plainTeeth(match[2]).map(tooth=>({...blankRow(),tooth,suggestions:{service:{value,quote}}}));
  return rows.length?{rows,hints:{},issues:[]}:null;
}
export function waxRequest(text,catalog){
  const phrase=normalized(dentalTranscript(text,'tooth'));
  if(!waxName.test(phrase))return null;
  const variants=catalog.services.filter(s=>isWaxService(s.name));
  if(!variants.length)return null;
  const option=phrase.match(/(?<!\p{L})(?:цифров(?:ой|ого)|аналогов(?:ый|ого)|функциональн(?:ый|ого)|по славичеку)(?!\p{L})/iu);
  const matches=option?variants.filter(s=>normalized(s.name).includes(option[0].replace(/ого$/u,'').replace(/(?:ой|ый)$/u,''))):[];
  if(option&&matches.length!==1)return null;
  const teeth=simpleWorkTeeth(option?phrase.replace(option[0],' '):phrase,waxName);
  return teeth&&{rows:teeth.map(tooth=>({...blankRow(),tooth,service:matches[0]?.name||'',serviceFamily:'Wax up'})),issues:[],hints:{}};
}
// This sound-alike is also a real messaging app. Offer a correction only for a
// complete, supported order; never rewrite a transcript or a message silently.
export function waxClarification(text,catalog){
  const heard=text.match(messengerName);
  if(!heard)return null;
  const corrected=text.replace(messengerName,'Wax up');
  return waxRequest(corrected,catalog)?{heard:heard[0],corrected}:null;
}
export function materialOnlyDraft(text,catalog){
  // This grammar accepts exactly one material and one list of FDI numbers.
  // Leave dates, alternatives, bridge ranges and additional instructions to the full parser.
  const phrase=normalized(dentalTranscript(text,'tooth'))
    .replace(/(?<!\p{L})пожалуйста(?!\p{L})/gu,' ')
    .replace(requestPrefix,' ').trim().replace(/^[,\s]+|[.,!\s]+$/gu,'');
  if(/[#@]/u.test(phrase))return null;
  const teeth=[];
  const structure=phrase.replace(toothToken,(_,number)=>{
    teeth.push(Number(number));
    return ' # ';
  }).replace(/(?<!\p{L})(?:реставраци(?:я|ю|и)\s+(?:из\s+)?)?дист?иликат(?:а|у|ом|е|ы|ов)?(?:\s+лития)?(?!\p{L})/gu,' @ ')
    .replace(/(?<!\p{L})(?:зуб(?:ы|а|ах|ов|е|у)?|на|для)(?!\p{L})/gu,' ')
    .replace(/\s+/gu,' ').trim();
  const list=structure.startsWith('@')?structure.slice(1).replace(/^\s*,?/u,'')
    :structure.endsWith('@')?structure.slice(0,-1).replace(/,?\s*$/u,''):'';
  if(!/^#(?:\s*(?:,\s*и|,|и|\s)\s*#)*$/u.test(list.trim()))return null;
  const matches=catalogReplies('material','дисиликат лития',catalog.materials);
  if(matches.length!==1)return null;
  return {rows:[...new Set(teeth)].map(tooth=>({...blankRow(),tooth,material:matches[0]})),issues:[],hints:{}};
}
export function plainTeeth(text){
  const words=toothWords(String(text)).replace(/(?<!\d)\d+(?:[-‐‑](?:й|ый|го))?\s+(?:день|дней|дня|час(?:а|ов)?|штук(?:и)?|недел(?:и|ь|ю)|число)(?!\p{L})/giu,' ').replace(/\d{1,2}(?:-го)?\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?!\p{L})/giu,' ').replace(/\d{1,4}[./:]\d{1,2}(?:[./:]\d{2,4})?|\d[\d \u00a0]*(?:₽|руб\p{L}*)/gu,' ');
  return [...new Set((words.match(/(?<![\p{L}\d])[1-4][1-8](?!\d)/gu)||[]).map(Number))];
}

export const requiresScheme=text=>/(?:^|[^а-яё])(?:мост(?:ы|а|ов|ом|ами|у|ик|овидн[а-яё]*)?|(?:вс[юяеё]|цел[а-яё]+|полн[а-яё]+)\s+(?:(?:верхн|нижн)[а-яё]+\s+)?челюст[а-яёь]*)(?![а-яё])/iu.test(text);

// Check the words immediately before each citation as well as the quote itself.
function affirmedQuote(text,quote){
  if(!quote||/(?:^|[^\p{L}])(?:не|нет|вместо|или|кроме)(?!\p{L})/u.test(quote))return false;
  const source=normalized(text);
  return source.split(quote).slice(0,-1).some(prefix=>
    !/(?:^|[^\p{L}])(?:не|без|вместо|кроме)(?:\s+(?:нуж\p{L}*|хочу|надо|берите|берем|заказыва\p{L}*|систем[уы]|материал))?\s*$/u.test(prefix));
}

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
    const categoryQuote=normalized(entry.categoryQuote);
    if(entry.category==='Реставрации'&&restorationNoun.test(categoryQuote)&&affirmedQuote(text,categoryQuote)&&catalog.services.some(isRestoration)){
      row.serviceCategory='Реставрации';
    }
    for(const [field,values] of Object.entries({service:catalog.services.map(s=>s.name),material:catalog.materials,part:[...catalog.parts,noPart],system:catalog.systems})){
      const value=entry[field],evidence=normalized(entry[field+'Quote']);
      if(!value)continue;
      if(field==='service'&&waxName.test(value)&&messengerName.test(text)&&!waxName.test(dentalTranscript(evidence))){
        issues.add(text.slice(0,240));continue;
      }
      if(field==='service'&&row.serviceCategory&&evidence.replace(restorationNoun,'').trim()==='')continue;
      const grounded=values.includes(value)&&evidence&&normalized(text).includes(evidence);
      const positive=value===noPart||affirmedQuote(text,evidence);
      const ambiguousNumber=field==='system'&&/^(?:система\s+)?(?:один|1)$/iu.test(evidence);
      const explicit=grounded&&positive&&!ambiguousNumber&&supportedEvidence(field,value,evidence,values,text);
      if(!explicit||Array.isArray(entry.confirm)&&entry.confirm.includes(field)){
        // A paraphrase can identify a likely catalogue item even without lexical
        // overlap. Keep it as a question, separate from confirmed order data.
        if(grounded&&positive&&!ambiguousNumber&&value!==noPart){
          row.suggestions??={};
          row.suggestions[field]={value,quote:evidence};
          continue;
        }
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
        if(fragment.suggestions||fragment.tooth||fragment===target||fragment.service&&target.service&&fragment.service!==target.service)continue;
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
  // Recover an explicitly mentioned material if the model left the field empty.
  // Limit the suggestion to one tooth in the same clause and ask the doctor.
  const clauses=text.split(/[;!?\n]|\.(?!\d)|,\s*(?=(?:а\s+)?(?:на|для)\s+\d)/iu).map(phrase=>({phrase,teeth:plainTeeth(phrase)}));
  for(const {phrase:clause,teeth} of clauses){
    if(teeth.length!==1||clauses.filter(c=>c.teeth.includes(teeth[0])).length!==1||/(?:^|[^\p{L}])(?:не|без|или|вместо|раньше|был\p{L}*|кроме|абатмент\p{L}*|основани\p{L}*)(?!\p{L})/iu.test(clause))continue;
    const targets=rows.filter(r=>r.tooth===teeth[0]);
    const row=targets[0];
    if(targets.length!==1||row.material||row.suggestions?.material||row.service&&!catalog.services.find(s=>s.name===row.service)?.material)continue;
    const terms=clause.match(/(?<!\p{L})(?:дист?иликат\p{L}*(?:\s+лития)?|диоксид\p{L}*\s+циркония|циркони[йя]|zro2)(?!\p{L})/giu)||[];
    const materials=catalogReplies('material',clause,catalog.materials);
    if(terms.length!==1||materials.length!==1)continue;
    row.suggestions??={};
    row.suggestions.material={value:materials[0],quote:normalized(terms[0])};
  }
  // A quoted uncertainty is handled at its own field instead of asking twice.
  for(const row of rows){
    for(const issue of issues){
      const service=catalog.services.find(s=>s.name===row.service);
      const addressed=Object.entries(row.suggestions||{}).some(([field,s])=>
        s.quote===normalized(issue)&&(!service||field==='service'||(field==='material'?service.material:needsPart(service))));
      if(addressed)issues.delete(issue);
    }
  }
  return {rows,issues:[...issues],hints};
}

export function missing(rows,cat){
  for(const [index,row] of rows.entries()){
    if(!toothNumbers.includes(row.tooth))return {index,field:'tooth'};
    const service=cat.services.find(s=>s.name===row.service);
    if(!service&&!row.suggestions?.service&&row.suggestions?.material&&!row.material)return {index,field:'material'};
    if(!service)return {index,field:'service'};
    if(service.material&&!cat.materials.includes(row.material))return {index,field:'material'};
    if(needsPart(service)){
      if(![...cat.parts,noPart].includes(row.part))return {index,field:'part'};
      if(row.part!==noPart&&!cat.systems.includes(row.system))return {index,field:'system'};
    }
  }
  for(const [index,row] of rows.entries()){
    const s=cat.services.find(s=>s.name===row.service);
    if(needsPart(s)&&!rows.some(r=>r.service===row.service&&String(r.bridgeRange||'')===String(row.bridgeRange||'')&&cat.parts.includes(r.part)))return {index,field:'part',required:true};
  }
  return null;
}
export function buildLines(rows,cat){
  if(!rows.length||missing(rows,cat))throw Error('Заполните обязательные поля.');
  for(const row of rows.filter(r=>r.bridgeRange)){
    if(!row.bridgeRange.every(tooth=>rows.some(r=>r.tooth===tooth&&r.service===row.service&&String(r.bridgeRange)===String(row.bridgeRange))))throw Error('Проверьте границы и услугу моста.');
  }
  const lines=draftLines(rows,cat);
  if(lines.some(line=>new Set(line.selectedTeeth).size!==line.selectedTeeth.length))throw Error('Одна услуга указана дважды для одного зуба. Исправьте или удалите повтор.');
  return lines;
}

// Price the same grouped lines while a component or implant system is still being chosen.
export function draftLines(rows,cat){
  const result=[];
  for(const service of cat.services){
    const groups=new Map();
    for(const row of rows.filter(r=>r.service===service.name)){
      const key=String(row.bridgeRange||'');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(row);
    }
    for(const members of groups.values())result.push(...groupLines(service,members,cat));
  }
  return result;
}

function groupLines(service,members,cat){
  const teeth=members.map(r=>r.tooth).sort((a,b)=>a-b);
  const make=(work,workOption,selectedTeeth)=>({work,workOption,selectedTeeth,toothMode:'Одиночка',bridgeRanges:[]});
  const line=make(service.category,service.name,teeth);
  const range=members[0].bridgeRange;
  if(range){line.toothMode='Мост';line.bridgeRanges=[[...range]];}
  if(service.material)line.restorationMaterialsByTooth=Object.fromEntries(members.map(r=>[r.tooth,r.material]));
  if(!needsPart(service))return [line];
  const extras=new Map();
  for(const r of members.filter(r=>cat.parts.includes(r.part))){
    const key=JSON.stringify([r.part,r.system]);
    if(!extras.has(key))extras.set(key,{...make('Протетика',r.part,[]),implantSystem:r.system});
    extras.get(key).selectedTeeth.push(r.tooth);
  }
  return [line,...extras.values()];
}
