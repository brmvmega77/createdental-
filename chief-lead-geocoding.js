import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {localHouse} from './geo/visit-index.js';
import {clinicBranches,clinicAddress,linkedPoint} from './public/assets/visit-address.js';

const dir=process.env.DATA_DIR||path.dirname(process.env.PORTAL_DATA_FILE||'.data/portal.json');
const keyFile=path.join(dir,'lead-map-dadata.json');
const cacheDir=path.join(dir,'lead-map-coordinates');
const pending=new Map();
const managed=()=>Boolean(process.env.DADATA_API_KEY||process.env.DADATA_SECRET_KEY);
const fault=(status,message)=>Object.assign(new Error(message),{status});

async function credentials(){
  if(managed())return {key:process.env.DADATA_API_KEY,secret:process.env.DADATA_SECRET_KEY};
  try{return JSON.parse(await fs.readFile(keyFile,'utf8'));}
  catch(error){if(error.code==='ENOENT')return {};throw error;}
}
async function writePrivate(file,data){
  await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
  const tmp=file+'.'+randomUUID();
  try{await fs.writeFile(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'});await fs.rename(tmp,file);}
  finally{await fs.rm(tmp,{force:true});}
}
export async function visitMapSettings(){
  const {key,secret}=await credentials();
  return {configured:Boolean(key&&secret),managed:managed()};
}
async function dadata(url,{key,secret},body){
  const res=await fetch(url,{
    method:body?'POST':'GET',headers:{Authorization:'Token '+key,'X-Secret':secret,'Content-Type':'application/json',Accept:'application/json'},
    body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(9000)
  });
  if(!res.ok){
    if(res.status===401)throw fault(422,'DaData отклонила ключи. Проверьте настройки.');
    if(res.status===403)throw fault(422,'Проверьте ключи, баланс и доступ к стандартизации в DaData.');
    if(res.status===429)throw fault(429,'Достигнут лимит запросов DaData. Попробуйте позже.');
    throw fault(503,'DaData временно недоступна.');
  }
  return res.json();
}
export async function saveVisitMapKey(body){
  if(managed())throw fault(409,'Ключи задаются в настройках сервера.');
  const key=body?.key?.trim?.(),secret=body?.secret?.trim?.();
  if(![key,secret].every(s=>typeof s==='string'&&/^[-\w]{16,128}$/.test(s)))throw fault(400,'Проверьте API-ключ и секретный ключ DaData.');
  await dadata('https://dadata.ru/api/v2/profile/balance',{key,secret});
  await writePrivate(keyFile,{key,secret});
}
const hash=query=>createHash('sha256').update(query.toLowerCase().replace(/\s+/g,' ').trim()).digest('hex');
async function cached(query){
  try{return JSON.parse(await fs.readFile(path.join(cacheDir,hash(query)),'utf8'));}
  catch(error){if(error.code==='ENOENT')return undefined;throw error;}
}
export async function savedVisitPoints(leads){
  const points={},branches={},approximate={},byAddress=new Map();
  for(const lead of leads){
    const locations=clinicBranches(lead);
    for(const location of locations){
      const pin=linkedPoint(location.map),query=clinicAddress(location);
      if(pin&&locations.length===1){points[lead.id]=pin;continue;}
      if(!query)continue;
      if(!byAddress.has(query)){
        const house=await localHouse(query);
        const prior=house?.approximate||!house?await cached(query):undefined;
        byAddress.set(query,prior||house?.point||prior);
        if(house?.approximate&&!prior)approximate[query]=true;
      }
      const point=byAddress.get(query);
      if(point!==undefined){
        branches[query]=point;
        if(locations.length===1)points[lead.id]=point;
      }
    }
  }
  return {points,branches,approximate};
}
export async function locateClinic(lead){
  const pin=linkedPoint(lead.map),query=clinicAddress(lead);
  if(pin||!query)return pin;
  const local=await localHouse(query);
  if(local)return local.point;
  const id=hash(query),previous=await cached(query);
  if(previous!==undefined)return previous;
  if(pending.has(id))return pending.get(id);
  if(pending.size>=8)throw fault(429,'Адреса уже загружаются. Повторите позже.');
  const task=(async()=>{
    const keys=await credentials();
    if(!keys.key||!keys.secret)throw fault(409,'Подключите DaData для поиска координат.');
    const [data]=await dadata('https://cleaner.dadata.ru/api/v1/clean/address',keys,[query]);
    if(!data||data.qc_geo==null||data.qc==null)throw fault(503,'DaData вернула неполный ответ.');
    let point=null;
    if(String(data.qc)==='0'&&String(data.qc_geo)==='0'&&data.house&&data.geo_lat&&data.geo_lon){
      const lat=Number(data.geo_lat),lon=Number(data.geo_lon);
      if(Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=85.0511&&Math.abs(lon)<=180)point=[lat,lon];
    }
    await writePrivate(path.join(cacheDir,id),point);
    return point;
  })().finally(()=>pending.delete(id));
  pending.set(id,task);
  return task;
}
