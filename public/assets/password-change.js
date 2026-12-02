const management=document.documentElement.dataset.basePath==='/management';
const endpoint=management?'/management/api/password-change':'/api/auth/password-change';
let currentDialog=null;
let lastRequest=null;

function portalToken(){return localStorage.getItem('create-dental-portal-token')||sessionStorage.getItem('create-dental-portal-token')||'';}
async function request(path,body){
  const res=await fetch(path,{method:body?'POST':'GET',cache:'no-store',headers:{'Content-Type':'application/json',...(!management?{'X-Portal-Token':portalToken()}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await res.json();
  if(!res.ok&&!data.needsCurrent)throw new Error(data.error?.message||data.error||'Не удалось проверить запрос.');
  return data;
}

function openPasswordDialog(trigger){
  if(currentDialog?.open)return;
  const dialog=document.createElement('dialog');
  currentDialog=dialog;
  dialog.className='tech-dialog password-change-dialog';
  dialog.setAttribute('aria-labelledby','password-change-title');
  dialog.innerHTML='<header><h2 id="password-change-title">Сменить пароль</h2><button class="btn outline" type="button" aria-label="Закрыть" data-close>×</button></header><form><label class="field"><span>Новый пароль</span><input name="password" type="password" required autocomplete="new-password" maxlength="200"></label><label class="field" hidden><span>Текущий пароль для первого подключения Феликса</span><input name="current" type="password" autocomplete="current-password" maxlength="200"></label><p class="form-error" role="alert"></p><footer><button class="btn primary" type="submit">Далее</button></footer></form><section hidden><p data-instruction></p><strong class="password-confirm-code"></strong><p data-time>Код действует 10 минут.</p><div class="password-confirm-actions"><button class="btn outline" type="button" data-copy>Скопировать команду</button><a class="btn outline" hidden target="_blank" rel="noopener">Открыть Феликса</a></div><p role="status"></p></section>';
  document.body.append(dialog);
  const form=dialog.querySelector('form'),section=dialog.querySelector('section'),message=section.querySelector('[role=status]'),input=form.elements.password;
  const minimum=management?12:8;
  input.minLength=minimum;input.placeholder='От '+minimum+' символов';
  let timer,inFlight=false,selection=null;
  function close(){dialog.close();}
  dialog.querySelector('[data-close]').onclick=close;
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
  });
  dialog.addEventListener('close',()=>{clearTimeout(timer);dialog.remove();currentDialog=null;if(trigger.isConnected)trigger.focus();},{once:true});
  async function check(){
    if(!dialog.open||!selection)return;
    let state;
    try{state=(await request(endpoint+'?id='+encodeURIComponent(selection.id))).state;}
    catch{message.textContent='Проверяем связь с кабинетом…';}
    if(!dialog.open)return;
    if(state==='confirmed'||state==='expired'||Date.now()>=selection.expires){
      lastRequest=null;dialog.querySelector('h2').textContent=state==='confirmed'?'Пароль изменён':'Запрос завершён';
      section.replaceChildren(Object.assign(document.createElement('p'),{textContent:state==='confirmed'?'При следующем входе используйте новый пароль.':'Создайте новый запрос, чтобы получить другой код.'}));
      return;
    }
    if(state==='pending')message.textContent='Ожидаем подтверждения в Telegram';
    timer=setTimeout(check,2500);
  }
  function show(ticket){
    selection=ticket;form.reset();form.hidden=true;section.hidden=false;
    const harry=ticket.route==='harry';
    const command='/password'+(ticket.username?'@'+ticket.username:'')+' '+ticket.code;
    section.querySelector('[data-instruction]').textContent=harry?'Отправьте команду Гарри в привязанный чат клиники с лабораторией. Её может отправить любой участник чата.':ticket.link?'Откройте Феликса по кнопке ниже, нажмите «Запустить» и отправьте код в этот личный чат.':'Отправьте код в свой личный чат с Феликсом.';
    section.querySelector('.password-confirm-code').textContent=harry?command:ticket.code;
    const copy=section.querySelector('[data-copy]');copy.textContent=harry?'Скопировать команду':'Скопировать код';
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(harry?command:ticket.code);copy.textContent='Скопировано';}catch{message.textContent='Выделите код и скопируйте его.';}};
    if(!harry&&/^\w{3,32}$/.test(ticket.username)){
      const link=section.querySelector('a');link.href='https://t.me/'+ticket.username+(ticket.link?'?start=pw_'+ticket.link:'');link.hidden=false;
    }
    void check();
  }
  form.onsubmit=async event=>{
    event.preventDefault();if(inFlight)return;inFlight=true;
    const submit=form.querySelector('[type=submit]'),err=form.querySelector('[role=alert]');
    submit.disabled=true;err.textContent='';
    try{
      const username=management?(await request('/api/auth/password-bot')).username:'';
      if(management&&!username)throw new Error('Феликс временно недоступен. Попробуйте позже.');
      const ticket=await request(endpoint,{password:input.value,currentPassword:form.elements.current.value});
      if(!dialog.open)return;
      if(ticket.needsCurrent){
        const current=form.elements.current;current.parentElement.hidden=false;current.required=true;err.textContent=ticket.error;current.focus();return;
      }
      if(management)ticket.username=username;
      lastRequest={ticket,key:management?trigger.dataset.passwordUser:portalToken()};show(ticket);
    }catch(error){err.textContent=error.message;}finally{inFlight=false;submit.disabled=false;}
  };
  dialog.showModal();
  if(lastRequest&&lastRequest.key===(management?trigger.dataset.passwordUser:portalToken())&&lastRequest.ticket.expires>Date.now())show(lastRequest.ticket);
}
document.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-password-change]');if(trigger)openPasswordDialog(trigger);
});
