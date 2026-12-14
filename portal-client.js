const versionsByToken=new Map();
const key='create-dental-portal-token';

export function portalToken(){
  const token=localStorage.getItem(key)||sessionStorage.getItem(key)||'';
  if(token&&!localStorage.getItem(key)){localStorage.setItem(key,token);sessionStorage.removeItem(key)}
  return token;
}
export function setPortalToken(token){localStorage.setItem(key,token.trim());sessionStorage.removeItem(key)}
export function clearPortalToken(){localStorage.removeItem(key);sessionStorage.removeItem(key)}

async function request(path,options={}){
  const method=String(options.method||'GET').toUpperCase(),retryable=method==='GET';
  for(let attempt=0;attempt<(retryable?2:1);attempt++){
    const controller=new AbortController();
    const cancel=()=>controller.abort(options.signal?.reason);
    if(options.signal?.aborted)cancel();else options.signal?.addEventListener('abort',cancel,{once:true});
    let timedOut=false;
    // Cover both response headers and the JSON body: either can stall on a broken connection.
    const timer=retryable?setTimeout(()=>{timedOut=true;controller.abort()},15000):null;
    try{
      const response=await fetch(path,{...options,signal:controller.signal,headers:{'X-Portal-Token':portalToken(),...(options.headers||{})}});
      if(retryable&&[502,503,504].includes(response.status)){const error=new Error('Сервер временно недоступен');error.status=response.status;throw error}
      let data;
      try{data=await response.json()}catch(error){
        if(controller.signal.aborted)throw error;
        const failure=new Error([502,503,504].includes(response.status)?'Сервер временно недоступен':'Сервер вернул неверный ответ');
        failure.status=response.ok?undefined:response.status;
        throw failure;
      }
      if(!response.ok){const error=new Error(data.error||'Ошибка связи с сервером');error.status=response.status;throw error}
      if(data.collectionVersions)versionsByToken.set(portalToken(),data.collectionVersions);
      if(path==='/api/portal/tasks'&&Number.isInteger(data.taskVersion)){
        const token=portalToken();
        versionsByToken.set(token,{...versionsByToken.get(token),tasks:data.taskVersion});
      }
      return data;
    }catch(error){
      if(options.signal?.aborted)throw error;
      if(timedOut)error=new Error('Сервер не ответил вовремя. Повторите загрузку.');
      if(!retryable||attempt===1||error.status&&![502,503,504].includes(error.status))throw error;
    }finally{
      if(timer!==null)clearTimeout(timer);
      options.signal?.removeEventListener('abort',cancel);
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
}

export const loadPortal=(view='')=>request(view?`/api/portal?view=${encodeURIComponent(view)}`:'/api/portal');
// Large portal collections can be requested independently so a cabinet can
// load only the data needed for its current page.
export const loadPortalSection=section=>request(`/api/portal/${encodeURIComponent(section)}`);
export const loadChiefConversations=()=>request('/api/chief/conversations',{cache:'no-store'});
export const loadChiefConversation=clinicId=>request(`/api/chief/conversations/${encodeURIComponent(clinicId)}`,{cache:'no-store'});
export const replyToClinic=(clinicId,reply)=>request(`/api/chief/conversations/${encodeURIComponent(clinicId)}/reply`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(reply)});
function applySaved(collection,value,saved){
 if(!saved||!value||typeof value!=='object')return;
 if(Array.isArray(value)&&Array.isArray(saved))value.splice(0,value.length,...saved);
 else if(!Array.isArray(value)){for(const key of Object.keys(value))delete value[key];Object.assign(value,saved);}
 const cache={orderOverrides:'create-dental-tech-orders',clients:'create-dental-tech-clients',employees:'create-dental-employees'}[collection];
 if(cache)localStorage.setItem(cache,JSON.stringify(value));
}
export async function savePortal(collection,value){
 const token=portalToken(),version=versionsByToken.get(token)?.[collection];
 try{
  const data=await request(`/api/portal/${collection}`,{method:'PUT',headers:{'Content-Type':'application/json',...(version!==undefined?{'X-Portal-Version':String(version)}:{}),...(collection==='promoCodes'&&versionsByToken.get(token)?.clients!==undefined?{'X-Portal-Clients-Version':String(versionsByToken.get(token).clients)}:{})},body:JSON.stringify(value)});
  if(token!==portalToken())throw new Error('Сеанс изменился. Откройте кабинет заново.');
  applySaved(collection,value,data.saved);
  if(data.clients)localStorage.setItem('create-dental-tech-clients',JSON.stringify(data.clients));
  if(data.orderOverrides)localStorage.setItem('create-dental-tech-orders',JSON.stringify(data.orderOverrides));
  return data;
 }catch(error){
  // Refresh rejected optimistic changes so the screen cannot pretend a save succeeded.
  if(token===portalToken())try{const fresh=await loadPortal();if(token===portalToken())applySaved(collection,value,fresh[collection]);}catch{}
  throw error;
 }
}
export async function createChiefOrder(order){
 const token=portalToken();
 let result;
 try{
   result=await request('/api/portal/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(order)});
 }catch(error){
   if(token!==portalToken()||error.status&&error.status!==409&&error.status<500)throw error;
   const latest=await loadPortal('compact').catch(()=>null);
   if(!latest?.orders?.some(item=>item.clinicId===order.clinicId&&(item.id===order.id||item.parentOrderId===order.id)))throw error;
   result={saved:latest.orders,orderOverrides:latest.orderOverrides};
 }
 if(token!==portalToken())throw new Error('Сеанс изменился. Откройте кабинет заново.');
 return result;
}
export const loadOrderFiles=orderId=>request(`/api/orders/${encodeURIComponent(orderId)}/files`);
export const previewOrderMilling=orderId=>request(`/api/orders/${encodeURIComponent(orderId)}/milling?action=preview`,{method:'POST'});
export const sendOrderToMilling=(orderId,options={})=>request(`/api/orders/${encodeURIComponent(orderId)}/milling${options.resend?`?resend=true&previousRequestId=${encodeURIComponent(options.previousRequestId||'')}`:''}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subject:options.subject,previewToken:options.previewToken})});
export const completeOrderMilling=orderId=>request(`/api/orders/${encodeURIComponent(orderId)}/milling?action=complete`,{method:'POST'});
export const assignOrderEmployee=(orderId,input)=>request(`/api/orders/${encodeURIComponent(orderId)}/assignment`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
export const deleteOrder=orderId=>request(`/api/orders/${encodeURIComponent(orderId)}`,{method:'DELETE'});
export const submitCadReview=(orderId,fileId)=>request(`/api/orders/${encodeURIComponent(orderId)}/cad-review`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'submit',fileId})});
export const decideCadReview=(orderId,action,comment='',attachments=[],version={})=>request(`/api/orders/${encodeURIComponent(orderId)}/cad-review`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,comment,attachments,fileId:version.fileId,revision:version.revision})});
export const loadCadPreviewLink=async(orderId,fileId)=>{
  const data=await request(`/api/orders/${encodeURIComponent(orderId)}/cad-preview-link?fileId=${encodeURIComponent(fileId)}`);
  if(!data.url)throw new Error('Не удалось открыть CAD-файл');
  return data.url;
};
export const loadCadPreviewSource=async(orderId,fileId)=>{
  const pageUrl=await loadCadPreviewLink(orderId,fileId);
  try{
    const parsed=new URL(pageUrl,window.location.href),token=parsed.searchParams.get('token')||parsed.pathname.match(/^\/api\/cad-preview\/([A-Za-z0-9_-]+)$/)?.[1];
    // Keep the preview on the same origin as the cabinet. The token is held by
    // the current application process, so switching between www and the bare
    // host can make an otherwise valid CAD link look expired or unavailable.
    if(token)return new URL(`/api/cad-preview/${encodeURIComponent(token)}`,window.location.origin).href;
  }catch{}
  return pageUrl;
};
export const loadCadReviewHtml=async fileId=>{
  const response=await fetch(`/api/order-files/${encodeURIComponent(fileId)}?content=1`,{headers:{'X-Portal-Token':portalToken()},cache:'no-store',signal:AbortSignal.timeout(45000)});
  if(!response.ok){let data={};try{data=await response.json()}catch{}throw new Error(data.error||'Не удалось открыть CAD-файл')}
  return response.text();
};
function sendToDisk(file,prepared,onProgress,signal){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open(prepared.method||'PUT',prepared.href);
    xhr.upload.addEventListener('progress',event=>{if(event.lengthComputable)onProgress(Math.min(99,Math.round(event.loaded/event.total*100)))});
    xhr.addEventListener('load',()=>xhr.status>=200&&xhr.status<300?resolve():reject(new Error('Яндекс Диск не принял файл. Повторите загрузку')));
    xhr.addEventListener('error',()=>reject(new Error('Не удалось связаться с Яндекс Диском')));
    xhr.addEventListener('abort',()=>reject(new Error('Загрузка отменена')));
    if(signal){
      xhr.timeout=2*60*60*1000;
      xhr.addEventListener('timeout',()=>reject(new Error('Загрузка заняла слишком много времени')));
      const abort=()=>xhr.abort();
      if(signal.aborted){reject(signal.reason);return}
      signal.addEventListener('abort',abort,{once:true});
      xhr.addEventListener('loadend',()=>signal.removeEventListener('abort',abort),{once:true});
    }
    xhr.send(file);
  });
}
async function confirmOrderUpload(prepared,signal){
  let error;
  for(const delay of [0,500,1500]){
    if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
    signal?.throwIfAborted();
    try{
      return await request(`/api/uploads/${encodeURIComponent(prepared.uploadId)}/complete`,{method:'POST',signal:AbortSignal.timeout(45000)});
    }catch(cause){
      error=cause;
      if([401,403].includes(error.status))throw error;
    }
  }
  throw error;
}
async function uploadDirect(file,details,{onProgress=()=>{}}={}){
  const init=sha256=>request('/api/uploads/init',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...details,sha256,name:file.name,size:file.size,type:file.type||'application/octet-stream'})});
  const ordinary=details.target==='order'&&details.purpose==='order-file';
  let sha256;
  if(ordinary){
    const {orderFileDigest}=await import(import.meta.url.startsWith('file:')?'./public/assets/order-file-digest.js':'/assets/order-file-digest.js?v=1');
    sha256=await orderFileDigest(file);
  }
  const prepared=await init(sha256);
  if(prepared.mode==='existing'){onProgress(100);return prepared}
  if(prepared.mode!=='direct'||!prepared.href)throw new Error('Загрузка доступна только через Яндекс Диск');
  onProgress(0);
  let transferError;
  try{await sendToDisk(file,prepared,onProgress)}catch(error){
    if(!ordinary)throw error;
    transferError=error;
  }
  if(!transferError)onProgress(99);
  let result;
  if(ordinary){
    try{result=await confirmOrderUpload(prepared)}catch(error){
      if(transferError)throw new Error('Не удалось подтвердить загрузку. При повторе проверим файл на Диске.');
      throw error;
    }
    if(transferError&&!result.updated)result.alreadyRecorded=true;
  }else result=await request(`/api/uploads/${encodeURIComponent(prepared.uploadId)}/complete`,{method:'POST'});
  onProgress(100);
  return result;
}
export const uploadOrderFile=async(orderId,file,{purpose='order-file',onProgress=()=>{}}={})=>{
  const result=await uploadDirect(file,{target:'order',orderId,purpose},{onProgress});
  return {...result.file,alreadyRecorded:Boolean(result.alreadyRecorded),updated:Boolean(result.updated)};
};
export const discardClinicDraftFile=id=>request(`/api/uploads/${encodeURIComponent(id)}`,{method:'DELETE'});
export async function uploadClinicDraftFile(file,{onProgress,signal,pendingId,onPrepared=()=>{}}){
  if(pendingId){
    try{
      const result=await confirmOrderUpload({uploadId:pendingId},signal);
      return {...result,alreadyRecorded:true};
    }catch(error){
      if(signal.aborted||error.status!==404)throw error;
      await discardClinicDraftFile(pendingId).catch(()=>{});
    }
  }
  // Let initialization return its ID even after cancellation, so the private
  // temporary file can be removed instead of waiting for scheduled cleanup.
  const prepared=await request('/api/uploads/init',{method:'POST',signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json'},body:JSON.stringify({target:'clinic-order-draft',name:file.name,size:file.size,type:file.type||'application/octet-stream'})});
  onPrepared(prepared.uploadId);
  try{
    if(prepared.mode!=='direct'||!prepared.href)throw new Error('Загрузка доступна только через Яндекс Диск');
    signal.throwIfAborted();
    let interrupted=false;
    try{await sendToDisk(file,prepared,onProgress,signal)}catch(error){if(signal.aborted)throw error;interrupted=true}
    signal.throwIfAborted();
    onProgress(99);
    // Keep this request alive so a concurrent removal can delete a confirmed upload.
    const result=await confirmOrderUpload(prepared,signal);
    return {...result,alreadyRecorded:interrupted};
  }catch(error){
    if(signal.aborted)void discardClinicDraftFile(prepared.uploadId).catch(()=>{});
    throw error;
  }
}
export const loadOrderFilePreview=async fileId=>{
  const response=await fetch(`/api/order-files/${encodeURIComponent(fileId)}?download=1`,{headers:{'X-Portal-Token':portalToken()}});
  if(!response.ok)throw new Error('Не удалось открыть фото результата');
  if(response.headers.get('Content-Type')?.includes('application/json')){const data=await response.json();if(data.url)return data.url}
  const blob=await response.blob();
  if(!blob.type.startsWith('image/'))throw new Error('Файл не является изображением');
  return URL.createObjectURL(blob);
};
export const downloadOrderFile=async fileId=>{
  const response=await fetch(`/api/order-files/${encodeURIComponent(fileId)}?download=1`,{headers:{'X-Portal-Token':portalToken()}});
  if(!response.ok){let data={};try{data=await response.json()}catch{}throw new Error(data.error||'Не удалось скачать файл')}
  if(response.headers.get('Content-Type')?.includes('application/json')){const data=await response.json();if(data.url){const anchor=document.createElement('a');anchor.href=data.url;anchor.download=data.name||'order-file';anchor.rel='noopener';document.body.append(anchor);anchor.click();anchor.remove();return}}
  const blob=await response.blob(),url=URL.createObjectURL(blob),anchor=document.createElement('a'),header=response.headers.get('Content-Disposition')||'',encoded=header.match(/filename\*=UTF-8''([^;]+)/i)?.[1];anchor.href=url;anchor.download=encoded?decodeURIComponent(encoded):'order-file';document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
export const acceptDelivery=orderId=>request(`/api/orders/${encodeURIComponent(orderId)}/accept-delivery`,{method:'POST'});
export const requestOrderRework=(orderId,reason)=>request(`/api/orders/${encodeURIComponent(orderId)}/rework`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reason})});
export const uploadClinicMessageFile=async(file,clinicId='')=>{
  const result=await uploadDirect(file,{target:'message',clinicId,purpose:'message-file'});
  return result.attachment;
};
export const downloadClinicMessageFile=async fileId=>{
  const response=await fetch(`/api/clinic-message-files/${encodeURIComponent(fileId)}?download=1`,{headers:{'X-Portal-Token':portalToken()}});
  if(!response.ok){let data={};try{data=await response.json()}catch{}throw new Error(data.error||'Не удалось скачать файл')}
  if(response.headers.get('Content-Type')?.includes('application/json')){const data=await response.json();if(data.url){const anchor=document.createElement('a');anchor.href=data.url;anchor.download=data.name||'message-file';anchor.rel='noopener';document.body.append(anchor);anchor.click();anchor.remove();return}}
  const blob=await response.blob(),url=URL.createObjectURL(blob),anchor=document.createElement('a'),header=response.headers.get('Content-Disposition')||'',encoded=header.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  anchor.href=url;anchor.download=encoded?decodeURIComponent(encoded):'message-file';document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
export async function authRequest(action,value){
  const data=await request('/api/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
  if(data.token)setPortalToken(data.token);
  return data;
}
