import {portalToken} from '../../portal-client.js?v=load-timeout-20261115-1';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const button=(action,label)=>`<button type="button" class="btn outline" data-doctor-link-action="${action}">${label}</button>`;

export function doctorTelegramMarkup(id){
  return `<details class="doctor-telegram" data-doctor-link="${escape(id)}"><summary>Telegram врача</summary><div data-doctor-link-content aria-live="polite"></div></details>`;
}

function paint(panel,result){
  const area=panel.querySelector('[data-doctor-link-content]');
  let content;
  if(result.state==='linked'){
    content='<p>Подключён '+escape(result.account)+'</p>'+button('unlink','Отключить Telegram');
  }else if(result.state==='confirm'){
    panel.dataset.confirmKey=result.confirmKey;
    content='<p>Проверьте аккаунт врача: <strong>'+escape(result.account)+'</strong></p>'+button('confirm','Подтвердить аккаунт')+button('unlink','Отменить привязку');
  }else if(result.state==='invited'){
    content='<p>Передайте ссылку лично врачу. Она действует 10 минут. Когда врач нажмёт «Старт» в Гарри, обновите статус и подтвердите его аккаунт.</p>';
    if(panel.dataset.invite)content+='<label class="field"><span>Ссылка для врача</span><input type="text" readonly value="'+escape(panel.dataset.invite)+'"></label>'+button('copy','Скопировать ссылку');
    content+=button('status','Обновить статус')+button('invite','Новая ссылка');
  }else{
    content='<p>Привяжите аккаунт, чтобы врач мог согласовывать свои заказы в Telegram.</p>'+button('invite','Создать ссылку');
  }
  area.innerHTML=content;
}
async function update(panel,action){
  if(panel.dataset.busy)return;
  panel.dataset.busy='1';
  const area=panel.querySelector('[data-doctor-link-content]'),token=portalToken();
  try{
    if(action==='copy'){
      const input=area.querySelector('input');input.select();
      try{await navigator.clipboard.writeText(input.value);area.querySelector('[data-doctor-link-action="copy"]').textContent='Скопировано'}catch{input.focus();input.select()}
      return;
    }
    const response=await fetch('/api/clinic/doctors/'+encodeURIComponent(panel.dataset.doctorLink)+'/telegram',{
      method:action==='status'?'GET':'POST',cache:'no-store',headers:{'X-Portal-Token':token,'Content-Type':'application/json'},
      ...(action==='status'?{}:{body:JSON.stringify({action,confirmKey:panel.dataset.confirmKey})})
    });
    const data=await response.json();
    if(!panel.isConnected||portalToken()!==token)return;
    if(!response.ok)throw Error(data.error||'Не удалось загрузить привязку');
    if(data.url)panel.dataset.invite=data.url;
    if(data.state!=='invited')delete panel.dataset.invite;
    paint(panel,data);
  }catch(error){area.innerHTML='<p role="alert">'+escape(error.message)+'</p>'+button('status','Обновить статус')}
  finally{delete panel.dataset.busy}
}

if(typeof document!=='undefined'){
  document.addEventListener('toggle',event=>{
    if(event.target.matches?.('[data-doctor-link]')&&event.target.open)void update(event.target,'status');
  },true);
  document.addEventListener('click',event=>{
    const action=event.target.closest?.('[data-doctor-link-action]');
    if(action)void update(action.closest('[data-doctor-link]'),action.dataset.doctorLinkAction);
  });
}
