import {hasCabinetEditor} from './cabinet-editing.js?v=1';
import {createChiefAccounting} from './chief-accounting.js?v=chief-rail-1217';

const endpoint='/api/chief-finance';
const money=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2});
const months=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
const calendarMonth=new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'});
const calendarDay=new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'UTC'});
const dateLabel=date=>date.split('-').reverse().join('.');
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const option=(value,label,selected)=>`<option value="${safe(value)}"${value===selected?' selected':''}>${safe(label)}</option>`;
const newTab=()=>({draft:null,submitted:null,month:null,error:null,notice:null});
const expenseStamp=expense=>expense.updatedAt||expense.createdAt;
const expenseButton=(action,id)=>`[data-expense-action="${action}"][data-expense-id="${CSS.escape(id)}"]`;
const isoMonth=date=>date.toISOString().slice(0,7);
const monthStart=month=>new Date(month+'-01T00:00:00Z');
function expenseAuthor(creator){
  if(creator?.source==='web')return `Добавил: ${creator.name} · Сайт`;
  if(creator?.source==='telegram'){
    const account=creator.username?`@${creator.username}`:`ID ${creator.telegramId}`;
    return `Добавил: ${creator.name?`${creator.name} (${account})`:account} · Telegram`;
  }
  return 'Автор не указан';
}
const shiftMonth=(month,offset)=>{
  const date=monthStart(month);
  date.setUTCMonth(date.getUTCMonth()+offset);
  return isoMonth(date);
};

export function dateField(name,label,value,{today='',max='',clearable=false,locked=false,idPrefix='finance'}={}){
  const id=idPrefix+'-'+name;
  return `<div class="date-picker finance-date" data-finance-date="${name}" data-date-today="${safe(today)}" data-date-max="${safe(max)}"${clearable?' data-date-clearable':''}>
    <span id="${id}-label">${safe(label)}</span>
    <input type="hidden" name="${name}" value="${safe(value)}">
    <button type="button" class="date-picker-trigger${value?' has-value':''}" data-finance-calendar="toggle"
      aria-labelledby="${id}-label ${id}-value" aria-expanded="false" aria-controls="${id}-calendar"${locked?' disabled':''}>
      <span id="${id}-value" data-finance-date-value>${value?safe(dateLabel(value)):'Выберите дату'}</span><span class="date-picker-icon" aria-hidden="true"></span>
    </button>
    <div class="date-picker-popover" id="${id}-calendar" role="group" aria-labelledby="${id}-label" hidden></div>
  </div>`;
}

function setFinanceDate(input,trigger,value){
  input.value=value;
  trigger.classList.toggle('has-value',Boolean(value));
  trigger.querySelector('[data-finance-date-value]').textContent=value?dateLabel(value):'Выберите дату';
  input.dispatchEvent(new Event('input',{bubbles:true}));
}

function calendarMarkup({month,yearPage,clearable},value,max,today){
  const view=monthStart(month),year=view.getUTCFullYear(),maxYear=Number(max.slice(0,4));
  const name=calendarMonth.format(view);
  if(yearPage!==null){
    const years=Array.from({length:12},(_,index)=>yearPage+index).filter(item=>item>=1&&item<=maxYear);
    return `<div class="date-picker-head">
      <strong>Выберите год</strong>
      <div class="date-picker-year-nav">
        <button type="button" data-finance-calendar="years-prev" aria-label="Предыдущие годы"${yearPage<=1?' disabled':''}>‹ Раньше</button>
        <button type="button" data-finance-calendar="years-next" aria-label="Следующие годы"${yearPage+12>maxYear?' disabled':''}>Позже ›</button>
      </div>
    </div><div class="date-picker-years">${years.map(item=>`<button type="button" class="date-picker-year${item===year?' selected':''}" data-finance-calendar="year" data-value="${item}">${item}</button>`).join('')}</div>
    <button type="button" class="date-picker-back" data-finance-calendar="days">Вернуться к календарю</button>`;
  }
  const leading=(view.getUTCDay()+6)%7;
  const end=new Date(view);
  end.setUTCMonth(view.getUTCMonth()+1,0);
  const days=Array.from({length:end.getUTCDate()},(_,index)=>{
    const day=index+1,iso=month+'-'+String(day).padStart(2,'0');
    const blocked=iso>max;
    return `<button type="button" class="date-picker-day${iso===value?' selected':''}${iso===today?' today':''}${blocked?' disabled':''}"
      data-finance-calendar="pick" data-value="${iso}" aria-pressed="${iso===value}" aria-label="${calendarDay.format(new Date(iso+'T00:00:00Z'))}"${blocked?' disabled':''}>${day}</button>`;
  });
  return `<div class="date-picker-head">
    <div class="date-picker-title"><strong>${name[0].toUpperCase()+name.slice(1)}</strong>
      <button type="button" class="date-picker-year-trigger" data-finance-calendar="years">Год: ${year}</button>
    </div><div class="date-picker-month-nav">
      <button type="button" data-finance-calendar="prev" aria-label="Предыдущий месяц"${month==='0001-01'?' disabled':''}>‹</button>
      <button type="button" data-finance-calendar="next" aria-label="Следующий месяц"${month>=max.slice(0,7)?' disabled':''}>›</button>
    </div></div>
    <div class="date-picker-weekdays" aria-hidden="true">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>`<span>${day}</span>`).join('')}</div>
    <div class="date-picker-days">${'<span aria-hidden="true"></span>'.repeat(leading)}${days.join('')}</div>
    ${clearable&&value||today<=max?`<div class="date-picker-foot">
      ${clearable&&value?'<button type="button" data-finance-calendar="clear">Очистить</button>':''}
      ${today<=max?`<button type="button" class="finance-date-today" data-finance-calendar="pick" data-value="${today}">Сегодня</button>`:''}
    </div>`:''}`;
}

export function createCabinetDatePicker({root,getToday=()=>''}){
  let calendar=null;
  function closeCalendar(restoreFocus=false){
    if(!calendar)return;
    const {panel,trigger}=calendar;
    calendar=null;
    panel.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true});
  }

  function renderCalendar(focus){
    const {panel,input,max,today,trigger,field}=calendar;
    panel.innerHTML=calendarMarkup(calendar,input.value,max,today);
    panel.style.maxHeight='';
    panel.style.left='';
    panel.hidden=false;
    const visual=window.visualViewport;
    const viewport=visual?.height||window.innerHeight;
    const leftEdge=visual?.offsetLeft||0,topEdge=visual?.offsetTop||0;
    const rightEdge=leftEdge+(visual?.width||document.documentElement.clientWidth);
    const nav=root().querySelector('.mobile-bottom-nav')?.getBoundingClientRect();
    const viewportBottom=topEdge+viewport;
    const bottom=nav?.height&&nav.top>topEdge?Math.min(viewportBottom,nav.top):viewportBottom;
    const needed=panel.scrollHeight+2;
    const space=()=>{
      const fieldTop=field.getBoundingClientRect().top,triggerBottom=trigger.getBoundingClientRect().bottom;
      return {above:fieldTop-topEdge-21,below:bottom-triggerBottom-21};
    };
    let {above,below}=space();
    if(Math.max(above,below)<Math.min(needed,380)){
      trigger.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      ({above,below}=space());
    }
    const openAbove=below<needed&&above>below;
    panel.classList.toggle('finance-calendar-above',openAbove);
    panel.style.maxHeight=Math.max(64,openAbove?above:below)+'px';
    const anchor=field.getBoundingClientRect().left,panelWidth=panel.getBoundingClientRect().width;
    panel.style.left=Math.max(leftEdge+12,Math.min(anchor,rightEdge-panelWidth-12))-anchor+'px';
    const target=(focus&&panel.querySelector(focus))||panel.querySelector('.selected:not(:disabled)')||panel.querySelector('.date-picker-day:not(:disabled)');
    target?.focus({preventScroll:true});
  }

  function activateCalendar(button){
    const control=button.closest('[data-finance-date]');
    const action=button.dataset.financeCalendar;
    if(action==='toggle'){
      if(calendar?.trigger===button){closeCalendar(true);return;}
      closeCalendar();
      const input=control.querySelector('input');
      const today=control.dataset.dateToday||getToday();
      const max=control.dataset.dateMax||today;
      if(!today||!max)return;
      const month=(input.value&&input.value<=max?input.value:today<max?today:max).slice(0,7);
      calendar={field:control,input,max,today,month,clearable:control.hasAttribute('data-date-clearable'),
        yearPage:null,trigger:button,panel:control.querySelector('.date-picker-popover')};
      button.setAttribute('aria-expanded','true');
      renderCalendar('.date-picker-day.selected:not(:disabled)');
      return;
    }

    if(!calendar?.panel.contains(button))return;
    if(action==='pick'||action==='clear'){
      const value=action==='clear'?'':button.dataset.value;
      if(value>calendar.max)return;
      const {input,trigger}=calendar;
      setFinanceDate(input,trigger,value);
      closeCalendar(true);
      return;
    }
    let focus=`[data-finance-calendar="${action}"]:not(:disabled)`;
    if(action==='prev'||action==='next'){
      calendar.month=shiftMonth(calendar.month,action==='prev'?-1:1);
    }else if(action==='years'){
      calendar.yearPage=Math.max(1,Math.min(Number(calendar.month.slice(0,4))+6,Number(calendar.max.slice(0,4)))-11);
      focus='.date-picker-year.selected';
    }else if(action==='years-prev'||action==='years-next'){
      calendar.yearPage=Math.max(1,calendar.yearPage+(action==='years-prev'?-12:12));
    }else if(action==='year'||action==='days'){
      if(action==='year'){
        const selected=button.dataset.value.padStart(4,'0')+calendar.month.slice(4);
        calendar.month=selected<=calendar.max.slice(0,7)?selected:calendar.max.slice(0,7);
      }
      calendar.yearPage=null;
      focus='[data-finance-calendar="years"]';
    }
    renderCalendar(focus);
  }

  function dismissCalendarOutside(target){
    if(calendar&&!calendar.field.contains(target))closeCalendar();
  }

  function handleCalendarKey(event){
    if(event.key!=='Escape'||!calendar?.trigger.isConnected)return;
    event.preventDefault();
    closeCalendar(true);
  }

  return {activateCalendar,closeCalendar,dismissCalendarOutside,handleCalendarKey};
}

const earningKinds=['all','auto','bonus'];

export function groupEarnings(rows,employees){
  const names=new Map(employees.map(employee=>[employee.id,employee.name]));
  const people=new Map();
  for(const entry of rows){
    const key=entry.employeeId?`id:${entry.employeeId}`:`name:${entry.employeeName}`;
    if(!people.has(key))people.set(key,{
      key,name:names.get(entry.employeeId)||entry.employeeName||'Без имени',auto:0,bonus:0,total:0,entries:[]
    });
    const person=people.get(key);
    const cents=Math.round(entry.amount*100);
    person[entry.earningKind]+=cents;
    person.total+=cents;
    person.entries.push(entry);
  }
  return [...people.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'ru'));
}

function earningsJournal(rows,employees,kind,expanded){
  if(!rows.length)return '<p class="finance-empty">За выбранный период начислений пока нет.</p>';
  const groups=groupEarnings(rows,employees);
  const all=kind==='all';
  const columns=all?'<span>Автоначисления</span><span>Ручные начисления</span>':'';
  return `<div class="chief-earnings${all?' is-combined':''}">
    <div class="earnings-row earnings-labels"><span>Сотрудник</span>${columns}<span>Итого</span></div>
    ${groups.map(person=>`<details data-earning-person="${safe(person.key)}"${expanded.has(person.key)?' open':''}>
      <summary class="earnings-row">
        <span class="earnings-person">${safe(person.name)}</span>
        ${all?`<span class="earnings-part"><small>Автоначисления</small>${money.format(person.auto/100)}</span>
        <span class="earnings-part"><small>Ручные начисления</small>${money.format(person.bonus/100)}</span>`:''}
        <strong>${money.format(person.total/100)}</strong>
      </summary>
      <ul class="finance-journal" aria-label="Начисления · ${safe(person.name)}">
        ${person.entries.map(entry=>`<li>
          <time datetime="${safe(entry.date)}">${dateLabel(entry.date)}</time>
          <div class="finance-entry">${entry.earningKind==='bonus'
            ?`<strong>Ручное начисление</strong><span>${safe(entry.note)}</span>`
            :`<strong>${entry.orderId?'Заказ '+safe(entry.orderId):'Автоначисление'}</strong><span>${safe(entry.services)}</span>`}</div>
          <span class="finance-amount">${money.format(entry.amount)}</span>
        </li>`).join('')}
      </ul>
    </details>`).join('')}
  </div>`;
}

export function createChiefFinance({desktop=()=>false,exportRows,root,portalToken,isActive,isProfileActive}){
  let token, data, pending, loadError;
  let tabs={expense:newTab(),all:newTab(),auto:newTab(),payout:newTab(),bonus:newTab(),settings:newTab()};
  let kind='expense';
  const expanded=new Set();
  let categoryEditor={name:'',deleting:''};
  let currentView='',reportView=null,cashLog=false;
  let refreshAccounting=false;
  const {activateCalendar,closeCalendar,dismissCalendarOutside,handleCalendarKey}=createCabinetDatePicker({root,getToday:()=>data?.today});
  let telegram={open:false,status:null,busy:false,error:''};
  const accounting=createChiefAccounting({desktop,exportRows,root,portalToken,isActive:()=>isActive()&&Boolean(reportView),dateField});

  function syncSession(){
    const current=portalToken();
    if(token===current)return;
    token=current;
    data=pending=loadError=null;
    closeCalendar();
    tabs={expense:newTab(),all:newTab(),auto:newTab(),payout:newTab(),bonus:newTab(),settings:newTab()};
    categoryEditor={name:'',deleting:''};
    telegram={open:false,status:null,busy:false,error:''};
    kind='expense';
    expanded.clear();
    reportView=null;
    cashLog=false;
    refreshAccounting=false;
    accounting.reset();
  }

  async function request(session,body){
    const response=await fetch(endpoint,{
      method:body?'POST':'GET',cache:'no-store',
      headers:{'X-Portal-Token':session,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    const result=await response.json();
    if(!response.ok)throw Object.assign(new Error(result.error||'Не удалось выполнить запрос'),{status:response.status});
    return result;
  }

  function expenseTotalLabel(draft){
    const price=Number(String(draft.amount).replace(',','.')),quantity=Number(draft.quantity??1);
    return price>0&&Number.isSafeInteger(quantity)&&quantity>0?money.format(Math.round(price*100)*quantity/100):'—';
  }
  function categoryManager(){
    return `<fieldset class="finance-categories finance-settings-categories" id="finance-categories" aria-label="Категории расходов"${pending?' disabled':''}>
      <h2>Категории расходов</h2>
      <p>Категории общие для сайта и Артура. При удалении прежние расходы сохранят своё название.</p>
      <div class="finance-category-create"><label for="finance-category-name">Новая категория<input id="finance-category-name" data-category-name maxlength="60" value="${safe(categoryEditor.name)}" placeholder="Например, доставка" autocomplete="off"></label><button type="button" class="btn primary" data-category-action="add">Добавить</button></div>
      <ul class="finance-category-list">${data.categories.map(name=>`<li><span>${safe(name)}</span><div>${categoryEditor.deleting===name?
        `<span class="finance-category-confirm">Убрать из списка?</span><button type="button" class="tech-link" data-category-action="cancel-delete">Отмена</button><button type="button" class="tech-link danger" data-category-action="delete" data-category="${safe(name)}">Удалить</button>`:
        `<button type="button" class="tech-link" data-category-action="ask-delete" data-category="${safe(name)}" aria-label="Удалить категорию ${safe(name)}">Удалить</button>`}</div></li>`).join('')}</ul>
      ${data.categories.length?'':'<p>Категорий пока нет. Добавьте первую.</p>'}
    </fieldset>
    <aside class="chief-finance-links">
      ${desktop()?deliverySettings()+'<button type="button" data-tech-page="finance-pnl">Налоги и расчёт прибыли →</button><button type="button" data-tech-page="finance-cash-flow">Счета и касса →</button>':data.deliveryRates?`<h2>Ставки доставки</h2>
        <p>До лаборатории <b>${money.format(data.deliveryRates.lab)}</b></p>
        <p>До двери <b>${money.format(data.deliveryRates.door)}</b></p>
        <button type="button" data-tech-page="finance">Перейти к расходам <span aria-hidden="true">→</span></button>`:''}
      <button type="button" data-tech-page="finance-journal">Денежный журнал <span aria-hidden="true">→</span></button>
    </aside>`;
  }

  async function changeCategory(action,name){
    if(pending||!data)return;
    const normalized=name.normalize('NFC').trim().replace(/\s+/g,' ');
    if(!normalized){tabs.settings.error='Введите название категории.';render('[data-category-name]');return;}
    await persist({type:action==='add'?'add-expense-category':'delete-expense-category',name:normalized},{
      success:action==='add'?'Категория добавлена.':'Категория удалена из списка. Прежние расходы сохранены.',
      onSaved:()=>{
        categoryEditor.name='';categoryEditor.deleting='';
        if(action==='add'){
          data.categories.push(normalized);
        }else{
          data.categories=data.categories.filter(item=>item!==normalized);
          const draft=tabs.expense.draft;
          if(draft?.category===normalized&&(!draft.id||data.expenses.find(item=>item.id===draft.id)?.category!==normalized))draft.category='';
        }
      },savedFocus:'[data-category-name]',failedFocus:'[data-category-name]'
    });
  }

  function editor(){
    const {draft}=tabs[kind];
    const bonus=kind==='bonus',payout=kind==='payout',employeeEntry=bonus||payout,disabled=pending?' disabled':'';
    const categories=[...data.categories];
    const historical=!employeeEntry&&draft.id&&data.expenses.find(item=>item.id===draft.id)?.category===draft.category&&!categories.includes(draft.category);
    if(historical)categories.push(draft.category);
    const hasSelection=employeeEntry?data.employees.some(employee=>employee.id===draft.employeeId):categories.includes(draft.category);
    const choices=employeeEntry?data.employees.map(employee=>option(employee.id,
      employee.status==='active'?employee.name:`${employee.name} (неактивен)`,draft.employeeId)):
      categories.map(category=>option(category,category+(historical&&category===draft.category?' (удалена)':''),draft.category));
    return `<form class="tech-client-form finance-editor" data-finance-form="${kind}">
      <h3>${bonus?'Ручное начисление':payout?(draft.id?'Редактировать выплату':'Новая выплата'):draft.id?'Редактировать расход':'Новый расход'}</h3>
      <fieldset${disabled}>
        <label>${employeeEntry?'Сотрудник':'Категория'}<select name="${employeeEntry?'employeeId':'category'}" required>
          <option value="" disabled${hasSelection?'':' selected'}>${employeeEntry?'Выберите сотрудника':'Выберите категорию'}</option>${choices.join('')}
        </select></label>
        ${dateField('date',bonus?'Дата начисления':payout?'Дата выплаты':'Дата расхода',draft.date,{today:data.today})}
        ${payout?dateField('workDate','За какую дату',draft.workDate,{today:data.today,max:draft.date}):''}
        ${employeeEntry?'':`<div class="expense-calculation"><div class="expense-quantity"><label for="expense-quantity">Количество, шт.</label><div class="expense-stepper"><button type="button" class="btn outline" data-expense-decrement aria-label="Уменьшить количество на одну штуку" ${Number(draft.quantity??1)>1?'':'disabled'}>−</button><input id="expense-quantity" name="quantity" type="number" min="1" step="1" value="${safe(draft.quantity??1)}" required><button type="button" class="btn outline" data-expense-increment aria-label="Увеличить количество на одну штуку">+</button></div></div>`}
        <label>${employeeEntry?'Сумма, ₽':'Цена за штуку, ₽'}<input name="amount" type="text" inputmode="decimal" maxlength="18" placeholder="0,00" value="${safe(draft.amount)}" required></label>
        ${employeeEntry?'':`<div class="expense-summary"><span>Итого</span><output data-expense-total>${expenseTotalLabel(draft)}</output></div></div>`}

        <label class="finance-note">${bonus?'Основание':payout?'За что выплата':'Назначение расхода'}<textarea name="note" rows="2" maxlength="300" placeholder="${bonus?'Например, премия за ноябрь':payout?'Например, подготовка моделей':'Например, покупка красок'}"${draft.id&&!payout?'':' required'}>${safe(draft.note)}</textarea></label>
        <div class="tech-client-form-actions"><button type="button" class="btn outline" data-finance-action="cancel">Отмена</button>
          <button type="submit" class="btn primary">${pending===kind?'Сохраняем…':draft.id?'Сохранить изменения':payout?'Записать выплату':bonus?'Начислить':'Сохранить расход'}</button></div>
      </fieldset>
    </form>`;
  }

  function deliverySettings(){
    if(!(kind==='expense'||desktop()&&kind==='settings')||!data.deliveryRates||tabs.expense.draft)return '';
    const {lab,door}=data.deliveryRates,tab=tabs.expense;
    const field=(name,label,value)=>`<label>${label}, ₽
      <input name="${name}" inputmode="decimal" required maxlength="13" pattern="[0-9]+([.,][0-9]{1,2})?"
        title="Сумма в рублях с точностью до копеек" value="${safe(tab.rates?.[name]??value)}" ${pending?'disabled':''}>
    </label>`;
    return `<details class="finance-delivery" ${tab.ratesOpen?'open':''}>
      <summary><strong>Ставки доставки</strong>
        <span>До лаборатории <b>${money.format(lab)}</b></span><span>До двери <b>${money.format(door)}</b></span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
      </summary>
      <form data-delivery-rates>
        ${field('lab','До лаборатории',lab)}${field('door','До двери',door)}
        <button class="btn primary" type="submit" ${pending?'disabled':''}>Сохранить ставки</button>
      </form>
      <p>Для аналоговых заказов учитываем поездку до лаборатории при первом переходе в «Подготовку». Для всех заказов учитываем доставку до двери при первом переходе в «В доставке».</p>
      <p>Учёт с 1 декабря 2026 года. Новые ставки действуют с момента сохранения. Прошлые расходы сохраняются.</p>
    </details>`;
  }

  function journalSummary(month,rows){
    const sum=entries=>(entries||[]).reduce((amount,item)=>amount+(!month||item.date.startsWith(month)?Math.round(item.amount*100):0),0);
    const auto=sum(data.autoAccruals),manual=sum(data.bonuses),expenses=sum(data.expenses);
    const format=cents=>money.format(cents/100);
    const paid=sum(data.payouts);
    const employees=new Set([...(data.autoAccruals||[]),...(data.bonuses||[])].filter(e=>!month||e.date.startsWith(month)).map(e=>e.employeeId||e.employeeName));
    const stats=desktop()&&earningKinds.includes(kind)?
      [['Начислено',auto+manual],['Сотрудников',employees.size],['Выплачено',paid],['Разница за период',auto+manual-paid]]:
      kind==='expense'?
      [['Расходы с начислениями',expenses+auto+manual],['Закупки и услуги',expenses],['Автоначисления',auto],['Ручные начисления',manual]]:
      [['Всего начислено',auto+manual],['Автоначисления',auto],['Ручные начисления',manual],['Выплачено за период',sum(data.payouts)]];
    const summary=`<div class="chief-summary">${stats.map(([name,cents])=>`<div>${name}<strong>${name==='Сотрудников'?cents:format(cents)}</strong></div>`).join('')}</div>`;
    if(kind!=='expense'||tabs.expense.draft)return summary;
    const groups=new Map();
    for(const item of rows){
      const label=item.category||'Прочее';
      groups.set(label,(groups.get(label)||0)+Math.round(item.amount*100));
    }
    const sorted=[...groups].sort((a,b)=>b[1]-a[1]);
    return summary+`<div class="chief-aside"><aside class="chief-costs"><h3>Расходы по категориям</h3>
      ${sorted.map(([label,cents])=>`<div><span>${safe(label)}</span><b>${format(cents)}</b>
        <progress max="${expenses||1}" value="${cents}" aria-label="${safe(label)}"></progress></div>`).join('')||'<p>Нет расходов за период</p>'}
    </aside>${deliverySettings()}</div>`;
  }

  function journal(){
    const earnings=earningKinds.includes(kind),payout=kind==='payout';
    const month=tabs[kind].month??data.today.slice(0,7);
    const entries=earnings?[
      ...(data.autoAccruals||[]).map(entry=>({...entry,earningKind:'auto'})),
      ...(data.bonuses||[]).map(entry=>({...entry,earningKind:'bonus'}))
    ]:payout?data.payouts:data.expenses;
    const monthKeys=[...new Set([data.today.slice(0,7),month,...entries.map(entry=>entry.date.slice(0,7))])].filter(Boolean).sort().reverse();
    const rows=entries.filter(entry=>(!month||entry.date.startsWith(month))&&(!earnings||kind==='all'||entry.earningKind===kind))
      .sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt||'').localeCompare(a.createdAt||''));
    const total=rows.reduce((sum,entry)=>sum+Math.round(entry.amount*100),0)/100;
    const dateOptions=monthKeys.map(key=>option(key,months.format(new Date(key+'-01T00:00:00Z')),month));
    const summary=journalSummary(month,rows);
    const header=`<div class="finance-journal-head">
      <div><h3>${earnings?'По сотрудникам':payout?'Выдача зарплаты':'Журнал'}</h3><p>${earnings?'Начислено':payout?'Выплачено':'Всего расходов'} <strong>${money.format(total)}</strong></p></div>
      <label class="finance-period">Период<select data-finance-month>
        ${option('','За всё время',month)}${dateOptions.join('')}
      </select></label>
    </div>`;
    if(desktop()&&kind==='expense'&&!tabs.expense.draft){
      const groups=[...new Set(rows.map(r=>r.category||'Прочее'))];
      const filters=`<select data-expense-group aria-label="Категория расходов"><option value="">Все категории</option>${groups.map(c=>option(c,c,'')).join('')}</select>`;
      return summary+`<section class="chief-ledger">${header.replace('<h3>Журнал</h3>','<h3>Последние расходы</h3>').replace('<label class="finance-period">',filters+'<label class="finance-period">')}
        <div class="tech-table-wrap"><table class="tech-table desk-table"><thead><tr><th>Дата</th><th>Расход</th><th>Категория</th><th>Сумма</th><th></th></tr></thead>
        <tbody>${rows.map(e=>`<tr data-expense-row="${safe(e.category||'Прочее')}"><td>${dateLabel(e.date)}</td><td><strong>${safe(e.note||e.category)}</strong>
        ${e.quantity>1?`<small>${safe(e.quantity)} шт. × ${money.format(e.unitPrice)}</small>`:''}<small>${e.autoDelivery?'Начислено автоматически':safe(expenseAuthor(e.createdBy))}</small></td>
        <td>${safe(e.category)}</td><td class="finance-amount">${money.format(e.amount)}</td><td>${expenseActions(e)}</td></tr>`).join('')||'<tr><td colspan="5">Нет расходов за период</td></tr>'}</tbody></table></div></section>`;
    }
    if(earnings&&desktop())return summary+header.replace('<label class="finance-period">','<input type="search" data-employee-query aria-label="Поиск сотрудника" placeholder="Имя сотрудника"><label class="finance-period">')+earningsJournal(rows,data.employees,kind,expanded);
    if(earnings)return summary+header+earningsJournal(rows,data.employees,kind,expanded);
    const ledger=header+(rows.length?`<ul class="finance-journal finance-expenses" aria-label="${payout?'Выплаты сотрудникам':'Расходы лаборатории'}">
      ${rows.map(entry=>`<li>
        <time datetime="${safe(entry.date)}">${dateLabel(entry.date)}</time>
        <div class="finance-entry"><strong>${safe(payout?entry.employeeName:entry.note||entry.category)}</strong>
          ${payout?`<span>${safe(entry.note)} · за ${dateLabel(entry.workDate)}</span>`:entry.note?`<span>${safe(entry.category)}</span>`:''}
          ${!payout&&entry.quantity>1?`<span>${safe(entry.quantity)} шт. × ${money.format(entry.unitPrice)}</span>`:''}
          ${payout?'':`<span>${entry.autoDelivery?'Начислено автоматически':safe(expenseAuthor(entry.createdBy))}</span>`}
        </div><span class="finance-amount">${money.format(entry.amount)}</span>
        ${payout?`<div class="tech-client-actions finance-entry-actions"><button type="button" data-edit-payout="${safe(entry.id)}" aria-label="Изменить выплату: ${safe(entry.employeeName)}" ${pending||tabs.payout.draft?'disabled':''}>Изменить</button><button type="button" class="danger" data-delete-payout="${safe(entry.id)}" aria-label="Удалить выплату: ${safe(entry.employeeName)}" ${pending||tabs.payout.draft?'disabled':''}>Удалить</button></div>`:expenseActions(entry)}
      </li>`).join('')}
    </ul>`:`<p class="finance-empty">За выбранный период ${payout?'выплат':'расходов'} пока нет.</p>`);
    return summary+(payout||tabs.expense.draft?ledger:`<div class="chief-ledger">${ledger}</div>`);
  }

  function expenseActions(entry){
    if(entry.autoDelivery)return '';
    const label=safe(entry.note||entry.category);
    const disabled=pending||tabs.expense.draft?' disabled':'';
    return `<div class="tech-client-actions finance-entry-actions">
      <button type="button" data-expense-action="edit" data-expense-id="${safe(entry.id)}" aria-label="Изменить расход: ${label}"${disabled}>Изменить</button>
      <button type="button" class="danger" data-expense-action="delete" data-expense-id="${safe(entry.id)}" aria-label="Удалить расход: ${label}"${disabled}>Удалить</button>
    </div>`;
  }

  function content(title){
    if(desktop())title=({pnl:'Прибыли и убытки',cash:'Движение денежных средств',settings:'Настройки финансов'})[reportView||kind]||title;
    return `<div class="payroll-heading"><h1>${safe(title)}</h1>
      <div class="finance-heading-actions">
        ${reportView==='journal'||cashLog?`<button type="button" class="btn outline" data-finance-action="cash-log">${cashLog?'К операциям':'Выдача зарплаты'}</button>`:''}
        <button type="button" class="btn outline" data-finance-action="reload">Обновить</button>
        <button type="button" class="btn primary" data-finance-action="add" hidden></button>
      </div>
    </div>
    <section class="tech-panel payroll-panel finance-panel" aria-label="${kind==='settings'?'Настройки финансов':'Финансовые записи'}">
      <div data-finance-body>${body()}</div>
    </section><dialog class="tech-dialog finance-delete-dialog" data-finance-delete aria-labelledby="finance-delete-title" aria-describedby="finance-delete-summary"></dialog>`;
  }

  function telegramSettings(){
    syncSession();
    return `<details class="tech-panel sent-mail-settings finance-telegram" data-finance-telegram${telegram.open?' open':''}>
      <summary><span class="sent-mail-summary-copy"><strong>Расходы в Telegram</strong><small>Подключение отдельного бота</small></span>
      <span data-finance-telegram-status>${telegram.status?.connected?'Подключено':''}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
      </summary><div class="sent-mail-settings-body" data-finance-telegram-body>${telegramBody()}</div>
    </details>`;
  }

  function telegramBody(){
    const {status,busy,error}=telegram;
    const feedback=`<p class="finance-feedback finance-error" role="alert">${safe(error)}</p>`;
    if(busy)return '<p role="status">Проверяем подключение…</p>';
    if(!status)return error?feedback+'<div><button class="btn outline" type="button" data-finance-telegram-action="reload">Повторить</button></div>':'<p role="status">Загружаем настройки…</p>';
    const configure=`<form class="tech-client-form finance-telegram-form" data-finance-telegram-form="configure">
      <label>Токен нового бота<input type="password" name="token" autocomplete="off" maxlength="128" required></label>
      <div class="tech-client-form-actions"><button class="btn primary" type="submit">Подключить бота</button></div></form>`;
    if(!status.available)return `<p>Создайте отдельного бота через <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">BotFather</a> и введите его токен.</p>${configure}${feedback}`;
    if(status.connected)return `<p>Бот подключён к этому кабинету. Откройте его и выберите «Добавить расход».</p>
      ${status.health?`<p role="status">${safe(status.health)}</p>`:''}
      <div class="finance-telegram-actions"><a class="btn primary" href="${safe(status.url)}" rel="noreferrer" target="_blank">Открыть Telegram</a>
      <button class="btn outline" type="button" data-finance-telegram-action="disconnect">Отключить мой Telegram</button></div>${feedback}`;
    if(status.link)return `<p>Откройте бота, нажмите «Запустить» и введите код из его сообщения. Ссылка действует 10 минут.</p>
      <div><a class="btn outline" href="${safe(status.link)}" rel="noreferrer" target="_blank">Открыть Telegram</a></div>
      <form class="tech-client-form finance-telegram-form" data-finance-telegram-form="confirm">
        <label>Код из Telegram<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
        <div class="tech-client-form-actions"><button class="btn primary" type="submit">Подтвердить</button></div>
      </form><div><button class="btn outline" type="button" data-finance-telegram-action="start">Создать новую ссылку</button></div>${feedback}`;
    return `<p>Бот <strong>${safe(status.url.split('/').at(-1))}</strong> настроен. Привяжите свой аккаунт Telegram, чтобы открыть расходы в личном чате.</p>
      ${status.health?`<p role="status">${safe(status.health)}</p>`:''}
      <div><button class="btn primary" type="button" data-finance-telegram-action="start">Создать ссылку для входа</button></div>
      <details><summary>Заменить токен бота</summary>${configure}</details>${feedback}`;
  }

  async function updateTelegram(body){
    if(telegram.busy)return;
    const current=telegram,session=token;
    const paint=()=>{
      const section=isProfileActive()&&root().querySelector('[data-finance-telegram]');
      if(!section)return;
      section.querySelector('[data-finance-telegram-body]').innerHTML=telegramBody();
      section.querySelector('[data-finance-telegram-status]').textContent=current.status?.connected?'Подключено':'';
    };
    current.busy=true;
    current.error='';
    paint();
    try{
      const response=await fetch(endpoint+'/telegram',{
        method:body?'POST':'GET',cache:'no-store',
        headers:{'X-Portal-Token':session,'Content-Type':'application/json'},
        body:body?JSON.stringify(body):undefined
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Не удалось подключить Telegram.');
      current.status=result;
    }catch(error){
      current.error=error.message==='Failed to fetch'?'Нет связи с сайтом. Повторите попытку.':error.message;
    }finally{
      current.busy=false;
      if(session===portalToken()&&current===telegram)paint();
    }
  }

  function employeeTabs(){
    if(!earningKinds.includes(kind)&&!(desktop()&&kind==='payout'&&!cashLog))return '';
    return '<div class="payroll-section-tabs" role="group" aria-label="Операции с зарплатой">'+
      [['all','Все'],['auto','Автоначисления'],['bonus','Ручные начисления'],...(desktop()?[['payout','Выплаты']]:[])].map(([key,label])=>
        `<button type="button" data-finance-kind="${key}" aria-pressed="${key===kind}" class="${key===kind?'active':''}" ${pending?'disabled':''}>${label}</button>`
      ).join('')+'</div>';
  }

  function body(){
    if(reportView)return `<div data-chief-accounting>${accounting.markup()}</div>`;
    const {draft,error,notice}=tabs[kind];
    return `${employeeTabs()}<p class="finance-feedback" role="status">${safe(notice||(!data&&!loadError?(kind==='settings'?'Загружаем категории…':'Загружаем журнал…'):''))}</p>
      <p class="finance-feedback finance-error" role="alert">${safe(error||loadError||'')}</p>
      ${data?(kind==='settings'?categoryManager():`${draft?editor():''}${journal()}`):''}`;
  }

  function updateControls(surface){
    surface.querySelector('[data-finance-action="reload"]').disabled=Boolean(pending)&&!reportView;
    const cashButton=surface.querySelector('[data-finance-action="cash-log"]');
    if(cashButton){
      cashButton.textContent=cashLog?'К операциям':'Выдача зарплаты';
      cashButton.disabled=Boolean(pending);
    }
    const add=surface.querySelector('[data-finance-action="add"]');
    add.hidden=Boolean(reportView)||kind==='auto'||kind==='settings'||!data||Boolean(tabs[kind].draft);
    add.disabled=Boolean(pending);
    add.textContent=earningKinds.includes(kind)?'Добавить начисление':kind==='payout'?'Записать выдачу':kind==='expense'?'Добавить расход':'';
  }

  function render(focus){
    const surface=isActive()&&root().querySelector('[data-chief-finance]');
    if(!surface)return;
    closeCalendar();
    updateControls(surface);
    surface.querySelector('[data-finance-body]').innerHTML=body();
    if(focus)queueMicrotask(()=>surface.querySelector(focus)?.focus({preventScroll:true}));
  }

  async function load(force=false,{background=false}={}){
    syncSession();
    if(!isActive())return;
    if(reportView){
      const surface=root().querySelector('[data-chief-finance]');
      if(surface)updateControls(surface);
      const refresh=force||refreshAccounting;
      refreshAccounting=false;
      return accounting.load(refresh);
    }
    if(pending||(!force&&(data||loadError))){
      const surface=root().querySelector('[data-chief-finance]');
      if(surface)updateControls(surface);
      return;
    }
    const session=token;
    pending='load';
    loadError=null;
    if(!background)render();
    try{
      const next=await request(session);
      if(session!==portalToken())return;
      data=next;
    }catch(failure){
      if(session===portalToken())loadError=failure.status?failure.message:'Не удалось загрузить журнал. Нажмите «Обновить».';
    }finally{
      if(session===portalToken()){pending=null;if(!reportView&&(!background||(!tabs[kind].draft&&!hasCabinetEditor(root()))))render();}
    }
  }

  async function save(form){
    const savedKind=kind;
    const tab=tabs[savedKind];
    if(pending||!data||!tab.draft)return;
    const values=Object.fromEntries(new FormData(form));
    const amount=Number(values.amount.trim().replace(',','.'));
    if(!/^\d+(?:[.,]\d{1,2})?$/.test(values.amount.trim())||amount<=0||amount>1e9){
      tab.error='Укажите сумму от 0,01 до 1 000 000 000 ₽ с точностью до копеек.';
      render('[name="amount"]');
      return;
    }
    const fields={...values,type:savedKind,amount,note:values.note.trim()};
    if(savedKind==='expense'){
      fields.quantity=Number(values.quantity);
      fields.unitPrice=amount;
      fields.amount=Math.round(amount*100)*fields.quantity/100;
      if(!Number.isSafeInteger(fields.quantity)||fields.quantity<1||fields.amount>1e9){
        tab.error='Укажите целое количество от 1. Итог не должен превышать 1 млрд ₽.';
        render('[name="quantity"]');return;
      }
    }
    if(savedKind==='payout'&&fields.workDate>fields.date){
      tab.error='Дата работы должна быть не позднее даты выплаты.';
      render('[data-finance-date="workDate"] .date-picker-trigger');
      return;
    }
    const signature=JSON.stringify(fields);
    const editedId=tab.draft.id;
    if(editedId){
      fields.type='edit-'+savedKind;
      fields.id=editedId;
      fields.expectedUpdatedAt=tab.draft.expectedUpdatedAt;
    }else{
      if(tab.submitted?.signature!==signature)tab.submitted={signature,id:crypto.randomUUID()};
      fields.entryId=tab.submitted.id;
    }
    const success=editedId?'Изменения сохранены.':savedKind==='bonus'?'Начисление добавлено к зарплате.':savedKind==='payout'?'Выплата записана.':'Расход сохранён.';
    await persist(fields,{
      success,
      onSaved:()=>{
        if(tab.month!=='')tab.month=fields.date.slice(0,7);
        tab.draft=tab.submitted=null;
      },
      savedFocus:editedId?(savedKind==='payout'?`[data-edit-payout="${CSS.escape(editedId)}"]`:expenseButton('edit',editedId)):'[data-finance-action="add"]',
      failedFocus:'[data-finance-form] button[type="submit"]'
    });
  }

  async function persist(fields,{success,onSaved,savedFocus,failedFocus,progress=null}){
    const session=token,savedKind=kind,tab=tabs[savedKind];
    pending=savedKind;
    tab.notice=progress;
    tab.error=loadError=null;
    render();
    let accepted=false;
    try{
      await request(session,{...fields,version:data.version});
      if(session!==portalToken())return;
      accepted=true;
      tab.notice=success;
      onSaved();
      const refreshed=await request(session);
      if(session===portalToken())data=refreshed;
    }catch(failure){
      if(session!==portalToken())return;
      if(accepted)loadError='Не удалось обновить журнал. Нажмите «Обновить».';
      else {
        tab.notice=null;
        tab.error=failure.status?failure.message:'Не удалось обновить запись. Проверьте подключение и повторите.';
      }
      if([404,409].includes(failure.status)&&!accepted){
        try{
          const fresh=await request(session);
          if(session!==portalToken())return;
          data=fresh;
          const current=fields.id&&(savedKind==='payout'?data.payouts:data.expenses).find(expense=>expense.id===fields.id);
          if(fields.id&&!current)tab.error=savedKind==='payout'?'Выплата уже удалена. Журнал обновлён.':'Расход уже удалён. Журнал обновлён.';
          else if(current&&expenseStamp(current)!==fields.expectedUpdatedAt){
            tab.error=savedKind==='payout'?'Выплата уже изменилась. Откройте запись заново.':fields.type==='edit-expense'
              ?'Расход уже изменился. Закройте форму и откройте запись заново.'
              :'Расход уже изменился. Проверьте актуальную запись и повторите удаление.';
          }else if(failure.status===409&&!['delete-payout','edit-payout'].includes(fields.type)){
            tab.error='Журнал обновился. Проверьте данные и повторите действие.';
          }
        }catch{/* Keep the draft and the original error. */}
      }
    }finally{
      if(session===portalToken()){
        pending=null;
        if(!reportView)render(kind===savedKind?(accepted?savedFocus:failedFocus):null);
      }
    }
  }

  function editExpense(expense){
    const tab=tabs[kind];
    tab.draft={
      id:expense.id,expectedUpdatedAt:expenseStamp(expense),date:expense.date,employeeId:expense.employeeId,workDate:expense.workDate,
      quantity:expense.quantity??1,amount:String(expense.unitPrice??expense.amount).replace('.',','),note:expense.note||'',category:expense.category
    };
    tab.submitted=tab.error=tab.notice=null;
    render('.finance-editor .down-select-trigger');
    root().querySelector('.finance-editor')?.scrollIntoView({block:'nearest'});
  }

  function confirmDelete(expense){
    const deleteKind=kind,payout=kind==='payout';
    const collection=payout?'payouts':'expenses';
    const dialog=root().querySelector('[data-finance-delete]');
    dialog.innerHTML=`<h2 id="finance-delete-title">${payout?'Удалить выплату?':'Удалить расход?'}</h2>
      <p id="finance-delete-summary"><strong>${safe(payout?expense.employeeName:expense.note||expense.category)}</strong><br>
      ${dateLabel(expense.date)} · ${money.format(expense.amount)}</p>
      <form method="dialog" class="finance-delete-actions">
        <button class="btn outline" value="cancel" autofocus>Отмена</button>
        <button class="btn danger" value="delete">Удалить</button>
      </form>`;
    dialog.returnValue='';
    dialog.addEventListener('close',()=>{
      if(dialog.returnValue!=='delete'||!isActive()||kind!==deleteKind||pending)return;
      void persist({type:payout?'delete-payout':'delete-expense',id:expense.id,expectedUpdatedAt:expenseStamp(expense)},{
        success:payout?'Выплата удалена.':'Расход удалён.',progress:payout?'Удаляем выплату…':'Удаляем расход…',
        onSaved:()=>{data[collection]=data[collection].filter(entry=>entry.id!==expense.id);},
        savedFocus:'[data-finance-action="add"]',failedFocus:payout?`[data-delete-payout="${CSS.escape(expense.id)}"]`:expenseButton('delete',expense.id)
      });
    },{once:true});
    dialog.showModal();
  }

  document.addEventListener('click',event=>{
    const integration=event.target.closest?.('[data-finance-telegram-action]');
    if(isProfileActive()&&integration){
      const action=integration.dataset.financeTelegramAction;
      void updateTelegram(action==='reload'?null:{action});
      return;
    }
    const control=event.target.closest?.('[data-chief-finance] button');
    dismissCalendarOutside(event.target);
    if(!isActive()||!control)return;
    if(control.matches('[data-expense-increment],[data-expense-decrement]')&&!pending){
      const input=control.form.elements.quantity;
      if(control.hasAttribute('data-expense-decrement'))input.stepDown();
      else input.stepUp();
      input.dispatchEvent(new Event('input',{bubbles:true}));
      return;
    }
    if(control.dataset.financeCalendar&&(!pending||reportView)){
      activateCalendar(control);
      return;
    }
    if(control.dataset.financeAction==='reload'){void load(true);return;}
    if(pending)return;
    if(control.dataset.financeAction==='cash-log'){
      cashLog=!cashLog;
      kind='payout';
      reportView=cashLog?null:'journal';
      render('[data-finance-action="cash-log"]');
      void load(true);
      return;
    }
    if(control.dataset.financeKind){
      const period=tabs[kind].month;
      tabs[control.dataset.financeKind].month=period;
      kind=control.dataset.financeKind;
      render('[data-finance-kind="'+kind+'"]');
      return;
    }
    if(kind==='all'&&control.dataset.financeAction==='add'){
      tabs.bonus.month=tabs.all.month;
      kind='bonus';
      if(tabs.bonus.draft){render('.finance-editor .down-select-trigger');return;}
    }
    const tab=tabs[kind];
    if(kind==='settings'&&control.dataset.categoryAction){
      const action=control.dataset.categoryAction;
      if(action==='ask-delete'){categoryEditor.deleting=control.dataset.category;render('[data-category-action="cancel-delete"]');}
      else if(action==='cancel-delete'){categoryEditor.deleting='';render('[data-category-name]');}
      else if(action==='add')void changeCategory('add',categoryEditor.name);
      else if(action==='delete')void changeCategory('delete',control.dataset.category);
      return;
    }
    if(kind==='payout'&&control.dataset.editPayout&&!tab.draft){
      const entry=data.payouts.find(item=>item.id===control.dataset.editPayout);
      if(entry)editExpense(entry);
      return;
    }
    if(kind==='payout'&&control.dataset.deletePayout&&!tab.draft){
      const entry=data.payouts.find(item=>item.id===control.dataset.deletePayout);
      if(entry)confirmDelete(entry);
      return;
    }
    if(kind==='expense'&&control.dataset.expenseAction&&!tab.draft){
      const expense=data.expenses.find(entry=>entry.id===control.dataset.expenseId);
      if(!expense)return;
      if(control.dataset.expenseAction==='edit')editExpense(expense);
      else confirmDelete(expense);
      return;
    }
    if(control.dataset.financeAction==='add'&&kind!=='auto'){
      tab.draft={date:data.today,workDate:data.today,note:'',amount:''};
      tab.error=tab.notice=null;
      render('.finance-editor .down-select-trigger');
    }
    if(control.dataset.financeAction==='cancel'){
      const id=tab.draft?.id;
      tab.draft=tab.submitted=tab.error=null;
      render(id?(kind==='payout'?`[data-edit-payout="${CSS.escape(id)}"]`:expenseButton('edit',id)):'[data-finance-action="add"]');
    }
  });

  function updateDraft(event){
    if(event.target.matches?.('[data-employee-query]')&&isActive()){
      const q=event.target.value.trim().toLowerCase();
      for(const row of root().querySelectorAll('[data-earning-person]'))row.hidden=!row.querySelector('.earnings-person').textContent.toLowerCase().includes(q);
    }
    if(event.target.matches?.('[data-expense-group]')&&isActive()){
      for(const row of root().querySelectorAll('[data-expense-row]'))row.hidden=!!event.target.value&&row.dataset.expenseRow!==event.target.value;
    }
    const field=event.target;
    if(isActive()&&field.matches?.('[data-delivery-rates] input')){
      tabs.expense.rates=Object.fromEntries(new FormData(field.form));
      return;
    }
    if(isActive()&&field.matches?.('[data-category-name]')){categoryEditor.name=field.value;return;}
    const {draft}=tabs[kind];
    if(!isActive()||!draft||!field.closest?.('[data-finance-form]')||!field.name)return;
    if(field.name==='date'||field.name==='workDate'){
      if(field.name==='date'&&kind==='payout'&&draft.workDate===draft.date){
        const workDate=field.form.elements.workDate;
        setFinanceDate(workDate,workDate.closest('[data-finance-date]').querySelector('.date-picker-trigger'),field.value);
      }
      if(field.name==='date'&&kind==='payout')field.form.elements.workDate.closest('[data-finance-date]').dataset.dateMax=field.value;
    }
    draft[field.name]=field.value;
    if(field.name==='quantity')field.form.querySelector('[data-expense-decrement]').disabled=!(field.valueAsNumber>1);
    const total=field.form?.querySelector('[data-expense-total]');
    if(total)total.textContent=expenseTotalLabel(draft);
  }
  document.addEventListener('input',updateDraft);
  document.addEventListener('change',event=>{
    updateDraft(event);
    if(isActive()&&event.target.matches('[data-finance-month]')){
      tabs[kind].month=event.target.value;
      render('.finance-period .down-select-trigger');
    }
  });
  document.addEventListener('submit',event=>{
    if(isActive()&&['expense','settings'].includes(kind)&&event.target.matches('[data-delivery-rates]')){
      event.preventDefault();
      if(pending)return;
      const values=new FormData(event.target);
      const lab=Number(values.get('lab').replace(',','.')),door=Number(values.get('door').replace(',','.'));
      void persist({type:'delivery-rates',lab,door},{
        success:'Ставки доставки сохранены.',savedFocus:'.finance-delivery summary',failedFocus:'[data-delivery-rates] input',
        onSaved:()=>{tabs.expense.rates=null;tabs.expense.ratesOpen=false;data.deliveryRates={lab,door};}
      });
      return;
    }
    if(isProfileActive()&&event.target.matches('[data-finance-telegram-form]')){
      event.preventDefault();
      const values=Object.fromEntries(new FormData(event.target));
      void updateTelegram({action:event.target.dataset.financeTelegramForm,...values});
      return;
    }
    if(!isActive()||!event.target.matches('[data-finance-form]'))return;
    event.preventDefault();
    void save(event.target);
  });
  document.addEventListener('keydown',event=>{
    if(isActive()&&event.key==='Enter'&&event.target.matches?.('[data-category-name]')){event.preventDefault();void changeCategory('add',categoryEditor.name);return;}
    handleCalendarKey(event);
  });
  document.addEventListener('focusin',event=>dismissCalendarOutside(event.target));
  document.addEventListener('toggle',event=>{
    if(event.target.matches?.('.finance-delivery')&&event.target.isConnected&&root()?.contains(event.target)){
      tabs.expense.ratesOpen=event.target.open;
      return;
    }
    const person=event.target.dataset?.earningPerson;
    if(person&&event.target.isConnected&&root()?.contains(event.target)){
      if(event.target.open)expanded.add(person);
      else expanded.delete(person);
      return;
    }
    if(!isProfileActive()||!event.target.isConnected||!event.target.hasAttribute?.('data-finance-telegram'))return;
    telegram.open=event.target.open;
    if(telegram.open&&!telegram.status)void updateTelegram();
  },true);
  window.addEventListener('focus',()=>{
    if(isActive()&&!reportView&&!tabs[kind].draft&&!hasCabinetEditor(root()))void load(true,{background:true});
  });

  return {load,telegramMarkup:telegramSettings,openPayment(id){
    syncSession();
    cashLog=false;
    accounting.show('journal');
    accounting.preparePayment(id);
  },markup:({view,title})=>{
    syncSession();
    closeCalendar();
    if(view!=='journal')cashLog=false;
    const next=Object.hasOwn(tabs,view)||cashLog?null:view;
    if(next){
      if(!reportView)refreshAccounting=true;
      accounting.show(next);
    }else if(cashLog)kind='payout';
    else if(view==='auto'){
      if(!earningKinds.includes(kind)&&!(desktop()&&kind==='payout'&&currentView==='auto'))kind='all';
    }else kind=view;
    currentView=view;reportView=next;
    return `<div class="chief-finance" data-chief-finance>${content(title)}</div>`;
  }};
}
