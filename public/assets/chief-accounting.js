import {parseFinanceStatement} from './finance-statement.js?v=1';

const endpoint='/api/chief-finance/accounting';
const amounts=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2});
const money=value=>value==null?'—':amounts.format(value===0?0:value);
const date=value=>value?value.split('-').reverse().join('.'):'—';
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const orderRef=id=>id.replace(/^CD-/i,'');
const orderName=order=>orderRef(order.id)+' · '+order.clinic;
const costLabels={labor:'Начисления за работу',materials:'Использованные материалы',delivery:'Доставка',outsourcing:'Подрядчики',rework:'Переделки'};
const cashLabels={receipt:'Оплата клиники',expense:'Оплата расхода',payout:'Выплата сотруднику',tax:'Уплата налога',refund:'Возврат клиенту',
  otherIn:'Прочее поступление',otherOut:'Прочее списание',equipment:'Покупка оборудования',
  capitalIn:'Взнос владельца или заём',capitalOut:'Вывод средств или возврат займа',transfer:'Между своими счетами'};
const treatments={overhead:'Общие расходы',direct:'Учтён в себестоимости заказа',inventory:'Покупка материалов в запас',cashOnly:'Только движение денег'};
const groupNames={operations:'Операционная деятельность',investments:'Инвестиции',financing:'Финансирование'};
const incomeKinds=new Set(['receipt','otherIn','capitalIn']);
const statementTemplate='data:text/csv;charset=utf-8,'+encodeURIComponent('\ufeffДата;Сумма;Назначение;Номер операции\r\n');
const options=(items,selected,placeholder='')=>(placeholder?'<option value="">'+safe(placeholder)+'</option>':'')+
  items.map(([value,label])=>`<option value="${safe(value)}"${value===selected?' selected':''}>${safe(label)}</option>`).join('');
const numeric=(name,label,value,extra='',step='0.01')=>`<label>${label}<input name="${name}" type="number" step="${step}" inputmode="decimal" value="${safe(value)}" ${extra}></label>`;
const text=(name,label,value='',extra='')=>`<label>${label}<input name="${name}" value="${safe(value)}" ${extra}></label>`;
const select=(name,label,rows,current,placeholder='',extra='')=>`<label>${label}<select name="${name}" ${extra}>${options(rows,current,placeholder)}</select></label>`;
const button=(label,action,id='',tone='outline')=>`<button type="button" class="btn ${tone}" data-accounting-action="${action}" data-id="${safe(id)}">${label}</button>`;
const details=(heading,content)=>`<details class="accounting-details"><summary>${heading}</summary>${content}</details>`;
const stats=items=>`<dl class="accounting-stats">${items.map(([label,value,hint])=>`<div><dt>${label}</dt><dd>${value}</dd>${hint?`<small>${hint}</small>`:''}</div>`).join('')}</dl>`;
const line=(label,value,hint='')=>`<div class="accounting-line"><dt>${safe(label)}${hint?`<small>${safe(hint)}</small>`:''}</dt><dd>${money(value)}</dd></div>`;
const formActions=label=>`<div class="accounting-actions">${button('Отмена','cancel')}<button class="btn primary" type="submit">${label}</button></div>`;
const numberOrNull=value=>value===''||value==null?null:Number(value);

export function createChiefAccounting({desktop=()=>false,exportRows,root,portalToken,isActive,dateField}){
  let session,report,period,view,editor,queuedPayment,statement,search='',scope='period',query,notice='',failure='',saving=false;
  let previous=null;
  function reset(){
    if(session===portalToken())return;
    session=portalToken();previous=null;
    query?.abort();
    report=period=view=editor=queuedPayment=query=statement=null;
    search=notice=failure='';
    scope='period';
    saving=false;
  }
  const todayValue=()=>report?.period.today||today();
  const dated=(name,label,value,options={})=>dateField(name,label,value,{today:todayValue(),...options});
  const container=()=>isActive()?root().querySelector('[data-chief-accounting]'):null;
  const paint=()=>{const element=container();if(element)element.innerHTML=markup();};
  async function request(path,config={}){
    const response=await fetch(endpoint+path,{cache:'no-store',...config,headers:{'Content-Type':'application/json','X-Portal-Token':session}});
    const data=await response.json();
    if(!response.ok)throw Object.assign(new Error(data.error||'Не удалось обновить финансовые данные'),{status:response.status});
    return data;
  }
  async function load(force=false){
    reset();
    if(!session||!isActive()||saving||!force&&!queuedPayment&&(report||query))return;
    const activeSession=session;
    query?.abort();
    const controller=new AbortController();
    query=controller;
    failure='';
    if(!report)paint();
    try{
      const result=await request(period?'?'+new URLSearchParams(period):'',{signal:controller.signal});
      if(controller!==query||activeSession!==portalToken())return;
      previous=null;
      if(desktop()){
        const {from,to}=result.period;
        if(from.slice(0,7)===to.slice(0,7)&&from.endsWith('-01')){
          const last=new Date(from+'T00:00:00Z');
          last.setUTCDate(0);
          const prefix=last.toISOString().slice(0,8);
          const full=new Date(Date.parse(to+'T00:00:00Z')+86400000).getUTCDate()===1;
          const end=full?last.getUTCDate():Math.min(last.getUTCDate(),Number(to.slice(-2)));
          const dates={from:prefix+'01',to:prefix+String(end).padStart(2,'0')};
          const prior=await request('?'+new URLSearchParams(dates),{signal:controller.signal}).catch(()=>null);
          if(controller!==query||activeSession!==portalToken())return;
          if(prior?.period?.from===dates.from&&prior?.period?.to===dates.to)previous=prior;
        }
      }
      report=result;
      period={from:result.period.from,to:result.period.to};
    }catch(error){
      if(controller!==query||activeSession!==portalToken())return;
      failure=error.status?error.message:'Не удалось обновить данные. Повторите попытку.';
    }finally{
      if(controller===query&&activeSession===portalToken()){
        query=null;
        paint();
        if(report&&queuedPayment&&view==='journal'&&!failure){
          const id=queuedPayment;
          if(!report.orders.some(order=>order.id===id)){queuedPayment=null;failure='Заказ недоступен для финансового учёта.';paint();}
          else if(report.cash.accounts.length){queuedPayment=null;showEditor('receipt',id);}
          else showEditor('account');
        }
      }
    }
  }

  function orderRows(){
    const key=search.toLocaleLowerCase('ru-RU').trim(),included=new Set(report.pnl.orderIds);
    const rows=report.orders.filter(order=>
      (scope==='all'||scope==='missing'&&order.missingHandoff||scope==='period'&&included.has(order.id))&&
      (!key||orderName(order).toLocaleLowerCase('ru-RU').includes(key)));
    return rows.length?`<ul class="accounting-list">${rows.slice(0,60).map(order=>`<li>
      <div><strong>${safe(orderName(order))}</strong><small>${order.handedOn?'Передан '+date(order.handedOn):'Дата передачи не указана'} · ${safe(order.stage)}</small>
      ${order.legacyPayment&&order.detail.openingPaid==null?`<small>Прежняя отметка об оплате ${money(order.legacyPayment)}. Сверьте оплату до начала учёта.</small>`:''}
      ${order.margin!==null?`<small${order.belowGoal?' class="accounting-warning"':''}>Маржа до материалов ${new Intl.NumberFormat('ru-RU').format(order.margin)}% ${order.belowGoal?'· ниже цели':''}</small>`:''}</div>
      <div class="accounting-numbers"><strong>${money(order.price)}</strong>${order.debt!==null?`<small>К оплате ${money(order.debt)}</small>`:''}</div>
      <div class="accounting-actions">${button('Учёт','order',order.id)}${report.cash.accounts.length?button('Оплата','receipt',order.id):''}</div></li>`).join('')}</ul>
      ${rows.length>60?'<p class="accounting-note">Показаны первые 60 заказов. Введите номер или название клиники, чтобы найти нужный.</p>':''}`:
      '<p class="finance-empty">В этом списке нет заказов. Проверьте период или выберите «Все».</p>';
  }
  function comparePeriods(){
    if(!desktop())return '';
    const {pnl,cash}=report;
    const margin=pnl.revenue?(pnl.profit/pnl.revenue*100).toLocaleString('ru-RU',{maximumFractionDigits:1})+' %':'—';
    const metrics=view==='pnl'?[['Выручка',money(pnl.revenue)],['Все расходы',money(pnl.revenue-pnl.profit)],['Чистая прибыль',money(pnl.profit)],['Маржинальность',margin]]:
      [['На начало',money(cash.opening)],['Поступило',money(cash.intake)],['Списано',money(cash.outlay)],['На конец',money(cash.closing)]];
    const series=({pnl,cash})=>view==='pnl'?
      [['Выручка',pnl.revenue],...Object.entries(costLabels).map(([key,label])=>[label,pnl.costs[key]]),['Общие расходы',pnl.overhead],['Налог',pnl.tax],['Чистая прибыль',pnl.profit]]:
      [['На начало',cash.opening],['Поступления',cash.intake],['Списания',cash.outlay],...Object.entries(groupNames).map(([key,label])=>[label,cash.groups[key].in-cash.groups[key].out]),['Чистый поток',cash.net],['На конец',cash.closing]];
    const prior=previous?series(previous):[];
    const range=({period})=>date(period.from)+' – '+date(period.to);
    return `<div class="chief-summary">${metrics.map(([k,value])=>`<div>${k}<strong>${value}</strong></div>`).join('')}</div>
      <section class="tech-panel desk-compare"><div class="accounting-heading"><h2>${previous?'Сравнение месяцев':'Результат за период'}</h2><button type="button" class="btn outline" data-desk-export>Выгрузить CSV</button></div>
      <div class="tech-table-wrap"><table class="tech-table desk-table"><thead><tr><th>Статья</th>${previous?`<th>${range(previous)}</th>`:''}<th>${range(report)}</th>${previous?'<th>Изменение</th>':''}</tr></thead>
      <tbody>${series(report).map(([label,n],index)=>{
        const before=prior[index]?.[1];
        return `<tr><td>${label}</td>${previous?`<td>${money(before)}</td>`:''}<td>${money(n)}</td>${previous?`<td>${money(before==null||n==null?null:n-before)}</td>`:''}</tr>`;
      }).join('')}</tbody></table></div></section>`;
  }
  function pnl(){
    const {pnl,model}=report,missing=Object.values(pnl.missingCosts).some(Boolean)||pnl.missingHandoff||pnl.missingPrice;
    return `${stats([['Выручка',money(pnl.revenue),`Передано заказов: ${pnl.orderIds.length}`],
      ['Результат по учтённым данным',money(pnl.profit),missing?'Себестоимость или выручка заполнены частично':'После общих расходов и расчётного налога'],
      ['Известно к оплате на конец периода',money(pnl.debt),pnl.debtUnknown?`Нужно сверить заказы: ${pnl.debtUnknown}`:'По переданным заказам']])}
      ${missing?`<p class="accounting-note" role="status">Отчёт предварительный. Переданные заказы без даты: ${pnl.missingHandoff}. Заказы без цены за период: ${pnl.missingPrice}. Пробелы по затратам указаны в расшифровке.</p>`:''}
      <div class="accounting-heading"><h3>Доходы и расходы</h3>${button('Настроить расчёт','model')}</div>
      <dl class="accounting-lines">${line('Выручка после скидок',pnl.revenue)}
        ${Object.entries(costLabels).map(([key,label])=>line(label,-pnl.costs[key],
          [pnl.missingCosts[key]?`Без суммы: ${pnl.missingCosts[key]}`:'',key==='delivery'&&pnl.estimatedDelivery?`По нормативу: ${pnl.estimatedDelivery}`:''].filter(Boolean).join(' · '))).join('')}
        ${line('Валовый результат',pnl.gross)}${line('Общие расходы',-pnl.overhead)}
        ${line(`Расчётный налог · ${model.taxRate}%`,-pnl.tax)}${line('Результат периода',pnl.profit)}
      </dl>
      ${details('Расходы лаборатории',pnl.expenseLines.length?`<ul class="accounting-list">${pnl.expenseLines.map(entry=>`<li><div>
        <strong>${safe(entry.note||entry.category)}</strong><small>${date(entry.date)} · ${safe(treatments[entry.treatment])}</small></div>
        <strong>${money(entry.amount)}</strong>${entry.manualAccrual||entry.autoDelivery?'':button('Как учесть','classify',entry.id)}</li>`).join('')}</ul>`:'<p class="finance-empty">В журнале расходов за этот период нет записей.</p>')}
      <p class="accounting-note">Куплено материалов в запас за период — ${money(pnl.materialsPurchased)}. В себестоимость попадает стоимость материалов, внесённая по заказам.</p>
      <div class="accounting-heading"><h3>Учёт по заказам</h3></div>
      <p class="accounting-note">Цель по марже до материалов — ${model.marginGoal}%. Ниже цели ${pnl.belowGoal} из ${pnl.marginReady} заказов, для которых есть данные для расчёта.</p>
      <div class="accounting-order-filter">
        ${text('orderSearch','Поиск по заказу или клинике',search,'data-accounting-search type="search"')}
        ${select('scope','Показать',[['period','Переданные за период'],['missing','Без даты передачи'],['all','Все']],scope,'','data-accounting-scope')}
      </div><div data-accounting-orders>${orderRows()}</div>`;
  }
  function cash(){
    const {cash}=report;
    return `${stats([['На начало',money(cash.opening),cash.opening===null?'Укажите остатки по счетам на начало периода':''],
      ['Поступления',money(cash.intake)],['Списания',money(cash.outlay)],
      ['На конец',money(cash.closing),`Чистый поток ${money(cash.net)}`]])}
      <div class="accounting-heading"><h3>Счета и касса</h3>${button('Добавить счёт','account','','primary')}</div>
      ${cash.accounts.length?`<ul class="accounting-list">${cash.accounts.map(account=>`<li><div><strong>${safe(account.name)}</strong>
        <small>Учёт с ${date(account.openingDate)} · Начальный остаток ${money(account.openingBalance)}</small></div>
        <div class="accounting-numbers"><strong>${money(account.closing)}</strong><small>На конец периода</small></div>
        ${button('Изменить','edit-account',account.id)}</li>`).join('')}</ul>`:
        '<p class="finance-empty">Добавьте банковский счёт или кассу и укажите остаток на начало дня, с которого ведёте учёт.</p>'}
      <div class="accounting-heading"><h3>Денежные потоки</h3></div>
      <dl class="accounting-lines">${Object.entries(cash.groups).map(([key,row])=>line(groupNames[key],row.in-row.out,`Поступило ${money(row.in)} · Выплачено ${money(row.out)}`)).join('')}</dl>
      <p class="accounting-note">Переводы между своими счетами меняют остатки по счетам. В доходы и списания бизнеса они не входят.</p>
      ${cash.partialOpening?`<p class="accounting-note">У ${cash.partialOpening} сч. учёт начинается внутри периода. Потоки по ним показаны с даты начала учёта.</p>`:''}
      ${cash.unallocated?`<p class="accounting-note">Поступления без распределения по заказам — ${money(cash.unallocated)}.</p>`:''}`;
  }
  function movementTable(cash,accounts){
    const clinics=new Map(report.orders.map(item=>[item.id,item.clinic]));
    return `<div class="tech-table-wrap"><table class="tech-table desk-table desk-cash"><thead><tr><th>Дата</th><th>Операция</th><th>Клиника</th><th>Счёт</th><th>Сумма</th><th aria-label="Действия">&nbsp;</th></tr></thead>
      <tbody>${cash.movements.map(row=>{
        const kind=row.kind==='transfer'?'transfer':incomeKinds.has(row.kind)?'in':'out';
        const allocations=row.allocations||[];
        const names=[...new Set(allocations.map(item=>clinics.get(item.orderId)).filter(Boolean))];
        return `<tr data-money-row="${kind}"><td>${date(row.date)}</td><td><strong>${safe(row.note)}</strong><small>${safe(cashLabels[row.kind])}</small>
        ${allocations.map(item=>`<small>${safe(orderRef(item.orderId))} · ${money(item.amount)}</small>`).join('')}
        ${row.voidedAt?`<small>Отменена · ${safe(row.voidReason)}</small>`:''}</td><td>${safe(names.join(', ')||'—')}</td><td>${safe(accounts.get(row.accountId))}
        ${row.targetAccountId?' → '+safe(accounts.get(row.targetAccountId)):''}</td>
        <td>${row.voidedAt?`<s>${money(row.amount)}</s>`:(kind==='out'?'−':kind==='in'?'+':'')+money(row.amount)}</td>
        <td>${row.voidedAt?'':`<div class="accounting-actions">${['receipt','refund'].includes(row.kind)?button('Распределить','allocate',row.id):''}${button('Отменить','void',row.id)}</div>`}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }
  function journal(){
    const {cash,sources}=report,accounts=new Map(cash.accounts.map(row=>[row.id,row.name]));
    const open=sources.filter(row=>row.remaining>0&&row.date<=report.period.to);
    return `<div class="accounting-heading"><h3>Денежные операции</h3><div class="accounting-actions">
      ${cash.accounts.length?button('Загрузить выписку CSV','import')+button('Записать операцию','movement','','primary'):button('Добавить счёт','account','','primary')}</div></div>
      ${statement?statementMarkup():''}
      ${desktop()?`<div class="desk-tabs">${[['all','Все операции'],['in','Поступления'],['out','Списания']].map(([key,label])=>`<button type="button" data-money-filter="${key}" aria-pressed="${key==='all'}">${label}</button>`).join('')}
        <input type="search" placeholder="Операция или счёт" aria-label="Поиск операции" data-money-query></div>`:''}
      ${cash.movements.length&&desktop()?movementTable(cash,accounts):cash.movements.length?`<ul class="accounting-list">${cash.movements.map(row=>`<li data-money-row="${row.kind==='transfer'?'transfer':incomeKinds.has(row.kind)?'in':'out'}">
        <div><strong>${safe(row.note)}</strong><small>${date(row.date)} · ${safe(cashLabels[row.kind])} · ${safe(accounts.get(row.accountId))}
          ${row.targetAccountId?' → '+safe(accounts.get(row.targetAccountId)):''}</small>
          ${row.allocations?.length?`<small>${row.allocations.map(item=>safe(orderRef(item.orderId))+' · '+money(item.amount)).join(' / ')}</small>`:''}
          ${row.voidedAt?`<small>Отменена · ${safe(row.voidReason)}</small>`:''}</div><strong>${money(row.amount)}</strong>
          ${row.voidedAt?'':`<div class="accounting-actions">${['receipt','refund'].includes(row.kind)?button('Распределить','allocate',row.id):''}
            ${button('Отменить','void',row.id)}</div>`}</li>`).join('')}</ul>`:
        '<p class="finance-empty">За этот период ещё нет денежных операций.</p>'}
      ${details('Сверка начислений сотрудникам',`<p class="accounting-note">Начисления выбранного периода и погашение по журналу на конец периода. Учитываются выплаты с отметкой «В счёт начислений».</p>
        ${report.payroll.length?`<ul class="accounting-list">${report.payroll.map(row=>`<li><div><strong>${safe(row.name)}</strong>
          <small>Начислено ${money(row.accrued)} · Погашено ${money(row.settled)}</small></div><div class="accounting-numbers"><strong>${money(row.remaining)}</strong><small>Осталось по журналу</small></div></li>`).join('')}</ul>`:
          '<p class="finance-empty">За этот период нет начислений.</p>'}`)}
      ${details('Расходы и выплаты для сверки',open.length?`<ul class="accounting-list">${open.map(row=>`<li><div><strong>${safe(row.note||row.category)}</strong>
        <small>${date(row.date)} · ${safe(row.employeeName||row.category)}</small></div><strong>${money(row.remaining)}</strong>
        ${cash.accounts.length?button('Записать оплату','settle',row.id):''}</li>`).join('')}</ul>`:
        '<p class="finance-empty">Нет записей с остатком к оплате на выбранную дату.</p>')}`;
  }
  function statementMarkup(){
    const matched=new Set(report.cash.statementRows.filter(row=>row.accountId===statement.accountId&&row.reference).map(row=>row.reference));
    const unmatched=statement.rows.filter(row=>!matched.has(row.reference));
    return `<section class="accounting-statement" aria-label="Сверка выписки">
      <div class="accounting-heading"><h4>Сверка выписки</h4>${button('Закрыть выписку','close-statement')}</div>
      <p class="accounting-note">Сверено ${statement.rows.length-unmatched.length} из ${statement.rows.length}. Подтвердите соответствие или запишите новую операцию.</p>
      ${unmatched.length?`<ul class="accounting-list">${unmatched.slice(0,40).map(row=>`<li>
        <div><strong>${safe(row.note)}</strong><small>${date(row.date)} · № ${safe(row.reference)}</small></div>
        <strong>${money(row.amount)}</strong>${button('Проверить','review-bank',row.reference)}</li>`).join('')}</ul>`:''}
    </section>`;
  }
  function markup(){
    if(!report)return `<p class="finance-feedback" role="status">${failure?safe(failure):'Загружаем финансовые отчёты…'}</p>${failure?button('Повторить','retry'):''}`;
    return `<form class="accounting-period" data-accounting-period aria-label="Период отчёта">
      ${dated('from','С даты',period.from)}${dated('to','По дату',period.to)}
      <button class="btn outline" type="submit"${query?' disabled':''}>Показать</button>
      </form><p class="finance-feedback finance-error" role="alert">${safe(failure)}</p>
      <p class="finance-feedback" role="status">${safe(notice)}</p>
      <div data-accounting-editor>${editor?editorMarkup():''}</div>
      ${view==='journal'?'':comparePeriods()}${view==='pnl'?pnl():view==='cash'?cash():journal()}`;
  }

  const form=(title,type,fields,label='Сохранить')=>`<form data-accounting-form="${type}" class="finance-editor accounting-editor">
    <h3>${title}</h3><fieldset${saving?' disabled':''}>${fields}<p class="finance-feedback finance-error accounting-wide" role="alert" data-accounting-error></p>
    ${formActions(label)}</fieldset></form>`;
  function allocationRow(index,orderId='',value=''){
    return `<div class="accounting-allocation">
      ${select('orderId','Заказ',report.orders.map(order=>[order.id,orderName(order)]),orderId,'Выберите заказ')}
      ${numeric('allocated','Сумма, ₽',value,'min="0.01" max="1000000000"')}
      ${button('Убрать','remove-allocation',index)}
    </div>`;
  }
  function allocationFields(rows){
    return `<div class="accounting-wide accounting-allocations">
      <div class="accounting-heading"><h4>Распределить по заказам</h4>${button('Добавить заказ','allocation')}</div>
      <div data-accounting-allocations>${rows.map((row,index)=>allocationRow(index,row.orderId,row.amount)).join('')}</div>
      <p class="accounting-note">Нераспределённая часть останется в журнале без привязки к заказу.</p></div>`;
  }
  function movementFields(kind,sourceId=''){
    const accountRows=report.cash.accounts.map(item=>[item.id,item.name]);
    let linked='';
    if(kind==='transfer')linked=select('targetAccountId','На счёт',accountRows,'','Выберите счёт','required');
    if(['expense','payout'].includes(kind))linked=select('linkId','Запись в журнале',
      report.sources.filter(row=>row.kind===kind&&row.remaining>0).map(row=>[row.id,`${date(row.date)} · ${row.note||row.category} · ${money(row.remaining)}`]),sourceId,'Выберите запись','required');
    if(kind==='payout')linked+='<label class="accounting-checkbox"><input type="checkbox" name="payrollSettlement"> В счёт начислений сотрудника</label>';
    if(['receipt','refund'].includes(kind))linked=allocationFields(editor.orderId?[{orderId:editor.orderId}]:[]);
    return linked;
  }
  function editorMarkup(){
    const {type,id}=editor,model=report.model;
    if(type==='account'||type==='edit-account'){
      const previous=type==='edit-account'?report.cash.accounts.find(account=>account.id===id):null;
      return form(previous?'Изменить счёт':'Добавить счёт или кассу','cash-account',[
        text('name','Название',previous?.name,'required maxlength="100"'),dated('openingDate','Начало учёта',previous?.openingDate||todayValue()),
        numeric('openingBalance','Остаток на начало дня',previous?.openingBalance,'required min="-1000000000" max="1000000000"')].join(''));
    }
    if(type==='import')return form('Загрузить выписку CSV','import-statement',
      select('accountId','Счёт из выписки',report.cash.accounts.map(account=>[account.id,account.name]),
        report.cash.accounts.length===1?report.cash.accounts[0].id:'','Выберите счёт','required')+
      '<label>Файл CSV<input type="file" name="statement" accept=".csv,text/csv" required></label>'+
      `<p class="accounting-note accounting-wide">Столбцы в UTF‑8: Дата, Сумма, Назначение, Номер операции. Поступления с плюсом, списания с минусом. <a href="${statementTemplate}" download="create-dental-vypiska.csv">Скачать шаблон</a></p>`,'Проверить выписку');
    if(type==='review-bank'){
      const row=statement.rows.find(item=>item.reference===id);
      const matches=report.cash.statementRows.filter(item=>!item.reference&&item.accountId===statement.accountId&&item.date===row.date&&item.amount===row.amount);
      return form('Строка выписки','reconcile-cash',
        `<p class="accounting-note accounting-wide">${safe(row.note)} · ${date(row.date)} · ${money(row.amount)}</p>`+
        (matches.length?select('matchedId','Операция в журнале',matches.map(item=>[item.id,item.note]),'','Выберите совпадение','required'):
          '<p class="accounting-note accounting-wide">Совпадений по счёту, дате и сумме нет.</p>')+
        `<div class="accounting-wide">${button('Записать новую операцию','new-bank',id,matches.length?'outline':'primary')}</div>`,matches.length?'Сверить с выбранной':'Обновить совпадения');
    }
    if(type==='model')return form('Настройки расчёта','accounting-model',[
      numeric('taxRate','Налог с оборота, %',model.taxRate,'required min="0" max="100"'),
      numeric('deliveryRate','Ставка для ручной оценки доставки, ₽',model.deliveryRate,'required min="0" max="1000000000"'),
      numeric('marginGoal','Цель маржи до материалов, %',model.marginGoal,'required min="0" max="100"')].join(''));
    if(type==='classify'){
      const entry=report.pnl.expenseLines.find(row=>row.id===id);
      return form('Как учесть расход','classify-expense',
        `<p class="accounting-note accounting-wide">${safe(entry.note||entry.category)} · ${money(entry.amount)}</p>`+
        select('treatment','Учёт в P&L',Object.entries(treatments),entry.treatment));
    }
    if(type==='order'){
      const item=report.orders.find(row=>row.id===id);
      const {detail}=item;
      return form('Учёт заказа '+safe(orderRef(id)),'order-accounting',
        `<p class="accounting-note accounting-wide">Для подтверждённых заказов дата берётся из приёмки клиникой. Если работа уже передана и приёмки в системе нет, укажите дату. Пустые суммы считаются неизвестными.</p>`+
        dated('handedOn','Дата передачи',detail.handedOn||item.acceptedOn,{clearable:true})+
        numeric('deliveryLegs','Плечи доставки',detail.deliveryLegs,'min="0" max="100"','1')+
        Object.entries(costLabels).map(([key,label])=>numeric(key,label+' · ₽',detail[key],
          'min="0" max="1000000000"'+(key==='labor'&&item.costs.labor!=null?` placeholder="${safe(String(item.costs.labor))} по начислениям"`:''))).join('')+
        numeric('openingPaid','Получено до начала учёта, ₽',detail.openingPaid,'min="0" max="1000000000"')+
        dated('openingPaidOn','Прежняя оплата на дату',detail.openingPaidOn,{clearable:true})+
        (item.legacyPayment?`<p class="accounting-note accounting-wide">Старая отметка об оплате — ${money(item.legacyPayment)}. Начальный остаток оплаты уменьшает долг без движения в ДДС.</p>`:''));
    }
    if(type==='void')return form('Отменить денежную операцию','void-cash',
      text('reason','Причина отмены','','required maxlength="300"'),'Подтвердить отмену');
    if(type==='allocate'){
      const movement=report.cash.movements.find(row=>row.id===id);
      return form('Распределение оплаты','allocate-cash',`<p class="accounting-note accounting-wide">Сумма операции ${money(movement.amount)}</p>`+allocationFields(movement.allocations||[]));
    }
    const entry=report.sources.find(row=>row.id===editor.sourceId),bank=editor.bank;
    const kind=editor.kind||'receipt';
    const accountRows=report.cash.accounts.filter(item=>!bank||item.id===bank.accountId).map(item=>[item.id,item.name]);
    const cashOptions=Object.entries(cashLabels).filter(([key])=>!bank||key!=='transfer'&&incomeKinds.has(key)===(bank.amount>0));
    return form('Записать денежную операцию','cash-movement',
      select('kind','Вид операции',cashOptions,kind)+dated('date','Фактическая дата',bank?.date||(entry?.kind==='payout'?entry.date:todayValue()),{locked:Boolean(bank)})+
      select('accountId','Счёт или касса',accountRows,accountRows.length===1?accountRows[0][0]:'','Выберите счёт','required')+
      numeric('amount','Сумма, ₽',bank?Math.abs(bank.amount):entry?.remaining,'required min="0.01" max="1000000000"'+(bank?' readonly':''))+
      `<div class="accounting-wide">${text('note','Назначение',bank?.note||entry?.note||(editor.orderId?'Оплата заказа '+orderRef(editor.orderId):''),'required maxlength="300"')}</div>`+
      `<div class="accounting-wide accounting-movement-fields" data-movement-fields>${movementFields(kind,entry?.id)}</div>`);
  }

  function showEditor(type,id=''){
    const source=type==='settle'?report.sources.find(row=>row.id===id):null;
    editor={type,id:globalThis.crypto.randomUUID()};
    if(['model','classify','order','void','allocate','edit-account','review-bank'].includes(type))editor.id=id;
    if(type==='settle'||type==='receipt'){
      editor.type='movement';
      editor.kind=source?.kind||'receipt';
      editor.sourceId=source?.id;
      editor.orderId=type==='receipt'?id:null;
    }
    if(type==='new-bank'){
      editor.type='movement';
      editor.bank={...statement.rows.find(row=>row.reference===id),accountId:statement.accountId};
      editor.kind=editor.bank.amount>0?'receipt':'otherOut';
    }
    const host=container()?.querySelector('[data-accounting-editor]');
    if(!host)return;
    host.innerHTML=editorMarkup();
    host.scrollIntoView({block:'nearest'});
    host.querySelector('input, select')?.focus({preventScroll:true});
  }
  function payload(form){
    const type=form.dataset.accountingForm,fields=new FormData(form),values=Object.fromEntries(fields);
    const base={type,id:editor.id,version:report.version};
    if(type==='cash-account')return {...base,name:values.name,openingDate:values.openingDate,openingBalance:Number(values.openingBalance),edit:editor.type==='edit-account'};
    if(type==='accounting-model')return {...base,...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,Number(value)]))};
    if(type==='order-accounting')return {...base,...Object.fromEntries(['deliveryLegs','openingPaid',...Object.keys(costLabels)].map(key=>[key,numberOrNull(values[key])])),orderId:editor.id,handedOn:values.handedOn,openingPaidOn:values.openingPaidOn};
    if(type==='classify-expense')return {...base,treatment:values.treatment};
    if(type==='void-cash')return {...base,reason:values.reason};
    if(type==='reconcile-cash'){
      const row=statement.rows.find(item=>item.reference===editor.id);
      return {...base,id:values.matchedId,bankMatch:{...row,accountId:statement.accountId}};
    }
    const allocations=fields.getAll('orderId').map((orderId,index)=>({orderId,amount:numberOrNull(fields.getAll('allocated')[index])})).filter(row=>row.orderId||row.amount!==null);
    if(type==='allocate-cash')return {...base,allocations};
    return {...base,kind:values.kind,date:values.date,amount:Number(values.amount),note:values.note,
      accountId:values.accountId,targetAccountId:values.targetAccountId,linkId:values.linkId,allocations,
      bankMatch:editor.bank,payrollSettlement:values.payrollSettlement==='on'};
  }
  async function save(form){
    if(saving||!editor)return;
    const data=payload(form),activeSession=session;
    const fieldset=form.querySelector('fieldset'),errorNode=form.querySelector('[data-accounting-error]');
    saving=true;fieldset.disabled=true;errorNode.textContent='';
    try{
      await request('',{method:'POST',body:JSON.stringify(data)});
      if(activeSession!==portalToken())return;
      editor=null;
      notice='Сохранено';
    }catch(error){
      if(activeSession!==portalToken())return;
      errorNode.textContent=error.status?error.message:'Не удалось сохранить. Повторите попытку.';
      if(error.status===409){
        try{
          const latest=await request('?'+new URLSearchParams(period));
          if(activeSession===portalToken()){report=latest;previous=null;}
        }catch{/* The submit error remains visible. */}
      }
      return;
    }finally{
      if(activeSession===portalToken()){saving=false;fieldset.disabled=false;}
    }
    void load(true);
  }
  function handleClick(event){
    const action=event.target.closest('[data-accounting-action]'),surface=container();
    if(!action||!surface?.contains(action)||saving)return;
    const key=action.dataset.accountingAction;
    if(key==='cancel'){editor=queuedPayment=null;surface.querySelector('[data-accounting-editor]').replaceChildren();return;}
    if(key==='close-statement'){editor=statement=null;paint();return;}
    if(key==='retry'){void load(true);return;}
    const rows=surface.querySelector('[data-accounting-allocations]');
    if(key==='allocation'){
      if(rows.children.length<50)rows.insertAdjacentHTML('beforeend',allocationRow(rows.children.length));
      return;
    }
    if(key==='remove-allocation'){action.closest('.accounting-allocation').remove();return;}
    showEditor(key,action.dataset.id);
  }
  function filterJournal(event){
    const target=event.target.closest?.('[data-money-query],[data-money-filter]');
    const panel=container();
    if(!target||!panel?.contains(target))return;
    if(target.dataset.moneyFilter)for(const tab of panel.querySelectorAll('[data-money-filter]'))tab.setAttribute('aria-pressed',String(tab===target));
    const mode=panel.querySelector('[data-money-filter][aria-pressed=true]').dataset.moneyFilter;
    const text=panel.querySelector('[data-money-query]').value.trim().toLowerCase();
    for(const row of panel.querySelectorAll('[data-money-row]'))row.hidden=(mode!=='all'&&mode!==row.dataset.moneyRow)||!row.textContent.toLowerCase().includes(text);
  }
  document.addEventListener('click',filterJournal);
  document.addEventListener('input',filterJournal);
  document.addEventListener('click',handleClick);
  document.addEventListener('change',event=>{
    if(!container()?.contains(event.target))return;
    if(event.target.matches('[data-accounting-scope]')){
      scope=event.target.value;
      container().querySelector('[data-accounting-orders]').innerHTML=orderRows();
    }
    const form=event.target.closest('[data-accounting-form="cash-movement"]');
    if(form&&event.target.name==='kind'){
      editor.kind=event.target.value;editor.orderId=null;
      form.querySelector('[data-movement-fields]').innerHTML=movementFields(editor.kind);
    }
  });
  document.addEventListener('input',event=>{
    if(!event.target.matches('[data-accounting-search]')||!container()?.contains(event.target))return;
    search=event.target.value;
    container().querySelector('[data-accounting-orders]').innerHTML=orderRows();
  });
  document.addEventListener('submit',event=>{
    const form=event.target;
    if(!container()?.contains(form))return;
    if(form.matches('[data-accounting-period]')){
      event.preventDefault();
      const {from,to}=Object.fromEntries(new FormData(form));
      if(!from||!to||from>to){failure='Укажите корректные даты отчёта.';paint();return;}
      period={from,to};editor=null;notice='';
      void load(true);
    }
    if(form.matches('[data-accounting-form]')){
      event.preventDefault();
      if(form.dataset.accountingForm==='import-statement'){void readStatement(form);return;}
      if(form.dataset.accountingForm==='reconcile-cash'&&!form.elements.matchedId){void load(true);return;}
      void save(form);
    }
  });
  async function readStatement(form){
    if(saving)return;
    const activeSession=session,file=form.elements.statement.files[0],accountId=form.elements.accountId.value;
    try{
      if(!file||!file.size||file.size>2*1024*1024)throw new Error('Выберите непустой файл CSV до 2 МБ.');
      const rows=parseFinanceStatement(await file.text());
      if(activeSession!==portalToken()||!form.isConnected)return;
      statement={accountId,rows};
      editor=null;
      notice='';
      paint();
    }catch(error){if(form.isConnected)form.querySelector('[data-accounting-error]').textContent=error.message;}
  }
  return {reset,markup,load,show(next){if(view!==next){view=next;editor=queuedPayment=null;notice='';}},
    preparePayment(id){editor=null;queuedPayment=id;}};
}
