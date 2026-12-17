import {portalToken,loadPortalSection} from './portal-client.js?v=task-notices-1';

let sessionToken,revision=0;
let state={items:[],unreadCount:0,open:false,loaded:false};
function syncNotificationSession(){
  const token=portalToken();
  if(token!==sessionToken){
    sessionToken=token;
    revision++;
    state={items:[],unreadCount:0,open:false,loaded:false};
  }
  return token;
}
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export async function refreshNotificationCenter(){
  const token=syncNotificationSession(),request=++revision;
  const response=await fetch('/api/notifications',{cache:'no-store',headers:{'X-Portal-Token':portalToken()}});
  if(!response.ok)throw new Error('Не удалось загрузить уведомления');
  const data=await response.json();
  if(token!==portalToken()||request!==revision)return state;
  state={...state,items:Array.isArray(data.items)?data.items:[],unreadCount:Number(data.unreadCount)||0,loaded:true};
  return state;
}
export async function markNotificationCenterRead(){
  const token=syncNotificationSession();
  const response=await fetch('/api/notifications',{method:'POST',headers:{'X-Portal-Token':portalToken()}});
  if(!response.ok)throw new Error('Не удалось отметить уведомления прочитанными');
  if(token!==portalToken())return state;
  state.items=state.items.map(item=>({...item,read:true}));state.unreadCount=0;
  return state;
}
export async function toggleNotificationCenter(){
  const token=syncNotificationSession();
  state.open=!state.open;
  if(state.open){
    try{await refreshNotificationCenter();if(token===portalToken()&&state.open&&state.unreadCount)await markNotificationCenterRead()}
    catch(error){state.items=[{id:'error',orderId:'',at:new Date().toISOString(),text:error.message,read:true}];state.unreadCount=0;state.loaded=true}
  }
  return state;
}
export function closeNotificationCenter(){state.open=false}
function notificationText(item,clinic){
  const text=String(item.text??'');
  const order=clinic&&text.match(/^Заказ ([^:]+):\s*(.+)$/u);
  if(!order)return `<strong>${safe(text)}</strong>`;
  const [stage,...details]=order[2].split(' · ');
  return `<strong>${safe(stage)}</strong><span class="notice-number">Заказ ${safe(order[1])}</span>${details.length?`<span class="notice-description">${safe(details.join(' · '))}</span>`:''}`;
}
const noticeClock=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'});
const noticeDay=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'Europe/Moscow'});
function clinicNoticeRows(items,icons){
  const groups=[],orders=new Map(),now=new Date();
  const dayKey=date=>Math.floor((date.getTime()+10800000)/86400000);
  const stamp=at=>{
    const date=new Date(at);
    if(!Number.isFinite(date.getTime()))return '';
    const age=dayKey(now)-dayKey(date);
    const day=age===0?'Сегодня':age===1?'Вчера':noticeDay.format(date);
    return `<time datetime="${date.toISOString()}"><span>${day}</span>, ${noticeClock.format(date)}</time>`;
  };
  const latestFirst=[...items].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
  for(const item of latestFirst){
    const id=item.target==='detail'?item.orderId:'';
    const key=item.taskId?'task:'+item.taskId:id;
    if(key&&orders.has(key)){orders.get(key).push(item);continue}
    const group=[item];
    groups.push(group);
    if(key)orders.set(key,group);
  }
  return groups.map(([item,...previous],index)=>{
    const id=item.target==='detail'?item.orderId:'';
    const label=event=>{
      const text=String(event.text||''),prefix='Заказ '+id+':';
      return id&&text.startsWith(prefix)?text.slice(prefix.length).trim():text;
    };
    const text=label(item);
    const kind=!id?item.type:/достав|курьер/i.test(text)?'delivery':/CAD/i.test(text)?'cad':/изготов|моделир|подготов/i.test(text)?'layers':/готово$|пройден|принят/i.test(text)?'quality':item.type;
    const attrs=`type="button" data-notification-id="${safe(item.id)}" data-notification-order="${safe(id)}" data-notification-target="${safe(item.target)}" data-notification-task="${safe(item.taskId)}" data-notification-peer="${safe(item.peerId)}" data-notification-clinic="${safe(item.clinicId)}"`;
    const unread=!item.read||previous.some(event=>!event.read);
    return `<div class="notice-group${unread?' unread':''}">
      <button class="notice-current" ${attrs}><span class="notice-symbol" aria-hidden="true">${icons[kind]||icons.update}</span><strong>${safe(text)}</strong>${stamp(item.at)}</button>
      ${item.taskId?`<button class="notice-order notice-task" ${attrs}><span>${safe(item.title)}</span>${icons.arrow}</button>`:''}
      ${id?`<button class="notice-order" ${attrs} aria-label="Открыть заказ ${safe(id)}"><span>${safe(id)}</span>${icons.arrow}</button>`:''}
      ${previous.length?`<button type="button" class="notice-toggle" data-history-order="${safe(item.taskId?'task:'+item.taskId:id)}" aria-expanded="false" aria-controls="notice-log-${index}"><span>История</span> · ${previous.length} ${icons.down}</button>
      <ol class="notice-log" id="notice-log-${index}" hidden>${previous.map(event=>`<li>${safe(label(event))}${stamp(event.at)}</li>`).join('')}</ol>`:''}
    </div>`;
  }).join('');
}
export function notificationCenterMarkup({clinic=false,staff=false}={}){
  syncNotificationSession();
  const icons={message:'✉',registration:'+',order:'№',quality:'✓',rework:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12"/></svg>',update:'•'};
  if(clinic||staff){
    const symbol=path=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    icons.task=symbol('M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6');
    icons.delivery=symbol('M2 17V6h12v11H8m6-8h4l4 5v3h-2m-6 0h2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0');
    icons.cad=symbol('M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10');
    icons.layers=symbol('M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5');
    icons.quality=symbol('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6');
    icons.arrow=symbol('M6 18 18 6M6 6h12v12');
    icons.down=symbol('M6 9l6 6 6-6');
    icons.message=symbol('M3 5h18v14H3z M3 6l9 7 9-7');
    icons.order=icons.update=symbol('M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3');
  }
  const rows=!state.open?'':(clinic||staff)&&state.items.length?clinicNoticeRows(state.items,icons):state.items.length?state.items.map(item=>`<button class="notification-item ${item.read?'':'unread'}" data-notification-id="${safe(item.id)}" data-notification-order="${safe(item.orderId)}" data-notification-target="${safe(item.target)}" data-notification-peer="${safe(item.peerId)}" data-notification-clinic="${safe(item.clinicId)}"><span class="notification-kind ${safe(item.type||'update')}" aria-hidden="true">${icons[item.type]||icons.update}</span><span class="notification-copy">${notificationText(item,clinic)}<small>${new Date(item.at).toLocaleString('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</small></span>${item.read?'':'<i aria-label="Новое"></i>'}</button>`).join(''):'<p class="notification-empty">Пока нет новых событий</p>';
  return `<div class="notification-center${staff?' staff-notices':''}"><button class="bell" data-notification-toggle aria-label="Уведомления${state.unreadCount?`, непрочитанных: ${state.unreadCount}`:''}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>${state.unreadCount?`<i>${state.unreadCount>9?'9+':state.unreadCount}</i>`:''}</button>${state.open?`<section class="notification-panel" aria-label="Уведомления"><div class="notification-heading"><strong>Уведомления</strong><button data-notification-close aria-label="Закрыть">×</button></div><div class="notification-list">${rows}</div></section>`:''}</div>`;
}
export function notificationCenterState(){return state}

export function toggleNoticeHistory(button){
  const log=button.nextElementSibling;
  log.hidden=!log.hidden;
  button.setAttribute('aria-expanded',String(!log.hidden));
}

export async function openTaskNotice(id,{tasks,isActive,setPage,toast}){
  const token=portalToken(),path=location.pathname;
  document.querySelector('.staff-notices .notification-panel')?.remove();
  const active=()=>isActive()&&token===portalToken()&&path===location.pathname;
  try{
    const data=await loadPortalSection('tasks');
    if(!active())return;
    tasks().splice(0,tasks().length,...data.tasks);
    setPage('tasks');
    const card=Array.from(document.querySelectorAll('.task-card')).find(node=>(node.dataset.taskDrag||node.dataset.workerDrag)===id);
    if(!card){toast('Задача больше недоступна');return}
    card.tabIndex=-1;
    card.focus({preventScroll:true});
    card.scrollIntoView({block:'center',inline:'center'});
  }catch{
    if(active())toast('Не удалось обновить задачи');
  }
}
