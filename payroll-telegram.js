import {employeeRank,payrollRole,payrollRoles} from './payroll.js';

const money=value=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value)+' ₽';
const month=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).format(new Date(value));
const date=value=>new Date(value).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'});
const short=(value,size)=>Array.from(String(value||'').replace(/\s+/g,' ')).slice(0,size).join('');
const total=items=>items.reduce((sum,item)=>sum+Math.round(Number(item.amount)*100),0)/100;

export function employeePayrollProfile(employee){
  const role=payrollRoles.find(item=>item.key===payrollRole(employee));
  return [short(employee.name,150),role.label,`Ранг: ${employeeRank(employee)} из 5`].join('\n');
}

export function employeePayrollEntries(employee,snapshot,selectedMonth){
  return (snapshot.salaryAccruals||[])
    .filter(item=>item.employeeId===employee.id&&Number.isFinite(Date.parse(item.at))&&month(item.at)===selectedMonth)
    .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
    .flatMap(item=>{
      if(item.role==='bonus')return [`${date(item.at)} · Доначисление · ${money(item.amount)}\n${item.note}`];
      const order=(snapshot.orders||[]).find(order=>order.id===item.orderId);
      const header=`${date(item.at)} · ${short(order?.parentOrderId||item.orderId,80)} · ${money(item.amount)}`;
      return (item.lines?.length?item.lines:[null]).map(line=>[header,
        item.legacy?'Прежняя ставка':`Ранг при начислении: ${item.rank}`,
        line?`${short(line.service,90)} · ${item.billingUnit==='order'?'1 заказ':line.units+' ед.'} × ${money(line.rate)} = ${money(line.amount)}`:''].filter(Boolean).join('\n'));
    });
}

// A service in an order counts once, regardless of teeth, bridge variants,
// or multiple payroll roles. Historical ledger lines are the source of truth.
export function employeePayrollSummary(employee,snapshot,selectedMonth){
  const items=(snapshot.salaryAccruals||[]).filter(item=>item.employeeId===employee.id&&Number.isFinite(Date.parse(item.at))&&month(item.at)===selectedMonth);
  const services=new Set();let incomplete=false;
  for(const item of items){
    if(item.role==='bonus')continue;
    if(!Array.isArray(item.lines)||!item.lines.length){incomplete=true;continue;}
    for(const line of item.lines){
      if(!line||(!line.key&&!line.service)){incomplete=true;continue;}
      const service=line.key||[String(line.work||'').trim(),String(line.service||'').trim()];
      services.add(JSON.stringify([item.orderId||item.id,service]));
    }
  }
  return {services:services.size,amount:total(items),incomplete};
}

// Group the monthly ledger by service type, never by patient or order card.
export function employeePayrollGroups(employee,snapshot,selectedMonth){
  const groups=new Map();
  const add=(label,identity,cents)=>{
    if(!groups.has(label))groups.set(label,{label,services:new Set(),cents:0,incomplete:false});
    const group=groups.get(label);group.cents+=cents;
    if(identity)group.services.add(identity);else group.incomplete=true;
  };
  for(const item of snapshot.salaryAccruals||[]){
    if(item.employeeId!==employee.id||!Number.isFinite(Date.parse(item.at))||month(item.at)!==selectedMonth)continue;
    if(item.role==='bonus'){
      add('Доначисления',null,Math.round(item.amount*100));
      continue;
    }
    let accounted=0;
    for(const line of item.lines||[]){
      if(!line)continue;
      const label=/^wax\s*up\b/i.test(String(line.service||''))?'Wax Up':String(line.work||line.service||'Без указанной услуги').trim();
      const identity=line.key||line.service?JSON.stringify([item.orderId||item.id,line.key||[String(line.work||'').trim(),String(line.service||'').trim()]]):null;
      const cents=Number.isFinite(Number(line.amount))?Math.round(Number(line.amount)*100):0;
      add(label,identity,cents);accounted+=cents;
    }
    const remainder=Math.round(Number(item.amount)*100)-accounted;
    if(remainder||!item.lines?.length)add('Без указанной услуги',null,remainder);
  }
  return [...groups.values()].map(group=>({label:group.label,count:group.incomplete?null:group.services.size,amount:group.cents/100})).sort((a,b)=>a.label.localeCompare(b.label,'ru'));
}

export function employeePayrollText(employee,snapshot,{now=new Date(),selectedMonth='',details=true,page=0}={}){
  const items=(snapshot.salaryAccruals||[]).filter(item=>item.employeeId===employee.id&&Number.isFinite(Date.parse(item.at))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  const selected=/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)?selectedMonth:'';
  const current=items.filter(item=>month(item.at)===(selected||month(now)));
  const history=selected?current:items;
  const period=selected?new Date(selected+'-15T12:00:00Z').toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'Europe/Moscow'}):'текущий месяц';
  const lines=['💰 Зарплата',employeePayrollProfile(employee),'',`Начислено за ${period}: ${money(total(current))}`,`Всего начислено: ${money(total(items))}`,'Ставки зависят от услуги и ранга на момент приёмки.'];
  if(!history.length)lines.push('','Начислений пока нет.');
  else if(details&&selected){
    const entries=employeePayrollEntries(employee,snapshot,selected);
    lines.push('','Начисления за месяц:',...entries.slice(Math.max(0,page)*8,Math.max(0,page)*8+8).map(entry=>'\n'+entry));
    if(entries.length>8)lines.push('',`Страница ${page+1} из ${Math.ceil(entries.length/8)}`);
  }else if(details){
    lines.push('',selected?'Начисления за месяц:':'Последние начисления:');
    for(const item of history.slice(Math.max(0,page)*10,Math.max(0,page)*10+10)){
      const block=item.role==='bonus'?[`${date(item.at)} · Доначисление · ${money(item.amount)}`,item.note]:[`${date(item.at)} · ${short(item.orderId,80)} · ${money(item.amount)}`,item.legacy?'Прежняя ставка':`Ранг при начислении: ${item.rank}`,...(item.lines||[]).slice(0,3).map(line=>`${short(line.service,90)} · ${item.billingUnit==='order'?'1 заказ':line.units+' ед.'} × ${money(line.rate)} = ${money(line.amount)}`)];
      if((item.lines||[]).length>3)block.push('Остальные услуги — в кабинете на сайте.');
      if(lines.join('\n').length+block.join('\n').length>3400)break;
      lines.push('',...block);
    }
  }
  lines.push('','Полная детализация и текущие ставки — в разделе «Зарплата» вашего кабинета.','CAD начисляется после согласования врачом, остальные работы — после приёмки главным техником.');
  return lines.join('\n');
}
