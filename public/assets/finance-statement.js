const required=['date','amount','note','id'];
const headers={'дата':'date','сумма':'amount','назначение':'note','номер операции':'id'};
function csvRows(input,delimiter){
  const rows=[];
  let row=[],field='',quoted=false,closed=false;
  for(let i=0;i<input.length;i++){
    const character=input[i];
    if(quoted){
      if(character==='"'){
        if(input[i+1]==='"'){field+='"';i++;}
        else{quoted=false;closed=true;}
      }else field+=character;
    }else if(character===delimiter||character==='\n'||character==='\r'){
      row.push(field);field='';closed=false;
      if(character!==delimiter){
        if(character==='\r'&&input[i+1]==='\n')i++;
        rows.push(row);row=[];
      }
    }else if(character==='"'&&!field&&!closed)quoted=true;
    else if(closed||character==='"')throw new Error('Проверьте кавычки в CSV.');
    else field+=character;
  }
  if(quoted)throw new Error('В выписке есть незакрытые кавычки.');
  if(row.length||field||closed)rows.push([...row,field]);
  return rows.filter(cells=>cells.some(cell=>cell.trim()));
}
export function parseFinanceStatement(input){
  const cleaned=input.replace(/^\ufeff/,'');
  const header=cleaned.split(/\r?\n/,1)[0];
  const delimiter=header.includes(';')?';':header.includes('\t')?'\t':',';
  const [heading=[],...rows]=csvRows(cleaned,delimiter);
  const fields=heading.map(column=>headers[column.trim().toLowerCase()]||column.trim().toLowerCase());
  if(required.some(key=>fields.filter(field=>field===key).length!==1))throw new Error('Нужны столбцы «Дата», «Сумма», «Назначение» и «Номер операции».');
  if(!rows.length||rows.length>5000)throw new Error('В выписке должно быть от 1 до 5000 операций.');
  const ids=new Set();
  return rows.map((cells,index)=>{
    const {date,amount,note,id}=Object.fromEntries(fields.map((key,i)=>[key,cells[i]?.trim()||'']));
    const localized=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(date);
    const iso=localized?`${localized[3]}-${localized[2]}-${localized[1]}`:date;
    const canonical=amount.replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
    const signed=Number(canonical),timestamp=Date.parse(iso+'T00:00:00Z');
    if(cells.length!==fields.length||!/^\d{4}-\d{2}-\d{2}$/.test(iso)||!Number.isFinite(timestamp)||
      new Date(timestamp).toISOString().slice(0,10)!==iso||!/^[-+]?\d+(?:\.\d{1,2})?$/.test(canonical)||!signed||Math.abs(signed)>1e9||
      !id||id.length>120||ids.has(id)||note.length>300)throw new Error(`Проверьте строку ${index+2} выписки. Нужны дата, сумма и уникальный номер операции.`);
    ids.add(id);
    return {date:iso,amount:signed,note:note||'Операция '+id,reference:id};
  });
}
