import {cadIntakeReady,productionAssignmentAllowed,requiresDoctorCadApproval,routeForOrder} from './production-routes.js';

const merge=(snapshot,order)=>({...order,...snapshot.orderOverrides?.[order.id]});
const owner=order=>order.cadOperator||(!order.preprodTechnician&&!order.frameTechnician&&!order.painter?order.assignee:'')||'';
const groupKey=order=>order.parentOrderId||order.id;
const urgent=order=>Boolean(order.urgent)||['Срочный','Срочная работа'].includes(order.priority);
const label=id=>String(id||'').replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1');
const latest=items=>items.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
function groups(snapshot){
 const result=new Map();
 for(const record of snapshot.orders||[]){
  if(record.labWorkIds?.length)continue;
  const order=merge(snapshot,record);if(!routeForOrder(order).roles.includes('cad'))continue;
  const key=groupKey(order);if(!result.has(key))result.set(key,[]);result.get(key).push(order);
 }
 return result;
}
function reviewFor(works){
 const reviews=works.filter(work=>work.cadReview&&!work.cadReview.sharedFrom).map(work=>work.cadReview);
 return latest((reviews.length?reviews:works.map(work=>work.cadReview).filter(Boolean)).map(review=>({...review,at:review.reviewedAt||review.sentAt||''})));
}
function ready(works,name){
 const own=works.filter(work=>owner(work)===name);
 return own.length>0&&own.every(work=>work.stage==='Подготовка'&&productionAssignmentAllowed(work,'cad')&&!['В работе','ОТК','Согласование с врачом','Передал дальше','Работа сдана'].includes(work.cadOperatorStatus))
  &&works.every(work=>cadIntakeReady(work)&&!['Ожидает распределения','Ожидает подтверждения','Черновик из Telegram','Препрод'].includes(work.stage)&&!(work.stage==='Контроль качества'&&work.qualityRequest?.kind==='preprod'))
  &&!reviewFor(works)?.status?.match(/^(pending|returned|approved)$/);
}
const active=works=>!works.some(work=>work.cadReview?.status==='approved')&&works.some(work=>['Подготовка','Моделирование','Согласование CAD'].includes(work.stage)||work.stage==='Контроль качества'&&work.qualityRequest?.kind==='cad'||work.stage==='На доработке'&&work.reworkKind==='cad');
const dates=works=>[...new Set(works.map(work=>work.date||'').filter(Boolean))].sort();

// One handoff/deadline event per shared order and CAD assignee, regardless of suborder count.
export function cadNotificationChanges(previous,next){
 const before=groups(previous),changes=[];
 for(const [key,works] of groups(next))for(const name of new Set(works.map(owner).filter(Boolean))){
  const own=works.filter(work=>owner(work)===name),old=before.get(key)||[],oldOwn=old.filter(work=>owner(work)===name),orderId=own[0].id;
  if(ready(works,name)&&!ready(old,name))changes.push({orderId,action:'cad_operator_ready',groupId:key,employeeKey:name,summary:'Общий заказ готов к моделированию'});
  if(oldOwn.length&&active(own)&&(JSON.stringify(dates(works))!==JSON.stringify(dates(old))||!old.some(urgent)&&works.some(urgent)))changes.push({orderId,action:'cad_operator_schedule_changed',groupId:key,employeeKey:name,urgent:works.some(urgent),summary:'Изменён срок или срочность CAD'});
 }
 return changes;
}

export function cadNotifications({snapshot,employee,readAt='',messages=[]}){
 const name=employee.originalName||employee.name,result=[],history=snapshot.orderHistory||[];
 const add=(event,text,type,orderId,extra={})=>{if(!event?.at||!Number.isFinite(Date.parse(event.at)))return;result.push({id:event.id||`${type}:${orderId}:${event.at}`,orderId,at:event.at,text,type,target:'detail',read:Boolean(readAt&&event.at<=readAt),...extra})};
 const byOrder=new Map();for(const event of history){if(!byOrder.has(event.orderId))byOrder.set(event.orderId,[]);byOrder.get(event.orderId).push(event)}
 const orderGroups=groups(snapshot),recordById=new Map((snapshot.orders||[]).map(order=>[order.id,order]));
 for(const [key,works] of orderGroups){
  const own=works.filter(work=>owner(work)===name);if(!own.length)continue;
  const target=own[0].id,id=label(key),events=[...(byOrder.get(key)||[]),...works.filter(work=>work.id!==key).flatMap(work=>byOrder.get(work.id)||[])].filter(event=>!event.employeeKey||event.employeeKey===name);
  const assignedAt=latest(events.filter(event=>event.action==='cad_operator_ready'))?.at||'';
  if(ready(works,name)){
   const event=latest(events.filter(event=>event.action==='cad_operator_ready'||event.action==='assignee_changed'&&event.to===name||event.action==='stage_changed'&&event.to==='Подготовка'||event.action==='order_created'));
   add(event||{id:'cad-ready-'+key,at:own[0].createdAt},`Заказ ${id} готов к моделированию — можно принять в работу`,'order',target);
  }
  const review=reviewFor(works),doctorRequired=works.some(requiresDoctorCadApproval);
  const decisions=events.filter(event=>['cad_review_returned','cad_review_approved'].includes(event.action)||event.action==='quality_check_rejected'&&event.kind==='cad'||!doctorRequired&&event.action==='quality_check_approved'&&event.kind==='cad');
  if(review?.reviewedAt&&['returned','approved'].includes(review.status)){
   const chiefReturn=review.returnedByRole==='technician'||review.reviewedByRole==='technician'||works.some(work=>work.qualityDecision?.kind==='cad'&&work.qualityDecision.result==='rejected'&&work.qualityDecision.at===review.reviewedAt);
   decisions.push({at:review.reviewedAt,action:review.status==='approved'?'cad_review_approved':'cad_review_returned',actorRole:chiefReturn||!doctorRequired?'technician':'clinic',actor:review.reviewedBy||'',comment:review.comment||''});
  }
  if(!doctorRequired)for(const work of works)if(work.cadQualityApprovedAt)decisions.push({at:work.cadQualityApprovedAt,action:'quality_check_approved',kind:'cad',actorRole:'technician'});
  const decision=latest(decisions.filter(event=>(!assignedAt||event.at>=assignedAt)&&(!review?.sentAt||event.at>=review.sentAt)));
  if(decision){
   const returned=['cad_review_returned','quality_check_rejected'].includes(decision.action),doctor=decision.actorRole==='clinic',source=doctor?'Врач':'Главный техник';
   if(returned){const comment=decision.comment||decision.reason||'',author=decision.actor&&decision.actor.toLocaleLowerCase('ru')!==source.toLocaleLowerCase('ru')?decision.actor+': ':'';add(decision,`${source} вернул CAD по заказу ${id}.${comment?' '+author+comment:''}`,'rework',target)}
   else add(decision,`${doctor?'Врач согласовал':'Главный техник принял'} CAD по заказу ${id} — ваш этап завершён`,'quality',target);
  }
  if(active(own)){
   const event=latest(events.filter(event=>event.action==='cad_operator_schedule_changed'&&(!assignedAt||event.at>=assignedAt)));
   if(event)add(event,`Заказ ${id}: ${works.some(urgent)?'срочная работа · ':''}срок ${dates(works).join(' · ')||'уточняется'}`,'update',target);
  }
 }
 for(const message of messages){const order=recordById.get(message.orderId),id=order?label(groupKey(order)):label(message.orderId);add(message,`Новое сообщение · ${message.author||'сотрудник'}${id?' · заказ '+id:''}`,'message',message.orderId||'',{target:'staff-messages',peerId:message.peerId,read:Boolean(message.read||readAt&&message.at<=readAt)})}
 const items=result.sort((a,b)=>b.at.localeCompare(a.at)).slice(0,40);return {items,unreadCount:items.filter(item=>!item.read).length};
}
