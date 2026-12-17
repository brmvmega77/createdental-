import {priceIndex,speechKey} from './order-price-lexicon.js?v=1';

export const jawLabels={lower:'Нижняя челюсть',upper:'Верхняя челюсть',both:'Обе челюсти'};
const cap=/(?<!\p{L})капп?[ауые](?!\p{L})/iu;
const lower=/(?<!\p{L})(?:нижн(?:яя|юю|ей|ие)|низ|внизу|снизу|нч|н\/ч)(?!\p{L})/iu;
const upper=/(?<!\p{L})(?:верхн(?:яя|юю|ей|ие)|верх|вверху|сверху|вч|в\/ч)(?!\p{L})/iu;
const both=/(?<!\p{L})(?:обе|обоих|обеих|две|2)(?![\p{L}\d])/iu;
const archWords=/(?<!\p{L})(?:на|для|по|всей|всю|вся|все|целиком|целую|полную|челюст(?:ь|и|ях|ей)|и)(?!\p{L})/giu;
const preamble=/^(?:(?:а|и|еще|потом|также|пожалуйста|теперь|мне|нам|нужна|нужны|нужно|надо|хочу|добавь(?:те)?|добавить|сделай(?:те)?|заказать|поставь(?:те)?)\s+)+/iu;

export function jawAnswer(text){
  const phrase=text.toLowerCase().replace(/ё/g,'е').trim();
  const residual=phrase.replace(lower,' ').replace(upper,' ').replace(both,' ').replace(archWords,' ').replace(/[\s.,!-]/gu,'');
  if(residual)return '';
  if(both.test(phrase)||upper.test(phrase)&&lower.test(phrase))return 'both';
  return lower.test(phrase)?'lower':upper.test(phrase)?'upper':'';
}

export function capMatches(text,options){
  const description=text.trim().replace(/^(?:(?:нужна|нужен|хочу|выбираю|давайте)\s+)+/iu,'').replace(cap,'каппа')
    .replace(/(ретенционн|разобщающ|отбеливающ|релаксационн)ую/giu,'$1ая');
  const key=speechKey(description);
  const aliases=priceIndex('service',options.map(item=>item.name)).get(key);
  return options.filter(item=>aliases?.has(item.name)||speechKey(item.name)===key||
    (key.length>=4&&speechKey(item.name).split(' ').includes(key)));
}

export function capRequest(text,options){
  const phrase=text.toLowerCase().replace(/ё/g,'е').trim().replace(/[.!]+$/u,'').replace(preamble,'');
  if(!cap.test(phrase)||/[?]|(?<!\p{L})(?:не|без|или|вместо|кроме|убери|удали)(?!\p{L})/iu.test(phrase))return null;
  const jawPart=phrase.match(/(?:^|\s)(?:(?:на|для|по)\s+)?(?:(?:всю|вся|всей|полную|целую)\s+)?(?:нижн\p{L}*|верхн\p{L}*|обе\p{L}*|две|2|нч|вч|н\/ч|в\/ч|снизу|сверху|внизу|вверху|низ|верх)(?:\s+(?:челюст[ьи]|и|верхн\p{L}*|нижн\p{L}*|целиком))*(?=$|[\s,.])/iu);
  const jaw=jawPart?jawAnswer(jawPart[0]):'';
  if(jawPart&&!jaw)return null;
  const description=(jawPart?phrase.replace(jawPart[0],' '):phrase).replace(/^[\s,]+|[\s,]+$/gu,'');
  const confirmBoth=jaw==='both'&&/^(?:на\s+)?(?:две|2)$/iu.test(jawPart[0].trim());
  const scope=confirmBoth?{jaw:'',confirmBoth:true}:{jaw};
  if(cap.test(description)&&description.replace(cap,'').trim()==='')return {...scope,name:''};
  const matches=capMatches(description,options);
  return matches.length===1?{...scope,name:matches[0].name}:null;
}

export function jawLine(item,catalog){
  const option=catalog.caps?.find(option=>option.name===item.name);
  if(!option||!Object.hasOwn(jawLabels,item.jaw))throw Error('Выберите капу из каталога и укажите челюсть.');
  const sides=item.jaw==='both'?['upper','lower']:[item.jaw];
  return {work:option.category,workOption:option.name,toothMode:'Челюсть',bridgeRanges:[],
    selectedTeeth:sides.flatMap(side=>catalog.arches[side])};
}

export function trailingCapRequest(text,options){
  // Only split an additive clause. Preserve explicit alternatives and negations for clarification.
  if(/(?:^|\s)(?:не|или|вместо|кроме)(?=\s)/iu.test(text))return null;
  for(const marker of text.matchAll(/(?:,?\s+(?:а\s+(?:ещ[её]|также)|и(?:\s+ещ[её])?)\s+|[;,]\s*)/giu)){
    const prior=text.slice(0,marker.index).trim(),cap=capRequest(text.slice(marker.index+marker[0].length),options);
    if(prior&&cap)return {prior,cap,clause:text.slice(marker.index+marker[0].length)};
  }
  return null;
}
