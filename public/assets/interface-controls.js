import './password-visibility.js?v=password-eye-20261116-1';
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const chevron='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

export function promoAccordionMarkup(promo,index,body,open=false){
  return `<details class="tech-promo-card tech-promo-accordion" name="tech-promo-accordion" data-tech-promo-index="${index}"${open?' open':''}><summary><span class="promo-summary-title"><strong data-promo-summary-code>${escape(promo.code||'Новый промокод')}</strong><small data-promo-summary-name>${escape(promo.name||'')}</small></span><span class="promo-summary-status" data-promo-summary-status>${promo.active!==false?'Активен':'Отключён'}</span>${chevron}</summary><div class="tech-promo-body">${body}</div></details>`;
}

export function downwardMenuLayout(rect,viewport){
  const inset=8,gap=6,width=Math.min(Math.max(rect.width,160),viewport.width-inset*2);
  return {top:rect.bottom+gap,left:Math.max(inset,Math.min(rect.left,viewport.width-width-inset)),width,maxHeight:Math.max(36,Math.min(280,viewport.height-rect.bottom-gap-inset))};
}

export function installDialogDismissal(doc){
  const win=doc.defaultView;
  if(!win||doc.documentElement.dataset.dialogDismissal==='ready')return;
  doc.documentElement.dataset.dialogDismissal='ready';
  let backdropPress=null;
  function isBackdrop(event,dialog){
    if(event.target!==dialog||!dialog.matches(':modal'))return false;
    const rect=dialog.getBoundingClientRect();
    return event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom;
  }
  doc.addEventListener('pointerdown',event=>{
    const dialog=event.target;
    backdropPress=event.button===0&&dialog instanceof win.HTMLDialogElement&&isBackdrop(event,dialog)?dialog:null;
  },true);
  doc.addEventListener('pointercancel',()=>{backdropPress=null},true);
  doc.addEventListener('click',event=>{
    const dialog=backdropPress;
    backdropPress=null;
    if(!dialog||!isBackdrop(event,dialog))return;
    event.preventDefault();
    event.stopPropagation();
    if(dialog.dispatchEvent(new win.Event('cancel',{cancelable:true})))dialog.close();
  },true);

}

export function installDownwardSelects(root){
  const doc=root.ownerDocument||root,win=doc.defaultView;
  if(!win||doc.documentElement.dataset.downwardSelects==='ready')return;
  doc.documentElement.dataset.downwardSelects='ready';
  const registry=new Map();let active=null,sequence=0,queued=false,typeBuffer='',typeTimer;
  const viewport=()=>({width:win.visualViewport?.width||win.innerWidth,height:win.visualViewport?.height||win.innerHeight});
  const choices=select=>[...select.options].filter(option=>!option.hidden).map(option=>({option,index:option.index,disabled:option.disabled||option.parentElement?.disabled===true}));
  const labelFor=select=>{
    if(select.getAttribute('aria-label'))return select.getAttribute('aria-label');
    if(select.labels?.length){const label=select.labels[0].cloneNode(true);label.querySelectorAll('select,.down-select').forEach(el=>el.remove());return label.textContent.trim();}
    return select.name||'Выберите значение';
  };
  function close(focus=false){
    if(!active)return;const item=active;active=null;item.button.setAttribute('aria-expanded','false');item.button.removeAttribute('aria-activedescendant');item.panel.remove();if(focus&&item.button.isConnected)item.button.focus();
  }
  function position(){
    if(!active||active.inlineFilter)return;const rect=active.button.getBoundingClientRect(),view=viewport();
    if(!active.button.isConnected||rect.bottom<0||rect.top>view.height){close();return;}
    const layout=downwardMenuLayout(rect,view);Object.assign(active.panel.style,{top:layout.top+'px',left:layout.left+'px',width:layout.width+'px',maxHeight:layout.maxHeight+'px'});
  }
  function highlight(item,index){
    item.activeIndex=index;item.panel.querySelectorAll('[role="option"]').forEach(row=>row.classList.toggle('is-focused',Number(row.dataset.optionIndex)===index));
    const row=item.panel.querySelector(`[data-option-index="${index}"]`);if(row){item.button.setAttribute('aria-activedescendant',row.id);row.scrollIntoView({block:'nearest'});}
  }
  function sync(item){
    const {select,button,text,error}=item,option=select.options[select.selectedIndex],value=option?.textContent||'Выберите значение';
    if(text.textContent!==value)text.textContent=value;
    button.title=value;button.disabled=select.matches(':disabled');button.setAttribute('aria-required',String(select.required));
    item.wrapper.hidden=select.hidden||win.getComputedStyle(select).display==='none';
    if(select.validity.valid){button.removeAttribute('aria-invalid');error.hidden=true;}
    if(active===item&&button.disabled)close();
  }
  function choose(item,index){
    const option=item.select.options[index];if(!option||option.disabled||option.parentElement?.disabled||item.select.matches(':disabled'))return;
    const changed=item.select.selectedIndex!==index;item.select.selectedIndex=index;sync(item);close(true);
    if(changed){item.select.dispatchEvent(new win.Event('input',{bubbles:true}));item.select.dispatchEvent(new win.Event('change',{bubbles:true}));}
  }
  function populate(item){
    item.panel.replaceChildren();let group='';
    const manage=item.select.required&&item.select.closest('.doctor-choice-field')?.querySelector('[data-action="doctor-manage"]');
    const list=manage?doc.createElement('div'):item.panel;
    if(manage){
      item.panel.classList.add('doctor-menu');
      item.panel.removeAttribute('role');
      list.id=item.panel.id+'-list';
      list.setAttribute('role','listbox');
      list.setAttribute('aria-label',item.button.getAttribute('aria-label'));
      item.button.setAttribute('aria-controls',list.id);
      const footer=manage.cloneNode(true);
      footer.addEventListener('keydown',event=>{
        if(event.key==='Escape'||event.key==='Tab'){
          if(event.key==='Escape'||event.shiftKey)event.preventDefault();
          close(true);
        }
      });
      item.panel.append(list,footer);
    }
    for(const entry of choices(item.select)){
      const caption=entry.option.parentElement?.tagName==='OPTGROUP'?entry.option.parentElement.label:'';
      if(caption&&caption!==group){const heading=doc.createElement('div');heading.className='down-select-group';heading.textContent=caption;heading.setAttribute('role','presentation');list.append(heading);}group=caption;
      const row=doc.createElement('div');row.className='down-select-option';row.id=item.panel.id+'-option-'+entry.index;row.setAttribute('role','option');row.setAttribute('aria-selected',String(entry.index===item.select.selectedIndex));row.setAttribute('aria-disabled',String(entry.disabled));row.dataset.optionIndex=entry.index;row.textContent=entry.option.textContent;
      if(manage){
        const {initials,name,specialty}=entry.option.dataset;
        row.innerHTML=`<span class="doctor-avatar" aria-hidden="true">${escape(initials)}</span><span class="doctor-caption"><strong>${escape(name)}</strong>${specialty?`<small>${escape(specialty)}</small>`:''}</span>`;
      }
      row.addEventListener('pointerdown',event=>event.preventDefault());row.addEventListener('click',event=>{if(item.inlineFilter)event.preventDefault();choose(item,entry.index)});list.append(row);
    }
  }
  function open(item){
    if(item.select.matches(':disabled'))return;close();sync(item);
    if(!item.inlineFilter&&viewport().height-item.button.getBoundingClientRect().bottom<180)item.button.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    populate(item);active=item;(item.inlineFilter?item.wrapper:item.editor||doc.body).append(item.panel);item.button.setAttribute('aria-expanded','true');position();
    const enabled=choices(item.select).filter(entry=>!entry.disabled);highlight(item,enabled.some(entry=>entry.index===item.select.selectedIndex)?item.select.selectedIndex:enabled[0]?.index??-1);
  }
  function keydown(item,event){
    if(item.select.matches(':disabled'))return;
    const keys=['ArrowDown','ArrowUp','Home','End','Enter',' ','Escape'];
    if(event.key==='Tab'){
      const footer=active===item&&!event.shiftKey&&item.panel.querySelector('.doctor-manage-link');
      if(footer){event.preventDefault();footer.focus();return;}
      close();return;
    }
    if(keys.includes(event.key))event.preventDefault();
    if(event.key==='Escape'){close(true);return;}
    if(event.key==='Enter'||event.key===' '){active===item?choose(item,item.activeIndex):open(item);return;}
    if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      if(active!==item){open(item);return;}
      const enabled=choices(item.select).filter(entry=>!entry.disabled),current=enabled.findIndex(entry=>entry.index===item.activeIndex);
      const next=event.key==='Home'?0:event.key==='End'?enabled.length-1:Math.max(0,Math.min(enabled.length-1,current+(event.key==='ArrowDown'?1:-1)));if(enabled[next])highlight(item,enabled[next].index);return;
    }
    if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){if(active!==item)open(item);typeBuffer+=event.key.toLocaleLowerCase();win.clearTimeout(typeTimer);typeTimer=win.setTimeout(()=>{typeBuffer=''},650);const found=choices(item.select).find(entry=>!entry.disabled&&entry.option.textContent.trim().toLocaleLowerCase().startsWith(typeBuffer));if(found)highlight(item,found.index);}
  }
  function enhance(select){
    if(registry.has(select)||select.multiple||select.size>1||select.dataset.nativeSelect!==undefined)return;
    const style=win.getComputedStyle(select),rect=select.getBoundingClientRect(),label=labelFor(select),wrapper=doc.createElement('span');wrapper.className='down-select';
    const parent=select.parentElement,stretch=parent?.tagName==='LABEL'||parent?.classList.contains('field');
    if(stretch)wrapper.style.width='100%';else if(rect.width)wrapper.style.width=rect.width+'px';
    wrapper.style.flex=style.flex;wrapper.style.gridColumn=style.gridColumn;wrapper.style.minWidth='0';
    const button=doc.createElement('button');button.type='button';button.className='down-select-trigger';button.setAttribute('role','combobox');button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');button.setAttribute('aria-label',label);button.style.font=style.font;button.style.height=(rect.height||parseFloat(style.height)||42)+'px';
    const text=doc.createElement('span');text.className='down-select-value';button.append(text);button.insertAdjacentHTML('beforeend',chevron);
    const panel=doc.createElement('div');panel.className='down-select-menu';panel.id='down-select-menu-'+(++sequence);panel.setAttribute('role','listbox');panel.setAttribute('aria-label',label);button.setAttribute('aria-controls',panel.id);
    const error=doc.createElement('span');error.className='down-select-error';error.hidden=true;error.setAttribute('role','alert');
    const item={select,wrapper,button,text,panel,error,activeIndex:-1,editor:select.closest('dialog.profile-editor'),inlineFilter:select.closest('.clinic-order-filter')};registry.set(select,item);
    select.before(wrapper);wrapper.append(select,button,error);select.classList.add('down-select-native');select.setAttribute('aria-hidden','true');select.tabIndex=-1;
    button.addEventListener('click',event=>{event.preventDefault();active===item?close():open(item)});button.addEventListener('keydown',event=>keydown(item,event));
    select.addEventListener('change',()=>{sync(item);if(active===item){populate(item);highlight(item,select.selectedIndex)}});
    select.addEventListener('focus',()=>button.focus());
    select.addEventListener('invalid',event=>{event.preventDefault();button.setAttribute('aria-invalid','true');error.textContent=select.validationMessage;error.hidden=false;button.focus()});sync(item);
  }
  function scan(){
    queued=false;for(const [select,item] of registry)if(!select.isConnected){if(active===item)close();registry.delete(select)}
    doc.querySelectorAll('select').forEach(enhance);
  }
  const observer=new win.MutationObserver(records=>{
    let needsScan=false;const changed=new Set();
    for(const record of records){const target=record.target.nodeType===1?record.target:record.target.parentElement,select=target?.closest('select');if(select&&registry.has(select))changed.add(registry.get(select));
      if(record.type==='attributes'&&target?.tagName==='FIELDSET')target.querySelectorAll('select').forEach(child=>{if(registry.has(child))changed.add(registry.get(child))});
      if(record.type==='childList'&&[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.matches('select')||node.querySelector('select'))))needsScan=true;
    }
    for(const item of changed){sync(item);if(active===item){populate(item);highlight(item,item.select.selectedIndex);position()}}
    if(needsScan&&!queued){queued=true;win.queueMicrotask(scan)}
  });
  observer.observe(doc.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','label','required','hidden']});
  function labeledItem(target){
    if(target.closest?.('button,a,input,select,textarea,[contenteditable="true"]'))return null;
    return registry.get(target.closest?.('label')?.control);
  }
  doc.addEventListener('click',event=>{
    const item=labeledItem(event.target);
    if(!item||event.defaultPrevented)return;
    event.preventDefault();
    if(item.button.disabled)return;
    item.button.focus();
    item.button.click();
  });
  doc.addEventListener('pointerdown',event=>{
    // Keep the next field under the pointer until its click opens it.
    if(active?.inlineFilter?.contains(event.target))return;
    if(active?.editor===event.target){
      const rect=event.target.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)return;
    }
    if(active&&!active.wrapper.contains(event.target)&&!active.panel.contains(event.target)&&labeledItem(event.target)!==active)close();
  },true);
  doc.addEventListener('cancel',event=>{
    if(active?.editor===event.target){event.preventDefault();close(true)}
  },true);
  doc.addEventListener('reset',()=>win.setTimeout(()=>{for(const item of registry.values())sync(item)},0));
  win.addEventListener('scroll',position,true);win.addEventListener('resize',position);scan();
}

if(typeof document!=='undefined'){
  installDialogDismissal(document);
  installDownwardSelects(document);
}
