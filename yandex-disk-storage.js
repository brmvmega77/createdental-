const apiRoot='https://cloud-api.yandex.net/v1/disk';

function diskError(data,status){
  const message=String(data?.message||data?.description||'').trim();
  const error=new Error(message||`Яндекс Диск вернул ошибку ${status}`);
  error.status=status;
  return error;
}

async function diskRequest(token,pathname,{method='GET',body}={}){
  if(!token)throw new Error('Яндекс Диск не подключён');
  const response=await fetch(`${apiRoot}${pathname}`,{
    method,
    headers:{Authorization:`OAuth ${token}`,...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),
    signal:AbortSignal.timeout(30000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw diskError(data,response.status);
  return data;
}

function query(pathname,params){
  const search=new URLSearchParams(params);
  return `${pathname}?${search}`;
}

export async function ensureDiskFolder(token,folderPath){
  const parts=String(folderPath||'').split('/').filter(Boolean);
  let current='';
  for(const part of parts){
    current+=`/${part}`;
    const response=await fetch(`${apiRoot}${query('/resources',{path:current})}`,{method:'PUT',headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)});
    if(response.ok||response.status===409)continue;
    throw diskError(await response.json().catch(()=>({})),response.status);
  }
}

export async function createDiskUpload(token,diskPath){
  const slash=String(diskPath).lastIndexOf('/');
  await ensureDiskFolder(token,slash>0?diskPath.slice(0,slash):'/clients');
  const data=await diskRequest(token,query('/resources/upload',{path:diskPath,overwrite:'false'}));
  if(!data.href)throw new Error('Яндекс Диск не выдал адрес загрузки');
  return {href:data.href,method:data.method||'PUT',templated:Boolean(data.templated)};
}

async function waitForOperation(token,href){
  if(!href)return;
  for(let attempt=0;attempt<30;attempt+=1){
    const response=await fetch(href,{headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw diskError(data,response.status);
    if(data.status==='success')return;
    if(data.status==='failed')throw new Error('Яндекс Диск не смог выполнить операцию');
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  throw new Error('Яндекс Диск слишком долго выполняет операцию');
}

export async function publishDiskResource(token,diskPath){
  if(!token)throw new Error('Яндекс Диск не подключён');
  const response=await fetch(`${apiRoot}${query('/resources/publish',{path:diskPath})}`,{
    method:'PUT',headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok&&response.status!==409)throw diskError(data,response.status);
  if(response.status===202&&data.href)await waitForOperation(token,data.href);
  const metadata=await diskRequest(token,query('/resources',{path:diskPath,fields:'path,name,type,public_key,public_url'}));
  if(!metadata.public_url)throw new Error('Яндекс Диск не выдал публичную ссылку');
  return metadata.public_url;
}

export async function unpublishDiskResource(token,diskPath){
  if(!token||!diskPath)return false;
  const response=await fetch(`${apiRoot}${query('/resources/unpublish',{path:diskPath})}`,{
    method:'PUT',headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)
  });
  const data=await response.json().catch(()=>({}));
  if(response.ok||response.status===404||response.status===409)return true;
  if(response.status===202&&data.href){await waitForOperation(token,data.href);return true}
  throw diskError(data,response.status);
}

export async function moveDiskResource(token,fromPath,toPath,{overwrite=false}={}){
  const slash=String(toPath).lastIndexOf('/');
  await ensureDiskFolder(token,slash>0?toPath.slice(0,slash):'/clients');
  const response=await fetch(`${apiRoot}${query('/resources/move',{from:fromPath,path:toPath,overwrite:String(overwrite)})}`,{
    method:'POST',headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw diskError(data,response.status);
  if(response.status===202)await waitForOperation(token,data.href);
  return true;
}

export async function copyDiskResource(token,fromPath,toPath,{overwrite=false,folderReady=false}={}){
  const slash=String(toPath).lastIndexOf('/');
  if(!folderReady)await ensureDiskFolder(token,slash>0?toPath.slice(0,slash):'/clients');
  const response=await fetch(`${apiRoot}${query('/resources/copy',{from:fromPath,path:toPath,overwrite:overwrite?'true':'false'})}`,{
    method:'POST',headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw diskError(data,response.status);
  if(response.status===202)await waitForOperation(token,data.href);
  return true;
}

// A parent order and its suborders can share a directory. The caller checks ownership.
export async function* diskFolderFiles(token,folder){
  const limit=200;
  for(let offset=0;;){
    let page;
    try{
      page=await diskRequest(token,query('/resources',{path:folder,limit,offset,sort:'name',
        fields:'_embedded.total,_embedded.items.name,_embedded.items.size,_embedded.items.type,_embedded.items.sha256'}));
    }catch(error){if(error.status===404)return;throw error}
    const items=page._embedded?.items||[];
    for(const entry of items)if(entry.type==='file')yield entry;
    offset+=items.length;
    if(!items.length||offset>=page._embedded.total)return;
  }
}

export function diskMetadata(token,diskPath){
  return diskRequest(token,query('/resources',{path:diskPath,fields:'name,size,mime_type,path,md5,sha256,antivirus_status,created'}));
}

export async function diskDownloadUrl(token,diskPath){
  const data=await diskRequest(token,query('/resources/download',{path:diskPath}));
  if(!data.href)throw new Error('Яндекс Диск не выдал ссылку на файл');
  return data.href;
}

export async function deleteDiskResource(token,diskPath){
  if(!token||!diskPath)return false;
  const response=await fetch(`${apiRoot}${query('/resources',{path:diskPath,permanently:'true'})}`,{method:'DELETE',headers:{Authorization:`OAuth ${token}`},signal:AbortSignal.timeout(30000)});
  if(response.ok||response.status===404)return true;
  throw diskError(await response.json().catch(()=>({})),response.status);
}
