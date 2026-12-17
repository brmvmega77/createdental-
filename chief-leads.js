import {clinicBranches,clinicAddress} from './public/assets/visit-address.js';
import {visitMapSettings,saveVisitMapKey,savedVisitPoints,locateClinic} from './chief-lead-geocoding.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {readChiefLeads,changeChiefLeads} from './portal-data.js';
import {isValidIsoDate} from './work-catalog.js';

const states=new Set(['unprocessed','open','won','excluded']);
const channels=new Set(['email','call','message','meeting','other']);
const registryTags=['Армяне','Ортодонты','Москва'];
const fields={name:180,clinic:200,address:300,phone:100,website:2000,map:2000};
const invalid=message=>Object.assign(new Error(message),{status:400});
const missing=()=>Object.assign(new Error('Лид не найден'),{status:404});
const conflict=message=>Object.assign(new Error(message),{status:409});

function text(value,max){
  if(typeof value!=='string'||value.trim().length>max)throw invalid('Проверьте заполнение полей.');
  return value.trim();
}
function webLink(value){
  if(!value)return '';
  let url;
  try{url=new URL(value)}catch{throw invalid('Укажите полную ссылку, начиная с https:// или http://.')}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw invalid('Укажите публичную ссылку на сайт или карту.');
  return url.href;
}
function normalizeTags(input){
  if(!Array.isArray(input)||input.length>20)throw invalid('Укажите не больше 20 тегов.');
  const tags=new Map();
  for(const item of input){
    const label=text(item,48).replace(/\s+/g,' ');
    if(/[,\u0000-\u001f\u007f]/u.test(label))throw invalid('Запятая используется для разделения тегов.');
    if(label){
      const key=label.toLocaleLowerCase('ru');
      if(!tags.has(key))tags.set(key,label);
    }
  }
  return [...tags.values()];
}
function leadFields(input){
  const result=Object.fromEntries(Object.entries(fields).map(([key,max])=>[key,text(input?.[key]??'',max)]));
  if(!result.name||!result.clinic)throw invalid('Укажите ФИО и название клиники.');
  result.website=webLink(result.website);
  result.map=webLink(result.map);
  if(input?.tags!==undefined)result.tags=normalizeTags(input.tags);
  return result;
}
function identity({name,clinic,address}){
  const normalize=value=>value.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const place=normalize(address).replace(/^(?:г )?москва | (?:г )?москва$/g,'').trim();
  return JSON.stringify([normalize(name),place||normalize(clinic)]);
}
function addLead(rows,fields,id=randomUUID()){
  if(rows.some(lead=>identity(lead)===identity(fields)))throw conflict('Лид с таким ФИО и адресом уже есть в базе.');
  const lead={tags:[],...fields,id,status:'unprocessed',revision:1,communications:[]};
  rows.push(lead);
  return lead;
}
const seedPath=process.env.CHIEF_LEADS_IMPORT_FILE||path.join(path.dirname(process.env.PORTAL_DATA_FILE||path.join(process.cwd(),'.data','portal.json')),'chief-leads-import.json');

let seedImport;
export async function initializeChiefLeads(){
  const snapshot=await readChiefLeads();
  if(!snapshot.closedLeadsSorted){
    await changeChiefLeads(draft=>{
      if(draft.closedLeadsSorted)return;
      for(const row of draft.rows){
        if(row.status!=='won')continue;
        row.status='unprocessed';
        row.revision=(row.revision??0)+1;
      }
      draft.closedLeadsSorted=true;
    });
  }
  if(snapshot.imported&&snapshot.registryTagsApplied)return;
  if(seedImport)return seedImport;
  seedImport=(async()=>{
    let registry;
    if(!snapshot.imported){
      let input;
      try{input=JSON.parse(await fs.readFile(seedPath,'utf8'))}
      catch(error){if(error.code!=='ENOENT')throw error;}
      if(input!==undefined){
        if(!Array.isArray(input)||!input.length||input.length>2000)throw new Error('Invalid private lead registry');
        registry=input.map(leadFields);
      }
    }
    if(!registry&&(snapshot.registryTagsApplied||!snapshot.rows.length))return;
    const result=await changeChiefLeads(draft=>{
      let imported=false;
      if(registry&&!draft.imported){
        const known=new Set(draft.rows.map(identity));
        for(const lead of registry){
          const key=identity(lead);
          if(known.has(key))continue;
          addLead(draft.rows,{...lead,tags:normalizeTags([...registryTags,...(lead.tags||[])])});
          known.add(key);
        }
        draft.imported=true;
        imported=true;
      }
      if(!draft.registryTagsApplied){
        // These are operator-defined labels for the existing registry.
        for(const lead of draft.rows)lead.tags=normalizeTags([...registryTags,...(lead.tags||[])]);
        draft.registryTagsApplied=true;
        return {imported,tagged:draft.rows.length,total:draft.rows.length};
      }
      return {imported,total:draft.rows.length};
    });
    if(result.imported)console.info('Chief lead registry loaded:',result.total);
    if(result.tagged!==undefined)console.info('Chief lead registry labels applied:',result.tagged);
  })();
  try{await seedImport}finally{seedImport=undefined}
}

export async function handleChiefLeads(req,res,url,{user,json,readBody}){
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return json(res,403,{error:'Раздел доступен главному технику'});
  if(url.pathname==='/api/chief/leads/map-settings'||url.pathname==='/api/chief/leads/map-point'||url.pathname==='/api/chief/leads/map-cache'){
    try{
      if(url.pathname.endsWith('/map-settings')){
        if(req.method==='POST')await saveVisitMapKey(await readBody(req,1000));
        else if(req.method!=='GET')return json(res,405,{error:'Метод не поддерживается'});
        return json(res,200,await visitMapSettings());
      }
      const readCache=url.pathname.endsWith('/map-cache');
      if(req.method!==(readCache?'GET':'POST'))return json(res,405,{error:'Метод не поддерживается'});
      const {rows}=await readChiefLeads();
      if(readCache)return json(res,200,await savedVisitPoints(rows));
      const lead=rows.find(item=>item.id===url.searchParams.get('id'));
      if(!lead)throw missing();
      const branch=url.searchParams.get('branch');
      const location=branch?clinicBranches(lead).find(item=>clinicAddress(item)===branch):lead;
      if(!location)throw missing();
      return json(res,200,{point:await locateClinic(location)});
    }catch(error){return json(res,error.status||503,{error:error.status?error.message:'Не удалось подключиться к сервису адресов.'});}
  }
  const match=/^\/api\/chief\/leads(?:\/([0-9a-f-]{36})(?:\/(communications)(?:\/([0-9a-f-]{36}))?)?)?$/.exec(url.pathname);
  if(!match)return json(res,404,{error:'Страница не найдена'});
  const [,id,communications,entryId]=match;
  const method=req.method;
  if(!(method==='GET'&&!id||method==='POST'&&!entryId&&(!id||communications)||method==='PATCH'&&id&&(!communications||entryId)||method==='DELETE'&&entryId))return json(res,405,{error:'Метод не поддерживается'});
  try{
    await initializeChiefLeads();
    if(method==='GET'){
      const {rows}=await readChiefLeads();
      return json(res,200,{leads:rows});
    }
    let body;
    try{body=await readBody(req,10000)}catch{throw invalid('Проверьте данные формы.');}
    const lead=await changeChiefLeads(draft=>{
      const {rows}=draft;
      if(!id){
        const created=addLead(rows,leadFields(body));
        draft.registryTagsApplied=true;
        return created;
      }
      const current=rows.find(item=>item.id===id);
      if(!current)throw missing();
      if(communications){
        const index=entryId?current.communications.findIndex(entry=>entry.id===entryId):-1;
        const entry=current.communications[index];
        if(entryId&&!entry)throw Object.assign(new Error('Коммуникация уже удалена.'),{status:404});
        if(entry&&body?.revision!==(entry.revision??1))throw conflict('Запись уже изменилась. Обновите страницу и откройте её заново.');
        if(method==='DELETE'){
          current.communications.splice(index,1);
          return current;
        }
        if(typeof body?.date!=='string'||!isValidIsoDate(body.date)||!channels.has(body.channel))throw invalid('Укажите дату и вид коммуникации.');
        const note=text(body.note,2000);
        if(!note)throw invalid('Напишите, что произошло.');
        if(entry)Object.assign(entry,{date:body.date,channel:body.channel,note,revision:(entry.revision??1)+1});
        else current.communications.push({id:randomUUID(),date:body.date,channel:body.channel,note,createdAt:new Date().toISOString(),author:user.displayName||'Главный техник'});
        return current;
      }
      if(body?.revision!==current.revision)throw conflict('Карточка уже изменилась. Откройте её заново и повторите действие.');
      if(Object.hasOwn(body,'nextContact')){
        const value=text(body.nextContact,16);
        if(value&&(!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)||!isValidIsoDate(value.slice(0,10))))throw invalid('Проверьте дату и время контакта.');
        current.nextContact=value;
      }
      if(Object.hasOwn(body,'status')){
        if(!states.has(body.status))throw invalid('Выберите статус лида.');
        current.status=body.status;
      }
      if((!Object.hasOwn(body,'status')&&!Object.hasOwn(body,'nextContact'))||Object.hasOwn(body,'name')){
        const updated=leadFields(body);
        if(rows.some(item=>item.id!==id&&identity(item)===identity(updated)))throw conflict('Лид с таким ФИО и адресом уже есть в базе.');
        Object.assign(current,updated);
      }
      current.revision++;
      return current;
    });
    return json(res,method==='POST'?201:200,{lead});
  }catch(error){
    if(error.status)return json(res,error.status,{error:error.message});
    console.error('Chief leads request failed:',error.code||error.name);
    return json(res,500,{error:'Не удалось загрузить или сохранить лид. Повторите попытку.'});
  }
}
