import {pronunciations,contextualTerms} from './order-assistant-pronunciations.js?v=speech4';

const letter='[\\p{L}\\p{N}]';
const separators=/[\s\p{Pd}]+/u;
const normalizeKey=text=>text.toLowerCase().replace(/ё/g,'е').replace(/[\s\p{Pd}]+/gu,' ').trim();
const escape=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const aliases=new Map();
for(const [term,forms] of Object.entries(pronunciations)){
  for(const form of [term,...forms])aliases.set(normalizeKey(form),term);
}
const names=[...aliases.keys()].sort((a,b)=>b.length-a.length).map(name=>name.split(separators).map(part=>escape(part).replaceAll('е','[её]')).join('[ \\t\\p{Pd}]*'));
const termPattern=new RegExp('(?<!'+letter+')('+names.join('|')+')(?!'+letter+')','giu');
const joinedAliases=new Map([...aliases].map(([key,term])=>[key.replaceAll(' ',''),term]));
const systemCue=/(?:^|[^\p{L}])(?:систем[ауыое]|системой|платформ[ауы]|бренд[а]?|марк[аиу]|аналог|имплант(?:ат)?)\s*[:—-]?\s*$/iu;

// Preserve case endings, tooth numbers, punctuation and neighbouring instructions.
export function normalizeLithium(text) {
  return text.replace(/(?<![\p{L}\p{N}])(?:десятили|д[иеэ]ст[иеэ]л[иеэ]|д[иеэ]с{1,2}[иеэ]л[иеэ]|десяли)[ \t-]*к[ао][ \t-]*т(ом|у|е|а)?[ \t-]*лит(?:ия|иа|ья|ьи)(?![\p{L}\p{N}])/giu,
    (word,ending)=>(word[0]==='Д'?'Дисиликат':'дисиликат')+(ending||'')+' лития')
    .replace(/(?<![\p{L}\p{N}])(?:д[ие]сс?[еия]л[ие]к[ \t-]*[оа]т[ \t-]*лит[ьи]я|десялик[ \t-]*от[ \t-]*лити[яь]|деселико[ \t-]*тлитья|деселейкотлити|дисселей котлетия)(?![\p{L}\p{N}])/giu,'дисиликат лития')
    .replace(/(?<![\p{L}\p{N}])д[ие]сс?ел[ие]й?[ \t-]*католития(?![\p{L}\p{N}])/giu,'дисиликата лития')
    .replace(/(?<![\p{L}\p{N}])десялик(?:от)?ом\s+лития(?![\p{L}\p{N}])/giu,'дисиликатом лития');
}

// An ordinal is a tooth identifier only beside the word «зуб» or in the tooth picker.
const teethInWords=new Map();
const endings=['перв','втор','трет','четверт','пят','шест','седьм','восьм'];
const teens=['одиннадцат','двенадцат','тринадцат','четырнадцат','пятнадцат','шестнадцат','семнадцат','восемнадцат'];
for(let quadrant=1;quadrant<=4;quadrant++){
  for(let n=0;n<8;n++){
    const prefix=['','','двадцать ','тридцать ','сорок '][quadrant];
    const stem=quadrant===1?teens[n]:prefix+endings[n];
    const suffixes=quadrant!==1&&n===2?['ий','ьего','ьему','ьем']:['ый','ой','ого','ому','ом'];
    for(const suffix of suffixes)teethInWords.set(stem+suffix,quadrant*10+n+1);
  }
}
const ordinal=new RegExp('(?<!'+letter+')('+[...teethInWords.keys()].sort((a,b)=>b.length-a.length).join('|').replaceAll('е','[её]')+')(?!'+letter+')','giu');
const monthAfter=/^\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?!\p{L})/iu;
export function toothWords(text,field){
  return text.replace(ordinal,(whole,_,offset)=>{
    const left=text.slice(0,offset),right=text.slice(offset+whole.length);
    if(monthAfter.test(right)||/^\s+(?:день|дня|дней|час\p{L}*|руб\p{L}*|штук\p{L}*|недел\p{L}*|число)(?!\p{L})/iu.test(right))return whole;
    if(field!=='tooth'&&!/^\s+зуб(?:а|у|е|ом|ы|ов|ах)?(?!\p{L})/iu.test(right)&&!/(?:^|[^\p{L}])(?:зуб(?:а|у|ы|ов|ах)?|на|для)\s+$/iu.test(left)&&!/^\s*[,—–:]/u.test(right))return whole;
    return String(teethInWords.get(normalizeKey(whole)));
  });
}

export function dentalTranscript(text,field='') {
  const cleaned=normalizeLithium(toothWords(text,field))
    .replace(/(?<![\p{L}\p{N}])прикусный(?=\s+шаблон(?!\p{L}))/giu,'прикусной')
    .replace(/(?<![\p{L}\p{N}])по\s+сл(?:овечегу|овечеку)(?!\p{L})/giu,'по Славичеку')
    .replace(/(?<![\p{L}\p{N}])об отмент(?=(?:а|у|ом|е|ы|ов)?(?![\p{L}\p{N}]))/giu,'абатмент')
    .replace(/(?<![\p{L}\p{N}])диоксид\s+и\s+циркония(?![\p{L}\p{N}])/giu,'диоксид циркония')
    .replace(/(?<![\p{L}\p{N}])(?:аббатм[эе]нт|абатмэнт)(?=(?:а|у|ом|е|ы|ов)?(?![\p{L}\p{N}]))/giu,'абатмент');
  return cleaned.replace(termPattern,(whole,_,offset)=>{
    const key=normalizeKey(whole),term=aliases.get(key)||joinedAliases.get(key.replaceAll(' ',''));
    if(!term||whole===term)return whole;
    if(contextualTerms.has(term)&&key!==normalizeKey(term)){
      const left=cleaned.slice(0,offset);
      const allowed=term==='Matisse'?/протокол[уа]?\s*$/iu.test(left)
        :term==='Geo'?/основани[ея]\s*$/iu.test(left)
        :field==='system'||systemCue.test(left);
      if(!allowed)return whole;
    }
    return term;
  });
}

// Approximate answers are proposals for a tap. They never assign an order field.
const sound=text=>normalizeKey(text).replace(/ph/g,'ф').replace(/ch/g,'ч').replace(/sh/g,'ш')
  .replace(/[а-яa-z]/g,c=>({'о':'а','ы':'и','я':'и','е':'и','э':'и','ю':'у','й':'и','ь':'','ъ':''}[c]??c))
  .replace(/[^а-яa-z0-9]/g,'').replace(/(.)\1+/g,'$1');
const soundIndex=new Map(Object.entries(pronunciations).map(([term,forms])=>[term,[...new Set([term,...forms].map(sound))]]));
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];
    for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
    row=next;
  }
  return row[b.length];
}
// Approximate one spoken catalogue word while the clinician is choosing a service.
export function similarServiceWord(word,label){
  if(!/^[а-яё]{5,32}$/iu.test(word))return false;
  const query=sound(word);
  return label.split(' ').some(token=>{
    if(token.length<5)return false;
    const candidate=sound(token);
    const tolerance=query.length>=9?2:1;
    return query[0]===candidate[0]&&Math.abs(query.length-candidate.length)<=tolerance&&distance(query,candidate)<=tolerance;
  });
}
export function similarSystems(phrase,values){
  const query=sound(phrase);
  if(query.length<7||query.length>56||/(?:^|\s)(?:не|нет|без|или|вместо|один)(?:\s|$)/iu.test(phrase))return [];
  const scores=[];
  for(const term of values){
    let best=1;
    for(const candidate of soundIndex.get(term)||[sound(term)]){
      const size=Math.max(query.length,candidate.length);
      if(query.slice(0,2)!==candidate.slice(0,2)||Math.abs(query.length-candidate.length)>size*.22)continue;
      best=Math.min(best,distance(query,candidate)/size);
    }
    if(best<=.22)scores.push({term,best});
  }
  return scores.sort((a,b)=>a.best-b.best).filter(s=>s.best<=scores[0].best+.09).slice(0,4).map(s=>s.term);
}
