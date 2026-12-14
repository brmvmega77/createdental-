import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
export class StaffChatError extends Error{constructor(message,status=400){super(message);this.status=status}}
const idPattern=/^[A-Za-z0-9_-]{1,80}$/;
const readKey=user=>`${user.role}:${user.subjectId}`;
// Keep existing employee/chief records readable without rewriting their messages or files.
const members=record=>record.participants||[`worker:${record.employeeId}`,`technician:${record.chiefId}`].sort();
const participant=(user,record)=>members(record).includes(readKey(user));
const counterpart=(user,record)=>members(record).find(key=>key!==readKey(user));
const samePair=(left,right)=>members(left).join('|')===members(right).join('|');
const authorKey=(message,thread)=>`${message.fromRole}:${message.fromId||(message.fromRole==='worker'?thread.employeeId:thread.chiefId)}`;
const userFromKey=key=>{const [role,...id]=key.split(':');return {role,subjectId:id.join(':')}};
export function createStaffChatStore({file,snapshot,chiefs,canAccessOrder,workerAvatar=()=>'',now=()=>new Date().toISOString(),onMessage}){
 let state={threads:[],files:[]},queue=Promise.resolve();
 try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(!Array.isArray(saved.threads))throw Error('Invalid staff chat storage');state={...saved,files:Array.isArray(saved.files)?saved.files:[]}}catch(error){if(error.code!=='ENOENT')throw error}
 const people=(data=snapshot())=>[
  ...chiefs().map(person=>({...person,id:`technician:${person.id}`,subjectId:person.id,role:'technician',specialty:'Главный техник'})),
  ...data.employees.filter(employee=>employee.status==='active'&&!employee.deleted).map(employee=>({id:`worker:${employee.id}`,subjectId:employee.id,role:'worker',name:employee.name||employee.originalName||'Сотрудник',specialty:employee.specialty||'',avatar:workerAvatar(employee.id)||employee.avatar||''}))
 ];
 function authorize(user){if(!user||!['worker','technician'].includes(user.role))throw new StaffChatError('Внутренняя переписка доступна только сотрудникам',403);if(!people().some(person=>person.id===readKey(user)))throw new StaffChatError('Доступ сотрудника отключён',403)}
 function peerKey(user,id){
  if(typeof id!=='string')throw new StaffChatError('Получатель не найден',404);
  // Older open cabinets can finish sending to their previously selected counterpart.
  if(idPattern.test(id))return `${user.role==='worker'?'technician':'worker'}:${id}`;
  const match=id.match(/^(worker|technician):([A-Za-z0-9_-]{1,80})$/);if(!match)throw new StaffChatError('Получатель не найден',404);return id;
 }
 function person(key){return people().find(person=>person.id===key)}
 function formerPerson(key){const old=state.threads.flatMap(thread=>thread.messages).find(message=>`${message.fromRole}:${message.fromId}`===key);return {id:key,...userFromKey(key),name:old?.author||'Бывший сотрудник',inactive:true}}
 function orderForWorker(orderId,employeeId,data=snapshot()){
  const user={role:'worker',subjectId:employeeId};
  const order=data.orders.find(order=>order.id===orderId);if(!order)return null;
  if(canAccessOrder(user,order,data))return order;
  if(order.labWorkIds?.length&&data.orders.some(work=>work.parentOrderId===order.id&&canAccessOrder(user,work,data)))return order;
  return null;
 }
 function orderForUser(orderId,user,data=snapshot()){return user.role==='technician'?data.orders.find(order=>order.id===orderId)||null:orderForWorker(orderId,user.subjectId,data)}
 function pair(user,peerId,allowExisting=false){
  authorize(user);const key=peerKey(user,peerId),existing=state.threads.some(thread=>participant(user,thread)&&counterpart(user,thread)===key);
  if(key===readKey(user)||!person(key)&&!(allowExisting&&existing))throw new StaffChatError('Получатель не найден',404);
  return {participants:[readKey(user),key].sort()};
 }
 function publicMessage(user,thread,message,data=snapshot()){
  const visible={...message,isOwn:authorKey(message,thread)===readKey(user)};if(!message.orderId)return visible;
  const allowed=orderForUser(message.orderId,user,data),target=allowed&&(user.role==='technician'||canAccessOrder(user,allowed,data)?allowed:data.orders.find(work=>work.parentOrderId===allowed.id&&canAccessOrder(user,work,data)));
  return {...visible,orderAvailable:Boolean(target),...(target?{openOrderId:target.id}:{})};
 }
 async function mutate(action){
  let result;const run=queue.catch(()=>{}).then(async()=>{const next=structuredClone(state);result=action(next);await fs.promises.mkdir(path.dirname(file),{recursive:true,mode:0o700});const temp=file+'.tmp';await fs.promises.writeFile(temp,JSON.stringify(next),{mode:0o600});await fs.promises.rename(temp,file);state=next;});queue=run;await run;return result;
 }
 function directory(user,orderId=''){
  authorize(user);const data=snapshot();let list=people(data).filter(person=>person.id!==readKey(user));
  if(orderId&&!orderForUser(orderId,user,data))throw new StaffChatError('Заказ недоступен',403);
  return list;
 }
 function conversations(user){
  authorize(user);const byId=new Map(people().map(person=>[person.id,person]));
  return state.threads.filter(thread=>participant(user,thread)).map(thread=>{
   const last=thread.messages.at(-1),key=counterpart(user,thread),peer=byId.get(key)||formerPerson(key);
   return {id:thread.id,peer,lastSequence:last?.sequence||0,lastMessage:last?.text||(last?.attachments?.length?'Файл: '+last.attachments[0].name:''),updatedAt:last?.time||'',unreadCount:thread.messages.filter(message=>authorKey(message,thread)!==readKey(user)&&message.sequence>(thread.reads?.[readKey(user)]||0)).length};
  }).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
 }
 function notifications(user){
  authorize(user);
  return state.threads.filter(thread=>participant(user,thread)).flatMap(thread=>{
   const message=thread.messages.filter(message=>authorKey(message,thread)!==readKey(user)).at(-1);if(!message)return [];
   const visible=publicMessage(user,thread,message);
   return [{id:'staff-'+message.id,at:message.time,author:message.author,peerId:counterpart(user,thread),orderId:visible.openOrderId||'',read:message.sequence<=(thread.reads?.[readKey(user)]||0)}];
  });
 }
 function thread(user,peerId,{before=Infinity,after=0}={}){
  const target=pair(user,peerId,true),thread=state.threads.find(thread=>samePair(thread,target)),key=counterpart(user,target);
  const data=snapshot(),all=thread?.messages||[],messages=all.filter(message=>message.sequence<before&&message.sequence>after).slice(after?0:-100,after?100:undefined);
  return {id:thread?.id||'',peer:person(key)||formerPerson(key),messages:messages.map(message=>publicMessage(user,thread,message,data)),hasEarlier:messages.length>0&&all[0].sequence<messages[0].sequence,hasLater:messages.length>0&&all.at(-1).sequence>messages.at(-1).sequence};
 }
 async function send(user,{peerId,text='',orderId='',requestId='',attachments=[]}){
  if(!Array.isArray(attachments)||attachments.length>10||attachments.some(id=>typeof id!=='string'||!idPattern.test(id))||new Set(attachments).size!==attachments.length)throw new StaffChatError('Можно прикрепить до 10 файлов');
  if(typeof text!=='string'||!text.trim()&&!attachments.length||text.trim().length>4000)throw new StaffChatError('Введите сообщение до 4000 символов');
  if(typeof orderId!=='string'||orderId&&!idPattern.test(orderId))throw new StaffChatError('Неверный заказ');
  if(typeof requestId!=='string'||requestId&&!idPattern.test(requestId))throw new StaffChatError('Неверный номер сообщения');
  const result=await mutate(next=>{
   const target=pair(user,peerId),data=snapshot(),order=orderId?orderForUser(orderId,user,data):null;
   if(orderId&&!order)throw new StaffChatError('Этот заказ недоступен отправителю',403);
   let thread=next.threads.find(thread=>samePair(thread,target));
   if(!thread){thread={id:randomUUID(),...target,messages:[],reads:{}};next.threads.push(thread)}
   const known=requestId&&thread.messages.find(message=>message.requestId===requestId&&authorKey(message,thread)===readKey(user));
   if(known)return {message:publicMessage(user,thread,known,data)};
   const files=attachments.map(id=>next.files.find(file=>file.id===id&&file.owner===readKey(user)&&samePair(file,target)));
   if(files.some(file=>!file))throw new StaffChatError('Прикреплённый файл недоступен',403);
   const author=person(readKey(user));
   const message={id:randomUUID(),sequence:(thread.messages.at(-1)?.sequence||0)+1,fromRole:user.role,fromId:user.subjectId,author:author?.name||'Сотрудник',text:text.trim(),time:now(),...(files.length?{attachments:files.map(file=>({id:file.id,name:file.name,size:file.size,type:file.type}))}:{}),...(requestId?{requestId}:{}),...(order?{orderId:order.id,orderLabel:String(order.id).replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1')}: {})};
   thread.messages.push(message);thread.reads[readKey(user)]=message.sequence;
   return {message:publicMessage(user,thread,message,data),push:{recipientId:counterpart(user,thread),peerId:readKey(user),messageId:message.id}};
  });
  if(result.push&&onMessage)void Promise.resolve().then(()=>onMessage(result.push)).catch(()=>console.error('Unable to deliver staff chat push'));
  return result.message;
 }
 async function markRead(user,peerId,messageId){
  return mutate(next=>{const target=pair(user,peerId,true),thread=next.threads.find(thread=>samePair(thread,target));if(!thread)throw new StaffChatError('Диалог не найден',404);const message=thread.messages.find(message=>message.id===messageId);if(!message)throw new StaffChatError('Сообщение не найдено',404);thread.reads[readKey(user)]=Math.max(thread.reads[readKey(user)]||0,message.sequence);return {ok:true};});
 }
 async function registerFile(user,peerId,record){
  return mutate(next=>{const target=pair(user,peerId),existing=next.files.find(file=>file.diskPath===record.diskPath&&file.owner===readKey(user)&&samePair(file,target));if(existing)return {id:existing.id,name:existing.name,size:existing.size,type:existing.type};
   const entry={id:record.id,name:record.name,size:record.size,type:record.type,storage:'yandex-disk',diskPath:record.diskPath,uploadedAt:now(),owner:readKey(user),...target};next.files.push(entry);return {id:entry.id,name:entry.name,size:entry.size,type:entry.type};
  });
 }
 function getFile(user,id){authorize(user);const record=state.files.find(file=>file.id===id);if(!record||!participant(user,record))throw new StaffChatError('Файл не найден',404);const sent=state.threads.some(thread=>participant(user,thread)&&thread.messages.some(message=>message.attachments?.some(file=>file.id===id)));if(record.owner!==readKey(user)&&!sent)throw new StaffChatError('Файл не найден',404);return {...record}}
 return {directory,conversations,notifications,thread,send,markRead,registerFile,file:getFile,uploadPair:(user,peerId)=>pair(user,peerId)};
}
