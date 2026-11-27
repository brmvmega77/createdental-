import {portalToken} from '../../portal-client.js?v=load-timeout-20261115-1';

const endpoints = {staff:'/api/staff-chat/files/', clinic:'/api/clinic-message-files/', order:'/api/order-files/'};
export const isPreviewImage = file => /^image\/(?:png|jpeg|webp|gif|avif|bmp)$/i.test(file?.type || '') || /\.(?:png|jpe?g|webp|gif|avif|bmp)$/i.test(file?.name || '');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function photoAttributes(source,file){
  return `data-photo-source="${source}" data-photo-id="${escape(file.id)}" data-photo-name="${escape(file.name)}" aria-label="Открыть фото: ${escape(file.name)}"`;
}
export function qualityPhotosMarkup(photos){
  if(!Array.isArray(photos)||!photos.length)return '';
  return '<div class="qc-photo-links">'+photos.map(file=>`<button type="button" class="btn outline" ${photoAttributes('order',file)}>${escape(file.name)}</button>`).join('')+'</div>';
}

async function showPhoto(button){
  const {photoSource,photoId,photoName}=button.dataset;
  const endpoint=endpoints[photoSource];
  if(!endpoint||!photoId)return;
  const dialog=document.createElement('dialog');
  dialog.className='cd-photo-preview';
  dialog.setAttribute('aria-label',photoName||'Просмотр фотографии');
  dialog.innerHTML='<header><strong></strong><button type="button" class="btn outline" autofocus aria-label="Закрыть фотографию">×</button></header><div class="cd-photo-stage"><p role="status">Загрузка фотографии…</p><img hidden alt=""></div>';
  dialog.querySelector('strong').textContent=photoName;
  const image=dialog.querySelector('img'),status=dialog.querySelector('p'),controller=new AbortController();
  let objectUrl;
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclick=event=>{if(event.target===dialog)dialog.close()};
  dialog.addEventListener('close',()=>{
    controller.abort();
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    dialog.remove();
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  try{
    const response=await fetch(endpoint+encodeURIComponent(photoId)+'?download=1',{headers:{'X-Portal-Token':portalToken()},cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error();
    const blob=await response.blob();
    if(!dialog.open)return;
    objectUrl=URL.createObjectURL(blob);
    image.src=objectUrl;
    await image.decode();
    status.hidden=true;
    image.hidden=false;
  }catch{if(dialog.open)status.textContent='Не удалось открыть фотографию. Закройте окно и попробуйте ещё раз.'}
}
if(typeof document!=='undefined')document.addEventListener('click',event=>{
  const photo=event.target.closest?.('[data-photo-source]');
  if(photo)void showPhoto(photo);
});
