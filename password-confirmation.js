import {randomBytes,randomInt} from 'node:crypto';

const ttl=10*60_000;
export const passwordError=(message,status=400)=>Object.assign(new Error(message),{status});
export function passwordCommand(text){
  const match=String(text||'').trim().match(/^(?:\/password(?:@\w+)?\s+)?(\d{3})\s?(\d{3})$/i);
  return match?match[1]+match[2]:'';
}
export function createPasswordConfirmations({management=false,clock=Date.now}={}){
  const requests=new Map(),failures=new Map();
  function prune(){
    const now=clock();
    for(const [key,r] of requests)if(r.expires<=now&&!r.busy)requests.delete(key);
    for(const [key,r] of failures)if(r.expires<=now)failures.delete(key);
  }
  function issue({subject,route,chatId,apply,prompt}){
    prune();
    const before=requests.get(subject);
    if(before?.busy||before&&clock()-before.created<5000)throw passwordError('Подождите несколько секунд перед новым запросом.',429);
    const used=new Set([...requests.values()].map(item=>item.code));
    let code;
    do{code=String(randomInt(management?550000:100000,management?1000000:550000));}while(used.has(code));
    const id=randomBytes(16).toString('hex'),expires=clock()+ttl;
    const link=chatId?'':(management?'m':'p')+randomBytes(20).toString('hex');
    requests.set(subject,{id,code,route,prompt,chatId:String(chatId||''),link,apply,created:clock(),expires});
    return {id,code,expires,link,route};
  }
  function pair(link,chatId){
    prune();
    const r=[...requests.values()].find(r=>r.link&&r.link===link);
    if(!r||!/^\d+$/.test(String(chatId)))return false;
    r.link='';r.chatId=String(chatId);return true;
  }
  function status(subject,id){
    prune();const r=requests.get(subject);
    return r?.id===id?(r.done?'confirmed':'pending'):'expired';
  }
  async function confirm(route,chatId,code){
    prune();chatId=String(chatId);
    if(!/^\d{6}$/.test(code))return false;
    const key=route+':'+chatId,failed=failures.get(key);
    if(failed?.count>=8)return false;
    const r=[...requests.values()].find(item=>item.code===code&&item.route===route&&item.chatId===chatId);
    if(!r||r.busy||r.done){
      failures.set(key,{count:(failed?.count||0)+1,expires:failed?.expires||clock()+60_000});return false;
    }
    if(r.prompt){
      r.decision ||= (management?'m':'p')+randomBytes(16).toString('hex');
      return {prompt:r.prompt,decision:r.decision};
    }
    return apply(r,chatId);
  }
  async function decide(route,chatId,decision,accept){
    prune();
    const r=[...requests.values()].find(row=>row.decision&&row.decision===decision&&row.route===route&&row.chatId===String(chatId));
    if(!r||r.done||r.busy||r.cancelled)return false;
    if(!accept){r.cancelled=true;r.apply=null;r.code='';return true;}
    return apply(r,String(chatId));
  }
  async function apply(r,chatId){
    r.busy=true;
    try{
      await r.apply(chatId);
      r.done=true;r.code='';r.apply=null;return true;
    }finally{r.busy=false;}
  }
  function recoveryStatus(id){
    prune();
    const r=requests.get('recover:'+id);
    return !r?'expired':r.done?'confirmed':r.cancelled?'cancelled':'pending';
  }
  function recovery({route,chatId,prompt,apply}){
    const id=randomBytes(24).toString('hex');
    const ticket=issue({subject:'recover:'+id,route,chatId:chatId||'unavailable',prompt,apply});
    return {id,code:ticket.code,expires:ticket.expires,route};
  }
  return {issue,pair,status,confirm,decide,recovery,recoveryStatus};
}

export function recoveryKeyboard({prompt,decision}){
  return {text:prompt,reply_markup:{inline_keyboard:[[
    {text:'Изменить пароль',callback_data:'pw:y:'+decision},
    {text:'Отмена',callback_data:'pw:n:'+decision}
  ]]}};
}
export function recoveryLimit(){
  const buckets=new Map();
  return (address,login)=>{
    const now=Date.now();
    for(const [key,value] of buckets)if(value.until<=now)buckets.delete(key);
    for(const [key,limit] of [['ip:'+address,40],['login:'+login,6]]){
      const value=buckets.get(key)||{count:0,until:now+10*60_000};
      if(value.count>=limit)throw passwordError('Слишком много запросов. Попробуйте через 10 минут.',429);
      value.count++;buckets.set(key,value);
    }
  };
}
