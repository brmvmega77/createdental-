import {productionAssignmentAllowed} from './production-routes.js';

export const isPreprodNotificationEmployee=employee=>/гипсов|препрод|pre\s*prod|предпрод/i.test(String(employee?.specialty||''));
const merged=(snapshot,order)=>({...order,...snapshot.orderOverrides?.[order.id]});
const owner=order=>order.preprodTechnician||(!order.cadOperator&&!order.frameTechnician&&!order.painter?(order.technician||order.assignee):'')||'';
const ready=order=>order.stage==='Подготовка'&&productionAssignmentAllowed(order,'preprod')&&!['В работе','ОТК','Работа сдана','Передал дальше'].includes(order.preprodTechnicianStatus);
const active=order=>['Подготовка','Препрод'].includes(order.stage)||order.stage==='Контроль качества'&&order.qualityRequest?.kind==='preprod'||order.stage==='На доработке'&&order.reworkKind==='preprod';
const urgent=order=>Boolean(order.urgent)||order.priority==='Срочный'||order.priority==='Срочная работа';
const label=id=>String(id||'').replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1');

// These two precise events supplement the full history; no history is removed.
export function preprodNotificationChanges(previous,next){
 const changes=[],beforeById=new Map((previous.orders||[]).map(order=>[order.id,merged(previous,order)]));
 for(const record of next.orders||[]){
  if(record.labWorkIds?.length)continue;
  const after=merged(next,record),before=beforeById.get(record.id)||{},employeeKey=owner(after);
  if(!employeeKey)continue;
  if(ready(after)&&(!ready(before)||employeeKey!==owner(before)))changes.push({orderId:record.id,action:'preprod_ready',employeeKey,summary:'Заказ доступен препрод технику для принятия'});
  if(beforeById.has(record.id)&&active(after)&&(before.date!==after.date||!urgent(before)&&urgent(after)))changes.push({orderId:record.id,action:'preprod_schedule_changed',employeeKey,date:after.date||'',previousDate:before.date||'',urgent:urgent(after),summary:'Изменён срок или срочность препрода'});
 }
 return changes;
}

export function preprodNotifications({snapshot,employee,readAt='',messages=[]}){
 const name=employee.originalName||employee.name,events=snapshot.orderHistory||[],byOrder=new Map();
 for(const event of events){if(!byOrder.has(event.orderId))byOrder.set(event.orderId,[]);byOrder.get(event.orderId).push(event)}
 const result=[];
 const add=(event,text,type,key,extra={})=>{if(!event?.at||!Number.isFinite(Date.parse(event.at)))return;result.push({id:event.id||key,orderId:event.orderId||'',at:event.at,text,type,target:'detail',read:Boolean(readAt&&event.at<=readAt),...extra})};
 const latest=list=>list.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
 for(const record of snapshot.orders||[]){
  if(record.labWorkIds?.length)continue;
  const order=merged(snapshot,record);if(owner(order)!==name)continue;
  const history=(byOrder.get(record.id)||[]).filter(event=>!event.employeeKey||event.employeeKey===name),id=label(record.id),orderEvent=event=>({...event,orderId:record.id});
  if(ready(order)){
   const event=latest(history.filter(event=>event.action==='preprod_ready'||event.action==='assignee_changed'&&event.to===name||event.action==='stage_changed'&&event.to==='Подготовка'||event.action==='order_created'));
   add(orderEvent(event||{id:'preprod-ready-'+record.id,at:record.createdAt}),`Новый заказ ${id} назначен вам — можно принять в работу`,'order','ready:'+record.id);
  }
  const decisions=history.filter(event=>['quality_check_approved','quality_check_rejected'].includes(event.action)&&event.kind==='preprod');
  if(order.preprodQualityApprovedAt)decisions.push({id:'preprod-approved-'+record.id,at:order.preprodQualityApprovedAt,action:'quality_check_approved',kind:'preprod'});
  // Older returns did not record their kind; use them only for a current preprod return.
  if(order.stage==='На доработке'&&order.reworkKind==='preprod'){
   const old=latest(history.filter(event=>event.action==='rework_requested'&&(!event.kind||event.kind==='preprod')));
   if(old)decisions.push({...old,action:'quality_check_rejected',reason:old.reason||order.reworkReason});
  }
  const assignedAt=latest(history.filter(event=>event.action==='preprod_ready'||event.action==='assignee_changed'&&event.to===name))?.at||'';
  const decision=latest(decisions.filter(event=>!assignedAt||event.at>=assignedAt));
  if(decision){
   if(decision.action==='quality_check_approved')add(orderEvent(decision),`Работа по заказу ${id} принята на ОТК — ваш этап завершён`,'quality','quality:'+record.id);
   else add(orderEvent(decision),`Заказ ${id} возвращён на доработку. ${decision.actor||'Главный техник'}${decision.reason?': '+decision.reason:''}`,'rework','quality:'+record.id);
  }
  if(active(order)){
   const event=latest(history.filter(event=>event.action==='preprod_schedule_changed'));
   if(event)add(orderEvent(event),`Заказ ${id}: ${event.urgent?'срочная работа · ':''}срок ${order.date||'уточняется'}`,'update','schedule:'+record.id);
  }
 }
 for(const message of messages)add(message,`Новое сообщение · ${message.author||'сотрудника'}${message.orderId?' · заказ '+label(message.orderId):''}`,'message','message:'+message.peerId,{target:'staff-messages',peerId:message.peerId,read:Boolean(message.read||readAt&&message.at<=readAt)});
 const items=result.sort((a,b)=>b.at.localeCompare(a.at)).slice(0,40);
 return {items,unreadCount:items.filter(item=>!item.read).length};
}
