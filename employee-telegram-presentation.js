import {employeePayrollProfile,employeePayrollSummary} from './payroll-telegram.js';

// Telegram offsets use UTF-16, just like JS string.length. User text is always
// literal: no HTML/Markdown parsing, including names, comments and filenames.
export function textParts(...parts){
  const result={text:'',entities:[]};
  for(const part of parts){
    if(part===null||part===undefined)continue;
    const value=typeof part==='object'?part:{text:String(part),entities:[]};
    const offset=result.text.length;
    result.text+=value.text;
    for(const entity of value.entities||[])result.entities.push({...entity,offset:entity.offset+offset});
  }
  return result;
}
export function bold(text){const value=String(text);return {text:value,entities:value?[{type:'bold',offset:0,length:value.length}]:[]}}
export function muted(text){const value=String(text);return {text:value,entities:value?[{type:'italic',offset:0,length:value.length}]:[]}}
export function card(title,...sections){return textParts(bold(title),...sections.filter(section=>section!==''&&section!==null&&section!==undefined).flatMap(section=>['\n\n',section]))}
export function messageContent(value){
  if(value&&typeof value==='object')return value;
  const text=String(value).replace(/^(?:📋|✅|📌|⏳|💰|👤)\s*/u,'');
  const split=text.indexOf('\n');
  return split<0?textParts(bold(text)):textParts(bold(text.slice(0,split)),text.slice(split));
}
export function monthLabel(value){
  const label=new Date(value+'-15T12:00:00Z').toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'Europe/Moscow'}).replace(/\s*г\.$/,'');
  return label.charAt(0).toLocaleUpperCase('ru-RU')+label.slice(1);
}
const money=value=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value)+' ₽';
const month=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).format(new Date(value));
const short=(value,max=150)=>Array.from(String(value||'').replace(/\s+/g,' ')).slice(0,max).join('');
const total=items=>items.reduce((sum,item)=>sum+Math.round(Number(item.amount)*100),0)/100;
export function payrollCard(employee,snapshot,{selectedMonth,details=false,page=0}={}){
  const all=(snapshot.salaryAccruals||[]).filter(item=>item.employeeId===employee.id&&Number.isFinite(Date.parse(item.at))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  const items=all.filter(item=>month(item.at)===selectedMonth);
  const [name,role,rank]=employeePayrollProfile(employee).split('\n');
  const summary=employeePayrollSummary(employee,snapshot,selectedMonth);
  const n=summary.services;
  const serviceCount=summary.incomplete?'Услуги: нет данных':n+' '+(n%100>=11&&n%100<=14?'услуг':n%10===1?'услуга':n%10>=2&&n%10<=4?'услуги':'услуг');
  if(!details)return textParts(bold('Зарплата'),'\n',monthLabel(selectedMonth),'\n\n',
    bold(serviceCount+' · '+money(summary.amount)),'\nВыполнено · Начислено за месяц',
    !items.length?'\nНачислений пока нет.':'',
    '\n\n',name,'\n',muted(role+' · '+rank),
    '\n\n',muted(summary.incomplete?'В старых начислениях не хватает сведений об услугах.':'По услугам с начислением за этот месяц.'));
  const entries=items.flatMap(item=>(item.lines?.length?item.lines:[null]).map(line=>({item,line})));
  const sections=entries.slice(page*4,page*4+4).map(({item,line})=>{
    const order=(snapshot.orders||[]).find(order=>order.id===item.orderId);
    const who=short(order?.patient||'',90);
    const when=new Date(item.at).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'});
    const amount=line?line.amount:item.amount;
    return textParts(bold(money(amount)),who?' · '+who:'','\n',short(line?.service||'Начисление',90),
      line?'\n'+line.units+' ед. × '+money(line.rate):'',
      '\n',muted(when+' · '+(item.legacy?'Прежняя ставка':'Ранг '+item.rank)),
      '\n',muted('Заказ '+short(order?.parentOrderId||item.orderId,80)));
  });
  return card('За какие работы',muted(monthLabel(selectedMonth)),bold(serviceCount+' · '+money(summary.amount)),
    ...sections,entries.length>4?muted('Страница '+(page+1)+' из '+Math.ceil(entries.length/4)):null,
    !entries.length?'В этом месяце начислений пока нет.':null);
}
export function payrollHelp(employee){
  return card('Как считается зарплата',
    'Количество единиц × ставка услуги вашего ранга.',
    'В начислении сохраняется ставка на момент приёмки работы.',
    /CAD|моделировщик/i.test(employee.specialty||'')?'CAD начисляется после согласования врачом.':'Начисление появляется после приёмки главным техником.',
    muted('Начислено — заработанная сумма. Это не отметка о выплате.'));
}
export function profileCard(employee){
  const [name,role,rank]=employeePayrollProfile(employee).split('\n');
  return card('Мой профиль',textParts(bold(name),'\n',role),rank,muted('Telegram подключён к кабинету Create Dental.'));
}

export function acceptanceTestCard(accepted=false){
  return card(accepted?'Тестовая работа принята':'Тестовая работа',
    accepted?'Принятие работает. Спасибо!':'Анар, проверьте принятие новой работы в Феликсе.\nНажмите кнопку ниже.',
    muted('Это проверка бота. Реальный заказ и начисление не создаются.'));
}

export function workCard({patient,id,clinic,service,productionType,date,stage,status,note='',waiting=false}){
  return card(patient||'Заказ '+id,
    muted('Заказ '+id+' · '+clinic),
    textParts(bold(service),'\n'+(productionType==='analog'?'Аналоговый':'Цифровой')+' · Срок '+(date||'не задан')),
    textParts('Этап · ',bold(stage),'\n'+status),
    note?textParts(bold('Комментарий'),'\n',note):null,
    waiting?muted('Феликс сообщит, когда можно будет начать.'):null);
}
// Isolated acceptance sample; it is never inserted into portal orders or payroll.
export const acceptanceSample={id:'MWU2K9F1-8D6A',patient:'Иванов Иван',clinic:'Стоматология',service:'Временная реставрация PMMA',productionType:'digital',date:'08.12.2026',stage:'Приём / Доставка',status:'Ожидает принятия'};
export function acceptanceSampleCard(accepted=false){
  return workCard({...acceptanceSample,...(accepted?{stage:'Моделирование',status:'В работе'}:{})});
}
export function acceptanceSampleMarkup(accepted=false){
  return {inline_keyboard:[
    ...(!accepted?[[{text:'Принять в работу',callback_data:'emp:sample:accept'}]]:[])
  ]};
}
