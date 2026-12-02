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

const recoveryEndpoint=management?'/management/api/password-recovery':'/api/auth/password-recovery';
const confirmationMarkup='<p data-instruction></p><strong class="password-confirm-code"></strong><p data-time>Код действует 10 минут.</p><div class="password-confirm-actions"><button class="btn outline" type="button" data-copy>Скопировать код</button><a class="btn outline" hidden target="_blank" rel="noopener">Открыть Telegram</a></div><p role="status" aria-live="polite"></p>';
function displayTicket(section,ticket){
  const clinic=ticket.route==='harry';
  section.querySelector('[data-instruction]').textContent=clinic?'Отправьте код в чат Create Dental и вашей клиники в Telegram':'Отправьте код в Telegram-бот для сотрудников';
  section.querySelector('.password-confirm-code').textContent=ticket.code;
  // Address the group bot explicitly so Telegram also delivers it in privacy mode.
  const text=clinic?'/password'+(ticket.username?'@'+ticket.username:'')+' '+ticket.code:ticket.code;
  const copy=section.querySelector('[data-copy]');
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(text);copy.textContent='Скопировано';}catch{section.querySelector('[role=status]').textContent='Скопируйте вручную: '+text;}};
  if(!clinic&&/^\w{3,32}$/.test(ticket.username||'')){
    const link=section.querySelector('a');
    link.href='https://t.me/'+ticket.username+(ticket.link?'?start=pw_'+ticket.link:'');
    link.hidden=false;
  }
}
function openPasswordDialog(trigger){
  if(currentDialog?.open)return;
  const dialog=document.createElement('dialog');
  currentDialog=dialog;
  dialog.className='tech-dialog password-change-dialog';
  dialog.setAttribute('aria-labelledby','password-change-title');
  dialog.innerHTML='<header><h2 id="password-change-title">Сменить пароль</h2><button class="btn outline" type="button" aria-label="Закрыть" data-close>×</button></header><form><label class="field"><span>Новый пароль</span><input name="password" type="password" required autocomplete="new-password" maxlength="200"></label><label class="field" hidden><span>Текущий пароль для подключения Telegram</span><input name="current" type="password" autocomplete="current-password" maxlength="200"></label><p class="form-error" role="alert"></p><footer><button class="btn primary" type="submit">Получить код</button></footer></form><section hidden>'+confirmationMarkup+'</section>';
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
    displayTicket(section,ticket);
    void check();
  }
  form.onsubmit=async event=>{
    event.preventDefault();if(inFlight)return;inFlight=true;
    const submit=form.querySelector('[type=submit]'),err=form.querySelector('[role=alert]');
    submit.disabled=true;err.textContent='';
    try{
      const username=management?(await request('/api/auth/password-bot')).username:'';
      if(management&&!username)throw new Error('Telegram-бот для сотрудников временно недоступен.');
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

class PasswordRecovery extends HTMLElement{
  connectedCallback(){
    this.draw();
  }
  disconnectedCallback(){
    clearTimeout(this.timer);
  }
  draw(){
    const min=management?12:8;
    this.innerHTML='<form class="password-recovery-form">'+(management?'':'<fieldset class="password-audience"><legend>Кабинет</legend><div class="password-audience-options"><label><input type="radio" name="audience" value="harry" checked> Клиника</label><label><input type="radio" name="audience" value="felix"> Сотрудник</label></div></fieldset>')+
      '<label>Почта или логин<input name="login" required maxlength="200" autocomplete="username" autocapitalize="none"></label>'+
      '<label>Новый пароль<input name="password" type="password" autocomplete="new-password" required maxlength="200"></label>'+
      '<p role="alert"></p><button class="btn primary" type="submit">Получить код</button></form>'+
      '<section class="password-recovery-ticket" hidden>'+confirmationMarkup+'</section>'+
      '<footer><button type="button" data-back>Вернуться ко входу</button><a href="mailto:ceo@createdental.ai">Связаться с лабораторией</a></footer>';
    const form=this.querySelector('form'),section=this.querySelector('section'),login=form.elements.login;
    login.maxLength=management?80:200;login.value=this.dataset.login||'';
    const password=form.elements.password;
    password.minLength=min;password.placeholder='От '+min+' символов';
    this.querySelector('[data-back]').onclick=()=>this.dispatchEvent(new CustomEvent('recovery-back',{bubbles:true,detail:login.value}));
    form.onsubmit=async event=>{
      event.preventDefault();
      const button=form.querySelector('[type=submit]');
      if(button.disabled)return;
      button.disabled=true;form.querySelector('[role=alert]').textContent='';
      try{
        const route=management?'felix':form.elements.audience.value;
        const ticket=await request(recoveryEndpoint,{login:login.value,password:password.value,route});
        if(!this.isConnected)return;
        this.dataset.login=login.value;password.value='';form.hidden=true;section.hidden=false;
        displayTicket(section,ticket);
        section.querySelector('[role=status]').textContent='После отправки нажмите «Изменить пароль» в Telegram.';
        const check=async()=>{
          if(!this.isConnected)return;
          let state;
          try{state=(await request(recoveryEndpoint+'?id='+encodeURIComponent(ticket.id))).state;}catch{}
          if(!this.isConnected)return;
          if(state==='confirmed'){
            section.innerHTML='<strong role="status">Пароль изменён</strong><p>Теперь можно войти с новым паролем.</p>';
            const back=this.querySelector('[data-back]');back.textContent='Войти';back.className='btn primary';back.focus();return;
          }
          if(state==='cancelled'||state==='expired'||Date.now()>=ticket.expires){
            section.innerHTML='<p role="status"></p><button type="button" class="btn outline">Получить новый код</button>';
            section.querySelector('p').textContent=state==='cancelled'?'Восстановление отменено.':'Срок кода истёк.';
            section.querySelector('button').onclick=()=>this.draw();return;
          }
          this.timer=setTimeout(check,2500);
        };
        void check();
      }catch(error){form.querySelector('[role=alert]').textContent=error.message;}finally{button.disabled=false;}
    };
  }
}
customElements.define('cd-password-recovery',PasswordRecovery);
