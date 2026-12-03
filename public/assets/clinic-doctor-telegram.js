import {portalToken} from '../../portal-client.js?v=load-timeout-20261115-1';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const button=(action,label)=>`<button type="button" class="btn outline" data-doctor-link-action="${action}">${label}</button>`;

export function doctorTelegramMarkup(id,handleOnly=false){
  return `<details class="doctor-telegram" data-doctor-link="${escape(id)}"${handleOnly?' data-handle-only':''}><summary>Telegram врача</summary><div data-doctor-link-content aria-live="polite"></div></details>`;
}

function paint(panel,result){
  const area=panel.querySelector('[data-doctor-link-content]');
  const handleOnly=panel.hasAttribute('data-handle-only');
  let content;
  if(result.state==='linked'){
    content='<p>Подключён '+escape(result.account)+'</p>'+(handleOnly?'':button('unlink','Отключить Telegram'));
  }else if(result.state==='confirm'&&!handleOnly){
    panel.dataset.confirmKey=result.confirmKey;
    content='<p>Проверьте аккаунт врача: <strong>'+escape(result.account)+'</strong></p>'+button('confirm','Подтвердить аккаунт')+button('unlink','Отменить привязку');
  }else{
    const saved=result.state==='saved';
    content='<form data-doctor-handle-form class="doctor-handle-form"><label class="field"><span>Имя пользователя в Telegram</span><input name="handle" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="100" required placeholder="@ivan_petrov" value="'+(saved?'@'+escape(result.handle):'')+'"></label><button type="submit" class="btn primary">Сохранить</button></form>';
    if(handleOnly&&result.state==='confirm')content+='<p>Клиника может подтвердить аккаунт '+escape(result.account)+'. Сохранение ника заменит этот запрос.</p>';
    if(handleOnly&&result.state==='invited')content+='<p>Клиника уже создала приглашение. Сохранение ника отменит ссылку.</p>';
    if(saved)content+='<p role="status">Ник сохранён. Когда врач нажмёт кнопку решения по CAD в чате клиники, Гарри запомнит его аккаунт.</p>'+(handleOnly?'':button('unlink','Убрать ник'));
    if(!handleOnly&&result.state==='none')content+=button('invite','У врача нет ника');
    if(!handleOnly&&result.state==='invited'){
      content+='<p>Передайте ссылку врачу. После запуска Гарри обновите статус и подтвердите аккаунт.</p>';
      if(panel.dataset.invite)content+='<label class="field"><span>Ссылка на 10 минут</span><input readonly value="'+escape(panel.dataset.invite)+'"></label>'+button('copy','Скопировать ссылку');
      content+=button('status','Обновить статус')+button('invite','Новая ссылка');
    }
  }
  area.innerHTML=content;
}
async function update(panel,action){
  if(panel.dataset.busy)return;
  panel.dataset.busy='1';
  const area=panel.querySelector('[data-doctor-link-content]'),token=portalToken();
  try{
    area.querySelector('[role="alert"]')?.remove();
    if(action==='copy'){
      const input=area.querySelector('input[readonly]');input.select();
      try{await navigator.clipboard.writeText(input.value);area.querySelector('[data-doctor-link-action="copy"]').textContent='Скопировано'}catch{input.focus();input.select()}
      return;
    }
    const response=await fetch('/api/clinic/doctors/'+encodeURIComponent(panel.dataset.doctorLink)+'/telegram',{
      method:action==='status'?'GET':'POST',cache:'no-store',headers:{'X-Portal-Token':token,'Content-Type':'application/json'},
      ...(action==='status'?{}:{body:JSON.stringify({action,confirmKey:panel.dataset.confirmKey,...(action==='handle'?{handle:area.querySelector('[name="handle"]').value}:{})})})
    });
    const data=await response.json();
    if(!panel.isConnected||portalToken()!==token)return;
    if(!response.ok)throw Error(data.error||'Не удалось загрузить привязку');
    if(data.url)panel.dataset.invite=data.url;
    if(data.state!=='invited')delete panel.dataset.invite;
    paint(panel,data);
  }catch(error){
    if(action==='handle'){
      area.insertAdjacentHTML('beforeend','<p role="alert">'+escape(error.message)+'</p>');
      area.querySelector('input')?.focus();return;
    }
    area.innerHTML='<p role="alert">'+escape(error.message)+'</p>'+button('status','Обновить статус')}
  finally{delete panel.dataset.busy}
}

if(typeof document!=='undefined'){
  document.addEventListener('toggle',event=>{
    if(event.target.matches?.('[data-doctor-link]')&&event.target.open)void update(event.target,'status');
  },true);
  document.addEventListener('submit',event=>{
    if(!event.target.matches('[data-doctor-handle-form]'))return;
    event.preventDefault();
    void update(event.target.closest('[data-doctor-link]'),'handle');
  });
  document.addEventListener('click',event=>{
    const action=event.target.closest?.('[data-doctor-link-action]');
    if(action)void update(action.closest('[data-doctor-link]'),action.dataset.doctorLinkAction);
  });
}
