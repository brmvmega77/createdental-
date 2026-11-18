const allowedFiles=/\.(jpg|jpeg|png|webp|pdf|stl|dentalCAD|raw|nef|nrw|arw|srf|sr2|arq|crw|cr2|cr3|cip|crn|tif|tiff|dng|ply|constructionInfo|zip|rar|7z|doc|docx|xls|xlsx|txt|rtf|html)$/i;
const fileKey=file=>JSON.stringify([file.name,file.size,file.lastModified]);
export const canUploadQueue=dialog=>Boolean(dialog&&!dialog.uploading&&dialog.files.some(item=>item.status==='waiting'||item.status==='error'));
export function appendUploadQueue(dialog,selected){
  if(!dialog||dialog.uploading)return 0;
  const limit=dialog.mode==='cad'?1:10,known=new Set(dialog.files.map(item=>fileKey(item.file)));
  let rejected=0;
  for(const file of Array.from(selected||[])){
    if(!(dialog.mode==='cad'?/\.html$/i:allowedFiles).test(file.name)||file.size>200*1024*1024){rejected++;continue}
    const key=fileKey(file);if(known.has(key))continue;
    if(dialog.files.length>=limit){rejected++;continue}
    dialog.files.push({file,progress:0,status:'waiting',error:''});known.add(key);
  }
  return rejected;
}
export function removeUploadQueueItem(dialog,index){
  if(!dialog||dialog.uploading||!Number.isInteger(index)||index<0||index>=dialog.files.length||dialog.files[index].status==='success')return false;
  dialog.files.splice(index,1);return true;
}
