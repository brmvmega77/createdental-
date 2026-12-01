const allowedFiles=/\.(jpg|jpeg|png|webp|pdf|stl|dentalCAD|3fr|arq|arw|bay|bmq|cap|cr2|cr3|crw|cs1|dc2|dcr|dcs|dng|drf|dsc|dxo|eip|erf|fff|gpr|hdr|ia|iiq|k25|kc2|kdc|lfp|lfr|mdc|mef|mfw|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|qtk|raf|raw|rdc|rw2|rwl|rwz|sr2|srf|srw|sti|tif|tiff|x3f|cip|crn|ply|constructionInfo|zip|rar|7z|doc|docx|xls|xlsx|txt|rtf|html)$/i;
export const isClinicDraftFileAllowed=file=>Boolean(file&&file.size>0&&(allowedFiles.test(file.name)||/\.(dcm|dicom|obj)$/i.test(file.name))&&!/\.html$/i.test(file.name));
const fileKey=file=>JSON.stringify([file.name,file.size,file.lastModified]);
export const canUploadQueue=dialog=>Boolean(dialog&&!dialog.uploading&&dialog.files.some(item=>item.status==='waiting'||item.status==='error'));
export function appendUploadQueue(dialog,selected){
  if(!dialog||dialog.uploading)return 0;
  const cad=dialog.mode==='cad',known=new Map(dialog.files.map(item=>[fileKey(item.file),item]));
  let rejected=0;
  for(const file of Array.from(selected||[])){
    if(!(cad?/\.html$/i:allowedFiles).test(file.name)||file.size<=0||(/\.html$/i.test(file.name)&&file.size>200*1024*1024)){rejected++;continue}
    const key=fileKey(file),existing=known.get(key);
    if(existing){
      if(!cad&&existing.status==='success'){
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

export function uploadSummary(files){
  const failed=files.filter(item=>item.status==='error').length;
  const existing=files.filter(item=>item.alreadyRecorded).length;
  const messages=[];
  if(existing)messages.push(existing===1?'Файл уже на Яндекс Диске. Повторная загрузка не нужна.':`Файлов уже на Яндекс Диске: ${existing}. Повторная загрузка не нужна.`);
  if(failed)messages.push(`Не удалось подтвердить загрузку файлов: ${failed}`);
  return messages.join(' ')||'Все файлы загружены на Яндекс Диск';
}
