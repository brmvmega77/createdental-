import {Worker} from 'node:worker_threads';
import {randomUUID} from 'node:crypto';

const sessions = new Map(), pending = new Map();
let worker, nextCall = 0;
const unavailable = 'Сервис диктовки временно недоступен.';
function engine() {
  if (worker) return worker;
  const instance = new Worker(new URL('./recognizer.mjs', import.meta.url));
  worker = instance;
  instance.on('message', ({call, text}) => pending.get(call)?.resolve(text));
  function reset() {
    if (worker !== instance) return;
    worker = undefined;
    sessions.clear();
    for (const promise of pending.values()) promise.reject(Error(unavailable));
    pending.clear();
  }
  instance.on('error', reset);
  instance.on('exit', reset);
  instance.unref();
  return instance;
}
async function rpc(op, id, bytes) {
  const instance = engine(), call = ++nextCall;
  const timer = setTimeout(() => { void instance.terminate(); }, 18_000);
  instance.ref();
  try {
    return await new Promise((resolve,reject) => {
      pending.set(call,{resolve,reject});
      instance.postMessage({op,id,bytes,call});
    });
  } finally { clearTimeout(timer); pending.delete(call); if (!pending.size) instance.unref(); }
}
function discard(id) {
  const session = sessions.get(id);
  if (!session) return;
  sessions.delete(id);
  if (!session.finished && worker) void rpc('cancel',id).catch(()=>{});
}
setInterval(() => {
  for (const [id,s] of sessions) if (Date.now()-s.last>30_000) discard(id);
},5000).unref();

export async function handleDictation(req,res,op,owner,json) {
  const fail = (status,error) => json(res,status,{error});
  if (!owner) return fail(401,'Войдите в кабинет для диктовки.');
  if (req.method !== 'POST') return fail(405,'Используйте POST.');
  if (!['start','audio','finish','cancel'].includes(op)) return fail(404,'Операция не найдена.');
  try {
    if (op === 'start') {
      for (const [id,s] of sessions) if (s.owner===owner && s.finished) discard(id);
      if ([...sessions.values()].some(s=>s.owner===owner)) return fail(409,'Диктовка уже открыта. Завершите её и попробуйте снова.');
      if ([...sessions.values()].filter(s=>!s.finished).length>=2 || sessions.size>=64) return fail(429,'Диктовка занята. Попробуйте через несколько секунд.');
      const id=randomUUID(), s={owner,last:Date.now(),seq:0,bytes:0,busy:true,finished:false,text:''};
      sessions.set(id,s);
      await rpc('start',id);
      s.busy=false;
      return json(res,201,{id});
    }
    const id=req.headers['x-dictation-id'], s=sessions.get(id);
    if (!s || s.owner!==owner) return fail(404,'Сеанс диктовки завершён.');
    if (op==='cancel') { discard(id); return json(res,200,{ok:true}); }
    if (s.busy) return fail(409,'Предыдущий фрагмент ещё обрабатывается.');
    const seq=Number(req.headers['x-dictation-seq']);
    if (!Number.isSafeInteger(seq) || seq<0) return fail(400,'Некорректный номер фрагмента.');
    if (s.finished && op==='finish' && seq===s.seq) return json(res,200,{text:s.text});
    if (s.finished) return fail(409,'Диктовка завершена.');
    if (op==='audio' && seq===s.seq-1) return json(res,200,{text:s.text});
    if (seq!==s.seq) return fail(409,'Нарушена последовательность фрагментов.');
    s.last=Date.now();s.busy=true;
    try {
      if (op==='finish') {
        s.text=await rpc('finish',id);s.finished=true;
      } else {
        const length=Number(req.headers['content-length']);
        if (req.headers['content-type']!=='application/octet-stream' || !Number.isSafeInteger(length) || length<2 || length>64000 || length%2) return fail(400,'Некорректный формат звука.');
        if (s.bytes+length>32000*300) return fail(413,'Достигнут лимит одной диктовки — 5 минут.');
        const chunks=[];let read=0;
        for await (const chunk of req) {
          read+=chunk.length;
          if (read>length) return fail(400,'Некорректная длина звука.');
          chunks.push(chunk);
        }
        if (read!==length || sessions.get(id)!==s) return fail(400,'Неполный фрагмент.');
        s.text=await rpc('audio',id,Buffer.concat(chunks,read));
        s.bytes+=length;s.seq++;
      }
      return json(res,200,{text:s.text});
    } finally { s.busy=false; s.last=Date.now(); }
  } catch { return fail(503,unavailable); }
}
