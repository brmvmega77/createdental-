import {capRequest} from './order-assistant-jaws.js?v=mixed1';
import {toothWords} from './order-assistant-vocabulary.js?v=terms5';

const noun=/(?<!\p{L})(мост(?:ик)?|одиночк[аиу]|единичк[аиу]|одиночные реставрации|реставраци[ияю]|капп?[ауые])(?!\p{L})/giu;
const connector=/[\s,;.!]*(?:(?:а|и|плюс|затем|потом|также|еще|далее|мне|нужна|нужен|нужны|добавь(?:те)?|сделай(?:те)?)\s+)*$/iu;
const fdi='([1-4][1-8])(?:[-‐‑](?:й|м|го|ого|ый|ой))?';
const interval=new RegExp('^(?:(?:с|со|от|на)\\s+)?(?:зуба?\\s+)?'+fdi+'(?:\\s+зуба?)?\\s*(?:[-‐‑–—]|по|до|и|\\s)\\s*(?:зуб\\s+)?'+fdi+'(?:\\s+зуба?)?$','iu');

export function bridgeEndpoints(value){
  const words=toothWords(value.toLowerCase(),'tooth').trim().replace(/[.!]$/u,'');
  const match=interval.exec(words);
  return match?[Number(match[1]),Number(match[2])]:null;
}

// A construction is accepted only when the entire clause is accounted for.
export function constructionRequests(text,capOptions){
  const phrase=toothWords(text.toLowerCase().replace(/ё/g,'е'),'tooth').trim();
  const matches=[...phrase.matchAll(noun)];
  if(!matches.length||phrase.slice(0,matches[0].index).replace(connector,'')||
    /[?]|(?<!\p{L})(не|или|кроме|вместо|убери|удали)(?!\p{L})/iu.test(phrase))return null;
  const items=[];
  for(const [index,match] of matches.entries()){
    const next=matches[index+1];
    const end=next?next.index:phrase.length;
    const tail=phrase.slice(match.index+match[0].length,end).replace(next?connector:/[\s.!]+$/u,'').trim();
    if(match[0].startsWith('мост')){
      const ends=bridgeEndpoints(tail);
      if(tail&&!ends)return null;
      items.push({kind:'bridge',ends});
    }else if(match[0].startsWith('кап')){
      const request=capRequest(match[0]+' '+tail,capOptions);
      if(!request)return null;
      items.push({kind:'cap',...request});
    }else{
      const list=tail.replace(/^(?:(?:на|для|зубы|зубах)\s+)+/iu,'').replace(/\s+зуб(?:ы|ах|а)?$/iu,'');
      if(!/^[1-4][1-8](?:(?:\s*,\s*|\s+и\s+|\s+)[1-4][1-8])*$/u.test(list))return null;
      items.push({kind:'single',teeth:[...new Set(list.match(/\d+/g).map(Number))]});
    }
  }
  // Ordinary restoration orders keep their existing interpretation and feedback path.
  return items.length===1&&/^реставрац/u.test(matches[0][0])?null:items;
}

export const rangeLabel=range=>range[0]+'–'+range.at(-1);
