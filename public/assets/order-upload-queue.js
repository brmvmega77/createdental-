const allowedFiles=/\.(jpg|jpeg|png|webp|pdf|stl|dentalCAD|3fr|arq|arw|bay|bmq|cap|cr2|cr3|crw|cs1|dc2|dcr|dcs|dng|drf|dsc|dxo|eip|erf|fff|gpr|hdr|ia|iiq|k25|kc2|kdc|lfp|lfr|mdc|mef|mfw|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|qtk|raf|raw|rdc|rw2|rwl|rwz|sr2|srf|srw|sti|tif|tiff|x3f|cip|crn|ply|constructionInfo|zip|rar|7z|doc|docx|xls|xlsx|txt|rtf|html)$/i;
export const isClinicDraftFileAllowed=file=>Boolean(file&&file.size>0&&(allowedFiles.test(file.name)||/\.(dcm|dicom|obj)$/i.test(file.name))&&!/\.html$/i.test(file.name));
const fileKey=file=>JSON.stringify([file.name,file.size,file.lastModified]);
export const canUploadQueue=dialog=>Boolean(dialog&&!dialog.uploading&&dialog.files.some(item=>item.status==='waiting'||item.status==='error'));
export function appendUploadQueue(dialog,selected){
  if(!dialog||(dialog.mode==='cad'&&dialog.uploading))return 0;
  const cad=dialog.mode==='cad',keyFor=cad?fileKey:file=>file;
  const known=new Map(dialog.files.map(item=>[keyFor(item.file),item]));
  let rejected=0;
  for(const file of Array.from(selected||[])){
    if(!(cad?/\.html$/i.test(file.name):allowedFiles.test(file.name)||isClinicDraftFileAllowed(file))||file.size<=0||(/\.html$/i.test(file.name)&&file.size>200*1024*1024)){rejected++;continue}
    const key=keyFor(file),existing=known.get(key);
    if(existing){
      if(!cad&&['success','error'].includes(existing.status)){
        Object.assign(existing,{file,status:'waiting',progress:0,uploaded:null,alreadyRecorded:false});
      }
      continue;
    }
    if(cad&&dialog.files.length){rejected++;continue}
    const item={file,progress:0,status:'waiting',error:''};
    dialog.files.push(item);known.set(key,item);
  }
  return rejected;
}
export function removeUploadQueueItem(dialog,index){
  if(!dialog||dialog.uploading||!Number.isInteger(index)||index<0||index>=dialog.files.length||dialog.files[index].status==='success')return false;
  dialog.files.splice(index,1);return true;
}

export function uploadedFileLabel(item){
  if(item.alreadyRecorded)return 'Такой файл уже есть на Яндекс Диске';
  return item.uploaded?.updated?'Файл обновлён на Яндекс Диске':'Загружен на Яндекс Диск';
}
export function uploadSummary(files){
  const failed=files.filter(item=>item.status==='error').length;
  const existing=files.filter(item=>item.alreadyRecorded).length;
  const updated=files.filter(item=>item.uploaded?.updated).length;
  const messages=[];
  if(updated)messages.push(updated===1?'Файл обновлён на Яндекс Диске.':`Обновлено файлов: ${updated}.`);
  if(existing)messages.push(existing===1?'Такой файл уже есть на Яндекс Диске. Повторная загрузка не нужна.':`Файлов уже на Яндекс Диске: ${existing}. Повторная загрузка не нужна.`);
  if(failed)messages.push(`Не удалось подтвердить загрузку файлов: ${failed}`);
  return messages.join(' ')||'Все файлы загружены на Яндекс Диск';
}

export function bindOrderFileDrop(selector,enqueue,notice){
  const zoneFor=event=>event.target?.closest?.(selector);
  const surface=zone=>zone.querySelector('.upload-dialog-picker')||zone;
  function drag(event){
    const zone=zoneFor(event);
    if(!zone)return;
    event.preventDefault();
    event.dataTransfer.dropEffect='copy';
    surface(zone).classList.add('dragging');
  }
  document.addEventListener('dragenter',drag);
  document.addEventListener('dragover',drag);
  document.addEventListener('dragleave',event=>{
    const zone=zoneFor(event);
    if(zone&&!zone.contains(event.relatedTarget))surface(zone).classList.remove('dragging');
  });
  document.addEventListener('drop',async event=>{
    const zone=zoneFor(event);
    if(!zone)return;
    event.preventDefault();
    surface(zone).classList.remove('dragging');
    const transfer=event.dataTransfer,items=Array.from(transfer.items||[]).filter(item=>item.kind==='file');
    // Capture the protected drag store before the first await. Some desktop apps
    // expose files only through items, while other browsers supply only files.
    const listed=Array.from(transfer.files||[]);
    let directories=0;
    const pending=items.map((item,index)=>{
      const entry=item.webkitGetAsEntry?.();
      if(entry?.isDirectory){directories++;return null}
      const file=item.getAsFile?.();
      if(file)return file;
      if(entry?.isFile)return new Promise(resolve=>entry.file(resolve,()=>resolve(null)));
      return listed.length===items.length?listed[index]:null;
    });
    let files=(await Promise.all(pending)).filter(Boolean);
    if(!directories&&listed.length>=items.length)files=listed;
    else if(!directories&&listed.length){
      const seen=new Set(files);
      for(const file of listed)if(!seen.has(file))files.push(file);
    }
    if(!zone.isConnected)return;
    if(files.length)enqueue(files);
    if(directories)notice('Выберите файлы внутри папки.');
    else if(!files.length)notice('Не удалось прочитать перетащенные файлы. Нажмите «Выбрать файлы».');
  });
}

export async function drainOrderUploads(dialog,{retry,render,row,transfer,refresh}){
  if(!dialog||dialog.uploading)return false;
  if(retry)for(const item of dialog.files)if(item.status==='error')item.status='waiting';
  if(!dialog.files.some(item=>item.status==='waiting'))return false;
  dialog.uploading=true;
  try{
    render();
    do{
      for(const [index,item] of dialog.files.entries()){
        if(item.status!=='waiting')continue;
        item.status='uploading';item.error='';item.progress=0;row(index);
        try{
          const uploaded=await transfer(item,index);
          item.uploaded=uploaded;item.alreadyRecorded=Boolean(uploaded.alreadyRecorded);
          item.progress=100;item.status='success';
        }catch(error){item.status='error';item.error=error.message||'Не удалось загрузить файл'}
        row(index);
      }
      await refresh();
    }while(dialog.files.some(item=>item.status==='waiting'));
  }finally{dialog.uploading=false}
  return true;
}
