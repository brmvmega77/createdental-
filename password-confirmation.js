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
  function issue({subject,route,chatId,apply}){
    prune();
    const before=requests.get(subject);
    if(before?.busy||before&&clock()-before.created<5000)throw passwordError('Подождите несколько секунд перед новым запросом.',429);
    const used=new Set([...requests.values()].map(item=>item.code));
    let code;
    do{code=String(randomInt(management?550000:100000,management?1000000:550000));}while(used.has(code));
    const id=randomBytes(16).toString('hex'),expires=clock()+ttl;
    const link=chatId?'':(management?'m':'p')+randomBytes(20).toString('hex');
    requests.set(subject,{id,code,route,chatId:String(chatId||''),link,apply,created:clock(),expires});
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
    const key=route+':'+chatId,failed=failures.get(key);
    if(failed?.count>=8)return false;
    const r=[...requests.values()].find(item=>item.code===code&&item.route===route&&item.chatId===chatId);
    if(!r||r.busy||r.done){
      failures.set(key,{count:(failed?.count||0)+1,expires:failed?.expires||clock()+60_000});return false;
    }
    r.busy=true;
    try{
      await r.apply(chatId);
      r.done=true;r.code='';r.apply=null;return true;
    }finally{r.busy=false;}
  }
  return {issue,pair,status,confirm};
}
