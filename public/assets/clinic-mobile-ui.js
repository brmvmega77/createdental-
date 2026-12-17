const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chevron = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const closeIcon = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
const backIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m14 5-7 7 7 7"/></svg>';
const checkIcon = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7 12 3 3 7-7" stroke="#fff" stroke-width="1.8" fill="none"/></svg>';

export const clinicSections = [
  {key:'Основная информация',label:'Данные клиники',description:'Реквизиты, адрес и график работы'},
  {key:'Контактные лица',label:'Контактные лица',description:'Контакт, должность и телефон'}, {key:'Безопасность',label:'Безопасность',description:'Доступ в кабинет и смена пароля'},
  {key:'Врачи',label:'Врачи',description:'Врачи клиники для заказов и нарядов'},
  {key:'Рабочие настройки',label:'Рабочие настройки',description:'Промокод, доставка и инструкции лаборатории'},
];

export function createClinicMobileUI({phone,phoneSheet=Boolean(phone),icon,menu,translate,getSnapshot,applyFilters,chooseStatus,chooseClinicSection,enabled=()=>true,filterFields=['work','status','month'],fieldTitles={}}) {
  const media=window.matchMedia('(max-width: 900px), ((pointer: coarse) and (hover: none) and (orientation: landscape) and (max-height: 560px))');
  let opener=null,dialog=null,draft=null,mode='',field='',returnAction='',bodyStyles=null,pageScroll=0;
  const optionsFor=(snapshot,key)=>snapshot.options?.[key]||snapshot[{status:'statuses',work:'works',month:'months',clinic:'clinics'}[key]]||[];
  const labelFor=(snapshot,key,value)=>optionsFor(snapshot,key).find(item=>item.value===value)?.label||value;
  const titles={status:'Статус заказа',work:'Тип работы',month:'Период заказа',clinic:'Клиника',...fieldTitles};
  const actionButton=(action,text,primary=false)=>`<button type="button" class="clinic-sheet-action${primary?' primary':''}" data-sheet-action="${action}">${text}</button>`;

  function unlockPage(){
    if(!bodyStyles)return;
    for(const [key,value] of Object.entries(bodyStyles))document.body.style[key]=value;
    bodyStyles=null;
    window.scrollTo(0,pageScroll);
  }
  function close({restoreFocus=true}={}){
    if(!dialog)return;
    const old=dialog;dialog=null;
    if(old.open)old.close();
    old.remove();unlockPage();
    const trigger=opener;opener=null;
    if(restoreFocus)requestAnimationFrame(()=>{
      // A quick tap into search must keep its focus after dismissing the sheet.
      if(dialog||document.activeElement!==document.body&&document.activeElement!==trigger)return;
      const target=trigger?.isConnected?trigger:document.querySelector(`[data-mobile-ui="${returnAction}"]`);
      target?.focus({preventScroll:true});
    });
  }
  function rowsMarkup(snapshot,key,selected){
    return `<div class="clinic-sheet-options" aria-label="${titles[key]}">${optionsFor(snapshot,key).map(option=>`<button type="button" class="clinic-sheet-option${selected===option.value?' selected':''}" data-sheet-value="${escapeHtml(option.value)}" aria-pressed="${selected===option.value}"><span class="clinic-sheet-option-text">${escapeHtml(option.label)}</span>${option.count===undefined?'':`<span class="clinic-sheet-count">${option.count}</span>`}<span class="clinic-sheet-check">${selected===option.value?checkIcon:'<span class="clinic-sheet-unchecked"></span>'}</span></button>`).join('')}</div>`;
  }
  function paint(){
    if(!dialog)return;
    if(menu&&(mode==='more'||mode==='order-actions')){
      const {title,rows}=menu(mode);
      dialog.innerHTML=`<header class="clinic-sheet-header"><h2 id="clinic-sheet-title">${title}</h2><button type="button" class="clinic-sheet-icon" data-sheet-action="close" aria-label="Закрыть">${closeIcon}</button></header><div class="clinic-sheet-scroll cp-menu">${rows}</div>`;
      translate?.(dialog);
      return;
    }
    if(mode==='calendar'){
      dialog.innerHTML='<header class="clinic-sheet-header"><h2 id="clinic-sheet-title">Календарь сроков</h2><button type="button" class="clinic-sheet-icon" data-sheet-action="close" aria-label="Закрыть">'+closeIcon+'</button></header><div class="clinic-sheet-scroll">'+phone.calendar()+'</div>';
      return;
    }
    const snapshot=phoneSheet?getSnapshot(draft):getSnapshot();
    const fieldIcon=key=>phone?'<i>'+icon(({work:'clinicLayers',status:'flag',month:'calendar',sort:'sort'})[key],21)+'</i>':'';
    const caption=phoneSheet?'Показать '+snapshot.total+' '+({one:'заказ',few:'заказа'}[new Intl.PluralRules('ru').select(snapshot.total)]||'заказов'):'Показать заказы';
    const picking=mode==='status'||Boolean(field),title=mode==='status'?'Статус заказа':field?titles[field]:'Фильтры';
    const body=picking?rowsMarkup(snapshot,field||'status',mode==='status'?snapshot.filters.status:draft[field]):`<div class="clinic-sheet-fields">${filterFields.map(key=>`<button type="button" class="clinic-sheet-field" data-sheet-field="${key}">${fieldIcon(key)}<span><small>${titles[key]}</small><strong>${escapeHtml(labelFor(snapshot,key,draft[key]))}</strong></span>${chevron}</button>`).join('')}</div>`;
    const footer=mode==='filters'&&!field?`<footer class="clinic-sheet-footer">${actionButton('reset','Сбросить')}${actionButton('apply',caption,true)}</footer>`:'';
    dialog.innerHTML=`<header class="clinic-sheet-header">${field?`<button type="button" class="clinic-sheet-icon" data-sheet-action="back" aria-label="Назад к фильтрам">${backIcon}</button>`:''}<h2 id="clinic-sheet-title">${title}</h2><button type="button" class="clinic-sheet-icon" data-sheet-action="close" aria-label="Закрыть">${closeIcon}</button></header><div class="clinic-sheet-scroll">${body}</div>${footer}`;
    dialog.querySelector('.clinic-sheet-scroll').scrollTop=0;
  }
  function focusSheet(selector){
    const target=dialog.querySelector(phoneSheet?'#clinic-sheet-title':selector);
    if(!target)return;
    if(phoneSheet)target.tabIndex=-1;
    target.focus({preventScroll:true});
  }
  function open(nextMode,trigger){
    if(!media.matches||!enabled())return;
    close({restoreFocus:false});
    opener=trigger;mode=nextMode;field='';returnAction=nextMode;draft=mode==='filters'||mode==='status'?{...getSnapshot().filters}:null;
    dialog=document.createElement('dialog');dialog.className=phoneSheet?'clinic-mobile-sheet cp-sheet':'clinic-mobile-sheet';
    dialog.setAttribute('aria-labelledby','clinic-sheet-title');
    function dismiss(){
      if(phoneSheet&&field){field='';paint();focusSheet('.clinic-sheet-field');return}
      close();
    }
    dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
    if(phoneSheet){
      let start=null;
      dialog.addEventListener('pointerdown',event=>{
        if(!event.target.closest('.clinic-sheet-header')||event.target.closest('button'))return;
        start=event.clientY;dialog.setPointerCapture(event.pointerId);
      });
      dialog.addEventListener('pointermove',event=>{
        if(start!==null)dialog.style.translate='0 '+Math.max(0,event.clientY-start)+'px';
      });
      function release(event){
        if(start===null)return;
        const down=event.clientY-start;
        start=null;dialog.style.translate='';
        if(event.type==='pointerup'&&down>52)dismiss();
      }
      dialog.addEventListener('pointerup',release);
      dialog.addEventListener('pointercancel',release);
    }
    dialog.addEventListener('keydown',event=>{
      if(event.key!=='Tab')return;
      const controls=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(control=>control.getClientRects().length);
      const first=controls[0],last=controls.at(-1);
      if(!first)return;
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
    });
    dialog.addEventListener('click',event=>{
      if(event.target===dialog){
        const r=dialog.getBoundingClientRect();
        if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismiss();
        return;
      }
      const button=event.target.closest('button');if(!button)return;
      if(button.closest('.cp-menu')){close({restoreFocus:button.dataset.action==='print-order'});return}
      if(phone&&button.dataset.phoneMonth){
        dialog.querySelector('.clinic-sheet-scroll').innerHTML=phone.calendar(Number(button.dataset.phoneMonth));return;
      }
      if(phone&&button.dataset.phoneDate){event.stopPropagation();close();phone.selectDay(button.dataset.phoneDate);return}
      if(button.hasAttribute('data-sheet-value')){
        const value=button.dataset.sheetValue;
        if(mode==='status'){close();chooseStatus(value);return}
        draft[field]=value;field='';paint();focusSheet('.clinic-sheet-field');return;
      }
      if(button.dataset.sheetField){field=button.dataset.sheetField;paint();focusSheet('[aria-pressed="true"]');return}
      const action=button.dataset.sheetAction;
      if(action==='close'){close();return}
      if(action==='back'){field='';paint();focusSheet('.clinic-sheet-field');return}
      if(action==='reset'){draft=Object.fromEntries(filterFields.map(key=>[key,key==='status'?'Все':'']));paint();focusSheet('[data-sheet-action="reset"]');return}
      if(action==='apply'){const selected={...draft};close();applyFilters(selected)}
    });
    document.body.append(dialog);paint();
    pageScroll=window.scrollY;
    bodyStyles=Object.fromEntries(['position','top','left','right','width','overflow'].map(key=>[key,document.body.style[key]]));
    Object.assign(document.body.style,{position:'fixed',top:`-${pageScroll}px`,left:'0',right:'0',width:'100%',overflow:'hidden'});
    dialog.showModal();
    focusSheet('[aria-pressed="true"],.clinic-sheet-field,.clinic-sheet-icon');
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-mobile-ui]');
    if(!button||!media.matches||!enabled())return;
    event.preventDefault();event.stopImmediatePropagation();
    if(button.dataset.mobileUi==='section'){chooseClinicSection?.(button.dataset.section);return}
    if(button.dataset.mobileUi==='clinic-back'){chooseClinicSection?.('');return}
    open(button.dataset.mobileUi,button);
  },true);
  media.addEventListener('change',()=>{if(!media.matches)close({restoreFocus:false})});

  return {
    close,
    get mobileClinic(){return Boolean(phone&&media.matches&&enabled())},
    controlsMarkup(snapshot=getSnapshot()){
      const selected=snapshot.statuses.find(item=>item.value===snapshot.filters.status)||snapshot.statuses[0];
      const active=filterFields.filter(key=>key==='status'?snapshot.filters[key]!=='Все':Boolean(snapshot.filters[key])).length;
      return `<div class="clinic-mobile-order-controls"><button type="button" class="clinic-mobile-status-trigger" data-mobile-ui="status" aria-haspopup="dialog"><span>${escapeHtml(selected.label)}</span>${phoneSheet?'<b>'+snapshot.total+'</b>':''}<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><button type="button" class="clinic-mobile-filter-trigger${active?' active':''}" data-mobile-ui="filters" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${phoneSheet?'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z':'M4 5h16l-6 7v6l-4 2v-8z'}"/></svg><span>Фильтры${active?` · ${active}`:''}</span></button></div>`;
    },
    sectionsMarkup(openSection){
      return `<div class="clinic-mobile-sections${openSection?' section-open':''}" aria-label="Разделы настроек клиники">${clinicSections.map(section=>`<button type="button" data-mobile-ui="section" data-section="${section.key}"><span><strong>${section.label}</strong><small>${section.description}</small></span>${chevron}</button>`).join('')}</div>`;
    },
  };
}
