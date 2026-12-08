import {dentalTranscript} from './order-assistant-vocabulary.js?v=terms5';
// Display-only preview of explicit mentions. Final positions use catalog validation.
import {plainTeeth,restorationNoun} from './order-assistant-model.js?v=69-lexicon1';

// Offer an explicit correction for observed ASR renderings; never replace the doctor's words automatically.
export function unclearLithium(text){
  return String(text).match(/(?<![\p{L}\p{N}])(?:disley\s+catalidia|дисели\s+каталития|диселикатолите)(?![\p{L}\p{N}])/iu)?.[0]||'';
}

export function spokenPreview(text){
  const cards=[];
  for(const clause of dentalTranscript(text).toLowerCase().split(/[;.!?\n]|,\s*(?=на\s+\d)/u)){
    const teeth=plainTeeth(clause).join(', ');

    const uncertain=/(?:^|\s)(?:не|вместо|или)(?:\s|$)/u.test(clause);
    const variants=['стандарт','мастер'].filter(word=>clause.includes(word));
    const materials=[];
    if(/дист?иликат/iu.test(clause))materials.push('Дисиликат лития');
    if(/диоксид\s+циркония|циркон(?:ий|ия)|zro2/iu.test(clause))materials.push('Диоксид циркония');
    if(!teeth){
      const previous=cards.at(-1);
      if(!uncertain&&/^\s*(?:оба|обе)\s+(?:из|с)\s+/u.test(clause)&&materials.length===1&&previous?.[0].includes(', ')&&previous[0].split(', ').length===2&&previous[1].startsWith('Реставрация')&&!previous[2])previous[2]=materials[0];
      continue;
    }
    const restoration=restorationNoun.test(clause);
    const part=/абатмент/iu.test(clause);
    if(uncertain){cards.push([teeth,'Нужно уточнить','']);continue;}
    if(restoration||!part){
      cards.push([teeth,restoration?'Реставрация'+(variants.length===1?' · '+variants[0]:''):'Услуга пока не указана',materials.length===1?materials[0]:'']);
    }
    if(part){
      const types=[['титан','Титановый абатмент'],['циркониев','Циркониевый абатмент']].filter(([stem])=>clause.includes(stem));
      cards.push([teeth,types.length===1?types[0][1]:'Абатмент',types.length===1?'':'Вид пока не указан']);
    }
  }
  return cards;
}
