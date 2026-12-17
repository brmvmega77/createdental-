const building=`<svg class="building" viewBox="0 0 146 144" fill="none" stroke="#202020" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
<path fill="#e0e0e0" stroke="none" d="M6 144v-43h16V79h21v65M100 144V56h29v17h17v71"/>
<path d="m37 144 1-100 80-23 37 14v109" fill="#fff"/>
<path d="M118 21v123h36V35Z" fill="#dadada"/>
<path d="M33 44v-6l85-26 34 14v6l-34-14Z" fill="white"/><path d="m118 12 35 14v6l-35-14Z" fill="#171717"/>
<path d="m38 44 80-23 34 14M38 76l80-13 32 8" stroke-width="3"/>
<path d="M46 51v16m4-17v16m56-30v21m-4-20v20M126 35v22m5-20v21m5-19v20m5-18v19" stroke-width="1"/>
<path fill="#181818" d="M67 45c-1-6 3-9 8-8 2 1 3 1 6-1 7-4 12 1 9 9-3 5-3 13-7 14-3 0-1-11-5-10-3 1-2 12-5 12s-4-10-6-16Z"/>
<path d="M71 41q2-2 5-1" stroke="white" stroke-width="1.5"/>
<path d="M35 80v-5l83-14 35 9v6l-35-9Z" fill="#fff"/>
<path d="m118 61 34 9v6l-34-9Z" fill="#171717"/>
<path d="M45 138V86l62-9v61Z" fill="#ededed" stroke-width="2.7"/><path d="M50 138V90l53-7v55m-45-49v47m36-52v52M50 98l53-5m-27 3v42m-4-26v8m8-9v9"/>
<path d="m60 113 11-12m-9 16 8-9m10 23 11-12m-6 14 6-7" stroke="#fff" stroke-width="3"/>
<path d="M118 81v56m9-56 19 4v29l-19-3Z" fill="#222"/><path d="M132 85v22m5-20v21" stroke="#eee"/>
<path d="M39 139h74v6H39Zm-5 5h84" fill="#fff"/>
<path d="M14 139h24l-2-15H16Zm114 1h16l1-15h-18Z" fill="#fff"/>
<path fill="#1b1b1b" d="M25 124c-26-13-14-22-6-11-8-29 6-32 7-4 9-34 17-16 6 2 19-16 14 7-3 13Zm108 1c-15-8-12-18-2-10-8-24 2-23 5-4 3-25 15-23 6 2 10-11 11 5-3 12Z"/>
<path d="M26 124v-16m0 15-7-8m10 9 7-10m101 10v-14" stroke="#fff" stroke-width="1.2"/>
<path d="M4 140h139M10 42q8 0 9 6 1-8 9-9M2 57q5-1 7 4 1-6 6-6"/>
</svg>`;
const initials=name=>String(name||'').trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
const threshold=clinic=>clinic.doctorCadApproval===false?'skip':Number(clinic.cadApprovalMinUnits)>1?String(clinic.cadApprovalMinUnits):'required';
const ruleLabel=value=>value==='skip'?'Только ОТК':value==='required'?'От 1 единицы':'От '+value+' единиц';

function ruleExample(value){
  if(value==='skip')return 'Модель проверяет отдел контроля качества лаборатории. Согласование с врачом не требуется.';
  if(value==='required')return 'Врач проверяет CAD даже для одной коронки.';
  const qty=['','','одной коронки','двух коронок','трёх коронок','четырёх коронок','пяти коронок'][Number(value)];
  return `Для ${qty} достаточно проверки в лаборатории. Если в заказе ${value} или больше, модель согласует и врач.`;
}

export function renderPhoneProfile({shell,icon,escapeHtml,clinic,fields,state,portalUser,portalToken,doctorReturnToOrder,
  doctorTelegramMarkup,clinicTranslateDom,cadRuleOptions,render,busy,editDoctor,changeClinicDoctor}){
  const e=value=>escapeHtml(value??'');
  const doctors=clinic.doctors||[],clinicRule=threshold(clinic);
  const archivedCount=doctors.filter(d=>d.active===false).length;
  const activeCount=doctors.length-archivedCount;
  const linked=new Set();
  const staff=state.clinicMobileSection==='Врачи';
  const arrow=icon('chevron',16);
  const button=(action,html,style='',attr='')=>`<button type="button" class="${style}" data-cp="${action}" ${attr}>${html}</button>`;
  const setting=(key,symbol,label,value='')=>button(key,icon(symbol,20)+`<span>${label}</span>`+
    (value!==''?`<small data-user-content>${e(value)}</small>`:'')+arrow);
  const nav=()=>`
    <h1>Моя клиника</h1>
    ${button('info',`<strong data-user-content>${e(clinic.name)}</strong>
      <small data-user-content>${e([clinic.city,clinic.address].filter(Boolean).join(', '))}</small>
      <small data-user-content>${e(clinic.workHours)}</small>
      <b>Данные клиники ${icon('arrowRight',17)}</b>${building}`,'identity')}
    <h2>Команда</h2>
    <div class="pref">${setting('staff','team','Врачи',activeCount)}${setting('contact','user','Контактное лицо',clinic.contact)}</div>
    <h2>Рабочие настройки</h2>
    <div class="pref">
      ${setting('cad','cube','Согласование CAD',ruleLabel(clinicRule))}
      ${setting('shipping','truck','Доставка и оплата',clinic.deliveryPreference)}
      ${setting('promo','promo','Промокод',clinic.promoCode||'Добавить')}
      ${setting('notes','note','Комментарий для лаборатории')}
    </div>
    <div class="pref security">${setting('secure','lock','Безопасность')}</div>`;
  const team=()=>`<div class="doctitle">
    ${button('back',icon('back',22),'','aria-label="Моя клиника"')}<h1>Врачи</h1>
    ${button('new',icon('plus',19)+'Добавить','','aria-label="Добавить врача"')}</div>
    ${doctorReturnToOrder?'<button class="cp-return" type="button" data-action="doctor-return">Вернуться к заказу</button>':''}
    <label class="cp-find">${icon('search',20)}<input type="search" aria-label="Поиск врача" placeholder="ФИО или специальность"></label>
    <div class="tabs2">${button('active','Активные · '+activeCount)}${button('archive','Архив · '+archivedCount)}</div>
    <div class="people" aria-live="polite"></div>`;
  shell(`<div class="cp-profile">${staff?team():nav()}</div>`);
  const root=document.querySelector('#app .cp-profile');
  const search=root.querySelector('input[type=search]');
  const list=root.querySelector('.people');
  function showDoctors(){
    const archived=state.profileArchive===true,terms=search.value.trim().toLocaleLowerCase('ru').replaceAll('ё','е').split(/\s+/).filter(Boolean);
    root.querySelector('[data-cp=active]').setAttribute('aria-pressed',String(!archived));
    root.querySelector('[data-cp=archive]').setAttribute('aria-pressed',String(archived));
    list.innerHTML=doctors.map((d,i)=>{
      const text=(d.name+' '+(d.specialty||'')).toLocaleLowerCase('ru').replaceAll('ё','е');
      if((d.active===false)!==archived||!terms.every(term=>text.includes(term)))return '';
      const badge=linked.has(d.id)?`<span class="telegram" aria-label="Telegram подключён" title="Telegram подключён">${icon('tg',17)}</span>`:'';
      return button('doctor',`<span class="person" aria-hidden="true">${e(initials(d.name))}</span>
        <span class="who" data-user-content><b>${e(d.name)}</b><small>${e(d.specialty)}</small></span>${badge}${arrow}`,'',`data-index="${i}"`);
    }).join('')||`<p class="cp-empty">${terms.length?'Врачей не найдено':archived?'В архиве пока нет врачей':'Добавьте первого врача'}</p>${terms.length?button('clear','Очистить поиск'):''}`;
    clinicTranslateDom(list);
  }
  async function refreshLinks(){
    const token=portalToken();
    if(!activeCount||!list?.isConnected)return;
    try{
      const res=await fetch('/api/clinic/doctors/telegram',{headers:{'X-Portal-Token':token},cache:'no-store'});
      if(!res.ok)return;
      const data=await res.json();
      if(!list.isConnected||portalToken()!==token||!Array.isArray(data.linked))return;
      linked.clear();
      for(const id of data.linked)linked.add(id);
      showDoctors();
    }catch{/* Opening a doctor's Telegram panel still reads the latest status. */}
  }
  if(staff){
    search.oninput=showDoctors;
    showDoctors();refreshLinks();
  }

  // Each child is a native dialog. Dismissing it leaves the underlying form intact.
  function panel(title,html,action='',parent=null){
    const dialog=document.createElement('dialog');
    dialog.className='cp-panel profile-editor';
    dialog.setAttribute('aria-label',title);
    dialog.innerHTML=`<div class="cp-panel-heading">
      ${parent?button('close',icon('back',20),'cp-prev','aria-label="Назад"'):''}
      <h2>${title}</h2>${button('close',icon('x',16),'cp-close','aria-label="Закрыть"')}</div>
      <div class="cp-panel-body"><div role="alert"></div>${html}</div>
      ${action?`<div class="cp-panel-footer">${action}</div>`:''}`;
    const dismiss=()=>{if(!busy())dialog.close()};
    dialog.querySelectorAll('[data-cp=close]').forEach(btn=>btn.onclick=dismiss);
    dialog.oncancel=ev=>{
      const locations=dialog.querySelector('.location-options');
      if(locations){ev.preventDefault();locations.remove()}
      if(busy())ev.preventDefault();
    };
    const head=dialog.querySelector('.cp-panel-heading');
    let start;
    head.onpointerdown=ev=>{
      if(ev.target.closest('button'))return;
      start=ev.clientY;head.setPointerCapture(ev.pointerId);
    };
    head.onpointermove=ev=>{if(start!=null)dialog.style.translate='0 '+Math.max(0,ev.clientY-start)+'px'};
    head.onpointerup=head.onpointercancel=ev=>{
      const down=ev.clientY-start;start=null;dialog.style.translate='';
      if(ev.type==='pointerup'&&down>52)dismiss();
    };
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.getElementById('app').append(dialog);
    clinicTranslateDom(dialog);
    dialog.showModal();
    return dialog;
  }
  const submit=(id,label='Сохранить')=>`<button class="cp-primary" type="submit" form="${id}">${label}</button>`;
  function rules(parent,control){
    const select=document.createElement('select');
    select.innerHTML=cadRuleOptions(control?.value||clinicRule,Boolean(parent));
    const options=Array.from(select.options).map(opt=>button('rule',`<span>${e(opt.textContent)}</span><i>${icon('check',15)}</i>`,'cadopt',`data-value="${opt.value}"`)).join('');
    const body=`<p class="cp-help">Когда отправлять модель врачу на согласование?</p>${options}
      <p class="ex"><b>Пример</b><span></span></p>`;
    const dialog=panel('Согласование CAD',parent?body:`<form id="clinic-form"><input type="hidden" name="cadApprovalRule">${body}</form>`,
      parent?button('done','Готово','cp-primary'):submit('clinic-form'),parent);
    const pick=value=>{
      select.value=value;
      for(const b of dialog.querySelectorAll('.cadopt'))b.setAttribute('aria-pressed',String(b.dataset.value===value));
      dialog.querySelector('.ex span').textContent=ruleExample(value==='clinic'?clinicRule:value);
      if(!parent)dialog.querySelector('input').value=value;
    };
    pick(select.value);
    dialog.querySelectorAll('.cadopt').forEach(b=>b.onclick=()=>pick(b.dataset.value));
    if(parent)dialog.querySelector('[data-cp=done]').onclick=()=>{
      control.value=select.value;
      parent.querySelector('[data-cp=rule] small').textContent=personalRule(control.value);
      dialog.close();
    };
    return dialog;
  }
  const personalRule=v=>v==='clinic'?'Как в клинике · '+ruleLabel(clinicRule).toLowerCase():ruleLabel(v);
  function openDoctor(doc){
    editDoctor(doc?.id||'');
    const rule=doc?.cadApproval||'clinic';
    const choice=(key,symbol,label,hint)=>button(key,icon(symbol,21)+`<span><b>${label}</b><small>${e(hint)}</small></span>`+arrow,'choice');
    const body=`<form id="clinic-doctor-form" class="cp-fields">
      <label>ФИО врача<input name="doctorName" autocomplete="off" required minlength="2" maxlength="120" value="${e(doc?.name)}"></label>
      <label>Специальность<input name="doctorSpecialty" autocomplete="off" maxlength="80" value="${e(doc?.specialty)}" placeholder="Необязательно"></label>
      <input name="cadApproval" type="hidden" value="${e(rule)}">
      ${choice('rule','cube','Согласование CAD',personalRule(rule))}
      ${doc&&doc.active!==false?choice('telegram','tg','Telegram врача',linked.has(doc.id)?'Подключён':'Настроить подключение'):''}
      </form>`;
    const archived=doc?.active===false;
    const action=archived?'Вернуть врача':'Перенести в архив';
    const dialog=panel(doc?'Карточка врача':'Новый врач',body+(doc?button('toggle',icon('archive',18)+action,'cp-archive'):''),
      submit('clinic-doctor-form',doc?'Сохранить':'Добавить врача'));
    if(!doc)dialog.querySelector('form').addEventListener('submit',()=>{state.profileArchive=false});
    dialog.addEventListener('close',()=>{if(root.isConnected)editDoctor('')});
    dialog.querySelector('[data-cp=rule]').onclick=()=>rules(dialog,dialog.querySelector('[name=cadApproval]'));
    const telegram=dialog.querySelector('[data-cp=telegram]');
    if(telegram)telegram.onclick=()=>{
      const child=panel('Telegram врача',doctorTelegramMarkup(doc.id,Boolean(portalUser.chiefVisit)),'',dialog);
      child.querySelector('details').open=true;
      child.addEventListener('close',async()=>{
        await refreshLinks();
        telegram.querySelector('small').textContent=linked.has(doc.id)?'Подключён':'Настроить подключение';
      });
    };
    if(doc)dialog.querySelector('[data-cp=toggle]').onclick=()=>{
      const text=archived?'Врача снова можно будет выбрать при создании заказа.':'Имя останется в прежних заказах. Для новых заказов выбрать врача будет нельзя.';
      const child=panel(action,`<strong data-user-content>${e(doc.name)}</strong><p class="cp-help">${text}</p>`,button('confirm',action,'cp-primary'),dialog);
      child.querySelector('[data-cp=confirm]').onclick=()=>{
        state.profileArchive=!archived;
        changeClinicDoctor(doc.id);
      };
    };
  }

  const sections={
    info:['Основная информация','Данные клиники'],
    contact:['Контактные лица','Контактное лицо'],
    secure:['Безопасность','Безопасность'],
    notes:['Настройки','Комментарий',['labNotes']],
    shipping:['Настройки','Доставка и оплата',['deliveryPreference','paymentTerms']],
    promo:['Настройки','Промокод',['promoCode']],
    cad:['Настройки','Согласование CAD']
  };
  function openSection(key){
    const [tab,title,names]=sections[key];
    state.clinicTab=tab;
    let dialog;
    if(key==='cad')dialog=rules();
    else{
      const template=document.createElement('template');
      template.innerHTML=fields[tab];
      if(names)for(const label of template.content.querySelectorAll('label')){
        if(!names.includes(label.querySelector('[name]').name))label.remove();
      }
      if(key==='secure'){
        const email=template.content.querySelector('[name=loginEmail]');
        email.readOnly=true;
        email.removeAttribute('name');
        email.type='text';
        email.setAttribute('value',(!portalUser.chiefVisit&&portalUser.displayName?.includes('@')?portalUser.displayName:'—'));
        template.content.querySelector('[name=securityNotes]').placeholder='Не указывайте пароли и коды';
      }
      const logo=key==='info'?`<div class="nameplate">
        <img id="clinic-logo-preview" src="${e(clinic.logo||'/assets/clinic.png')}" alt="Логотип клиники">
        <input type="hidden" name="logo" value="${e(clinic.logo)}">
        <label>${icon('camera',18)}Изменить логотип<input id="clinic-logo-input" name="logoFile" type="file" accept="image/png,image/jpeg,image/webp"></label></div>`:'';
      dialog=panel(title,`<form id="clinic-form" class="cp-fields">${logo}${template.innerHTML}</form>`,submit('clinic-form'));
    }
    dialog.addEventListener('close',()=>{if(root.isConnected)delete state.clinicDrafts[tab]});
  }
  root.onclick=ev=>{
    const btn=ev.target.closest('button[data-cp]');
    if(!btn||busy())return;
    const k=btn.dataset.cp;
    if(k==='staff'||k==='back'){
      state.clinicMobileSection=k==='staff'?'Врачи':'';
      state.clinicTab=state.clinicMobileSection||'Основная информация';
      state.profileArchive=false;
      render();window.scrollTo(0,0);return;
    }
    if(k==='clear'){search.value='';showDoctors();search.focus();return}
    if(k==='active'||k==='archive'){state.profileArchive=k==='archive';search.value='';showDoctors();return}
    if(k==='new'){openDoctor();return}
    if(k==='doctor'){openDoctor(doctors[Number(btn.dataset.index)]);return}
    if(Object.hasOwn(sections,k))openSection(k);
  };
}
