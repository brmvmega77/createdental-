import {dateKey,moneyValue} from './owner-metrics.js';

export const accountingTypes=['cash-account','cash-movement','void-cash','reconcile-cash','allocate-cash','accounting-model','order-accounting','classify-expense'];
export const accountingDefaults={taxRate:7,deliveryRate:800,marginGoal:50};
const kinds={
  receipt:['operations',1],expense:['operations',-1],payout:['operations',-1],
  tax:['operations',-1],refund:['operations',-1],otherIn:['operations',1],otherOut:['operations',-1],
  equipment:['investments',-1],capitalIn:['financing',1],capitalOut:['financing',-1],
  transfer:['transfer',0]
};
const directFields=['materials','labor','delivery','outsourcing','rework'];
const accepted=new Set(['Принято доктором','Принято врачом','Принято']);
const excluded=new Set(['Отменён','Отменен','Удалён','Черновик из Telegram']);
const kopecks=value=>Math.round(value*100);
const rubles=value=>value/100;
const sum=(rows,get)=>rows.reduce((total,row)=>total+get(row),0);
const amount=(value,min=0,max=1e9)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max&&Math.abs(value*100-kopecks(value))<1e-5;
const between=(date,period)=>Boolean(date&&date>=period.from&&date<=period.to);
const isDate=(value,today)=>typeof value==='string'&&dateKey(value)===value&&value<=today;
const isId=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const note=(value,max)=>typeof value==='string'&&value.trim()&&value.length<=max;
const active=state=>Object.values(state.movements||{}).filter(row=>!row.voidedAt);
function signedAmount(row,accountId){
  if(row.kind==='transfer')return (row.targetAccountId===accountId?1:row.accountId===accountId?-1:0)*row.amount;
  return row.accountId===accountId?kinds[row.kind][1]*row.amount:0;
}
function bankMatch(state,row,match,today){
  const accountId=match?.accountId,reference=match?.reference;
  if(!isId(accountId)||!note(reference,120)||!isDate(match.date,today)||!amount(Math.abs(match.amount),.01)||
    row.date!==match.date||signedAmount(row,accountId)!==match.amount){
    throw fail('Дата, счёт и сумма должны совпадать со строкой выписки.');
  }
  const valid={accountId,reference:reference.trim()};
  const same=item=>item.accountId===valid.accountId&&item.reference===valid.reference;
  if(row.bankMatches?.some(same))return null;
  if(row.bankMatches?.some(item=>item.accountId===accountId)||active(state).some(item=>item.id!==row.id&&item.bankMatches?.some(same))){
    throw fail('Эта операция выписки уже сверена.',409);
  }
  return valid;
}
function sameAllocation(before=[],after=[]){
  return before.length===after.length&&after.every((item,index)=>item.orderId===before[index].orderId&&item.amount===before[index].amount);
}
function allocationRows(input,total){
  if(!Array.isArray(input)||input.length>50)throw fail('Проверьте распределение оплаты по заказам.');
  const rows=input.map(item=>{
    if(typeof item?.orderId!=='string'||!amount(item.amount,.01))throw fail('Для каждой привязки укажите заказ и сумму.');
    return {orderId:item.orderId,amount:item.amount};
  });
  if(new Set(rows.map(item=>item.orderId)).size!==rows.length||sum(rows,item=>kopecks(item.amount))>kopecks(total)){
    throw fail('Распределите сумму между разными заказами, не превышая сумму операции.');
  }
  return rows;
}
function checkAllocation(rows,orders){
  const clinics=new Set();
  for(const item of rows){
    const order=orders.get(item.orderId);
    if(!order)throw fail('Один из заказов не найден.',404);
    clinics.add(order.clinicId||order.clinic);
  }
  if(clinics.size>1)throw fail('Распределяйте поступление только между заказами одной клиники.');
}

export function linkedCashAmount(state,kind,id){
  return sum(active(state).filter(row=>row.kind===kind&&row.linkId===id),row=>kopecks(row.amount));
}

export function accountingOrders(snapshot){
  const clients=new Map((snapshot.clients||[]).map(item=>[item.id,item.name]));
  const history=new Map();
  for(const event of snapshot.orderHistory||[]){
    if(event.action!=='stage_changed'||!accepted.has(event.to))continue;
    const day=dateKey(event.at);
    if(day&&(!history.has(event.orderId)||history.get(event.orderId)<day))history.set(event.orderId,day);
  }
  const workToParent=new Map((snapshot.orders||[]).map(order=>[order.id,order.parentOrderId||order.id]));
  const labor=new Map();
  for(const entry of snapshot.salaryAccruals||[]){
    const total=moneyValue(entry.amount),parent=workToParent.get(entry.orderId);
    if(parent&&total!==null)labor.set(parent,(labor.get(parent)||0)+kopecks(total));
  }
  return new Map((snapshot.orders||[]).filter(item=>!item.parentOrderId).flatMap(item=>{
    const order={...item,...snapshot.orderOverrides?.[item.id]};
    const stage=order.stage||order.status||'';
    if(order.isTelegramDraft||excluded.has(stage)||excluded.has(order.status))return [];
    const knownAccepted=accepted.has(stage);
    return [[order.id,{
      id:order.id,clinicId:order.clinicId||'',clinic:clients.get(order.clinicId)||order.clinic||'Клиника не указана',
      stage,knownAccepted,created:dateKey(order.createdAt),price:moneyValue(order.sum),
      paidLegacy:order.paidAt?moneyValue(order.sum):moneyValue(order.paidAmount),
      acceptedOn:knownAccepted?(dateKey(order.doctorAcceptedAt)||history.get(order.id)||null):null,
      labor:labor.has(order.id)?rubles(labor.get(order.id)):null
    }]];
  }));
}

export function applyAccountingChange(state,body,orders,at){
  const today=dateKey(at);
  if(body.type==='accounting-model'){
    const current={taxRate:body.taxRate,deliveryRate:body.deliveryRate,marginGoal:body.marginGoal};
    if(!amount(current.taxRate,0,100)||!amount(current.deliveryRate)||!amount(current.marginGoal,0,100)){
      throw fail('Проверьте процент налога, стоимость доставки и целевую маржу.');
    }
    const record={...current,updatedAt:at};
    return {recordKey:'accounting-model',record,previous:state.accountingModel||null,apply:next=>{next.accountingModel=record;}};
  }
  if(body.type==='order-accounting'){
    if(!orders.has(body.orderId))throw fail('Заказ не найден.',404);
    const order=orders.get(body.orderId),previous=state.orderAccounting?.[body.orderId]||null;
    const record={handedOn:body.handedOn||null,deliveryLegs:body.deliveryLegs,openingPaid:body.openingPaid,openingPaidOn:body.openingPaidOn||null,updatedAt:at};
    if(record.handedOn&&(!isDate(record.handedOn,today)||(order.created&&record.handedOn<order.created)))throw fail('Укажите дату передачи между созданием заказа и сегодняшним днём.');
    if(record.deliveryLegs!==null&&(!Number.isInteger(record.deliveryLegs)||record.deliveryLegs<0||record.deliveryLegs>100))throw fail('Укажите число поездок или оставьте поле пустым.');
    if(record.openingPaid!==null&&!amount(record.openingPaid))throw fail('Проверьте сумму оплаты до начала учёта.');
    if(record.openingPaid!==null&&(!isDate(record.openingPaidOn,today)||(order.created&&record.openingPaidOn<order.created))){
      throw fail('Укажите дату, на которую подтверждена прежняя оплата.');
    }
    for(const key of directFields){
      if(body[key]!==null&&!amount(body[key]))throw fail('Проверьте суммы затрат. Пустое поле означает, что сумма не известна.');
      record[key]=body[key];
    }
    return {recordKey:'order-accounting:'+body.orderId,record,previous,apply:next=>{(next.orderAccounting??={})[body.orderId]=record;}};
  }
  if(!isId(body.id))throw fail('Обновите страницу и повторите сохранение.');
  if(body.type==='classify-expense'){
    if(state.expenses.some(entry=>entry.id===body.id&&entry.autoDelivery))throw fail('Доставка уже учтена в себестоимости заказа.');
    if(!state.expenses.some(entry=>entry.id===body.id))throw fail('Расход не найден.',404);
    if(!['overhead','direct','inventory','cashOnly'].includes(body.treatment))throw fail('Выберите, как учитывать расход в P&L.');
    const record={treatment:body.treatment,updatedAt:at},previous=state.expenseAccounting?.[body.id]||null;
    return {recordKey:'expense-accounting:'+body.id,record,previous,apply:next=>{(next.expenseAccounting??={})[body.id]=record;}};
  }
  if(body.type==='cash-account'){
    if(!note(body.name,100)||!isDate(body.openingDate,today)||!amount(body.openingBalance,-1e9))throw fail('Укажите название, дату начала учёта и остаток на начало дня.');
    const record={id:body.id,name:body.name.trim(),openingDate:body.openingDate,openingBalance:body.openingBalance};
    const previous=state.accounts?.[body.id];
    if(previous&&['name','openingDate','openingBalance'].every(key=>previous[key]===record[key]))return {unchanged:true};
    if(previous&&!body.edit)throw fail('Счёт уже добавлен с другими данными.',409);
    if(body.edit&&!previous)throw fail('Счёт не найден.',404);
    if(previous&&active(state).some(row=>(row.accountId===record.id||row.targetAccountId===record.id)&&row.date<record.openingDate)){
      throw fail('Дата начала учёта должна быть не позже первой денежной операции по счёту.',409);
    }
    if(Object.values(state.accounts||{}).some(account=>account.id!==record.id&&account.name.toLowerCase()===record.name.toLowerCase()))throw fail('Счёт с таким названием уже добавлен.',409);
    return {recordKey:'cash-account:'+body.id,record,previous:previous||null,apply:next=>{(next.accounts??={})[body.id]=record;}};
  }
  if(body.type==='void-cash'){
    const previous=state.movements?.[body.id];
    if(!previous)throw fail('Денежная операция не найдена.',404);
    if(!note(body.reason,300))throw fail('Укажите причину отмены.');
    if(previous.voidedAt&&previous.voidReason===body.reason.trim())return {unchanged:true};
    if(previous.voidedAt)throw fail('Операция уже отменена.',409);
    const record={...previous,voidedAt:at,voidReason:body.reason.trim()};
    return {recordKey:'cash-movement:'+body.id,record,previous,apply:next=>{next.movements[body.id]=record;}};
  }
  if(body.type==='reconcile-cash'){
    const previous=state.movements?.[body.id];
    if(!previous||previous.voidedAt)throw fail('Денежная операция не найдена.',404);
    const matched=bankMatch(state,previous,body.bankMatch,today);
    if(!matched)return {unchanged:true};
    const record={...previous,bankMatches:[...(previous.bankMatches||[]),matched]};
    return {recordKey:'cash-movement:'+body.id,record,previous,apply:next=>{next.movements[body.id]=record;}};
  }
  if(body.type==='allocate-cash'){
    const previous=state.movements?.[body.id];
    if(!previous||previous.voidedAt||!['receipt','refund'].includes(previous.kind))throw fail('Операция для распределения не найдена.',404);
    const allocations=allocationRows(body.allocations,previous.amount);
    if(sameAllocation(previous.allocations,allocations))return {unchanged:true};
    checkAllocation(allocations,orders);
    const record={...previous,allocations};
    return {recordKey:'cash-movement:'+body.id,record,previous,apply:next=>{next.movements[body.id]=record;}};
  }
  if(!Object.hasOwn(kinds,body.kind)||!isDate(body.date,today)||!amount(body.amount,.01)||!note(body.note,300))throw fail('Укажите вид операции, дату, сумму и назначение.');
  const account=isId(body.accountId)&&state.accounts?.[body.accountId];
  const target=isId(body.targetAccountId)&&state.accounts?.[body.targetAccountId];
  if(!account||body.date<account.openingDate)throw fail('Выберите счёт, открытый на дату операции.');
  if(body.kind==='transfer'&&(!target||target.id===account.id||body.date<target.openingDate))throw fail('Для перевода выберите два разных счёта, открытых на дату операции.');
  const record={id:body.id,kind:body.kind,date:body.date,amount:body.amount,note:body.note.trim(),accountId:account.id,createdAt:at};
  if(body.kind==='transfer')record.targetAccountId=target.id;
  if(['expense','payout'].includes(body.kind)){
    if(!isId(body.linkId))throw fail('Выберите запись из журнала.');
    record.linkId=body.linkId;
  }
  if(body.kind==='payout'&&body.payrollSettlement===true)record.payrollSettlement=true;
  if(['receipt','refund'].includes(body.kind))record.allocations=allocationRows(body.allocations,record.amount);
  const previous=state.movements?.[body.id];
  if(previous){
    const equal=Object.keys(record).filter(key=>key!=='createdAt'&&key!=='allocations').every(key=>previous[key]===record[key])
      &&Boolean(record.payrollSettlement)===Boolean(previous.payrollSettlement);
    const sameReference=!body.bankMatch||previous.bankMatches?.some(item=>item.accountId===body.bankMatch.accountId&&item.reference===String(body.bankMatch.reference).trim());
    if(equal&&sameAllocation(previous.allocations,record.allocations)&&sameReference&&!previous.voidedAt)return {unchanged:true};
    throw fail('Операция уже зарегистрирована. Обновите журнал.',409);
  }
  if(record.linkId){
    const entry=(body.kind==='expense'?state.expenses:state.payouts||[]).find(item=>item.id===record.linkId);
    if(!entry||kopecks(body.amount)+linkedCashAmount(state,body.kind,record.linkId)>kopecks(entry.amount)){
      throw fail('Сумма превышает неоплаченный остаток записи. Обновите журнал.',409);
    }
  }
  if(record.allocations)checkAllocation(record.allocations,orders);
  if(body.bankMatch)record.bankMatches=[bankMatch(state,record,body.bankMatch,today)];
  return {recordKey:'cash-movement:'+body.id,record,previous:null,apply:next=>{(next.movements??={})[body.id]=record;}};
}

function cashReport(state,period,movements){
  const periodRows=movements.filter(row=>between(row.date,period));
  const groups=Object.fromEntries(['operations','investments','financing'].map(group=>[group,{in:0,out:0}]));
  const totals=new Map(), changesInPeriod=new Map();
  const add=(map,id,delta)=>map.set(id,(map.get(id)||0)+delta);
  for(const item of movements){
    if(item.date>period.to)continue;
    const [group,direction]=kinds[item.kind],value=kopecks(item.amount),inPeriod=item.date>=period.from;
    if(group==='transfer'){
      add(totals,item.accountId,-value);add(totals,item.targetAccountId,value);
      if(inPeriod){add(changesInPeriod,item.accountId,-value);add(changesInPeriod,item.targetAccountId,value);}
    }else{
      add(totals,item.accountId,direction*value);
      if(inPeriod){
        groups[group][direction===1?'in':'out']+=value;
        add(changesInPeriod,item.accountId,direction*value);
      }
    }
  }
  const accounts=Object.values(state.accounts||{}).map(account=>{
    const close=account.openingDate<=period.to?kopecks(account.openingBalance)+(totals.get(account.id)||0):null;
    return {...account,opening:account.openingDate<=period.from&&close!==null?rubles(close-(changesInPeriod.get(account.id)||0)):null,closing:close===null?null:rubles(close)};
  });
  const intake=sum(Object.values(groups),group=>group.in),outlay=sum(Object.values(groups),group=>group.out);
  return {
    accounts,partialOpening:accounts.filter(account=>account.opening===null&&account.closing!==null).length,
    opening:accounts.length&&accounts.every(account=>account.opening!==null)?rubles(sum(accounts,account=>kopecks(account.opening))):null,
    closing:accounts.some(account=>account.closing!==null)?rubles(sum(accounts,account=>kopecks(account.closing||0))):null,
    intake:rubles(intake),outlay:rubles(outlay),net:rubles(intake-outlay),
    groups:Object.fromEntries(Object.entries(groups).map(([key,group])=>[key,{in:rubles(group.in),out:rubles(group.out)}])),
    movements:Object.values(state.movements||{}).filter(row=>between(row.date,period)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)),
    statementRows:movements.flatMap(row=>[row.accountId,row.targetAccountId].filter(Boolean).map(accountId=>({
      id:row.id,accountId,date:row.date,amount:signedAmount(row,accountId),note:row.note,
      reference:row.bankMatches?.find(item=>item.accountId===accountId)?.reference||null
    }))),
    unallocated:rubles(sum(periodRows.filter(row=>row.kind==='receipt'),row=>kopecks(row.amount)-sum(row.allocations||[],item=>kopecks(item.amount))))
  };
}

function payrollReconciliation(accruals,payouts,movements,period){
  const employees=new Map(),payments=new Map(payouts.map(row=>[row.id,row]));
  for(const entry of accruals){
    const day=dateKey(entry.at),value=moneyValue(entry.amount);
    if(!day||day>period.to||value===null||!entry.employeeId)continue;
    const employee=employees.get(entry.employeeId)||{name:entry.employeeName||'Сотрудник',earned:[]};
    employee.earned.push({date:day,amount:kopecks(value),paid:0});
    employees.set(entry.employeeId,employee);
  }
  for(const {earned} of employees.values())earned.sort((a,b)=>a.date.localeCompare(b.date));
  const actual=movements.filter(row=>row.kind==='payout'&&row.payrollSettlement&&row.date<=period.to)
    .sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));
  for(const payment of actual){
    const payout=payments.get(payment.linkId),employee=employees.get(payout?.employeeId);
    if(!employee||!payout.workDate)continue;
    let remaining=kopecks(payment.amount);
    for(const earned of employee.earned){
      if(!remaining||earned.date>payout.workDate||earned.date>payment.date)break;
      const value=Math.min(remaining,earned.amount-earned.paid);
      earned.paid+=value;remaining-=value;
    }
  }
  return Array.from(employees.values()).flatMap(employee=>{
    const selected=employee.earned.filter(row=>between(row.date,period));
    if(!selected.length)return [];
    const accrued=sum(selected,row=>row.amount),settled=sum(selected,row=>row.paid);
    return [{name:employee.name,accrued:rubles(accrued),settled:rubles(settled),remaining:rubles(accrued-settled)}];
  });
}

export function buildAccountingReport(state,orders,period,accruals=[]){
  const model={...accountingDefaults,...state.accountingModel},movements=active(state);
  const settled=new Map(), linked=new Map();
  for(const row of movements){
    if(row.linkId)linked.set(row.linkId,(linked.get(row.linkId)||0)+kopecks(row.amount));
    const direction=row.kind==='refund'?-1:1;
    if(row.date<=period.to)for(const item of row.allocations||[])settled.set(item.orderId,(settled.get(item.orderId)||0)+direction*kopecks(item.amount));
  }
  const deliveryByOrder=new Map();
  for(const row of state.expenses){
    if(!row.autoDelivery||row.date>period.to)continue;
    const id=row.autoDelivery.orderId;
    deliveryByOrder.set(id,(deliveryByOrder.get(id)||0)+kopecks(row.amount));
  }
  const catalog=Array.from(orders.values()).map(order=>{
    const detail=state.orderAccounting?.[order.id]||{},handedOn=detail.handedOn||order.acceptedOn;
    const costs={...Object.fromEntries(directFields.map(key=>[key,detail[key]??null])),
      labor:detail.labor??order.labor,
      delivery:detail.delivery??(deliveryByOrder.has(order.id)?rubles(deliveryByOrder.get(order.id)):detail.deliveryLegs==null?null:model.deliveryRate*detail.deliveryLegs)};
    const price=order.price,base=price!==null?kopecks(price):null;
    const tax=base===null?null:rubles(Math.round(base*model.taxRate/100));
    const ready=directFields.filter(key=>key!=='materials').every(key=>costs[key]!==null);
    const margin=price>0&&ready?(price-costs.labor-costs.delivery-costs.outsourcing-costs.rework-tax)/price*100:null;
    const knownOpening=detail.openingPaid!=null&&detail.openingPaidOn<=period.to;
    const paid=rubles(Math.max(0,(settled.get(order.id)||0)+(knownOpening?kopecks(detail.openingPaid):0)));
    const debt=handedOn&&handedOn<=period.to&&price!==null&&(!(order.paidLegacy>0)||knownOpening)
      ?rubles(Math.max(0,base-kopecks(paid))):null;
    return {id:order.id,clinic:order.clinic,created:order.created,price,stage:order.stage,handedOn,acceptedOn:order.acceptedOn,
      missingHandoff:order.knownAccepted&&!handedOn,legacyPayment:order.paidLegacy>0?order.paidLegacy:null,paid,debt,detail,costs,tax,
      margin:margin===null?null:Math.round(margin*10)/10,belowGoal:margin!==null&&margin<model.marginGoal,
      deliveryEstimated:detail.delivery==null&&!deliveryByOrder.has(order.id)&&detail.deliveryLegs!=null};
  }).sort((a,b)=>(b.created||'').localeCompare(a.created||''));
  const recognized=catalog.filter(order=>between(order.handedOn,period)),missingPrice=recognized.filter(order=>order.price===null).length;
  const expenses=state.expenses.filter(entry=>between(entry.date,period)).map(entry=>({
    ...entry,treatment:entry.autoDelivery?'direct':state.expenseAccounting?.[entry.id]?.treatment||(entry.category==='Материалы'?'inventory':'overhead')
  }));
  for(const item of accruals){
    if(item.role==='bonus'&&between(item.date,period))
      expenses.push({id:item.id,date:item.date,amount:item.amount,category:'Доплаты сотрудникам',note:item.note,treatment:'overhead',manualAccrual:true});
  }
  const overhead=expenses.filter(entry=>entry.treatment==='overhead');
  const categoryTotals=new Map();
  for(const entry of overhead)categoryTotals.set(entry.category,(categoryTotals.get(entry.category)||0)+kopecks(entry.amount));
  const costs=Object.fromEntries(directFields.map(key=>[key,rubles(sum(recognized,row=>kopecks(row.costs[key]??0)))]));
  const missingCosts=Object.fromEntries(directFields.map(key=>[key,recognized.filter(order=>order.costs[key]===null).length]));
  const revenue=sum(recognized,row=>kopecks(row.price??0)),tax=sum(recognized,row=>kopecks(row.tax??0));
  const overheadTotal=sum(overhead,entry=>kopecks(entry.amount));
  const direct=sum(Object.values(costs),kopecks);
  const missingHandoff=catalog.filter(row=>row.missingHandoff).length;
  return {
    period,version:state.version,model,orders:catalog,cash:cashReport(state,period,movements),
    payroll:payrollReconciliation(accruals,state.payouts||[],movements,period),
    sources:[...state.expenses.map(row=>({kind:'expense',...row})),...(state.payouts||[]).map(row=>({kind:'payout',...row}))]
      .map(({kind,id,date,amount,category,note,employeeName})=>({kind,id,date,amount,category,note,employeeName,remaining:rubles(kopecks(amount)-(linked.get(id)||0))})),
    pnl:{revenue:rubles(revenue),costs,tax:rubles(tax),gross:rubles(revenue-direct),overhead:rubles(overheadTotal),
      profit:rubles(revenue-direct-overheadTotal-tax),overheadByCategory:Array.from(categoryTotals,([name,value])=>({name,value:rubles(value)})),
      materialsPurchased:rubles(sum(expenses.filter(entry=>entry.treatment==='inventory'),entry=>kopecks(entry.amount))),
      expenseLines:expenses.map(({id,date,amount,category,note,treatment,manualAccrual,autoDelivery})=>({id,date,amount,category,note,treatment,manualAccrual,autoDelivery})),
      orderIds:recognized.map(row=>row.id),missingPrice,missingHandoff,missingCosts,
      estimatedDelivery:recognized.filter(row=>row.deliveryEstimated).length,
      marginReady:recognized.filter(row=>row.margin!==null).length,belowGoal:recognized.filter(row=>row.belowGoal).length,
      debt:rubles(sum(catalog,row=>kopecks(row.debt??0))),debtUnknown:catalog.filter(row=>row.handedOn&&row.handedOn<=period.to&&row.debt===null).length}
  };
}
