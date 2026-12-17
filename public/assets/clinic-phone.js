import {laboratoryDate} from '../../order-list-utils.js?v=order-id-4';
import {clinicStatusPhase} from '../../production-stages.js?v=clinic-status-3';

const shortMonths=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
const week=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const dayString=date=>[date.getDate(),date.getMonth()+1,date.getFullYear()].map(x=>String(x).padStart(2,'0')).join('.');
const fromDay=day=>new Date(...day.split('.').reverse().map((x,i)=>i===1?Number(x)-1:Number(x)));
const today=()=>laboratoryDate().split('-').reverse().join('.');
const monthName=date=>date.toLocaleDateString('ru-RU',{month:'long',...(date.getFullYear()!==fromDay(today()).getFullYear()?{year:'numeric'}:{})});
const numberOfOrders=n=>n+' '+({one:'заказ',few:'заказа'}[new Intl.PluralRules('ru').select(n)]||'заказов');
function shortDate(date,year){
  const [d,m,y]=date.split('.');
  return /^\d{2}\.\d{2}\.\d{4}$/.test(date)&&shortMonths[m-1]?d+' '+shortMonths[m-1]+(year!==y?' '+y:''):date||'—';
}
export function createClinicPhone({state,escapeHtml:e,icon,clinicRecord,currentOrders,filteredOrders,displayOrderId,displayClientStatus,clinicMatchesQuickStatus,clinicOrderWorkLabel,clinicReceiptReminder,recentMessagesMarkup,shell,controls,orderDateLabel}){
  const screen=matchMedia('(max-width:900px), (pointer:coarse) and (hover:none) and (orientation:landscape) and (max-height:560px)');
  let selected='',month;
  const cta=(label,action)=>`<button type="button" class="cp-link" ${action}>${label}${icon('chevron',16)}</button>`;
  function dayCell(date,dates,focus,mini=false,now=today()){
    const value=dayString(date),has=dates.has(value);
    return `<button type="button" data-phone-date="${value}" aria-pressed="${value===focus}" ${value===now?'aria-current="date"':''} aria-label="${value}${has?', есть заказы':''}">${mini?'<small>'+week[(date.getDay()+6)%7]+'</small>':''}${date.getDate()}<i class="${has?'cp-mark':''}"></i></button>`;
  }
  function datesFor(list){
    return new Set(list.filter(o=>clinicStatusPhase(o.status)!=='Отменён').map(o=>o.date));
  }
  function calendar(offset=0){
    const date=offset?month:fromDay(selected||today());
    month=new Date(date.getFullYear(),date.getMonth()+offset,1);
    const n=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
    const dates=datesFor(currentOrders()),now=today(),focus=selected||now;
    const name=month.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
    return `<div class="cp-calendar">
      <div class="cp-line"><button type="button" data-phone-month="-1" aria-label="Предыдущий месяц">${icon('back')}</button><b>${name}</b><button type="button" data-phone-month="1" aria-label="Следующий месяц">${icon('chevron')}</button></div>
      <div class="cp-week">${week.map(w=>'<small>'+w+'</small>').join('')}${'<span></span>'.repeat((month.getDay()+6)%7)}${Array.from({length:n},(_,i)=>dayCell(new Date(month.getFullYear(),month.getMonth(),i+1),dates,focus,false,now)).join('')}</div>
      <button type="button" class="cp-today" data-phone-date="${today()}">Сегодня</button></div>`;
  }
  function home(){
    const list=currentOrders(),now=today(),name=clinicRecord()?.name||'Моя клиника';
    const date=fromDay(selected||now);
    const dates=datesFor(list);
    const due=list.filter(o=>o.date===(selected||now)&&clinicStatusPhase(o.status)!=='Отменён');
    const lead=due[0],delivery=lead&&clinicStatusPhase(lead.status)==='В пути к вам';
    const when=dayString(date)===now?' сегодня':' · '+date.toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
    const link=due.length>1?`data-action="calendar-show-all" data-value="${dayString(date)}"`:lead?`data-order="${e(lead.id)}"`:'data-mobile-ui="calendar"';
    const stats=[['orders','Активные заказы','Активные заказы'],['clinicLayers','В работе','В работе'],['cube','Согласование CAD','На согласовании'],['clinicReceived','После приёмки','После приемки']];
    const count=key=>list.filter(o=>clinicMatchesQuickStatus(o,key)).length;
    const first=date.getDate()-(date.getDay()+6)%7;
    if(selected===now)selected='';
    const days=week.map((_,i)=>dayCell(new Date(date.getFullYear(),date.getMonth(),first+i),dates,selected||now,true,now)).join('');
    shell(`<div class="cp-home">
      <div class="cp-line"><h1 title="${e(name)}">${e(name)}</h1><button type="button" data-mobile-ui="calendar" aria-haspopup="dialog">${monthName(date)}${icon('chevron-down',16)}</button></div>
      <div class="cp-week">${days}</div>
      ${selected?`<button type="button" class="cp-return-today" data-phone-date="${now}">${icon('calendar',16)} Вернуться к сегодняшнему дню</button>`:''}
      ${clinicReceiptReminder(list.filter(o=>o.receiptOverdue))}
      <button class="cp-agenda" type="button" aria-live="polite" ${link}>
        <span>${due.length===1&&delivery?'Доставка':'Срок сдачи'}${when}</span>
        <strong>${due.length>1?numberOfOrders(due.length):lead?e(lead.patient||'Заказ'):'На этот день нет заказов'}</strong>
        ${due.length===1?'<small>'+e(displayOrderId(lead.id))+'</small>':''}
        <b>${due.length>1?'Все заказы':lead?'Открыть заказ':'Выбрать дату'} ${icon('arrowRight',17)}</b>
        <img src="/assets/artem-receipt-1.webp" alt="">
      </button>
      <div class="cp-line"><h2>Мои заказы</h2>${cta('Все','data-action="clinic-summary" data-value="Все"')}</div>
      <div class="cp-stats">${stats.map(([ico,label,key])=>`<button type="button" data-action="clinic-summary" data-value="${key}">${icon(ico,20)}${label}<b>${count(key)}</b>${icon('chevron',16)}</button>`).join('')}</div>
      <div class="cp-line"><h2>Сообщения</h2>${cta('','data-page="messages" aria-label="К сообщениям"')}</div>
      <div id="recent-messages">${recentMessagesMarkup()}</div>
      <button class="cp-create" type="button" data-page="new">${icon('plus',18)}Создать заказ</button>
    </div>`);
  }
  function cards(list){
    const now=today(),year=now.slice(-4);
    return list.map(o=>{
      const timestamp=new Date(o.createdAt);
      const created=o.createdAt&&Number.isFinite(+timestamp)?laboratoryDate(timestamp).split('-').reverse().join('.'):'';
      const due=orderDateLabel(o.date)||'—';
      return `<button type="button" class="cp-order" data-order="${e(o.id)}">
        <span class="cp-line"><span class="cp-id">${e(displayOrderId(o.id))}${icon('chevron',13)}</span>
        <span class="cp-status${o.needsDoctor?' cp-action':''}">${o.receiptOverdue?'Ожидает приёмки':e(displayClientStatus(o.status))}</span></span>
        <strong>${e(o.patient||'Пациент не указан')}</strong><span class="cp-job">${e(clinicOrderWorkLabel(o))}</span>
        <span class="cp-line cp-bottom"><span class="cp-date" aria-label="Создан ${e(created||'—')}. Срок ${e(due)}">${icon('calendar',16)}<span title="Создан ${created}">${shortDate(created,year)}</span>${icon('arrowRight',14)}<b title="Срок ${e(due)}">${due===now?'Сегодня, ':''}${e(shortDate(due,year))}</b></span><b>${e(o.sum)}</b></span>
      </button>`;
    }).join('')||(currentOrders().length
      ? '<div class="cp-empty" role="status"><strong>Заказы не найдены</strong><button type="button" data-action="clinic-summary" data-value="Все">Сбросить поиск и фильтры</button></div>'
      : '<div class="cp-empty" role="status"><strong>Заказов пока нет</strong><button type="button" data-page="new">Создать первый заказ</button></div>');
  }
  function ordersPage(){
    const list=filteredOrders();
    shell(`<div class="cp-orders">
      <div class="cp-line"><h1>Мои заказы</h1><button type="button" data-clinic-download-price aria-label="Скачать прайс-лист">${icon('download',17)}Прайс-лист</button></div>
      <label class="cp-search">${icon('search',20)}<input id="order-search" type="search" value="${e(state.query)}" placeholder="Пациент, номер или работа" aria-label="Поиск по пациенту, номеру или типу работы"></label>
      ${controls()}
      ${state.dueDateFilter?`<button type="button" data-action="clear-date-filter" aria-label="Сбросить фильтр по дате">Срок сдачи · ${e(state.dueDateFilter)} ${icon('x')}</button>`:''}
      ${state.filter==='Ждут приёмки'?'<button type="button" data-action="filter" data-value="В пути к вам">Ждут приёмки '+icon('x')+'</button>':''}
      <div class="cp-list">${cards(list)}</div>
    </div>`);
  }
  return {screen,home,ordersPage,calendar,selectDay(day){selected=day;home()},
    search(){
      const list=filteredOrders();
      document.querySelector('.cp-list').innerHTML=cards(list);
      document.querySelector('.cp-orders .clinic-mobile-order-controls').outerHTML=controls();
    }
  };
}
