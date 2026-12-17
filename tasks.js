export const taskStatuses=[
  {key:'backlog',label:'Бэклог'},
  {key:'in_progress',label:'В процессе'},
  {key:'review',label:'На проверке'},
  {key:'done',label:'Сделано'}
];
export const taskPriorities=[
  {key:'low',label:'Низкий'},
  {key:'normal',label:'Обычный'},
  {key:'high',label:'Высокий'},
  {key:'urgent',label:'Срочный'}
];
export const taskStatusLabel=status=>taskStatuses.find(item=>item.key===status)?.label||'Бэклог';
export const taskPriorityLabel=priority=>taskPriorities.find(item=>item.key===priority)?.label||'Обычный';
export const nextTaskStatus=status=>taskStatuses[Math.min(taskStatuses.length-1,Math.max(0,taskStatuses.findIndex(item=>item.key===status)+1))]?.key||'backlog';
export const previousTaskStatus=status=>taskStatuses[Math.max(0,taskStatuses.findIndex(item=>item.key===status)-1)]?.key||'backlog';
export const taskIsOverdue=(task,now=new Date())=>Boolean(task.dueDate&&task.status!=='done'&&new Date(`${task.dueDate}T23:59:59`).getTime()<now.getTime());
export const taskDateLabel=value=>value?new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}):'Без срока';

// A nested modal keeps the picker above the form and traps Escape and outside taps.
export function openTaskPicker(trigger,inline=null,renderLevel=null){
  const field=trigger.previousElementSibling;
  const calendar=trigger.dataset.taskPicker==='date';
  const picker=inline||document.createElement('dialog');
  picker.classList.add('task-picker');
  picker.setAttribute('aria-label',calendar?'Срок задачи':'Приоритет');
  if(!inline)document.body.append(picker);
  const localKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const today=new Date(),tomorrow=new Date();
  tomorrow.setDate(today.getDate()+1);
  const month=field.value&&calendar?new Date(field.value+'T12:00:00'):new Date();
  month.setDate(1);
  function paintMonth(){
    const y=month.getFullYear(),m=month.getMonth();
    const label=month.toLocaleString('ru-RU',{month:'long'})+' '+y;
    const days=new Date(y,m+1,0).getDate();
    let grid=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span>'+d+'</span>').join('');
    grid+='<i></i>'.repeat((month.getDay()+6)%7);
    for(let i=1;i<=days;i++){
      const d=new Date(y,m,i),key=localKey(d);
      grid+='<button type="button" data-choice="'+key+'" aria-label="'+taskDateLabel(key)+'" aria-pressed="'+(key===field.value)+'" '+(key===localKey(today)?'aria-current="date"':'')+'>'+i+'</button>';
    }
    picker.innerHTML='<section><div class="tp-head"><strong aria-live="polite">'+label+'</strong><button type="button" data-step="-1" aria-label="Предыдущий месяц">‹</button><button type="button" data-step="1" aria-label="Следующий месяц">›</button></div><div class="tp-days">'+grid+'</div><div class="tp-actions"><button type="button" data-choice="'+localKey(today)+'">Сегодня</button><button type="button" data-choice="'+localKey(tomorrow)+'">Завтра</button><button type="button" data-choice="">Без срока</button></div></section>';
  }
  if(calendar)paintMonth();
  else{
    picker.classList.add('tp-level');
    if(renderLevel){
      picker.classList.add('tp-worker');
      picker.style.fontFamily=getComputedStyle(trigger).fontFamily;
    }
    picker.innerHTML='<section>'+taskPriorities.map(({label},i)=>'<button type="button" data-choice="'+i+'" aria-pressed="'+(field.value===String(i))+'">'+(renderLevel?renderLevel(i):label)+'</button>').join('')+'</section>';
  }
  if(inline){
    trigger.onclick=()=>{
      month.setTime(field.value?new Date(field.value+'T12:00:00').getTime():Date.now());
      month.setDate(1);
      paintMonth();
      picker.querySelector('[aria-pressed=true],[aria-current]')?.focus({preventScroll:true});
    };
  }
  function position(){
    const view=window.visualViewport;
    const bottom=(view?.offsetTop||0)+(view?.height||innerHeight)-10;
    const r=trigger.getBoundingClientRect(),w=picker.offsetWidth;
    picker.style.maxHeight='';
    const h=picker.offsetHeight;
    // Keep the entire form stationary. On very short screens only the picker scrolls.
    const below=r.bottom+6;
    const top=bottom-below>=Math.min(h,220)?below:Math.max(10,bottom-h);
    picker.style.maxHeight=Math.max(36,bottom-top)+'px';
    picker.style.top=top+'px';
    picker.style.left=Math.max(8,Math.min(innerWidth-w-8,calendar?r.right-w:r.left))+'px';
  }
  picker.onclick=e=>{
    if(e.target===picker){if(!inline)picker.close();return}
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.step){
      month.setMonth(month.getMonth()+Number(b.dataset.step));
      paintMonth();if(!inline)position();
      picker.querySelector('[data-step="'+b.dataset.step+'"]').focus({preventScroll:true});
      return;
    }
    field.value=b.dataset.choice;
    if(renderLevel)trigger.querySelector('.priority').outerHTML=renderLevel(Number(field.value));
    else trigger.querySelector('span').textContent=calendar?taskDateLabel(field.value):taskPriorities[Number(field.value)].label;
    if(inline){
      if(field.value)month.setTime(new Date(field.value.slice(0,7)+'-01T12:00:00').getTime());
      paintMonth();
      trigger.focus({preventScroll:true});
    }else picker.close();
  };
  if(inline)return;
  trigger.setAttribute('aria-expanded','true');
  picker.onclose=()=>{
    window.visualViewport?.removeEventListener('resize',position);
    window.removeEventListener('resize',position);
    trigger.setAttribute('aria-expanded','false');
    picker.remove();
  };
  window.visualViewport?.addEventListener('resize',position);
  window.addEventListener('resize',position);
  picker.showModal();
  position();
  picker.querySelector('[aria-pressed=true],.tp-days [aria-current]')?.focus({preventScroll:true});
}

const clip='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="M21 11 12 20a6 6 0 0 1-8-9l9-9a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9"/></svg>';
export function taskFileCount(task){
  const n=task.attachments?.length;
  return n?'<span class="tf-count" aria-label="Вложений '+n+'">'+clip+n+'</span>':'';
}
export function mountTaskFiles(form,task,portalToken){
  const box=form.querySelector('.task-files'),token=portalToken();
  const queue=[];
  const dialog=form.closest('dialog,.task-create-backdrop')||form;
  function pasteFiles(event){
    if(event.defaultPrevented||!box.isConnected||!dialog.getClientRects().length)return;
    if(!dialog.contains(event.target)&&event.target!==document.body)return;
    const files=event.clipboardData?.files;
    if(!files?.length)return;
    event.preventDefault();
    add(files);
  }
  document.addEventListener('paste',pasteFiles);
  const observer=new MutationObserver(()=>{
    if(box.isConnected)return;
    observer.disconnect();
    document.removeEventListener('paste',pasteFiles);
    for(const entry of queue){entry.cancelled=true;entry.xhr?.abort()}
  });
  observer.observe(form.closest('#app'),{childList:true,subtree:true});
  const size=n=>n<1024?n+' Б':n<1048576?Math.ceil(n/1024)+' КБ':(n/1048576).toLocaleString('ru',{maximumFractionDigits:1})+' МБ';
  box.innerHTML='<div class="tf-title">Файлы</div><div class="tf-list"></div><button type="button" class="tf-drop">'+clip+'<span><b>Добавить файлы</b><span class="tf-hint"> или перетащить сюда</span><small>Яндекс Диск · до 200 МБ на файл</small></span></button><input type="file" multiple hidden><div class="tf-message" role="alert"></div>';
  const list=box.querySelector('.tf-list'),input=box.querySelector('input'),drop=box.querySelector('.tf-drop'),message=box.querySelector('.tf-message');
  const submit=form.querySelector('[type=submit]');
  const original=submit.textContent;
  const sync=()=>{
    submit.disabled=queue.some(item=>!item.id);
    submit.textContent=queue.length&&original==='Готово'?'Сохранить':original;
    const edit=form.querySelector('.edit');
    if(edit)edit.hidden=queue.length>0;
  };
  form.pendingTaskFiles=()=>queue.map(item=>item.id);
  async function api(endpoint,body){
    if(portalToken()!==token)throw Error('Сеанс изменился');
    const res=await fetch('/api/uploads/task/'+endpoint,{method:body?'POST':'GET',headers:{'X-Portal-Token':token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(60000)});
    if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Попробуйте ещё раз');
    return body?res.json():res.blob();
  }
  function row(file,stored){
    const el=document.createElement('div');
    el.className='tf-file';
    el.innerHTML='<span class="tf-ext"></span><div><b></b><small></small></div><button type="button" class="tf-retry" hidden>Повторить</button><button type="button" class="tf-action"></button>';
    el.querySelector('.tf-ext').textContent=file.name.split('.').pop().slice(0,4).toUpperCase();
    el.querySelector('b').textContent=file.name;
    el.querySelector('b').title=file.name;
    const status=el.querySelector('small'),action=el.querySelector('.tf-action'),retry=el.querySelector('.tf-retry');
    status.textContent=size(file.size);
    action.setAttribute('aria-label',(stored?'Скачать ':'Убрать ')+file.name);
    list.append(el);
    if(stored){
      action.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2V16M6 10L12 16L18 10M3 16V21H21V16"/></svg>';
      action.onclick=async()=>{
        action.disabled=true;status.textContent='Скачивание…';
        try{
          const blob=await api(file.id+'?task='+encodeURIComponent(task.id));
          const link=document.createElement('a');
          link.href=URL.createObjectURL(blob);link.download=file.name;link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),60000);
          status.textContent=size(file.size);
        }catch{status.textContent='Не удалось скачать. Повторите ещё раз'}
        finally{action.disabled=false}
      };
      return;
    }
    const item={file};
    queue.push(item);
    action.textContent='×';
    action.onclick=()=>{
      queue.splice(queue.indexOf(item),1);item.cancelled=true;item.xhr?.abort();el.remove();message.textContent='';sync();
    };
    async function upload(){
      el.classList.remove('tf-error');retry.hidden=true;
      status.textContent='Подготовка…';sync();
      try{
        const prepared=await api('init',{name:file.name,size:file.size});
        if(item.cancelled||!box.isConnected)return;
        await new Promise((resolve,reject)=>{
          const xhr=item.xhr=new XMLHttpRequest();
          xhr.open(prepared.method,prepared.href);
          xhr.timeout=30*60*1000;
          xhr.upload.onprogress=e=>{
            const percent=Math.min(99,Math.round(100*e.loaded/file.size));
            status.textContent=size(file.size)+' · '+percent+'%';
            el.style.setProperty('--tf-progress',percent+'%');
          };
          const failed=()=>reject(Error('Не удалось загрузить на Диск'));
          xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():failed();
          xhr.onabort=xhr.onerror=xhr.ontimeout=failed;
          xhr.send(file);
        });
        if(item.cancelled)return;
        status.textContent='Проверка…';
        await api(prepared.id,{});
        item.id=prepared.id;status.textContent=size(file.size)+' · Загружен';
      }catch(error){
        el.classList.add('tf-error');status.textContent=error.message;retry.hidden=false;
      }finally{el.style.removeProperty('--tf-progress');sync()}
    }
    retry.onclick=upload;
    void upload();
  }
  for(const file of task?.attachments||[])row(file,true);
  function add(files){
    message.textContent='';
    for(const file of files){
      if(queue.length>=20){message.textContent='За раз можно добавить до 20 файлов';break}
      if(!file.size||file.size>200*1024*1024){message.textContent=file.name+(file.size?' больше 200 МБ':' — пустой файл');continue}
      if(queue.some(q=>q.file.name===file.name&&q.file.size===file.size&&q.file.lastModified===file.lastModified)){message.textContent='Этот файл уже выбран';continue}
      row(file,false);
    }
  }
  const toolbar=form.querySelector('.wt-tools');
  if(toolbar){
    toolbar.append(drop);
    drop.querySelector('span').textContent='Файлы';
    drop.title='Добавить или перетащить файлы · Яндекс Диск · до 200 МБ на файл';
    drop.setAttribute('aria-label',drop.title);
  }
  drop.onclick=()=>input.click();
  input.onchange=()=>{add(input.files);input.value=''};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('tf-over')};
  drop.ondragleave=()=>drop.classList.remove('tf-over');
  drop.ondrop=e=>{e.preventDefault();e.stopPropagation();drop.classList.remove('tf-over');add(e.dataTransfer.files)};
}
