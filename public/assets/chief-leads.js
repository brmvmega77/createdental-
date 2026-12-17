import {mountVisitMap} from './chief-visit-map.js?v=open-houses-1';
import {createCabinetDatePicker,dateField} from './chief-finance.js?v=shared-calendar-1';

const statuses={unprocessed:'Неразобранное',open:'В работе',won:'Сделка закрыта',excluded:'Нецелевые лиды'};
const channels={email:'Письмо',call:'Звонок',message:'Сообщение',meeting:'Встреча',other:'Другое'};
const fields=[
  ['name','ФИО врача',180,'text',true],['clinic','Клиника',200,'text',true],
  ['address','Адрес',300,'text'],['phone','Телефон',100,'tel'],
  ['website','Сайт',2000,'url'],['map','Ссылка на карту',2000,'url']
];
const drawings={
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  map:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
  edit:'<path d="m14 5 5 5M4 20l1-6L16 3l5 5-11 11z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  back:'<path d="m12 5-7 7 7 7m-7-7h14"/>',next:'<path d="m9 6 6 6-6 6"/>',prev:'<path d="m15 6-6 6 6 6"/>'
};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawings[name]}</svg>`;
const endpoint='/api/chief/leads';
const pageSize=24;
const dateLabel=date=>new Date(date+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
const tagKey=tag=>tag.toLocaleLowerCase('ru');
const sortName=(first,second)=>first.name.localeCompare(second.name,'ru')||first.clinic.localeCompare(second.clinic,'ru');

export function createChiefLeadsUI({portalToken,safe,navigate,leadPath,mobileLayout}){
  let root,requestedId='',rows=null,token='',query='',filter='all',page=0,loading=false,error='';
  let tagPanelOpen=false,mapView=false,mapTimer;
  const selectedTags=new Map();
  const {activateCalendar,closeCalendar,dismissCalendarOutside,handleCalendarKey}=createCabinetDatePicker({root:()=>root.closest('#app')||root});
  document.addEventListener('click',event=>{
    dismissCalendarOutside(event.target);
    if(tagPanelOpen&&!event.target.closest?.('[data-lead-tag-controls]'))setTagPanel(false);
  },true);
  document.addEventListener('focusin',event=>dismissCalendarOutside(event.target));
  const statusLabel=lead=>`<span class="chief-lead-status" data-status="${lead.status}">${statuses[lead.status]}</span>`;
  const contactAction=(href,label,external=false)=>`<a class="parent-resource-action chief-lead-contact-action" href="${safe(href)}"${external?' target="_blank" rel="noopener noreferrer"':''}><span>${safe(label)}</span>${icon('next')}</a>`;
  const external=(url,label)=>url?contactAction(url,label,true):'—';
  const mapLink=(url,detail=false)=>{
    const direct=url?.includes('/org/')||url?.includes('openstreetmap.org/');
    return external(url,direct?(detail?'Открыть карточку':'Карты'):(detail?'Найти на Картах':'Поиск'));
  };
  const phone=value=>{
    const parts=value?.split(/\s*(?:;|\n|\/(?=\s*\+\d))\s*/).filter(Boolean)||[];
    return parts.length?`<div class="chief-lead-phone">${parts.map(part=>{
      const number=part.replace(/[^\d+]/g,'');
      return number.length>=5?contactAction('tel:'+number,part):`<span>${safe(part)}</span>`;
    }).join('')}</div>`:'—';
  };
  const action=(name,id,label,pressed)=>`<button type="button" class="chief-lead-icon" data-lead-action="${name}" data-lead-id="${safe(id)}" aria-label="${label}" title="${label}" ${pressed===undefined?'':`aria-pressed="${pressed}"`}>${icon(name)}</button>`;
  function actions(lead){
    return `<div class="chief-lead-actions">
      ${lead.status==='unprocessed'?`<button type="button" class="chief-lead-start" data-lead-action="start" data-lead-id="${safe(lead.id)}">Взять в работу</button>`:''}
      ${action('check',lead.id,lead.status==='won'?'Вернуть в работу':'Отметить сделку закрытой',lead.status==='won')}
      ${action('x',lead.id,lead.status==='excluded'?'Восстановить лид':'Отнести к нецелевым лидам',lead.status==='excluded')}
      ${action('edit',lead.id,'Редактировать лид')}
    </div>`;
  }
  async function request(path='',method='GET',body){
    const response=await fetch(endpoint+path,{method,cache:'no-store',headers:{'X-Portal-Token':portalToken(),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Object.assign(new Error(data.error||'Не удалось загрузить данные. Повторите попытку.'),{status:response.status});
    return data;
  }
  function leadTags(lead){
    return (lead.tags||[]).map(tag=>`<span class="chief-lead-tag">${safe(tag)}</span>`).join('');
  }
  function tagFilterMarkup(){
    const options=new Map(selectedTags);
    for(const lead of rows)for(const tag of lead.tags||[])if(!options.has(tagKey(tag)))options.set(tagKey(tag),tag);
    const labels=[...options.values()].sort((a,b)=>a.localeCompare(b,'ru'));
    return `<div class="chief-lead-tag-controls" data-lead-tag-controls>
      <button type="button" class="btn outline tech-filter-button${selectedTags.size?' active':''}" data-lead-tag-panel="toggle" aria-expanded="${tagPanelOpen}" aria-controls="chief-lead-tag-filter">Фильтр${selectedTags.size?' · '+selectedTags.size:''}</button>
      <div id="chief-lead-tag-filter" class="tech-order-filter-panel chief-lead-tag-panel"${tagPanelOpen?'':' hidden'}>
        <div role="group" aria-label="Теги"><strong>Теги</strong><div class="chief-lead-tag-options">${labels.length?labels.map(tag=>`<button type="button" class="chief-lead-tag-option" data-lead-tag-option="${safe(tag)}" aria-pressed="${selectedTags.has(tagKey(tag))}">${safe(tag)}</button>`).join(''):'<p>Тегов пока нет.</p>'}</div></div>
        <div class="tech-order-filter-actions"><button type="button" class="btn outline" data-lead-tag-panel="reset">Сбросить</button><button type="button" class="btn primary" data-lead-tag-panel="close">Готово</button></div>
      </div></div>`;
  }
  function setTagPanel(open,focus=false){
    tagPanelOpen=open;
    const panel=root?.querySelector('#chief-lead-tag-filter');
    const toggle=root?.querySelector('[data-lead-tag-panel="toggle"]');
    if(!panel||!toggle)return;
    panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(focus)toggle.focus();
  }
  function updateTagResults(){
    const toggle=root.querySelector('[data-lead-tag-panel="toggle"]');
    toggle.textContent=selectedTags.size?'Фильтр · '+selectedTags.size:'Фильтр';
    toggle.classList.toggle('active',selectedTags.size>0);
    for(const button of root.querySelectorAll('[data-lead-tag-option]')){
      button.setAttribute('aria-pressed',String(selectedTags.has(tagKey(button.dataset.leadTagOption))));
    }
    page=0;
    updateResults();
  }
  function filterRows(){
    const needle=query.trim().toLowerCase().replaceAll('ё','е');
    const digits=needle.replace(/\D/g,'');
    const wanted=[...selectedTags.keys()];
    return rows.filter(lead=>{
      if(filter!=='all'&&lead.status!==filter)return false;
      if(wanted.length&&!wanted.every(tag=>(lead.tags||[]).some(value=>tagKey(value)===tag)))return false;
      return !needle||[lead.name,lead.address,lead.clinic,lead.phone].join(' ').toLowerCase().replaceAll('ё','е').includes(needle)||
        (digits.length>=3&&/^[+\d()\s-]+$/.test(needle)&&lead.phone.replace(/\D/g,'').includes(digits));
    }).sort(sortName);
  }
  function paginationMarkup(totalPages,first,last,count){
    const current=page+1;
    const pages=[];
    if(totalPages<=7){
      for(let number=1;number<=totalPages;number++)pages.push(number);
    }else{
      const start=current<=4?2:Math.min(current-1,totalPages-4);
      const end=current>=totalPages-3?totalPages-1:Math.max(current+1,5);
      pages.push(1);
      if(start>2)pages.push(null);
      for(let number=start;number<=end;number++)pages.push(number);
      if(end<totalPages-1)pages.push(null);
      pages.push(totalPages);
    }
    const compactPages=[...new Set([1,current,totalPages])];
    const compactGaps=new Set(compactPages.filter((number,index)=>compactPages[index+1]>number+1));
    const controls=totalPages>1?`<nav class="chief-lead-page-controls" aria-label="Страницы лидов">
      <button type="button" class="chief-lead-page-arrow" data-lead-page="${page-1}" aria-label="Предыдущая страница"${page?'':' disabled'}>${icon('prev')}</button>
      ${pages.map(number=>number===null?'<span class="chief-lead-page-gap" aria-hidden="true">…</span>':
        `<button type="button" class="chief-lead-page-number" data-lead-page="${number-1}" aria-label="Страница ${number}"${number===current?' aria-current="page"':''}${number===1||number===totalPages?' data-page-edge':''}>${number}</button>${compactGaps.has(number)?'<span class="chief-lead-page-mobile-gap" aria-hidden="true">…</span>':''}`).join('')}
      <button type="button" class="chief-lead-page-arrow" data-lead-page="${page+1}" aria-label="Следующая страница"${current===totalPages?' disabled':''}>${icon('next')}</button>
    </nav>`:'';
    const range=first===last?String(first):first+'–'+last;
    return `<div class="chief-lead-pagination"><span>${range} из ${count}</span>${controls}</div>`;
  }
  function nextAction(lead){
    if(lead.status==='excluded')return 'Закрыто';
    if(lead.status==='won')return 'Сделка закрыта';
    if(lead.nextContact){
      const [date,time]=lead.nextContact.split('T');
      return 'Связаться · '+date.slice(5).split('-').reverse().join('.')+' в '+time;
    }
    return lead.communications?.length?'Назначить контакт':'Первый контакт';
  }
  function exportLeads(){
    const quote=value=>{
      const text=String(value??'');
      return '"'+(/^[\s\uFEFF]*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
    };
    const records=filterRows().map(l=>[l.clinic,l.address,l.name,l.phone,statuses[l.status],nextAction(l),l.nextContact,l.website,l.map,(l.tags||[]).join(', ')]);
    const headings=['Клиника','Адрес','Контакт','Телефон','Статус','Следующее действие','Дата и время (МСК)','Сайт','Карта','Теги'];
    const csv=[headings,...records].map(row=>row.map(quote).join(';')).join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    a.download='Лиды-'+today()+'.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function desktopTable(entries){
    return `<table class="chief-lead-table lead-directory">
      <thead><tr><th scope="col">Клиника</th><th scope="col">Контакт</th><th scope="col">Статус</th><th scope="col">Следующее действие</th></tr></thead>
      <tbody>${entries.map(lead=>`<tr data-status="${lead.status}">
        <td><a class="chief-lead-name" href="${leadPath(lead.id)}" data-lead-open="${safe(lead.id)}">${safe(lead.clinic)}</a>${lead.address?`<small>${safe(lead.address)}</small>`:''}</td>
        <td><strong>${safe(lead.name)}</strong>${phone(lead.phone)}</td>
        <td>${statusLabel(lead)}</td>
        <td><div class="lead-next"><span>${safe(nextAction(lead))}</span>${icon('next')}</div>
          <div class="lead-quick">${actions(lead)}</div>
        </td></tr>`).join('')}</tbody></table>`;
  }
  function listResults(){
    const results=filterRows();
    const totalPages=Math.ceil(results.length/pageSize);
    page=Math.max(0,Math.min(page,totalPages-1));
    const first=page*pageSize;
    const entries=results.slice(first,first+pageSize);
    if(!entries.length)return `<p class="chief-lead-empty">${rows.length?'По заданным условиям лидов нет.':'Добавьте первый лид, чтобы начать работу.'}</p>`;
    if(!mobileLayout.matches)return desktopTable(entries)+(totalPages>1?paginationMarkup(totalPages,first+1,first+entries.length,results.length):'');
    return `<table class="chief-lead-table">
      <thead><tr><th scope="col">ФИО</th><th scope="col">Клиника</th><th scope="col">Адрес</th><th scope="col">Телефон</th><th scope="col">Сайт</th><th scope="col">Карта</th><th scope="col"><span class="chief-lead-sr">Действия</span></th></tr></thead>
      <tbody>${entries.map(lead=>`<tr data-status="${lead.status}">
        <td><a class="chief-lead-name" href="${leadPath(lead.id)}" data-lead-open="${lead.id}"><span>${safe(lead.name)}</span>${icon('next')}</a>${statusLabel(lead)}${lead.tags?.length?`<div class="chief-lead-tags">${leadTags(lead)}</div>`:''}</td>
        <td data-label="Клиника">${safe(lead.clinic)}</td><td data-label="Адрес">${safe(lead.address||'—')}</td>
        <td data-label="Телефон">${phone(lead.phone)}</td>
        <td data-label="Сайт">${external(lead.website,'Сайт')}</td><td data-label="Карта">${mapLink(lead.map)}</td><td>${actions(lead)}</td>
      </tr>`).join('')}</tbody></table>
      ${paginationMarkup(totalPages,first+1,first+entries.length,results.length)}`;
  }
  function updateResults(delay=0){
    clearTimeout(mapTimer);
    const host=root?.querySelector('[data-lead-results]');
    if(!host)return;
    if(!mapView){host.innerHTML=listResults();return;}
    const show=()=>{if(host.isConnected)mountVisitMap(host,filterRows(),{safe,request,leadPath});};
    if(delay)mapTimer=setTimeout(show,delay);else show();
  }
  function list(){
    const totals=new Map();
    for(const lead of rows)totals.set(lead.status,(totals.get(lead.status)||0)+1);
    const desktop=!mobileLayout.matches;
    const tabs=`<div class="chief-lead-filters" role="group" aria-label="Статус лида">${Object.entries({all:desktop?'Все лиды':'Все',...statuses}).map(([value,label])=>`<button type="button" data-lead-filter="${value}" aria-pressed="${filter===value}">${label} <span class="chief-lead-filter-count">${value==='all'?rows.length:(totals.get(value)||0)}</span></button>`).join('')}</div>`;
    return `<div class="tech-heading chief-leads-heading"><h1>Лиды</h1><div class="visit-heading-actions">
        <button class="btn outline" type="button" data-visit-toggle aria-pressed="${mapView}">${icon('map')} ${mapView?'Вернуться к списку':'Посмотреть на карте'}</button>
        ${desktop?`<button class="btn outline" type="button" data-lead-export title="Скачать отфильтрованные контакты в CSV">${icon('download')} Экспорт</button>`:''}
        <button class="btn primary" type="button" data-lead-action="add">${icon('plus')} ${desktop?'Добавить лида':'Добавить лид'}</button></div></div>
      ${desktop?tabs:''}
      <section class="chief-lead-list" aria-label="База лидов">
        <div class="chief-lead-toolbar">
          ${desktop?`<h2>${mapView?'Карта':'Контакты'}</h2>`:tabs}
          <div class="chief-lead-toolbar-actions"><label class="chief-lead-search">${icon('search')}<span class="chief-lead-sr">Поиск по лидам</span><input type="search" data-lead-search placeholder="${desktop?'Клиника, контакт или телефон':'ФИО, клиника, адрес, телефон'}" value="${safe(query)}"></label>${tagFilterMarkup()}</div>
        </div>
        <div data-lead-results>${mapView?'':listResults()}</div>
      </section>`;
  }
  function card(lead){
    const history=[...lead.communications].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
    const currentDate=today();
    const desktop=!mobileLayout.matches;
    const log=history.length?`<ol class="chief-lead-history">${history.map(entry=>`<li><div><strong>${channels[entry.channel]}</strong><time datetime="${entry.date}">${dateLabel(entry.date)}</time></div><p>${safe(entry.note)}</p><small>${safe(entry.author)}</small><div class="tech-client-actions"><button type="button" data-communication-edit="${safe(entry.id)}">Изменить</button><button type="button" class="danger" data-communication-delete="${safe(entry.id)}">Удалить</button></div></li>`).join('')}</ol>`:'<p class="chief-lead-empty">Коммуникаций пока нет.</p>';
    return `<a class="tech-back ${desktop?'lead-return':'chief-lead-back'}" href="${leadPath()}" data-lead-open="">${icon('back')} Все лиды</a>
      <div class="tech-heading chief-leads-heading chief-leads-detail-heading"><div><h1>${safe(desktop?lead.clinic:lead.name)}</h1><div class="chief-lead-subtitle">${desktop?'':safe(lead.clinic)} ${statusLabel(lead)}</div>${lead.tags?.length?`<div class="chief-lead-tags" aria-label="Теги">${leadTags(lead)}</div>`: ''}</div>${desktop?`<div class="lead-detail-tools"><button class="btn outline" data-lead-action="edit" data-lead-id="${safe(lead.id)}">${icon('edit')} Изменить</button><button class="btn primary" data-new-log>${icon('plus')} Добавить контакт</button></div>`:actions(lead)}</div>
      <div class="chief-lead-detail">
        <section class="tech-panel chief-lead-contacts"><h2>Контакты</h2>
          ${desktop?`<div class="lead-contact-person"><strong>${safe(lead.name)}</strong><span>${safe(lead.name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase())}</span></div>`:''}
          <dl>${desktop?'':`<div><dt>Клиника</dt><dd>${safe(lead.clinic)}</dd></div>`}<div><dt>Адрес</dt><dd>${safe(lead.address||'—')}</dd></div>
          <div><dt>Телефон</dt><dd>${phone(lead.phone)}</dd></div><div><dt>Сайт</dt><dd>${external(lead.website,'Открыть сайт')}</dd></div>
          <div><dt>Карта</dt><dd>${mapLink(lead.map,true)}</dd></div></dl>
        </section>
        <section class="tech-panel chief-lead-communications">
          ${desktop?`<h2>История общения</h2>${log}<details class="lead-add-log"><summary>Записать контакт</summary>`:'<h2>Коммуникации</h2>'}
          <form data-lead-communication class="chief-lead-form">
            <div class="chief-lead-form-grid">${dateField('date','Дата',currentDate,{today:currentDate,max:'9999-12-31',idPrefix:'lead-communication'})}
            <label>Вид связи<select name="channel">${Object.entries(channels).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label></div>
            <label>Что произошло<textarea name="note" required maxlength="2000" rows="3" placeholder="Например, отправили письмо с прайсом"></textarea></label>
            <p class="chief-lead-error" data-lead-form-error role="alert" hidden></p>
            <button type="submit" class="btn primary">${icon('plus')} Записать коммуникацию</button>
          </form>
          ${desktop?'</details>':log}
        </section>
        ${desktop?`<section class="tech-panel lead-followup"><h2>Следующий контакт</h2>
          <form data-next-contact class="chief-lead-form"><label>Дата и время (МСК)
            <input type="datetime-local" name="nextContact" value="${safe(lead.nextContact||'')}"></label>
            <p class="chief-lead-error" data-lead-form-error role="alert" hidden></p>
            <button class="btn outline" type="submit">Сохранить</button></form></section>
          <section class="tech-panel lead-status-panel"><h2>Статус лида</h2>${statusLabel(lead)}${actions(lead)}</section>`:''}
      </div>`;
  }
  function render({focus=''}={}){
    if(!root?.isConnected)return;
    closeCalendar();
    const current=rows?.find(lead=>lead.id===requestedId);
    const content=error?`<h1>Лиды</h1><p class="chief-lead-error" role="alert">${safe(error)}</p><button type="button" class="btn outline" data-lead-action="retry">Повторить</button>`:
      !rows?'<h1>Лиды</h1><p class="chief-lead-empty" role="status">Загружаем базу лидов…</p>':
      requestedId?current?card(current):`<a href="${leadPath()}" data-lead-open="" class="tech-back">Все лиды</a><h1>Лид не найден</h1>`:list();
    root.innerHTML=`${content}<p class="chief-lead-sr" data-lead-notice role="status"></p><dialog class="chief-lead-dialog" aria-labelledby="chief-lead-dialog-title"></dialog>`;
    const path=root.closest('.tech-shell')?.querySelector('.chief-path');
    if(path&&!mobileLayout.matches){
      path.innerHTML=current?`<a class="chief-lead-back" href="${leadPath()}" data-lead-open="">${icon('prev')} Лиды</a>${icon('next')}<strong>Карточка лида</strong>`:
        `<span>CRM</span>${icon('next')}<strong>Лиды</strong>`;
      path.onclick=click;
    }
    if(mapView&&!requestedId&&rows&&!error)updateResults();
    if(focus)root.querySelector(focus)?.focus();
  }
  async function load(){
    if(loading)return;
    loading=true;
    const activeToken=token;
    try{
      const data=await request();
      if(token!==activeToken)return;
      rows=data.leads;
      error='';
    }catch(failure){
      if(token===activeToken)error=failure.message;
    }finally{
      if(token===activeToken){loading=false;render();}
    }
  }
  function openEditor(lead,trigger){
    const dialog=root.querySelector('dialog');
    dialog.innerHTML=`<form data-lead-editor class="chief-lead-form">
      <header><h2 id="chief-lead-dialog-title">${lead?'Редактировать лид':'Добавить лид'}</h2><button type="button" class="chief-lead-icon" data-lead-cancel aria-label="Закрыть">${icon('x')}</button></header>
      <div class="chief-lead-form-grid">${fields.map(([key,label,max,type,required])=>`<label>${label}<input name="${key}" type="${type}" maxlength="${max}" value="${safe(lead?.[key]||'')}" ${required?'required':''}></label>`).join('')}</div>
      ${lead?`<label>Статус<select name="status">${Object.entries(statuses).map(([value,label])=>`<option value="${value}" ${lead.status===value?'selected':''}>${label}</option>`).join('')}</select></label>`:''}
      <label>Теги <input name="tags" type="text" maxlength="1000" placeholder="Через запятую" value="${safe((lead?.tags||[]).join(', '))}"></label>
      <p class="chief-lead-error" data-lead-form-error role="alert" hidden></p>
      <footer><button type="button" class="btn outline" data-lead-cancel>Отмена</button><button type="submit" class="btn primary">Сохранить</button></footer>
    </form>`;
    const form=dialog.querySelector('form');
    form.addEventListener('submit',event=>{
      const payload=Object.fromEntries(new FormData(form));
      payload.tags=payload.tags.split(',').map(tag=>tag.trim()).filter(Boolean);
      if(lead)payload.revision=lead.revision;
      saveForm(event,lead?'/'+lead.id:'',lead?'PATCH':'POST',payload,updated=>{
        dialog.close();
        if(!lead)open(updated.id);
        else render();
        announce(lead?'Лид обновлён':'Лид добавлен');
      });
    });
    dialog.addEventListener('close',()=>trigger.isConnected&&trigger.focus(),{once:true});
    dialog.showModal();
    form.elements.name.focus();
  }
  function openCommunication(entry,remove,trigger){
    const dialog=root.querySelector('dialog'),leadId=requestedId;
    dialog.innerHTML=`<form class="chief-lead-form">
      <header><h2 id="chief-lead-dialog-title">${remove?'Удалить коммуникацию?':'Редактировать коммуникацию'}</h2></header>
      ${remove?`<p><strong>${channels[entry.channel]} · ${dateLabel(entry.date)}</strong></p><p>${safe(entry.note)}</p>`:`
        <div class="chief-lead-form-grid">${dateField('date','Дата',entry.date,{today:today(),max:'9999-12-31',idPrefix:'edit-communication'})}
        <label>Вид связи<select name="channel">${Object.entries(channels).map(([key,label])=>`<option value="${key}" ${key===entry.channel?'selected':''}>${label}</option>`).join('')}</select></label></div>
        <label>Что произошло<textarea name="note" required maxlength="2000" rows="3">${safe(entry.note)}</textarea></label>`}
      <p class="chief-lead-error" data-lead-form-error role="alert" hidden></p>
      <footer><button type="button" class="btn outline" data-lead-cancel>Отмена</button><button type="submit" class="btn ${remove?'danger':'primary'}">${remove?'Удалить':'Сохранить'}</button></footer>
    </form>`;
    const form=dialog.querySelector('form');
    form.onsubmit=event=>{
      const payload={...Object.fromEntries(new FormData(form)),revision:entry.revision??1};
      void saveForm(event,'/'+leadId+'/communications/'+entry.id,remove?'DELETE':'PATCH',payload,()=>{
        dialog.close();
        render({focus:remove?'[data-lead-communication] textarea':`[data-communication-edit="${entry.id}"]`});
        announce(remove?'Коммуникация удалена':'Изменения сохранены');
      });
    };
    dialog.addEventListener('close',()=>trigger.isConnected&&trigger.focus(),{once:true});
    dialog.showModal();
    (remove?form.querySelector('[data-lead-cancel]'):form.elements.note).focus();
  }
  function replaceLead(lead){
    const index=rows.findIndex(item=>item.id===lead.id);
    if(index===-1)rows.push(lead);
    else rows[index]=lead;
  }
  function announce(message){const live=root?.querySelector('[data-lead-notice]');if(live)live.textContent=message;}
  function open(id){
    requestedId=id;
    navigate(leadPath(id));
    render();
    window.scrollTo(0,0);
    const heading=root.querySelector('h1');
    heading?.setAttribute('tabindex','-1');
    heading?.focus({preventScroll:true});
  }
  async function saveForm(event,path,method,body,success){
    event.preventDefault();
    const form=event.currentTarget;
    if(form.dataset.saving)return;
    form.dataset.saving='1';
    const button=form.querySelector('[type=submit]');
    button.disabled=true;
    const notice=form.querySelector('[data-lead-form-error]');
    notice.hidden=true;
    const activeToken=token;
    try{
      const {lead}=await request(path,method,body);
      if(token!==activeToken)return;
      replaceLead(lead);
      if(form.isConnected)success(lead);
    }catch(failure){
      notice.textContent=failure.message;
      notice.hidden=false;
    }finally{
      delete form.dataset.saving;
      button.disabled=false;
    }
  }
  async function setStatus(lead,actionName,button){
    const target={start:'open',check:'won',x:'excluded'}[actionName];
    if(!target)return;
    const status=lead.status===target?'open':target;
    const activeToken=token;
    const container=root;
    const group=button.closest('.chief-lead-actions');
    group.querySelectorAll('button').forEach(control=>control.disabled=true);
    try{
      const result=await request('/'+lead.id,'PATCH',{status,revision:lead.revision});
      if(token!==activeToken)return;
      replaceLead(result.lead);
      if(root!==container||!root.isConnected)return;
      const focus=actionName==='start'&&filter==='unprocessed'&&!requestedId?'[data-lead-filter="unprocessed"]':
        `[data-lead-id="${lead.id}"][data-lead-action="${actionName==='start'?'edit':actionName}"]`;
      render({focus});
      announce(statuses[status]);
    }catch(failure){
      if(root!==container||!root.isConnected)return;
      announce(failure.message);
      const notice=root.querySelector('[data-lead-notice]');
      notice.className='chief-lead-error';
      if(failure.status===409){
        try{
          const fresh=await request();
          if(token===activeToken&&root===container)rows=fresh.leads;
        }catch{/* Keep the existing view and allow a retry. */}
      }
    }finally{
      group.querySelectorAll('button').forEach(control=>control.disabled=false);
    }
  }
  function click(event){
    if(event.target.closest('[data-lead-export]')){exportLeads();return;}
    if(event.target.closest('[data-new-log]')){
      root.querySelector('.lead-add-log').open=true;
      root.querySelector('[data-lead-communication] textarea').focus();
      return;
    }
    if(event.target.closest('[data-visit-toggle]')){mapView=!mapView;render({focus:'[data-visit-toggle]'});return;}
    const option=event.target.closest('[data-lead-tag-option]');
    if(option){
      const label=option.dataset.leadTagOption,key=tagKey(label);
      if(selectedTags.has(key))selectedTags.delete(key);
      else selectedTags.set(key,label);
      updateTagResults();
      return;
    }
    const panelAction=event.target.closest('[data-lead-tag-panel]')?.dataset.leadTagPanel;
    if(panelAction){
      if(panelAction==='toggle')setTagPanel(!tagPanelOpen);
      if(panelAction==='close')setTagPanel(false,true);
      if(panelAction==='reset'){selectedTags.clear();updateTagResults();}
      return;
    }
    const communication=event.target.closest('[data-communication-edit],[data-communication-delete]');
    if(communication){
      const id=communication.dataset.communicationEdit||communication.dataset.communicationDelete;
      const entry=rows?.find(lead=>lead.id===requestedId)?.communications.find(item=>item.id===id);
      if(entry)openCommunication(entry,communication.hasAttribute('data-communication-delete'),communication);
      return;
    }
    const calendarButton=event.target.closest('[data-finance-calendar]');
    if(calendarButton){activateCalendar(calendarButton);return;}
    const link=event.target.closest('[data-lead-open]');
    if(link){
      if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      open(link.dataset.leadOpen);
      return;
    }
    const filterButton=event.target.closest('[data-lead-filter]');
    if(filterButton){
      filter=filterButton.dataset.leadFilter;
      page=0;
      render({focus:`[data-lead-filter="${filter}"]`});
      return;
    }
    const pagination=event.target.closest('[data-lead-page]');
    if(pagination){
      const next=Number(pagination.dataset.leadPage);
      if(next===page)return;
      page=next;
      const results=root.querySelector('[data-lead-results]');
      results.innerHTML=listResults();
      results.querySelector('.chief-lead-name')?.focus({preventScroll:true});
      results.scrollIntoView({block:'start'});
      announce('Страница '+(page+1)+'. '+(results.querySelector('.chief-lead-pagination > span')?.textContent||''));
      return;
    }
    if(event.target.closest('[data-lead-cancel]')){root.querySelector('dialog')?.close();return;}
    const button=event.target.closest('[data-lead-action]');
    if(!button)return;
    const {leadAction,leadId}=button.dataset;
    if(leadAction==='retry'){error='';render();void load();return;}
    if(leadAction==='add'){openEditor(null,button);return;}
    const lead=rows?.find(item=>item.id===leadId);
    if(!lead)return;
    if(leadAction==='edit')openEditor(lead,button);
    else void setStatus(lead,leadAction,button);
  }
  function mount(element,leadId=''){
    if(!element)return;
    const currentToken=portalToken();
    if(token!==currentToken){token=currentToken;rows=null;error='';loading=false;query='';page=0;filter='all';tagPanelOpen=false;mapView=false;selectedTags.clear();}
    root=element;
    requestedId=leadId;
    root.onclick=click;
    root.onkeydown=event=>{
      if(event.key==='Escape'&&tagPanelOpen&&event.target.closest('[data-lead-tag-controls]')){
        event.preventDefault();
        setTagPanel(false,true);
        return;
      }
      handleCalendarKey(event);
    };
    root.oninput=event=>{
      if(!event.target.matches('[data-lead-search]'))return;
      query=event.target.value;
      page=0;
      updateResults(320);
    };
    root.onsubmit=event=>{
      const form=event.target;
      if(form.matches('[data-next-contact]')){
        const lead=rows.find(row=>row.id===requestedId);
        saveForm({preventDefault:()=>event.preventDefault(),currentTarget:form},'/'+requestedId,'PATCH',
          {nextContact:form.elements.nextContact.value,revision:lead.revision},()=>{
            form.querySelector('button').textContent='Сохранено';
            form.oninput=()=>{form.querySelector('button').textContent='Сохранить'};
            announce('Дата следующего контакта сохранена');
          });
        return;
      }
      if(!form.matches('[data-lead-communication]'))return;
      saveForm({preventDefault:()=>event.preventDefault(),currentTarget:form},'/'+requestedId+'/communications','POST',Object.fromEntries(new FormData(form)),lead=>{
        render({focus:mobileLayout.matches?'[data-lead-communication] textarea':'[data-new-log]'});
        announce('Коммуникация записана');
      });
    };
    render();
    if(!rows&&!error)void load();
  }
  return {mount};
}
