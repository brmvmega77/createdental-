import http from 'node:http';
import {passwordCommand} from './password-confirmation.js';

// The management service owns this socket. Only that service and the portal (root)
// can deliver a confirmation. It is not a public HTTP route.
function managementProof(proof){
  return new Promise((resolve,reject)=>{
    const req=http.request({socketPath:'/run/cd-ceo-password/felix.sock',method:'POST',path:'/confirm',timeout:4500,
      headers:{'Content-Type':'application/json'}},res=>{
      res.resume();res.on('end',()=>res.statusCode===204?resolve(true):res.statusCode===404?resolve(false):reject(new Error('Штаб временно недоступен.')));
    });
    req.on('error',reject);req.on('timeout',()=>req.destroy(new Error('Штаб не ответил.')));req.end(JSON.stringify(proof));
  });
}
export async function felixPasswordMessage(message,requests,forward=managementProof){
  if(message.chat?.type!=='private'||message.from?.is_bot||String(message.from?.id)!==String(message.chat.id))return '';
  const text=String(message.text||'').trim(),chatId=String(message.chat.id);
  const link=text.match(/^\/start(?:@\w+)?\s+pw_([mp][0-9a-f]{40})$/)?.[1];
  const code=passwordCommand(text);
  if(!code&&!link)return '';
  try{
    const ok=(link?link[0]==='m':Number(code)>=550000)?await forward({link,code,chatId}):
      link?requests.pair(link,chatId):await requests.confirm('felix',chatId,code);
    return !ok?'Запрос не найден в этом чате или срок кода истёк.':link?'Теперь отправьте сюда шестизначный код из кабинета.':'Пароль изменён.';
  }catch{return 'Не удалось подтвердить смену пароля. Проверьте запрос в кабинете.';}
}
