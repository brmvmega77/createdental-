import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
export class StaffChatError extends Error{constructor(message,status=400){super(message);this.status=status}}
const idPattern=/^[A-Za-z0-9_-]{1,80}$/;
const counterpart=(user,thread)=>user.role==='worker'?thread.chiefId:thread.employeeId;
const readKey=user=>`${user.role}:${user.subjectId}`;
const participant=(user,thread)=>user.role==='worker'?thread.employeeId===user.subjectId:user.role==='technician'&&thread.chiefId===user.subjectId;
export function createStaffChatStore({file,snapshot,chiefs,canAccessOrder,now=()=>new Date().toISOString()}){
 let state={threads:[],files:[]},queue=Promise.resolve();
 try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(!Array.isArray(saved.threads))throw Error('Invalid staff chat storage');state={...saved,files:Array.isArray(saved.files)?saved.files:[]}}catch(error){if(error.code!=='ENOENT')throw error}
 const workers=(data=snapshot())=>data.employees.filter(employee=>employee.status==='active'&&!employee.deleted).map(employee=>({id:employee.id,name:employee.name||employee.originalName||'Сотрудник',specialty:employee.specialty||'',avatar:employee.avatar||''}));
 function authorize(user){if(!user||!['worker','technician'].includes(user.role))throw new StaffChatError('Внутренняя переписка доступна только сотрудникам',403);if(user.role==='worker'&&!workers().some(worker=>worker.id===user.subjectId))throw new StaffChatError('Доступ сотрудника отключён',403);if(user.role==='technician'&&!chiefs().some(chief=>chief.id===user.subjectId))throw new StaffChatError('Личный кабинет главного техника не найден',403)}
 function person(user,id){return (user.role==='worker'?chiefs():workers()).find(person=>person.id===id)}
 function orderForWorker(orderId,employeeId,data=snapshot()){
  const order=data.orders.find(order=>order.id===orderId);if(!order)return null;
  const user={role:'worker',subjectId:employeeId};
  if(canAccessOrder(user,order,data))return order;
  if(order.labWorkIds?.length&&data.orders.some(work=>work.parentOrderId===order.id&&canAccessOrder(user,work,data)))return order;
  return null;
 }
 function pair(user,peerId,allowExisting=false){
  authorize(user);const existing=state.threads.some(thread=>participant(user,thread)&&counterpart(user,thread)===peerId);if(!idPattern.test(String(peerId||''))||!person(user,peerId)&&!(allowExisting&&existing))throw new StaffChatError('Получатель не найден',404);
  return user.role==='worker'?{employeeId:user.subjectId,chiefId:peerId}:{employeeId:peerId,chiefId:user.subjectId};
 }
 function publicMessage(user,thread,message,data=snapshot()){
  if(!message.orderId)return {...message};
  const order=data.orders.find(order=>order.id===message.orderId),allowed=orderForWorker(message.orderId,thread.employeeId,data);
  const target=user.role==='technician'?order:allowed&&(canAccessOrder(user,allowed,data)?allowed:data.orders.find(work=>work.parentOrderId===allowed.id&&canAccessOrder(user,work,data)));
  return {...message,orderAvailable:Boolean(target),...(target?{openOrderId:target.id}:{})};
 }
 async function mutate(action){
  let result;const run=queue.catch(()=>{}).then(async()=>{const next=structuredClone(state);result=action(next);await fs.promises.mkdir(path.dirname(file),{recursive:true,mode:0o700});const temp=file+'.tmp';await fs.promises.writeFile(temp,JSON.stringify(next),{mode:0o600});await fs.promises.rename(temp,file);state=next;});queue=run;await run;return result;
 }
 function directory(user,orderId=''){
  authorize(user);const data=snapshot();let people=user.role==='worker'?chiefs():workers(data);
  if(orderId){if(user.role==='worker'&&!orderForWorker(orderId,user.subjectId,data))throw new StaffChatError('Заказ недоступен',403);if(user.role==='technician')people=people.filter(worker=>orderForWorker(orderId,worker.id,data));}
  return people;
 }
 function conversations(user){
  authorize(user);const people=user.role==='worker'?chiefs():workers(),byId=new Map(people.map(person=>[person.id,person]));
  return state.threads.filter(thread=>participant(user,thread)).map(thread=>{
   const last=thread.messages.at(-1),peerId=counterpart(user,thread),person=byId.get(peerId)||{id:peerId,name:user.role==='worker'?'Главный техник':'Бывший сотрудник',inactive:true};
   return {id:thread.id,peer:person,lastMessage:last?.text||(last?.attachments?.length?'Файл: '+last.attachments[0].name:''),updatedAt:last?.time||'',unreadCount:thread.messages.filter(message=>message.fromRole!==user.role&&message.sequence>(thread.reads?.[readKey(user)]||0)).length};
  }).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
 }
 function thread(user,peerId,{before=Infinity,after=0}={}){
  const pairValue=pair(user,peerId,true),thread=state.threads.find(thread=>thread.employeeId===pairValue.employeeId&&thread.chiefId===pairValue.chiefId);
  const data=snapshot(),all=thread?.messages||[],messages=all.filter(message=>message.sequence<before&&message.sequence>after).slice(after?0:-100,after?100:undefined);
  return {id:thread?.id||'',peer:person(user,peerId)||{id:peerId,name:user.role==='worker'?'Главный техник':'Бывший сотрудник',inactive:true},messages:messages.map(message=>publicMessage(user,thread,message,data)),hasEarlier:messages.length>0&&all[0].sequence<messages[0].sequence,hasLater:messages.length>0&&all.at(-1).sequence>messages.at(-1).sequence};
 }
 async function send(user,{peerId,text='',orderId='',requestId='',attachments=[]}){
  if(!Array.isArray(attachments)||attachments.length>10||attachments.some(id=>typeof id!=='string'||!idPattern.test(id))||new Set(attachments).size!==attachments.length)throw new StaffChatError('Можно прикрепить до 10 файлов');
  if(typeof text!=='string'||!text.trim()&&!attachments.length||text.trim().length>4000)throw new StaffChatError('Введите сообщение до 4000 символов');
  if(typeof orderId!=='string'||orderId&&!idPattern.test(orderId))throw new StaffChatError('Неверный заказ');
  if(typeof requestId!=='string'||requestId&&!idPattern.test(requestId))throw new StaffChatError('Неверный номер сообщения');
  return mutate(next=>{
   const pairValue=pair(user,peerId),order=orderId?orderForWorker(orderId,pairValue.employeeId):null;
   if(orderId&&!order)throw new StaffChatError('Этот заказ недоступен выбранному сотруднику',403);
   let thread=next.threads.find(thread=>thread.employeeId===pairValue.employeeId&&thread.chiefId===pairValue.chiefId);
   if(!thread){thread={id:randomUUID(),...pairValue,messages:[],reads:{}};next.threads.push(thread)}
   const known=requestId&&thread.messages.find(message=>message.requestId===requestId&&message.fromRole===user.role);
   if(known)return publicMessage(user,thread,known);
   const files=attachments.map(id=>next.files.find(file=>file.id===id&&file.owner===readKey(user)&&file.employeeId===pairValue.employeeId&&file.chiefId===pairValue.chiefId));
   if(files.some(file=>!file))throw new StaffChatError('Прикреплённый файл недоступен',403);
   const author=(user.role==='worker'?workers():chiefs()).find(person=>person.id===user.subjectId);
   const message={id:randomUUID(),sequence:(thread.messages.at(-1)?.sequence||0)+1,fromRole:user.role,fromId:user.subjectId,author:author?.name||'Сотрудник',text:text.trim(),time:now(),...(files.length?{attachments:files.map(file=>({id:file.id,name:file.name,size:file.size,type:file.type}))}:{}),...(requestId?{requestId}:{}),...(order?{orderId:order.id,orderLabel:String(order.id).replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1')}: {})};
   thread.messages.push(message);thread.reads[readKey(user)]=message.sequence;
   return publicMessage(user,thread,message);
  });
 }
 async function markRead(user,peerId,messageId){
  return mutate(next=>{const pairValue=pair(user,peerId,true),thread=next.threads.find(thread=>thread.employeeId===pairValue.employeeId&&thread.chiefId===pairValue.chiefId);if(!thread)throw new StaffChatError('Диалог не найден',404);const message=thread.messages.find(message=>message.id===messageId);if(!message)throw new StaffChatError('Сообщение не найдено',404);thread.reads[readKey(user)]=Math.max(thread.reads[readKey(user)]||0,message.sequence);return {ok:true};});
 }
 async function registerFile(user,peerId,record){
  return mutate(next=>{const target=pair(user,peerId),existing=next.files.find(file=>file.diskPath===record.diskPath&&file.owner===readKey(user));if(existing)return {id:existing.id,name:existing.name,size:existing.size,type:existing.type};
   const entry={id:record.id,name:record.name,size:record.size,type:record.type,storage:'yandex-disk',diskPath:record.diskPath,uploadedAt:now(),owner:readKey(user),...target};next.files.push(entry);return {id:entry.id,name:entry.name,size:entry.size,type:entry.type};
  });
 }
 function getFile(user,id){authorize(user);const record=state.files.find(file=>file.id===id);if(!record||!participant(user,record))throw new StaffChatError('Файл не найден',404);const sent=state.threads.some(thread=>participant(user,thread)&&thread.messages.some(message=>message.attachments?.some(file=>file.id===id)));if(record.owner!==readKey(user)&&!sent)throw new StaffChatError('Файл не найден',404);return {...record}}
 return {directory,conversations,thread,send,markRead,registerFile,file:getFile,uploadPair:(user,peerId)=>pair(user,peerId)};
}
