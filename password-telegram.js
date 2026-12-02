import http from 'node:http';
import {passwordCommand,recoveryKeyboard} from './password-confirmation.js';

// The management service owns this socket. Only that service and the portal (root)
// can deliver a confirmation. It is not a public HTTP route.
function managementProof(proof){
  return new Promise((resolve,reject)=>{
    const req=http.request({socketPath:'/run/cd-ceo-password/felix.sock',method:'POST',path:'/confirm',timeout:4500,
      headers:{'Content-Type':'application/json'}},res=>{
      let data='';
      res.on('data',chunk=>{data+=chunk;});
      res.on('end',()=>{
        if(res.statusCode===204)return resolve(true);
        if(res.statusCode===404)return resolve(false);
        try{if(res.statusCode===200)return resolve(JSON.parse(data));}catch{}
        reject(new Error('Штаб временно недоступен.'));
      });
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
    if(ok?.decision)return recoveryKeyboard(ok);
    return !ok?'Запрос не найден в этом чате или срок кода истёк.':link?'Теперь отправьте сюда шестизначный код из кабинета.':'Пароль изменён.';
  }catch{return 'Не удалось подтвердить смену пароля. Проверьте запрос в кабинете.';}
}

export async function felixPasswordDecision(query,requests,forward=managementProof){
  const chat=query.message?.chat,match=/^pw:([yn]):([mp][a-f0-9]{32})$/.exec(query.data||'');
  if(!match||chat?.type!=='private'||query.from?.is_bot||String(query.from?.id)!==String(chat.id))return false;
  const decision=match[2],accept=match[1]==='y',chatId=String(chat.id);
  return decision[0]==='m'?forward({chatId,decision,accept}):requests.decide('felix',chatId,decision,accept);
}
