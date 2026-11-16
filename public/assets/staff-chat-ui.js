import {portalToken} from '../../portal-client.js?v=load-timeout-20261115-1';
import {pathFor} from '../../routes.js?v=staff-dialogs-20261116-1';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=path=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const back=svg('m15 5-7 7 7 7'),close=svg('m6 6 12 12M6 18 18 6'),send=svg('m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13');
export function staffMessageDate(value,now=new Date()){
 const date=new Date(value);if(Number.isNaN(date.getTime()))return 'Дата не указана';
 const key=d=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);
 return key(date)===key(now)?'Сегодня':key(date)===key(yesterday)?'Вчера':date.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
}
export function staffMessagesMarkup(messages,role){
 let previous='';
 return messages.map(message=>{
  const date=new Date(message.time),valid=!Number.isNaN(date.getTime()),day=valid?`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`:'unknown',divider=day!==previous?`<div class="chat-date-divider"><span>${escape(staffMessageDate(message.time))}</span></div>`:'';previous=day;
  const order=message.orderId?`<div class="staff-message-order">${message.orderAvailable?`<a href="${escape(pathFor(role,'detail',message.openOrderId||message.orderId))}" data-staff-order="${escape(message.openOrderId||message.orderId)}">Заказ ${escape(message.orderLabel)}</a>`:`<span>Заказ ${escape(message.orderLabel)} · недоступен</span>`}<button type="button" data-staff-reply-order="${escape(message.orderId)}" data-order-label="${escape(message.orderLabel)}" aria-label="Ответить по этому заказу" ${message.orderAvailable?'':'disabled'}>${svg('m9 5-6 6 6 6M3 11h10a7 7 0 0 1 7 7')}</button></div>`:'';
  return `${divider}<article class="staff-bubble ${message.fromRole===role?'is-own':''} ${message.fromRole==='technician'?'from-chief':'from-worker'}">${order}<small class="staff-message-author">${escape(message.author)}</small><p>${escape(message.text)}</p><time datetime="${escape(message.time)}" title="${escape(valid?date.toLocaleString('ru-RU'):'')}">${escape(valid?date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'—')}</time></article>`;
 }).join('');
}
export function createStaffChat({root,role,isActive,isPage,onNavigate,onOpenOrder}){
 let state,token='',loading=false,refreshAgain=false,opening=0,readMessage='',disposed=false;
 const reset=()=>{state={people:[],conversations:[],peer:null,messages:[],order:null,draft:'',error:'',query:'',sending:false,ready:false,hasEarlier:false,threadLoading:false,mobileList:true,requestId:'',drafts:{},autoSelect:false};readMessage='';opening++};reset();
 function ensureSession(){const current=portalToken();if(current!==token){token=current;reset()}}
 async function api(path,body){const expected=portalToken(),response=await fetch('/api/staff-chat/'+path,{method:body?'POST':'GET',headers:{'X-Portal-Token':expected,...(body?{'Content-Type':'application/json'}:{})},cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});const data=await response.json();if(expected!==portalToken())throw Error('Сеанс изменился');if(!response.ok)throw Error(data.error||'Не удалось загрузить переписку');return data}
 const unread=()=>state.conversations.reduce((sum,item)=>sum+item.unreadCount,0);
 function syncBadges(){if(!isActive())return;for(const badge of root().querySelectorAll('[data-staff-chat-badge]')){badge.textContent=unread()>99?'99+':String(unread());badge.hidden=!unread()}}
 function peers(){const map=new Map(state.people.map(person=>[person.id,person]));if(!state.order)for(const item of state.conversations)if(!map.has(item.peer.id))map.set(item.peer.id,item.peer);return [...map.values()].filter(person=>!state.query||`${person.name} ${person.specialty||''}`.toLocaleLowerCase('ru').includes(state.query.toLocaleLowerCase('ru'))).sort((a,b)=>{const ca=state.conversations.find(c=>c.peer.id===a.id),cb=state.conversations.find(c=>c.peer.id===b.id);return (cb?.updatedAt||'').localeCompare(ca?.updatedAt||'')||a.name.localeCompare(b.name,'ru')})}
 const avatar=person=>`<span class="staff-chat-avatar">${escape(person?.name?.trim().split(/\s+/).map(part=>part[0]).join('').slice(0,2)||'Т')}</span>`;
 function peopleMarkup(){return peers().map(person=>{const conversation=state.conversations.find(item=>item.peer.id===person.id);return `<button type="button" class="staff-chat-person ${state.peer?.id===person.id?'active':''}" data-staff-peer="${escape(person.id)}" ${state.sending?'disabled':''}>${avatar(person)}<span><strong>${escape(person.name)}</strong><small>${escape(conversation?.lastMessage||person.specialty||(role==='worker'?'Главный техник':'Сотрудник'))}</small></span>${conversation?.unreadCount?`<b class="staff-unread">${conversation.unreadCount>99?'99+':conversation.unreadCount}</b>`:''}</button>`}).join('')||`<p class="staff-chat-empty">${state.ready?(state.query?'Никого не найдено':state.order&&role==='technician'?'Для заказа ещё не назначены сотрудники.':role==='worker'?'Главные техники пока не добавлены.':'Сотрудники пока не добавлены.'):'Загрузка…'}</p>`}
 function markup(){
  const peer=state.peer,context=state.order?`<div class="staff-compose-order"><span><small>Сообщение по заказу</small><strong>${escape(state.order.label)}</strong></span><button type="button" data-staff-clear-order aria-label="Убрать привязку к заказу" ${state.sending?'disabled':''}>${close}</button></div>`:'';
  return `<div class="staff-chat-page"><h1>Рабочие диалоги</h1><div class="staff-chat-layout ${peer&&!state.mobileList?'is-thread-open':''}"><aside class="staff-chat-people"><header><h2>${role==='worker'?'Главные техники':state.order?'Сотрудники заказа':'Сотрудники'}</h2><input data-staff-search type="search" placeholder="${role==='worker'?'Найти главного техника':'Найти сотрудника'}" aria-label="Поиск собеседника" value="${escape(state.query)}"></header><div class="staff-chat-person-list">${peopleMarkup()}</div></aside><section class="staff-chat-main" aria-label="Внутренняя переписка">${peer?`<header class="staff-chat-head"><button type="button" class="staff-chat-back" data-staff-back aria-label="Все собеседники">${back}</button>${avatar(peer)}<span><strong>${escape(peer.name)}</strong><small>${escape(peer.specialty||(role==='worker'?'Главный техник':'Сотрудник'))}</small></span></header><div class="staff-chat-log" role="log" aria-live="polite" aria-label="Сообщения" tabindex="0">${state.hasEarlier?'<button type="button" class="staff-load-earlier" data-staff-earlier>Предыдущие сообщения</button>':''}${state.messages.length?staffMessagesMarkup(state.messages,role):`<p class="staff-chat-empty">${state.threadLoading?'Загрузка…':'Сообщений пока нет.'}</p>`}</div><form class="staff-chat-compose">${context}<div class="staff-compose-row"><textarea name="text" data-staff-text rows="1" maxlength="4000" placeholder="${state.order?'Сообщение по этому заказу…':'Напишите сообщение…'}" aria-label="Сообщение" ${state.sending||state.threadLoading||peer.inactive?'disabled':''}>${escape(state.draft)}</textarea><button type="submit" class="staff-send" aria-label="Отправить сообщение" ${state.sending||state.threadLoading||peer.inactive||!state.draft.trim()?'disabled':''}>${send}</button></div>${peer.inactive?'<p class="staff-chat-error">Получатель больше недоступен. История переписки сохранена.</p>':''}${state.error?`<p class="staff-chat-error" role="alert">${escape(state.error)}</p>`:''}</form>`:`<div class="staff-chat-welcome"><h2>${role==='worker'?'Выберите главного техника':'Выберите сотрудника'}</h2>${state.order?`<p>Сообщение будет связано с заказом ${escape(state.order.label)}.</p>`:''}${state.error?`<p class="staff-chat-error" role="alert">${escape(state.error)}</p>`:''}</div>`}</section></div></div>`;
 }
 function paint({bottom=false,prepend=false}={}){
  if(!isActive()||!isPage())return;const mount=root().querySelector('[data-staff-chat-mount]');if(!mount)return;
  const log=mount.querySelector('.staff-chat-log'),oldTop=log?.scrollTop||0,oldHeight=log?.scrollHeight||0,nearBottom=!log||log.scrollHeight-log.scrollTop-log.clientHeight<80,focused=document.activeElement,textarea=focused?.matches('[data-staff-text]'),search=focused?.matches('[data-staff-search]'),selection=focused?.selectionStart;
  mount.innerHTML=markup();const next=mount.querySelector('.staff-chat-log');if(next)next.scrollTop=prepend?next.scrollHeight-oldHeight+oldTop:bottom||nearBottom?next.scrollHeight:oldTop;
  const focus=textarea?mount.querySelector('[data-staff-text]'):search?mount.querySelector('[data-staff-search]'):null;if(focus){focus.focus({preventScroll:true});if(typeof selection==='number'&&focus.type!=='search')focus.setSelectionRange(selection,selection)}syncBadges();
 }
 async function markRead(){
  if(!isPage()||document.hidden||state.mobileList&&matchMedia('(max-width:760px)').matches||!state.peer)return;
  const message=state.messages.at(-1);if(!message||message.id===readMessage)return;const peerId=state.peer.id;
  try{await api('read',{peerId,messageId:message.id});readMessage=message.id;const conversation=state.conversations.find(item=>item.peer.id===peerId);if(conversation)conversation.unreadCount=0;syncBadges()}catch{}
 }
 async function selectPeer(peerId){
  if(state.sending)return;const peer=peers().find(person=>person.id===peerId);if(!peer)return;
  if(state.peer)state.drafts[state.peer.id]={draft:state.draft,requestId:state.requestId};
  const version=++opening;state.peer=peer;state.messages=[];state.error='';state.mobileList=false;state.draft=state.drafts[peerId]?.draft||'';state.requestId=state.drafts[peerId]?.requestId||'';state.hasEarlier=false;state.threadLoading=true;readMessage='';paint();
  try{const data=await api('thread?peerId='+encodeURIComponent(peerId));if(version!==opening)return;state.threadLoading=false;state.peer=data.peer;state.messages=data.messages||[];state.hasEarlier=data.hasEarlier;paint({bottom:true});await markRead()}catch(error){if(version===opening){state.threadLoading=false;state.error=error.message;paint()}}
 }
 async function refresh(){
  if(disposed||!isActive()||document.hidden)return;if(loading){refreshAgain=true;return}ensureSession();if(!token)return;loading=true;const expected=token,context=state.order?.id||'';
  try{
   const data=await api('conversations');if(expected!==token)return;state.conversations=data.conversations||[];syncBadges();
   if(isPage()){
    const people=await api('people'+(context?'?orderId='+encodeURIComponent(context):''));if(expected!==token||context!==(state.order?.id||'')){refreshAgain=true;return}state.people=people.people||[];state.ready=true;
    if(state.autoSelect){state.autoSelect=false;if(state.people.length===1){await selectPeer(state.people[0].id);return}}
    if(state.peer){const peerId=state.peer.id,version=opening,last=state.messages.at(-1)?.sequence||0,thread=await api('thread?peerId='+encodeURIComponent(peerId)+(last?'&after='+last:''));if(version===opening&&state.peer?.id===peerId){state.peer=thread.peer;if(thread.messages?.length){state.messages=[...state.messages,...thread.messages.filter(message=>!state.messages.some(old=>old.id===message.id))];if(!last)state.hasEarlier=thread.hasEarlier}paint();await markRead()}}
    else paint();
   }
  }catch(error){if(isActive()&&isPage()){state.error=error.message;state.ready=true;paint()}}finally{loading=false;if(refreshAgain){refreshAgain=false;queueMicrotask(()=>void refresh())}}
 }
 async function submit(){
  if(state.sending||state.threadLoading||!state.peer||state.peer.inactive||!state.draft.trim())return;
  state.sending=true;state.error='';const peerId=state.peer.id,text=state.draft,requestId=state.requestId||crypto.randomUUID();state.requestId=requestId;paint();
  try{const data=await api('messages',{peerId,text,orderId:state.order?.id||'',requestId});if(state.peer?.id!==peerId)return;if(!state.messages.some(message=>message.id===data.message.id))state.messages.push(data.message);state.draft='';state.requestId='';delete state.drafts[peerId];state.sending=false;paint({bottom:true});await refresh()}catch(error){state.error=error.message}finally{state.sending=false;paint()}
 }
 document.addEventListener('click',event=>{
  const mount=root().querySelector('[data-staff-chat-mount]');if(!isActive()||!isPage()||!mount?.contains(event.target))return;
  const peer=event.target.closest('[data-staff-peer]');if(peer){event.preventDefault();void selectPeer(peer.dataset.staffPeer);return}
  const order=event.target.closest('[data-staff-order]');if(order&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();onOpenOrder(order.dataset.staffOrder);return}
  const reply=event.target.closest('[data-staff-reply-order]');if(reply&&!reply.disabled){state.order={id:reply.dataset.staffReplyOrder,label:reply.dataset.orderLabel};paint();return}
  if(event.target.closest('[data-staff-clear-order]')&&!state.sending){state.order=null;paint();void refresh();return}
  if(event.target.closest('[data-staff-back]')){state.mobileList=true;paint();return}
  if(event.target.closest('[data-staff-earlier]')){const peerId=state.peer?.id,first=state.messages[0]?.sequence;if(!peerId||!first)return;api('thread?peerId='+encodeURIComponent(peerId)+'&before='+first).then(data=>{if(state.peer?.id!==peerId)return;state.messages=[...data.messages,...state.messages];state.hasEarlier=data.hasEarlier;paint({prepend:true})}).catch(error=>{state.error=error.message;paint()})}
 });
 document.addEventListener('input',event=>{if(!isActive()||!isPage())return;const mount=root().querySelector('[data-staff-chat-mount]');if(!mount?.contains(event.target))return;if(event.target.matches('[data-staff-text]')){state.draft=event.target.value;state.requestId='';const button=mount.querySelector('.staff-send');if(button)button.disabled=!state.draft.trim()||state.sending}else if(event.target.matches('[data-staff-search]')){state.query=event.target.value;paint()}});
 document.addEventListener('submit',event=>{if(isActive()&&isPage()&&event.target.matches('.staff-chat-compose')){event.preventDefault();void submit()}});
 document.addEventListener('keydown',event=>{if(isActive()&&isPage()&&event.target.matches('[data-staff-text]')&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();void submit()}});
 const timer=setInterval(()=>void refresh(),10000);
 return {
  page(){ensureSession();return '<div data-staff-chat-mount>'+markup()+'</div>'},
  mount(){paint();void refresh()},
  badge(){ensureSession();return `<i class="staff-chat-nav-badge" data-staff-chat-badge ${unread()?'':'hidden'}>${unread()>99?'99+':unread()}</i>`},
  openInbox(){ensureSession();state.order=null;state.people=[];state.ready=false;state.autoSelect=false;state.query='';onNavigate();void refresh()},
  async openOrder(order){ensureSession();state.order={id:order.id,label:String(order.id).replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1')};state.peer=null;state.people=[];state.ready=false;state.error='';state.messages=[];state.draft='';state.query='';state.mobileList=true;state.autoSelect=true;opening++;onNavigate();await refresh()},
  destroy(){disposed=true;clearInterval(timer)}
 };
}
