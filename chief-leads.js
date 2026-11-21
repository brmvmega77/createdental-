import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {readChiefLeads,changeChiefLeads} from './portal-data.js';
import {isValidIsoDate} from './work-catalog.js';

const states=new Set(['open','won','excluded']);
const channels=new Set(['email','call','message','meeting','other']);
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
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw invalid('Укажите публичную ссылку на сайт или Яндекс Карты.');
  return url.href;
}
function leadFields(input){
  const result=Object.fromEntries(Object.entries(fields).map(([key,max])=>[key,text(input?.[key]??'',max)]));
  if(!result.name||!result.clinic)throw invalid('Укажите ФИО и название клиники.');
  result.website=webLink(result.website);
  result.map=webLink(result.map);
  return result;
}
function identity({name,clinic,address}){
  const normalize=value=>value.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const place=normalize(address).replace(/^(?:г )?москва | (?:г )?москва$/g,'').trim();
  return JSON.stringify([normalize(name),place||normalize(clinic)]);
}
function addLead(rows,fields,id=randomUUID()){
  if(rows.some(lead=>identity(lead)===identity(fields)))throw conflict('Лид с таким ФИО и адресом уже есть в базе.');
  const lead={...fields,id,status:'open',revision:1,communications:[]};
  rows.push(lead);
  return lead;
}
const seedPath=process.env.CHIEF_LEADS_IMPORT_FILE||path.join(path.dirname(process.env.PORTAL_DATA_FILE||path.join(process.cwd(),'.data','portal.json')),'chief-leads-import.json');

let seedImport;
export async function initializeChiefLeads(){
  if((await readChiefLeads()).imported)return;
  if(seedImport)return seedImport;
  seedImport=(async()=>{
    let input;
    try{input=JSON.parse(await fs.readFile(seedPath,'utf8'))}catch(error){if(error.code==='ENOENT')return;throw error;}
    if(!Array.isArray(input)||!input.length||input.length>2000)throw new Error('Invalid private lead registry');
    const registry=input.map(leadFields);
    const imported=await changeChiefLeads(draft=>{
      if(draft.imported)return;
      const known=new Set(draft.rows.map(identity));
      for(const lead of registry){
        const key=identity(lead);
        if(known.has(key))continue;
        addLead(draft.rows,lead);
        known.add(key);
      }
      draft.imported=true;
      return draft.rows.length;
    });
    if(imported!==undefined)console.info('Chief lead registry loaded:',imported);
  })();
  try{await seedImport}finally{seedImport=undefined}
}

export async function handleChiefLeads(req,res,url,{user,json,readBody}){
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return json(res,403,{error:'Раздел доступен главному технику'});
  const match=/^\/api\/chief\/leads(?:\/([0-9a-f-]{36})(?:\/(communications))?)?$/.exec(url.pathname);
  if(!match)return json(res,404,{error:'Страница не найдена'});
  const [,id,communications]=match;
  const method=req.method;
  if(!(method==='GET'&&!id||method==='POST'&&(!id||communications)||method==='PATCH'&&id&&!communications))return json(res,405,{error:'Метод не поддерживается'});
  try{
    await initializeChiefLeads();
    if(method==='GET'){
      const {rows}=await readChiefLeads();
      return json(res,200,{leads:rows});
    }
    let body;
    try{body=await readBody(req,10000)}catch{throw invalid('Проверьте данные формы.');}
    const lead=await changeChiefLeads(({rows})=>{
      if(!id)return addLead(rows,leadFields(body));
      const current=rows.find(item=>item.id===id);
      if(!current)throw missing();
      if(communications){
        if(typeof body?.date!=='string'||!isValidIsoDate(body.date)||!channels.has(body.channel))throw invalid('Укажите дату и вид коммуникации.');
        const note=text(body.note,2000);
        if(!note)throw invalid('Напишите, что произошло.');
        current.communications.push({id:randomUUID(),date:body.date,channel:body.channel,note,createdAt:new Date().toISOString(),author:user.displayName||'Главный техник'});
        return current;
      }
      if(body?.revision!==current.revision)throw conflict('Карточка уже изменилась. Откройте её заново и повторите действие.');
      if(Object.hasOwn(body,'status')){
        if(!states.has(body.status))throw invalid('Выберите статус лида.');
        current.status=body.status;
      }else{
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
