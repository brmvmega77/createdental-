const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};

export function pastedPhotos(clipboard){
  const files=Array.from(clipboard?.files||[]).filter(file=>file.type.startsWith('image/'));
  if(files.length)return files;
  return Array.from(clipboard?.items||[]).filter(item=>item.kind==='file'&&item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
}

export async function readClipboardPhotos(){
  if(!navigator.clipboard?.read)throw Error('Для вставки нажмите Ctrl+V или ⌘V в открытой форме.');
  let items;
  try{items=await navigator.clipboard.read()}catch{throw Error('Для вставки нажмите Ctrl+V или ⌘V в открытой форме.')}
  const files=[];
  for(const item of items){
    const type=item.types.find(type=>Object.hasOwn(types,type));
    if(type)files.push(new File([await item.getType(type)],'Изображение.'+types[type],{type}));
  }
  if(!files.length)throw Error('В буфере обмена нет фотографии JPG, PNG или WebP.');
  return files;
}

export function addQualityFiles(draft,files){
  draft.error='';
  for(const file of files){
    if(!/\.(?:jpe?g|png|webp)$/i.test(file.name)){draft.error='Выберите фото в формате JPG, PNG или WebP.';continue}
    if(!file.size||file.size>200*1024*1024){draft.error='Размер фото должен быть от 1 байта до 200 МБ.';continue}
    draft.files.push({file});
  }
}

export async function uploadQualityPhotos(draft,upload){
  const photos=[];
  for(const item of draft.files){
    item.uploaded??=await upload(draft.orderId,item.file,{purpose:'quality-photo'});
    const {id,name,type}=item.uploaded;
    if(!photos.some(photo=>photo.id===id))photos.push({id,name,type});
  }
  return photos;
}
