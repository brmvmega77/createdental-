// Only codes offered by the order's shade picker can become an order value.
const families = [
  ['BL', 'блич|блитч|блеч|бли|бл|би[ -]?эл|бэ[ -]?эл|bleach|bl'],
  ['A', 'эй|а|a'], ['B', 'бэ|би|б|b'],
  ['C', 'цэ|це|си|с|c'], ['D', 'дэ|де|ди|д|d']
];
const numbers = {'один':'1','одна':'1','единица':'1','два':'2','две':'2','три':'3','четыре':'4'};
const number = 'три\\s+с\\s+половиной|3[.,]5|[1-4]|'+Object.keys(numbers).join('|');
const letter = families.map(([,aliases])=>'('+aliases+')').join('|');
const pattern = new RegExp('(?<![\\p{L}\\d])(?:'+letter+')[ \\-‑–]*('+number+')(?![\\p{L}\\d]|[.,]\\d)','giu');
const qualifier = /(?:^|[\s,;])(?:(?:поставь(?:те)?|запиши(?:те)?|укажи(?:те)?|поменяй(?:те)?|измени(?:те)?|замени(?:те)?)\s+)?(?:цвет(?:а|ом)?|оттен(?:ок|ка|ком))\s*(?:(?:на|будет|по шкале vita)\s+)?[:—-]?\s*$/iu;

export function orderShadePhrase(text, allowed){
  const hits=[];
  for(const match of text.matchAll(pattern)){
    const raw=match[0], before=text.slice(0,match.index);
    const family=families[match.slice(1,-1).findIndex(Boolean)][0];
    const digit=match.at(-1).toLowerCase();
    const value=family+(numbers[digit]||(/половиной/u.test(digit)?'3.5':digit.replace(',','.')));
    const prefix=before.match(qualifier);
    // «а два зуба» and «с 3 декабря» are ordinary speech. Spaced single
    // Cyrillic letters require an explicit shade label or a standalone answer.
    if(!prefix&&/^[асбд]\s/iu.test(raw)&&text.trim().replace(/[.!?]$/u,'')!==raw)continue;
    if(!allowed.includes(value))continue;
    const start=prefix?match.index-prefix[0].length:match.index;
    hits.push({value,start,end:match.index+raw.length});
  }
  if(!hits.length)return null;
  let rest='',end=0;
  for(const hit of hits){rest+=text.slice(end,hit.start)+' ';end=hit.end;}
  rest=(rest+text.slice(end)).replace(/\s+/gu,' ').replace(/^[\s,;:.!?—-]+|[\s,;:.!?—-]+$/gu,'').trim();
  rest=rest.replace(/(?:^|\s)(?:и|а|или|но)$/iu,'').replace(/[\s,;]+$/u,'').trim();
  if(/^(?:(?:а|и|но|или|нет|не|лучше|давай|нужен|нужна|будет|вместо|на|поставь|замени|поменяй|пожалуйста)[\s,;]*)+$/iu.test(rest))rest='';
  const values=[...new Set(hits.map(hit=>hit.value))];
  const clarify=values.length>1||hits.some(hit=>/(?:^|\s)(?:не|вместо)\s*$/iu.test(text.slice(0,hit.start).trimEnd()))||/\?\s*$/u.test(text);
  return {values,rest,clarify};
}
