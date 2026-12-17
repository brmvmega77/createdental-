const types={ул:'улица',улица:'улица','пр-т':'проспект',просп:'проспект',проспект:'проспект',пр:'проезд',проезд:'проезд',пер:'переулок',переулок:'переулок',бул:'бульвар','б-р':'бульвар',бульвар:'бульвар',ш:'шоссе',шоссе:'шоссе',пл:'площадь',площадь:'площадь',наб:'набережная',набережная:'набережная',аллея:'аллея'};
const clean=s=>s.toLowerCase().replaceAll('ё','е').replace(/[‐‑–—]/g,'-').replace(/\./g,' ').replace(/\s+/g,' ').trim();
export function streetKey(value){
  const words=clean(value).split(' '),kind=[],name=[],order=[];
  for(const w of words){
    if(Object.hasOwn(types,w))kind.push(types[w]);
    else if(/^\d+-[а-я]+$/.test(w))order.push(w);
    else name.push(w);
  }
  return [...kind,...order,...name].join(' ');
}
export function houseKey(value){
  const house=clean(value).replace(/^(?:дом|д)\s*/,'').replace(/корпус|корп/g,'к').replace(/строение|стр/g,'с').replace(/[\s,]/g,'');
  return /^\d+[а-яa-z]?(?:[-/]\d+[а-яa-z]?)*(?:[кс]\d+[а-яa-z]?)*$/.test(house)?house:'';
}
export function lookupKey(query){
  let address=clean(query);
  if(!/(?:^|,\s*)(?:г(?:ород)?\s+)?москва(?:\s*,|$)/.test(address))return '';
  address=address.replace(/(?:^|,\s*)(?:г(?:ород)?\s+)?москва(?=\s*,|$)/g,'').replace(/^[\s,]+|[\s,]+$/g,'');
  const settlement=/(?:^|,\s*)(?:дачный поселок |дп )?кокошкино(?=,|$)/;
  const locality=settlement.test(address)?'кокошкино:':'';
  address=address.replace(settlement,'').replace(/^[\s,]+|[\s,]+$/g,'');
  address=address.replace(/,\s*(?:\d+-[йя] этаж|этаж \d+|вход с .+)$/,'');
  address=address.replace(/,\s*квартал\s+(?=\d)/,', ');
  const match=address.match(/^(.+?)(?:,\s*|\s+(?=(?:дом\s+|д\s+)?\d))((?:дом\s+|д\s+)?\d.*)$/);
  if(!match)return '';
  const house=houseKey(match[2]);return house?locality+streetKey(match[1])+'|'+house:'';
}
