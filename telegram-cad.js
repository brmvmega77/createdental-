import {createHash,createHmac,randomBytes} from 'node:crypto';
import {availableClinicDoctors} from './clinic-doctors.js';

const digest=value=>createHash('sha256').update(value).digest('hex');
const bindingKey=(clinicId,doctorId)=>JSON.stringify([clinicId,doctorId]);
const fail=(message,status=409)=>{throw Object.assign(new Error(message),{status})};
const escape=value=>String(value??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const activeDoctor=(clinic,id)=>availableClinicDoctors(clinic).find(doctor=>doctor.id===id);
const label=id=>String(id||'').replace(/^CD-/,'');
const chatOf=binding=>typeof binding==='object'?binding?.chatId:binding;

export function doctorSalutation(fullName){
  // В карточке врача первое слово — фамилия. Если указана только она, обращаемся нейтрально.
  return String(fullName??'').trim().split(/\s+/).slice(1).join(' ')||'Доктор';
}

function normalizeHandle(value){
  if(typeof value!=='string')return '';
  const match=value.trim().match(/^(?:(?:https?:\/\/)?t\.me\/([a-z0-9_]{1,32})\/?|@?([a-z0-9_]{1,32}))$/i);
  return (match?.[1]||match?.[2]||'').toLowerCase();
}

export function createCadTelegram({state,snapshot,secret,username,baseUrl,persist,send,answer,edit,decide,mirror}){
  const connections=()=>state().doctorConnections??={};
  const prompts=()=>state().cadPrompts??={};
  function prune(){
    for(const [key,item] of Object.entries(connections()))if(!item.active&&item.expires<=Date.now())delete connections()[key];
    for(const [key,item] of Object.entries(prompts()))if(item.expires<=Date.now())delete prompts()[key];
  }
  // The caller supplies the session's clinic. Never send handles or confirmation data in the list.
  function linkedDoctorIds(clinic){
    const links=connections();
    return availableClinicDoctors(clinic).filter(d=>links[bindingKey(clinic.id,d.id)]?.active).map(d=>d.id);
  }
  async function doctorConnection(clinicId,doctorId,action,confirmKey,handle){
    const clinic=snapshot().clients.find(item=>item.id===clinicId&&!item.deleted);
    if(!activeDoctor(clinic,doctorId))fail('Врач не найден',404);
    prune();
    const key=bindingKey(clinicId,doctorId),entry=connections()[key];
    if(action==='handle'){
      if(!username()||!secret())fail('Гарри пока не подключён',503);
      const name=normalizeHandle(handle);
      if(!name)fail('Введите ник Telegram, например @ivan_petrov',400);
      if(entry?.active)fail('Сначала отключите прежний аккаунт');
      if(Object.values(connections()).some(other=>other!==entry&&other.clinicId===clinicId&&
        (other.handle===name||other.account?.toLowerCase().endsWith(' @'+name))))fail('Этот ник уже указан у другого врача клиники');
      connections()[key]={clinicId,doctorId,handle:name};
      await persist();
      return {state:'saved',handle:name};
    }
    if(action==='status'&&entry?.handle&&!entry.active)return {state:'saved',handle:entry.handle};
    if(action==='status')return {state:entry?.active?'linked':entry?.userId?'confirm':entry?'invited':'none',account:entry?.account||'',confirmKey:entry?.userId&&!entry.active?digest(entry.userId):undefined};
    if(action==='unlink'){delete connections()[key];await persist();return {state:'none'}}
    if(action==='invite'){
      if(!username()||!secret())fail('Гарри пока не подключён',503);
      if(entry?.active)fail('Сначала отключите прежний аккаунт');
      const code=randomBytes(24).toString('base64url');
      connections()[key]={clinicId,doctorId,hash:digest(code),expires:Date.now()+10*60*1000};
      await persist();
      return {state:'invited',url:'https://t.me/'+username()+'?start=doctor_'+code};
    }
    if(action==='confirm'&&entry?.userId&&!entry.active&&confirmKey===digest(entry.userId)){
      if(Object.values(connections()).some(other=>other.active&&other.clinicId===clinicId&&other.userId===entry.userId))fail('Этот Telegram уже привязан к другому врачу клиники');
      entry.active=true;delete entry.expires;
      await persist();return {state:'linked',account:entry.account};
    }
    fail('Обновите данные привязки');
  }
  async function claim(message,code){
    const chat=message.chat;
    if(chat.type!=='private'||!message.from?.id)return send(chat.id,'Откройте ссылку из кабинета клиники в личном чате с Гарри.',{},false);
    prune();
    const entry=Object.values(connections()).find(item=>item.hash===digest(code));
    if(!entry||!activeDoctor(snapshot().clients.find(c=>c.id===entry.clinicId),entry.doctorId))return send(chat.id,'Ссылка истекла или уже использована. Запросите новую в кабинете клиники.',{},false);
    delete entry.hash;
    entry.userId=String(message.from.id);
    entry.account=[message.from.first_name,message.from.last_name,message.from.username?'@'+message.from.username:''].filter(Boolean).join(' ').slice(0,200)||entry.userId;
    await persist();return send(chat.id,'Аккаунт найден. Подтвердите его в карточке врача в кабинете клиники.',{},false);
  }
  function ticketFor(data,order){
    const detail=data.orderOverrides?.[order.id],review=detail?.cadReview;
    const chatId=chatOf(state().bindings[order.clinicId]);
    if(!chatId||!secret()||order.labWorkIds?.length||order.doctorCadApproval===false||order.status==='Отменён'||detail?.stage!=='Согласование CAD'||review?.status!=='pending'||!review.fileId||review.sharedFrom)return null;
    const key=createHmac('sha256',secret()).update(JSON.stringify([String(chatId),order.clinicId,order.id,order.doctorId,review.fileId,review.revision,review.sentAt])).digest('base64url');
    return {key,order,review,chatId};
  }
  function find(key,clinicId){
    const data=snapshot();
    for(const order of data.orders){
      if(clinicId&&order.clinicId!==clinicId)continue;
      const ticket=ticketFor(data,order);
      if(ticket?.key===key)return ticket;
    }
  }
  function resolveCadPreview(key){
    const archived=state().cadReceiptPreviews?.[digest(key)];
    if(archived&&String(chatOf(state().bindings[archived.clinicId]))===String(archived.chatId)){
      const data=snapshot();
      if(data.clients.some(clinic=>clinic.id===archived.clinicId&&!clinic.deleted)&&
        data.orders.some(order=>order.id===archived.orderId&&order.clinicId===archived.clinicId&&order.status!=='Отменён')){
        return {clinicId:archived.clinicId,orderId:archived.orderId,fileId:archived.fileId};
      }
      return;
    }
    const ticket=find(key);
    if(ticket)return {clinicId:ticket.order.clinicId,orderId:ticket.order.id,fileId:ticket.review.fileId};
  }
  function card(ticket){
    const {order,review,key}=ticket;
    const title='<b>CAD на согласовании</b>';
    const text=title+'\nЗаказ '+escape(label(order.parentOrderId||order.id))+' · версия '+escape(review.revision)+'\n\n'+[escape(order.patient),order.doctor?'Врач · '+escape(order.doctor):''].filter(Boolean).join('\n');
    return {text,extra:{parse_mode:'HTML',reply_markup:{inline_keyboard:[
      [{text:'Открыть КАД',url:baseUrl+'/cad-preview.html?token='+key}],
      [{text:'Согласовать КАД',callback_data:'cad:ok:'+key}],
      [{text:'Отправить КАД на доработку',callback_data:'cad:fix:'+key}]
    ]}}};
  }
  function assigned(ticket,clinic,user){
    if(!ticket||!user?.id||user.is_bot||!activeDoctor(clinic,ticket.order.doctorId))return false;
    const link=connections()[bindingKey(clinic.id,ticket.order.doctorId)];
    return link?.active&&link.userId===String(user.id);
  }
  async function authorizeButton(ticket,clinic,user){
    if(assigned(ticket,clinic,user))return true;
    if(!user?.id||user.is_bot||!activeDoctor(clinic,ticket.order.doctorId))return false;
    const key=bindingKey(clinic.id,ticket.order.doctorId),link=connections()[key];
    if(!link?.handle||link.active||link.handle!==normalizeHandle(user.username))return false;
    const userId=String(user.id);
    if(Object.values(connections()).some(other=>other!==link&&other.active&&other.clinicId===clinic.id&&other.userId===userId))return false;
    const pinned={...link,active:true,userId,account:'@'+user.username};
    connections()[key]=pinned;
    try{await persist()}catch(error){if(connections()[key]===pinned)connections()[key]=link;throw error}
    return connections()[key]===pinned;
  }
  const promptKey=(chatId,id)=>JSON.stringify([String(chatId),id]);
  async function requestReason(ticket,user,originalId){
    prune();
    const mention='<a href="tg://user?id='+encodeURIComponent(user.id)+'">'+escape(doctorSalutation(ticket.order.doctor))+'</a>';
    const prompt=await send(ticket.chatId,mention+', что нужно изменить в CAD заказа '+escape(label(ticket.order.parentOrderId||ticket.order.id))+(ticket.order.patient?' ('+escape(ticket.order.patient)+')':'')+'? Ответьте на это сообщение.',{parse_mode:'HTML',reply_markup:{force_reply:true,selective:true,input_field_placeholder:'Комментарий главному технику'}},false);
    prompts()[promptKey(ticket.chatId,prompt.message_id)]={key:ticket.key,userId:String(user.id),originalId,expires:Date.now()+7*86400000};
    await persist();
  }
  async function apply(ticket,action,clinic,comment=''){
    const doctor=activeDoctor(clinic,ticket.order.doctorId);
    await decide(clinic.id,ticket.order.id,{action,comment,fileId:ticket.review.fileId,revision:ticket.review.revision},doctor.name);
  }
  const writingReceipts=new Map();
  function receipt(ticket,originalId,review){
    const {key,chatId,order}=ticket;
    if(writingReceipts.has(key))return writingReceipts.get(key);
    const work=(async()=>{
      if(String(chatOf(state().bindings[order.clinicId]))!==String(chatId))return;
      const token=createHmac('sha256',secret()).update('cad-receipt:'+key).digest('base64url');
      const previews=state().cadReceiptPreviews??={};
      const entry=previews[digest(token)]??={clinicId:order.clinicId,orderId:order.id,fileId:ticket.review.fileId,chatId};
      if(entry.messageId===originalId)return;
      await persist();
      const result=review.status==='approved'?'CAD согласован':'CAD отправлен на доработку';
      const text=result+' · заказ '+label(order.parentOrderId||order.id)+' · версия '+ticket.review.revision+(order.patient?'\nПациент: '+order.patient:'')+'\n'+review.reviewedBy+(review.comment?'\n\n'+review.comment:'');
      const extra={reply_markup:{inline_keyboard:[[{text:'Открыть КАД',url:baseUrl+'/cad-preview.html?token='+token}]]}};
      try{await edit(chatId,originalId,text,extra)}
      catch(error){if(!/message is not modified/i.test(error.message))await send(chatId,text,extra,false)}
      entry.messageId=originalId;
      if(state().cadMessages)delete state().cadMessages[key];
      await persist();
    })().finally(()=>writingReceipts.delete(key));
    writingReceipts.set(key,work);
    return work;
  }
  async function syncDecision(ticket,detail){
    const messageId=state().cadMessages?.[ticket.key],review=detail?.cadReview;
    if(messageId&&review?.fileId===ticket.review.fileId&&review.revision===ticket.review.revision&&
      review.reviewedByRole==='clinic'&&['approved','returned'].includes(review.status)){
      await receipt(ticket,messageId,review);
    }
  }
  async function rememberCard(ticket,messageId){
    if(!messageId)return;
    const messages=state().cadMessages??={};
    messages[ticket.key]=messageId;
    await persist();
    await syncDecision(ticket,snapshot().orderOverrides[ticket.order.id]);
  }
  async function callback(query,clinic,action,key){
    const ticket=find(key,clinic.id);
    if(!ticket)return answer(query.id,'Эта версия CAD уже закрыта или заменена.');
    if(!await authorizeButton(ticket,clinic,query.from))return answer(query.id,'Решение доступно назначенному врачу после привязки Telegram в кабинете клиники.');
    if(action==='fix'){
      await answer(query.id,'Напишите, что нужно изменить.');
      return requestReason(ticket,query.from,query.message.message_id);
    }
    try{await apply(ticket,'approve',clinic)}catch(error){return answer(query.id,error.status?error.message:'Не удалось сохранить решение. Повторите попытку.')}
    await answer(query.id,'CAD согласован').catch(()=>{});
    await receipt(ticket,query.message.message_id,{status:'approved',reviewedBy:activeDoctor(clinic,ticket.order.doctorId).name});
  }
  async function handleReply(message,clinic){
    const chatId=message.chat.id,id=promptKey(chatId,message.reply_to_message?.message_id),entry=prompts()[id];
    if(!entry)return false;
    if(message._edited||entry.userId!==String(message.from?.id))return true;
    const ticket=find(entry.key,clinic.id);
    if(entry.expires<=Date.now()||!assigned(ticket,clinic,message.from)){
      delete prompts()[id];await persist();await send(chatId,'Этот запрос уже закрыт или привязка врача изменилась.',{},false);return true;
    }
    const comment=String(message.text||'').replace(/[<>]/g,'').trim();
    if(comment.length<5||comment.length>2000){
      await send(chatId,'Для возврата нужен текст от 5 до 2000 символов.',{},false);
      await requestReason(ticket,message.from,entry.originalId);return true;
    }
    try{await apply(ticket,'return',clinic,comment)}catch(error){await send(chatId,error.status?error.message:'Не удалось отправить CAD на доработку. Повторите ответ на запрос.',{},false);return true}
    delete prompts()[id];await persist();
    const orderLabel=label(ticket.order.parentOrderId||ticket.order.id),doctor=activeDoctor(clinic,ticket.order.doctorId).name;
    await mirror(clinic.id,{text:'CAD на доработку · заказ '+orderLabel+'\n'+comment,sender:doctor,telegramChatId:String(chatId),telegramMessageId:message.message_id,messageRole:'client'}).catch(error=>console.error('CAD rework chat copy failed:',error.message));
    await receipt(ticket,entry.originalId,{status:'returned',reviewedBy:doctor,comment});
    return true;
  }
  return {authorizeButton,linkedDoctorIds,doctorConnection,claim,ticketFor,find,resolveCadPreview,card,callback,handleReply,rememberCard,syncDecision};
}
