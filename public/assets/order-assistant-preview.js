// Display-only preview of explicit mentions. Final positions use catalog validation.
import {plainTeeth} from './order-assistant-model.js?v=69-input2';

export function spokenPreview(text){
  const cards=[];
  for(const clause of text.toLowerCase().split(/[;.!?\n]|,\s*(?=на\s+\d)/u)){
    const teeth=plainTeeth(clause).join(', ');
    if(!teeth)continue;
    const uncertain=/(?:^|\s)(?:не|вместо|или)(?:\s|$)/u.test(clause);
    const variants=['стандарт','мастер'].filter(word=>clause.includes(word));
    const materials=[];
    if(/дист?иликат/iu.test(clause))materials.push('Дисиликат лития');
    if(/диоксид\s+циркония|циркон(?:ий|ия)|zro2/iu.test(clause))materials.push('Диоксид циркония');
    const restoration=/реставрац/iu.test(clause);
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
