import {isPreviewImage,photoAttributes} from './photo-preview.js?v=2';
import {chatReadingPosition,restoreChatPosition} from './chat-scroll.js?v=chat-latest-1';
import {portalToken} from '../../portal-client.js?v=load-timeout-20261115-1';
import {pathFor} from '../../routes.js?v=chief-lead-route-1';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=path=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const paperclip=svg('m21 11-9 9a6 6 0 0 1-8-8L14 2a4 4 0 0 1 6 6L10 18a2 2 0 0 1-3-3l9-9');
const fileSize=size=>size>=1048576?`${(size/1048576).toFixed(1)} МБ`:`${Math.max(1,Math.ceil(size/1024))} КБ`;
const back=svg('m15 5-7 7 7 7'),close=svg('m6 6 12 12M6 18 18 6');
export function staffMessageDate(value,now=new Date()){
 const date=new Date(value);if(Number.isNaN(date.getTime()))return 'Дата не указана';
 const key=d=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);
 return key(date)===key(now)?'Сегодня':key(date)===key(yesterday)?'Вчера':date.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
}
export function staffMessagesMarkup(messages,role){
 let previous='';
 return messages.map(message=>{
  const own=message.isOwn??(message.fromRole===role);
  const date=new Date(message.time),valid=!Number.isNaN(date.getTime()),day=valid?`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`:'unknown',divider=day!==previous?`<div class="chat-date-divider"><span>${escape(staffMessageDate(message.time))}</span></div>`:'';previous=day;
  const order=message.orderId?`<div class="staff-message-order">${message.orderAvailable?`<a href="${escape(pathFor(role,'detail',message.openOrderId||message.orderId))}" data-staff-order="${escape(message.openOrderId||message.orderId)}">Заказ ${escape(message.orderLabel)}</a>`:`<span>Заказ ${escape(message.orderLabel)} · недоступен</span>`}<button type="button" data-staff-reply-order="${escape(message.orderId)}" data-order-label="${escape(message.orderLabel)}" aria-label="Ответить по этому заказу" ${message.orderAvailable?'':'disabled'}>${svg('m9 5-6 6 6 6M3 11h10a7 7 0 0 1 7 7')}</button></div>`:'';
  return `${divider}<article class="staff-bubble ${own?'is-own':''} ${own?'from-chief bubble me message-support':'from-worker bubble them message-client'}" aria-label="${escape(message.author)}">${order}${message.text?`<p>${escape(message.text)}</p>`:''}${(message.attachments||[]).map(file=>`<button type="button" class="staff-message-file" ${isPreviewImage(file)?`data-staff-image ${photoAttributes('staff',file)}`:`data-staff-file="${escape(file.id)}" data-file-name="${escape(file.name)}" aria-label="Скачать ${escape(file.name)}"`}>${paperclip}<span><strong>${escape(file.name)}</strong><small>${fileSize(file.size)}</small></span></button>`).join('')}<time datetime="${escape(message.time)}" title="${escape(valid?date.toLocaleString('ru-RU'):'')}">${escape(valid?date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'—')}</time></article>`;
 }).join('');
}
export function createStaffChat({root,desk=()=>false,role,isActive,isPage,onNavigate,onOpenOrder,specialtyLabel=person=>person.specialty}){
 let state,token='',loading=false,refreshAgain=false,opening=0,disposed=false;
 let remountPosition=null,openingInbox=false;
 const readThrough=new Map();
 let previews=new Map();
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   observer.unobserve(entry.target);
   void showPreview(entry.target);
  }
 });
 async function loadPreview(id,session){
  const response=await fetch('/api/staff-chat/files/'+encodeURIComponent(id),{headers:{'X-Portal-Token':session},cache:'no-store'});
  if(!response.ok)throw Error('Файл недоступен');
  const bitmap=await createImageBitmap(await response.blob(),{resizeWidth:96,resizeQuality:'high'});
  try{
   const canvas=document.createElement('canvas');
   canvas.width=72;canvas.height=80;
   const scale=Math.max(72/bitmap.width,80/bitmap.height);
   const w=bitmap.width*scale,h=bitmap.height*scale;
   canvas.getContext('2d').drawImage(bitmap,(72-w)/2,(80-h)/2,w,h);
   return canvas.toDataURL('image/png');
  }finally{bitmap.close()}
 }
 async function showPreview(button){
  const id=button.dataset.photoId,session=portalToken(),cache=previews;
  if(!session||session!==token)return;
  if(!cache.has(id))cache.set(id,loadPreview(id,session));
  try{
   const src=await cache.get(id);
   if(!button.isConnected||session!==portalToken())return;
   const image=document.createElement('img');image.alt='';image.src=src;
   button.querySelector('svg')?.replaceWith(image);
  }catch{cache.delete(id)}
 }
 const reset=()=>{previews=new Map();observer.disconnect();state={people:[],conversations:[],peer:null,messages:[],order:null,draft:'',error:'',query:'',sending:false,ready:false,hasEarlier:false,threadLoading:false,mobileList:true,requestId:'',drafts:{},files:[],progress:'',choosingFiles:false};readThrough.clear();opening++};reset();
 function ensureSession(){const current=portalToken();if(current!==token){token=current;reset()}}
 async function api(path,body){const expected=portalToken(),response=await fetch('/api/staff-chat/'+path,{method:body?'POST':'GET',headers:{'X-Portal-Token':expected,...(body?{'Content-Type':'application/json'}:{})},cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});const data=await response.json();if(expected!==portalToken())throw Error('Сеанс изменился');if(!response.ok)throw Error(data.error||'Не удалось загрузить переписку');return data}
 const unread=()=>state.conversations.reduce((sum,item)=>sum+item.unreadCount,0);
 function syncBadges(){if(!isActive())return;for(const badge of root().querySelectorAll('[data-staff-chat-badge]')){badge.textContent=unread()>99?'99+':String(unread());badge.hidden=!unread()}}
 function peers(){const map=new Map(state.people.map(person=>[person.id,person]));if(!state.order)for(const item of state.conversations)if(!map.has(item.peer.id))map.set(item.peer.id,item.peer);return [...map.values()].filter(person=>!state.query||`${person.name} ${specialtyLabel(person)||''}`.toLocaleLowerCase('ru').includes(state.query.toLocaleLowerCase('ru'))).sort((a,b)=>{const ca=state.conversations.find(c=>c.peer.id===a.id),cb=state.conversations.find(c=>c.peer.id===b.id);return (cb?.updatedAt||'').localeCompare(ca?.updatedAt||'')||a.name.localeCompare(b.name,'ru')})}
 const avatar=person=>{
  const image=/^data:image\/(?:png|jpeg|webp);base64,/.test(person?.avatar||'')?person.avatar:'';
  const initials=person?.name?.trim().split(/\s+/).map(part=>part[0]).join('').slice(0,2)||'Т';
  return `<span class="contact-avatar staff-chat-avatar${image?' has-image':''}">${image?`<img src="${escape(image)}" alt="">`:escape(initials)}</span>`;
 };
 function peopleMarkup(){return peers().map(person=>{const conversation=state.conversations.find(item=>item.peer.id===person.id);return `<button type="button" class="contact staff-chat-person ${state.peer?.id===person.id?'active':''}" data-staff-peer="${escape(person.id)}" ${state.peer?.id===person.id?'aria-current="true"':''} ${state.sending?'disabled':''}>${avatar(person)}<span><strong>${escape(person.name)}</strong><small>${escape(conversation?.lastMessage||specialtyLabel(person)||'Сотрудник')}</small></span>${conversation?.unreadCount?`<b class="staff-unread">${conversation.unreadCount>99?'99+':conversation.unreadCount}</b>`:''}</button>`}).join('')||`<p class="staff-chat-empty">${state.ready?(state.query?'Никого не найдено':'Сотрудники пока не добавлены.'):'Загрузка…'}</p>`}
 function markup(){
  const peer=state.peer,context=state.order?`<div class="staff-compose-order"><span><small>Сообщение по заказу</small><strong>${escape(state.order.label)}</strong></span><button type="button" data-staff-clear-order aria-label="Убрать привязку к заказу" ${state.sending?'disabled':''}>${close}</button></div>`:'';
  const disabled=state.sending||state.threadLoading||peer?.inactive;
  const earlier=state.hasEarlier?'<button type="button" class="staff-load-earlier" data-staff-earlier>Предыдущие сообщения</button>':'';
  const files=state.files.length?`<div class="staff-pending-files">${state.files.map((item,index)=>`<div><span><strong>${escape(item.file.name)}</strong><small>${fileSize(item.file.size)}</small></span><button type="button" data-staff-remove-file="${index}" aria-label="Убрать файл ${escape(item.file.name)}" ${state.sending?'disabled':''}>${close}</button></div>`).join('')}</div>`:'';
  const thread=peer?`<header class="conversation-head staff-chat-head">
    <button type="button" class="staff-chat-back" data-staff-back aria-label="Все собеседники">${back}</button>
    ${avatar(peer)}<span><strong>${escape(peer.name)}</strong><small>${escape(specialtyLabel(peer)||'Сотрудник')}</small></span>
   </header>
   <div class="chat-bubbles staff-chat-log" role="log" data-last-message="${escape(state.messages.at(-1)?.id||'')}" aria-live="polite" aria-label="Сообщения" tabindex="0">
    ${earlier}${state.messages.length?staffMessagesMarkup(state.messages,role):`<p class="staff-chat-empty">${state.threadLoading?'Загрузка…':'Сообщений пока нет.'}</p>`}
   </div>
   <form class="staff-chat-compose" data-dictation-peer="${escape(peer.id)}">
    ${context}${files}${state.progress?`<p class="staff-upload-status" role="status">${escape(state.progress)}</p>`:''}
    <div class="chat-compose chat-compose-files staff-compose-row">
     <label class="chat-attach-button staff-attach" role="button" tabindex="0" aria-label="Прикрепить файлы" title="Прикрепить файлы"><input type="file" data-staff-files multiple hidden ${disabled?'disabled':''}></label>
     <textarea name="text" data-staff-text rows="1" maxlength="4000" placeholder="${state.order?'Сообщение по этому заказу…':'Напишите ответ…'}" aria-label="Сообщение" ${disabled?'disabled':''}>${escape(state.draft)}</textarea>
     <button type="submit" class="send-btn staff-send" aria-label="Отправить сообщение" ${disabled||!state.draft.trim()&&!state.files.length?'disabled':''}></button>
    </div>
    ${peer.inactive?'<p class="staff-chat-error">Получатель больше недоступен. История переписки сохранена.</p>':''}
    ${state.error?`<p class="staff-chat-error" role="alert">${escape(state.error)}</p>`:''}
   </form>`:
   `<div class="staff-chat-welcome"><h2>Выберите сотрудника</h2>
    ${state.order?`<p>Сообщение будет связано с заказом ${escape(state.order.label)}.</p>`:''}
    ${state.error?`<p class="staff-chat-error" role="alert">${escape(state.error)}</p>`:''}
   </div>`;
  const search=`<input class="staff-chat-search" data-staff-search type="search" placeholder="Найти сотрудника" aria-label="Поиск сотрудника" value="${escape(state.query)}">`;
  return `<div class="staff-chat-page">
    <header class="tech-heading staff-chat-heading"><div><h1>Рабочие диалоги</h1></div>
     ${role==='worker'||desk()?'':search}
    </header>
    <div class="messages-layout chief-messages staff-chat-layout ${peer&&!state.mobileList?'is-thread-open':''}">
     <aside class="contacts staff-chat-people" aria-label="Сотрудники">${role==='worker'||desk()?search:''}<div class="staff-chat-person-list">${peopleMarkup()}</div></aside>
     <section class="conversation staff-chat-main" aria-label="Внутренняя переписка">${thread}</section>
    </div>
   </div>`;
 }
 function paint({bottom=false,prepend=false,position}={}){
  if(!isActive()||!isPage()||state.choosingFiles)return;const mount=root().querySelector('[data-staff-chat-mount]');if(!mount)return;
  const log=mount.querySelector('.staff-chat-log'),oldTop=log?.scrollTop||0,oldHeight=log?.scrollHeight||0,readingPosition=position===undefined?chatReadingPosition(log):position,focused=document.activeElement,textarea=focused?.matches('[data-staff-text]'),search=focused?.matches('[data-staff-search]'),selection=focused?.selectionStart;
  observer.disconnect();mount.innerHTML=markup();mount.querySelectorAll('[data-staff-image]').forEach(button=>observer.observe(button));const next=mount.querySelector('.staff-chat-log');if(next)restoreChatPosition(next,prepend?next.scrollHeight-oldHeight+oldTop:bottom?null:readingPosition);
  const focus=textarea?mount.querySelector('[data-staff-text]'):search?mount.querySelector('[data-staff-search]'):null;if(focus){focus.focus({preventScroll:true});if(typeof selection==='number')focus.setSelectionRange(selection,selection)}syncBadges();
 }
 function applyReadReceipt(conversation){
  const sequence=readThrough.get(conversation.peer.id);
  if(sequence!==undefined&&conversation.lastSequence<=sequence)conversation.unreadCount=0;
 }
 async function markRead(){
  if(disposed||!isActive()||!isPage()||document.hidden||!state.peer)return;
  const log=root().querySelector('.staff-chat-log'),message=state.messages.at(-1);
  if(!message||!log?.clientHeight||log.dataset.lastMessage!==message.id)return;
  const peerId=state.peer.id;
  if(message.sequence<=(readThrough.get(peerId)??0))return;
  try{
   await api('read',{peerId,messageId:message.id});
   readThrough.set(peerId,Math.max(readThrough.get(peerId)??0,message.sequence));
   const conversation=state.conversations.find(item=>item.peer.id===peerId);
   if(conversation){
    applyReadReceipt(conversation);
    if(!conversation.unreadCount)root().querySelector(`[data-staff-peer="${CSS.escape(peerId)}"] .staff-unread`)?.remove();
   }
   syncBadges();
  }catch{/* Retry on the next refresh while the thread is visible. */}
 }
 async function selectPeer(peerId,{mobileList=false}={}){
  if(state.sending)return;const peer=peers().find(person=>person.id===peerId);if(!peer)return;
  if(state.peer)state.drafts[state.peer.id]={draft:state.draft,requestId:state.requestId,files:state.files};
  const version=++opening;state.peer=peer;state.messages=[];state.error='';state.mobileList=mobileList;state.draft=state.drafts[peerId]?.draft||'';state.requestId=state.drafts[peerId]?.requestId||'';state.files=state.drafts[peerId]?.files||[];state.hasEarlier=false;state.threadLoading=true;paint();
  try{const data=await api('thread?peerId='+encodeURIComponent(peerId));if(version!==opening)return;state.threadLoading=false;state.peer=data.peer;state.messages=data.messages||[];state.hasEarlier=data.hasEarlier;paint({bottom:true});await markRead()}catch(error){if(version===opening){state.threadLoading=false;state.error=error.message;paint()}}
 }
 async function refresh(){
  if(disposed||!isActive()||document.hidden)return;if(loading){refreshAgain=true;return}ensureSession();if(!token)return;loading=true;const expected=token,context=state.order?.id||'';
  try{
   const data=await api('conversations');if(expected!==token)return;state.conversations=data.conversations||[];state.conversations.forEach(applyReadReceipt);syncBadges();
   if(isPage()){
    const people=await api('people'+(context?'?orderId='+encodeURIComponent(context):''));if(expected!==token||context!==(state.order?.id||'')){refreshAgain=true;return}state.people=people.people||[];state.ready=true;
    if(state.pendingPeerId){
      const target=state.pendingPeerId;state.pendingPeerId='';
      const id=target==='@chief'?peers().find(person=>person.role==='technician'&&!person.inactive)?.id:target;
      if(id&&peers().some(person=>person.id===id))await selectPeer(id);
      else{state.error='Собеседник недоступен';paint()}
      return;
    }
    const recent=state.conversations[0]?.peer.id;
    if(!state.peer&&!context&&!state.query&&recent&&!matchMedia('(max-width:760px)').matches){
      await selectPeer(recent,{mobileList:true});return;
    }
    if(state.peer){const peerId=state.peer.id,version=opening,last=state.messages.at(-1)?.sequence||0,thread=await api('thread?peerId='+encodeURIComponent(peerId)+(last?'&after='+last:''));if(version===opening&&state.peer?.id===peerId){state.peer=thread.peer;if(thread.messages?.length){state.messages=[...state.messages,...thread.messages.filter(message=>!state.messages.some(old=>old.id===message.id))];if(!last)state.hasEarlier=thread.hasEarlier}paint();await markRead()}}
    else paint();
   }
  }catch(error){if(isActive()&&isPage()){state.error=error.message;state.ready=true;paint()}}finally{loading=false;if(refreshAgain){refreshAgain=false;queueMicrotask(()=>void refresh())}}
 }
 async function submit(){
  if(state.sending||state.threadLoading||!state.peer||state.peer.inactive||!state.draft.trim()&&!state.files.length)return;
  state.sending=true;state.error='';const peerId=state.peer.id,text=state.draft,requestId=state.requestId||crypto.randomUUID();state.requestId=requestId;paint();
  try{
   for(let i=0;i<state.files.length;i++){
    const item=state.files[i];if(item.uploaded)continue;
    state.progress=`Загрузка файла ${i+1} из ${state.files.length}…`;paint();
    if(!item.prepared)item.prepared=await api('files/init',{peerId,name:item.file.name,size:item.file.size,type:item.file.type});
    if(!item.transferred){await uploadFile(item.file,item.prepared,percent=>{state.progress=`Файл ${i+1} из ${state.files.length}: ${percent}%`;const status=root().querySelector('.staff-upload-status');if(status)status.textContent=state.progress});item.transferred=true}
    const completed=await api('files/complete',{uploadId:item.prepared.uploadId});item.uploaded=completed.attachment;
   }
   const data=await api('messages',{peerId,text,orderId:state.order?.id||'',requestId,attachments:state.files.map(item=>item.uploaded.id)});if(state.peer?.id!==peerId)return;if(!state.messages.some(message=>message.id===data.message.id))state.messages.push(data.message);state.draft='';state.files=[];state.requestId='';delete state.drafts[peerId];state.sending=false;paint({bottom:true});await refresh()}catch(error){state.error=error.message}finally{state.sending=false;state.progress='';paint()}
 }
 function uploadFile(file,prepared,onProgress){
  return new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open(prepared.method||'PUT',prepared.href);xhr.timeout=180000;xhr.upload.onprogress=event=>{if(event.lengthComputable)onProgress(Math.round(event.loaded/event.total*100))};xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error('Не удалось загрузить файл. Повторите отправку.'));xhr.onerror=()=>reject(Error('Загрузка прервалась. Повторите отправку.'));xhr.ontimeout=()=>reject(Error('Загрузка заняла слишком долго. Повторите отправку.'));xhr.send(file)});
 }
 async function downloadFile(id,name){
  try{const response=await fetch('/api/staff-chat/files/'+encodeURIComponent(id),{headers:{'X-Portal-Token':portalToken()},cache:'no-store'});if(!response.ok)throw Error('Не удалось скачать файл. Попробуйте ещё раз.');const blob=await response.blob(),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name||'Файл';document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}catch(error){state.error=error.message;paint()}
 }
 document.addEventListener('paste',event=>{
  if(!isActive()||!isPage()||!event.target.matches('[data-staff-text]')||state.sending)return;
  const data=event.clipboardData;
  if(!data)return;
  const images=Array.from(data.files).filter(file=>file.type.startsWith('image/'));
  if(!images.length){
   for(const item of data.items||[]){
    if(item.kind==='file'&&item.type.startsWith('image/')){
     const file=item.getAsFile();
     if(file)images.push(file);
    }
   }
  }
  if(!images.length)return;
  event.preventDefault();
  addStaffFiles(images);
 });
 document.addEventListener('change',event=>{
  if(!isActive()||!isPage()||!event.target.matches('[data-staff-files]'))return;state.choosingFiles=false;
  const files=[...event.target.files];event.target.value='';if(state.sending)return;
  addStaffFiles(files);
 });
 function addStaffFiles(files){
  if(state.files.length+files.length>10){state.error='Можно прикрепить до 10 файлов';paint();return}
  for(const file of files){if(!file.size||file.size>200*1024*1024){state.error=!file.size?'Файл пустой':'Файл больше 200 МБ';paint();return}}
  for(const file of files)if(!state.files.some(item=>item.file.name===file.name&&item.file.size===file.size&&item.file.lastModified===file.lastModified))state.files.push({file});state.requestId='';state.error='';paint();
 }
 document.addEventListener('cancel',event=>{if(isActive()&&event.target.matches('[data-staff-files]')){state.choosingFiles=false;paint()}},true);
 document.addEventListener('click',event=>{
  const mount=root().querySelector('[data-staff-chat-mount]');if(!isActive()||!isPage()||!mount?.contains(event.target))return;
  if(event.target.closest('.staff-attach')&&!state.sending&&!state.threadLoading&&!state.peer?.inactive){state.choosingFiles=true;return}
  const attachment=event.target.closest('[data-staff-file]');if(attachment){void downloadFile(attachment.dataset.staffFile,attachment.dataset.fileName);return}
  const remove=event.target.closest('[data-staff-remove-file]');if(remove&&!state.sending){state.files.splice(Number(remove.dataset.staffRemoveFile),1);state.requestId='';paint();return}
  const peer=event.target.closest('[data-staff-peer]');if(peer){event.preventDefault();void selectPeer(peer.dataset.staffPeer);return}
  const order=event.target.closest('[data-staff-order]');if(order&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();onOpenOrder(order.dataset.staffOrder);return}
  const reply=event.target.closest('[data-staff-reply-order]');if(reply&&!reply.disabled){state.order={id:reply.dataset.staffReplyOrder,label:reply.dataset.orderLabel};paint();return}
  if(event.target.closest('[data-staff-clear-order]')&&!state.sending){state.order=null;paint();void refresh();return}
  if(event.target.closest('[data-staff-back]')){state.mobileList=true;paint();return}
  if(event.target.closest('[data-staff-earlier]')){const peerId=state.peer?.id,first=state.messages[0]?.sequence;if(!peerId||!first)return;api('thread?peerId='+encodeURIComponent(peerId)+'&before='+first).then(data=>{if(state.peer?.id!==peerId)return;state.messages=[...data.messages,...state.messages];state.hasEarlier=data.hasEarlier;paint({prepend:true})}).catch(error=>{state.error=error.message;paint()})}
 });
 document.addEventListener('input',event=>{if(!isActive()||!isPage()||state.choosingFiles)return;const mount=root().querySelector('[data-staff-chat-mount]');if(!mount?.contains(event.target))return;if(event.target.matches('[data-staff-text]')){state.draft=event.target.value;state.requestId='';const button=mount.querySelector('.staff-send');if(button)button.disabled=!state.draft.trim()&&!state.files.length||state.sending}else if(event.target.matches('[data-staff-search]')){state.query=event.target.value;paint()}});
 document.addEventListener('submit',event=>{if(isActive()&&isPage()&&event.target.matches('.staff-chat-compose')){event.preventDefault();void submit()}});
 document.addEventListener('keydown',event=>{if(isActive()&&isPage()&&event.target.matches('.staff-attach')&&['Enter',' '].includes(event.key)){event.preventDefault();event.target.querySelector('input:not(:disabled)')?.click();return}if(isActive()&&isPage()&&event.target.matches('[data-staff-text]')&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();void submit()}});
 const onVisibilityChange=()=>{if(!document.hidden&&isActive()&&isPage())void refresh()};
 document.addEventListener('visibilitychange',onVisibilityChange);
 const timer=setInterval(()=>void refresh(),10000);
 return {
  page(){ensureSession();remountPosition=openingInbox?null:chatReadingPosition(root().querySelector('.staff-chat-log'));openingInbox=false;return '<div data-staff-chat-mount>'+markup()+'</div>'},
  mount(){paint({position:remountPosition});void markRead();void refresh()},
  badge(){ensureSession();return `<i class="staff-chat-nav-badge" data-staff-chat-badge ${unread()?'':'hidden'}>${unread()>99?'99+':unread()}</i>`},
  openPeer(peerId){ensureSession();state.pendingPeerId=peerId;state.order=null;state.peer=null;state.people=[];state.ready=false;state.query='';onNavigate();void refresh()},
  openInbox(){ensureSession();openingInbox=true;state.pendingPeerId='';state.order=null;state.people=[];state.ready=false;state.query='';onNavigate();void refresh()},
  async openOrder(order){ensureSession();state.pendingPeerId='';state.order={id:order.id,label:String(order.id).replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1')};state.peer=null;state.people=[];state.ready=false;state.error='';state.messages=[];state.draft='';state.files=[];state.query='';state.mobileList=true;opening++;onNavigate();await refresh()},
  destroy(){document.removeEventListener('visibilitychange',onVisibilityChange);observer.disconnect();previews.clear();disposed=true;clearInterval(timer)}
 };
}
