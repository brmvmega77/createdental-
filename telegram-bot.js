import {passwordCommand,recoveryKeyboard} from './password-confirmation.js';
import {createCadTelegram} from './telegram-cad.js';
import {workProgress} from './lab-orders.js';
import {hasServiceChanges,reviseOrderServices} from './order-revision.js';
import {cadDecisionChange} from './flow-rules.js';
import {availableClinicDoctors} from './clinic-doctors.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash,randomBytes} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createRequire} from 'node:module';
import {clinicShipments,portalSnapshot,portalClient,replacePortalCollection,recordPortalEvent} from './portal-data.js';
import {restorationShadeGroups,catalogForPrompt,resolveWorkSelection,estimateWork,isSiliconeKeySelection,siliconeKeySelectionError,orderDeadlineError,rubles,earliestDueDateForOrder,productionDaysForOrder,isWorkingDay,isoDateLocal} from './work-catalog.js';
import {pathFor} from './routes.js';
import {createOrderId,displayOrderId,orderWorkLabel,orderExecutionLabel,orderConstructionLabel} from './order-list-utils.js';

const require=createRequire(import.meta.url);
const execFileAsync=promisify(execFile);

const telegramCodePattern=/\bCD-CL-\d{8}\b/i;
const upperTeeth=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
const lowerTeeth=[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
const orderShadeOptions=restorationShadeGroups.flatMap(([,shades])=>shades);
const validTeeth=new Set([...upperTeeth,...lowerTeeth]);
// These rules mirror the clinic order builder: jaw-specific templates default to
// the upper jaw, while the two prosthetic base options do not require tooth input.
const jawSplitCategories=new Set(['Каппы','Ложки прикуса','Сплинты','Хирургические шаблоны']);
const prostheticNoTeethOptions=new Set(['Титановое основание Geo Medi','Титановое основание Аналог']);
function isJawSplitSelection(work,option){const selection=resolveWorkSelection(work,option);return isSiliconeKeySelection(work,option)||selection.category?.pricingUnit==='jaw'&&Boolean(selection.option)}
function isNoTeethSelection(work,option){return String(work||'')==='Протетика'&&prostheticNoTeethOptions.has(String(option||''))}
const allowedIntents=new Set(['create_order','update_order','cancel_order','status_request','accept_order','rework_order','general_message','clarify']);
const botCommands=[{command:'menu',description:'Открыть меню Гарри'}];
const welcomeText=`Гарри · Create Dental

Я сообщу, когда изменится статус вашего заказа. Откройте /menu, чтобы проверить статус или позвать сотрудника лаборатории.`;

function cleanText(value,max=4000){return String(value||'').replace(/[<>]/g,'').trim().slice(0,max)}
function messageAddsBot(message,botIdentity={}){
  const expectedId=String(botIdentity.id||'');
  const expectedUsername=normalizedUsername(botIdentity.username);
  return (Array.isArray(message?.new_chat_members)?message.new_chat_members:[]).some(member=>member?.is_bot&&(
    (expectedId&&String(member.id)===expectedId)||(expectedUsername&&normalizedUsername(member.username)===expectedUsername)
  ));
}
function codeFromText(value){return String(value||'').toUpperCase().match(telegramCodePattern)?.[0]||''}
function safeTeeth(value){return [...new Set((Array.isArray(value)?value:[]).map(Number).filter(number=>validTeeth.has(number)))].sort((a,b)=>a-b)}
const activeClinicDoctors=availableClinicDoctors;
function doctorLabel(doctor){return doctor?`${doctor.name}${doctor.specialty?` · ${doctor.specialty}`:''}`:''}
function selectedClinicDoctor(clinic,doctorId){return activeClinicDoctors(clinic).find(item=>item.id===String(doctorId||''))||null}
function orderDoctorText(order){return order?.doctor?`\nВрач: ${order.doctor}${order.doctorSpecialty?` · ${order.doctorSpecialty}`:''}`:''}
// Users may type tooth numbers instead of pressing the inline keyboard buttons.
// Parse that guided input locally so a partial selection is preserved reliably.
function parseGuidedTeethInput(value){return safeTeeth((String(value||'').match(/\d{1,2}/g)||[]))}
// The first step of a new order is deliberately handled without the LLM. This
// keeps a partial name from being interpreted as a complete order (and, for
// example, from causing the bot to offer a deadline too early).
function parseGuidedPatientInput(value){
  const words=(String(value||'').replace(/^\s*(?:пациент|фио)\s*[:\-]?\s*/iu,'').match(/[A-Za-zА-Яа-яЁё-]+/g)||[])
    .filter(word=>!['фамилия','имя','отчество'].includes(normalize(word)));
  return {
    words,
    value:words.length?titleCasePatientName(words.slice(0,3).join(' ')):'',
    hasFullName:words.length>=2
  };
}
function moscowDate(){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const value=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}
function addDays(dateValue,days){const date=new Date(`${dateValue}T12:00:00+03:00`);date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10)}
function displayDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return '';const [year,month,day]=value.split('-');return `${day}.${month}.${year}`}
function telegramDueDateForAnalysis(analysis,acceptedAt=new Date()){
  const fields=analysis?.fields||{};
  const variants=analysisVariants(analysis).map(item=>({...item,workOption:item.workOption||item.material}));
  const minimum=earliestDueDateForOrder({work:fields.work,workOption:fields.material,material:fields.material,variants},acceptedAt);
  return minimum?isoDateLocal(minimum):'';
}
function currentServiceOrder(analysis){
  const fields=analysis?.fields||{};
  return {work:fields.work,workOption:fields.material,material:fields.material};
}
function currentServiceDueDate(analysis,acceptedAt=new Date()){
  const minimum=earliestDueDateForOrder(currentServiceOrder(analysis),acceptedAt);
  return minimum?isoDateLocal(minimum):'';
}
function latestServiceDueDate(analysis){
  const fields=analysis?.fields||{};
  const dates=[...(fields.variants||[]).map(variant=>variant.dueDate),fields.dueDate].filter(value=>/^\d{4}-\d{2}-\d{2}$/.test(value||''));
  return dates.length?dates.sort().at(-1):'';
}
function russianWorkingDaysLabel(days){
  const value=Math.abs(Number(days));
  if(value%10===1&&value%100!==11)return 'рабочий день';
  if([2,3,4].includes(value%10)&&![12,13,14].includes(value%100))return 'рабочих дня';
  return 'рабочих дней';
}
function telegramDeadlineError(order,dueIso,acceptedAt=new Date()){
  const match=String(dueIso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const days=productionDaysForOrder(order);
  if(!match)return Number.isFinite(days)?'Укажите срок в формате даты':'';
  const due=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));
  if(Number.isNaN(due.getTime())||due.getFullYear()!==Number(match[1])||due.getMonth()!==Number(match[2])-1||due.getDate()!==Number(match[3]))return 'Укажите корректную дату';
  const minimum=earliestDueDateForOrder(order,acceptedAt);
  if(!isWorkingDay(due)){
    const minimumText=minimum?` Минимально допустимая дата по сроку — ${displayDate(isoDateLocal(minimum))}.`:'';
    return `Эту дату выбрать нельзя: ${displayDate(dueIso)} — выходной день. Производство работает с понедельника по пятницу, поэтому суббота и воскресенье не учитываются.${minimumText}`;
  }
  if(minimum&&isoDateLocal(due)<isoDateLocal(minimum)){
    const reason=Number.isFinite(days)?`Для выбранной услуги требуется ${days} ${russianWorkingDaysLabel(days)} изготовления + 1 рабочий день на приём заказа.`:'Для выбранной услуги действует установленный минимальный срок изготовления.';
    return `Эту дату выбрать нельзя: ${displayDate(dueIso)} раньше минимального срока. ${reason} Суббота и воскресенье не учитываются. Минимально допустимая дата — ${displayDate(isoDateLocal(minimum))}.`;
  }
  return '';
}
function isoDateFromDisplay(value){const match=String(value||'').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);return match?`${match[3]}-${match[2]}-${match[1]}`:''}
function hasExplicitDueMonth(value){
  const text=String(value||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim();
  if(!text)return false;
  if(/(сегодня|завтра|послезавтра)/.test(text)||/через\s+\d+\s+(день|дня|дней|неделю|недели|недель)/.test(text))return true;
  if(/(январ[ьяе]|феврал[ьяе]|март(?:а|е)?|апрел[ьяе]|ма[йяе]|июн[ьяе]|июл[ьяе]|август(?:а|е)?|сентябр[ьяе]|октябр[ьяе]|ноябр[ьяе]|декабр[ьяе])/.test(text))return true;
  return /\b\d{1,2}[.\/-]\d{1,2}(?:[.\/-]\d{2,4})?\b/.test(text)||/\b\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}\b/.test(text);
}
const russianMonthNumbers=new Map([
  ['январь',1],['января',1],['янв',1],
  ['февраль',2],['февраля',2],['фев',2],
  ['март',3],['марта',3],['мар',3],
  ['апрель',4],['апреля',4],['апр',4],
  ['май',5],['мая',5],['май',5],
  ['июнь',6],['июня',6],['июн',6],
  ['июль',7],['июля',7],['июл',7],
  ['август',8],['августа',8],['авг',8],
  ['сентябрь',9],['сентября',9],['сен',9],['сент',9],
  ['октябрь',10],['октября',10],['окт',10],
  ['ноябрь',11],['ноября',11],['ноя',11],
  ['декабрь',12],['декабря',12],['дек',12]
]);
function parseTelegramDate(value,acceptedAt=new Date()){
  const text=String(value||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim();
  if(!text)return '';
  const acceptedParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric'}).formatToParts(new Date(acceptedAt));
  const acceptedYear=Number(Object.fromEntries(acceptedParts.map(part=>[part.type,part.value])).year)||new Date().getFullYear();
  let day,month,year;
  let match=text.match(/\b(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2,4}))?\b/);
  if(match){day=Number(match[1]);month=Number(match[2]);year=match[3]?Number(match[3]):acceptedYear;}
  else if((match=text.match(/(?:^|\s)(\d{1,2})\s+([а-я]+)(?:\s+(\d{4}))?(?:\s|$)/))){
    day=Number(match[1]);month=russianMonthNumbers.get(match[2]);year=match[3]?Number(match[3]):acceptedYear;
  }
  if(!day||!month||!year)return '';
  if(year<100)year+=2000;
  const date=new Date(year,month-1,day);
  if(Number.isNaN(date.getTime())||date.getFullYear()!==year||date.getMonth()!==month-1||date.getDate()!==day)return '';
  return `${String(year).padStart(4,'0')}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
function normalize(value){return String(value||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/gi,' ').trim()}
function editRequestFieldHints(value){
  const text=normalize(value),fields=new Set();
  if(/пациент|фио|имя|фамил/.test(text))fields.add('patient');
  if(/дата рождения|родился|родилась/.test(text))fields.add('birthDate');
  if(/срок|дата готов|готовност|дедлайн/.test(text))fields.add('dueDate');
  if(/цвет|оттен/.test(text))fields.add('shade');
  if(/зуб|номер/.test(text))fields.add('teeth');
  if(/режим|одиноч|мост|челюст/.test(text)){fields.add('toothMode');fields.add('jaw');}
  if(/услуг|материал|корон|вклад|капп|сплинт|протез|шаблон/.test(text)){fields.add('work');fields.add('material');}
  if(/коммент|примечан/.test(text))fields.add('comment');
  return fields;
}
function patientSurname(value){return normalize(value).split(' ')[0]||''}
function surnameStem(value){
  const surname=patientSurname(value);
  if(surname.length<4)return surname;
  const declined=[
    [/(скому|ского|ским|ском|ская|ской|скую|ские|ских|скими|ский)$/,''],
    [/(цкому|цкого|цким|цком|цкая|цкой|цкую|цкие|цких|цкими|цкий)$/,''],
    [/(овой|овую|овым|овому|ова|ову|ове|овы|ов)$/,''],
    [/(евой|евую|евым|евому|ева|еву|еве|евы|ев)$/,''],
    [/(иной|иную|иным|иному|ина|ину|ине|ины|ин)$/,''],
    [/(ыной|ыную|ыным|ыному|ына|ыну|ыне|ыны|ын)$/,'']
  ];
  for(const [pattern,replacement] of declined){
    if(pattern.test(surname)){
      const stem=surname.replace(pattern,replacement);
      return stem.length>=3?stem:surname;
    }
  }
  return surname;
}
function surnameMatches(left,right){
  const a=patientSurname(left),b=patientSurname(right);
  return Boolean(a&&b&&(a===b||(surnameStem(a).length>=3&&surnameStem(a)===surnameStem(b))));
}
function patientMatchesReference(patient,reference){
  const target=patientSurname(reference);
  if(!target)return false;
  const tokens=normalize(patient).split(' ').filter(token=>token.length>=3);
  return tokens.some(token=>surnameMatches(token,target));
}
function orderId(){return createOrderId()}
function actorName(message){const user=message?.from||{};return cleanText([user.first_name,user.last_name].filter(Boolean).join(' ')||user.username||'Клиент Telegram',120)}
function normalizedUsername(value){return String(value||'').trim().replace(/^@/,'').toLowerCase()}
function isSupportUsername(value){
  const configured=['createdental','createdental_admin','createdental_io',...String(process.env.TELEGRAM_SUPPORT_USERNAMES||'').split(',')].map(normalizedUsername).filter(Boolean);
  return configured.includes(normalizedUsername(value));
}
function supportLabel(value){return normalizedUsername(value)==='createdental_admin'?'Техническая команда Create Dental':'Главный техник'}
function telegramMedia(message){
  const photos=Array.isArray(message?.photo)?message.photo:[];
  if(photos.length){
    const file=photos.at(-1),preview=photos[0];
    return {fileId:file.file_id,previewFileId:preview?.file_id||'',fileSize:Number(file.file_size)||0,name:`telegram-photo-${message.message_id}.jpg`,type:'image/jpeg',kind:'photo',orderEligible:true};
  }
  const document=message?.document;
  if(!document)return null;
  const fallbackExtension=({
    'application/pdf':'.pdf','application/zip':'.zip','application/x-rar-compressed':'.rar','application/vnd.rar':'.rar','application/x-7z-compressed':'.7z',
    'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','model/stl':'.stl'
  })[document.mime_type]||'.bin';
  return {fileId:document.file_id,previewFileId:document.thumbnail?.file_id||document.thumb?.file_id||'',fileSize:Number(document.file_size)||0,name:cleanText(document.file_name||`telegram-document-${message.message_id}${fallbackExtension}`,180),type:cleanText(document.mime_type||'application/octet-stream',120),kind:'document',orderEligible:true};
}
function orderStage(snapshot,order){if(order.status==='Отменён')return order.status;return snapshot.orderOverrides[order.id]?.stage||order.status||'Новый'}
function clinicProductionText(snapshot,order){
 if(!order.labWorkIds?.length)return '';
 const works=order.labWorkIds.map(id=>snapshot.orders.find(work=>work.id===id)).filter(Boolean);
 return '\n\nПроизводственные работы:\n'+works.map(work=>{const progress=workProgress(work,snapshot.orderOverrides[work.id]||{});return `• ${String(work.material||work.work).slice(0,90)} — ${progress.label} · ${progress.progress}%`;}).join('\n');
}
function activeOrdersForClinic(snapshot,clinicId){return snapshot.orders.filter(order=>order.clinicId===clinicId&&!order.parentOrderId&&order.status!=='Отменён')}
function orderCanReceiveFiles(snapshot,order){
  if(!order||orderStage(snapshot,order)==='Отменён')return false;
  return true;
}
function orderPickerLabel(order){return `${order.patient} · ${order.date?'до '+order.date:'без фиксированного срока'}`}

function findOrder(snapshot,clinicId,analysis){
  const orders=activeOrdersForClinic(snapshot,clinicId);
  const requestedId=cleanText(analysis.orderId,80).toUpperCase();
  if(requestedId){
    const exact=orders.find(order=>String(order.id).toUpperCase()===requestedId);
    return exact?{order:exact,matches:[exact]}:{order:null,matches:[]};
  }
  const explicitSurname=patientSurname(analysis.patientSurname||'');
  const references=explicitSurname?[explicitSurname]:normalize(analysis.fields?.patient||'').split(' ').filter(Boolean);
  if(!references.length)return {order:null,matches:[]};
  const exactMatches=orders.filter(order=>references.some(reference=>normalize(order.patient).split(' ').includes(reference)));
  const matches=exactMatches.length?exactMatches:orders.filter(order=>references.some(reference=>patientMatchesReference(order.patient,reference)));
  return {order:matches.length===1?matches[0]:null,matches};
}

function attachmentCommandAnalysis(text,attachment,clinicId,snapshot,analysis,contextOrderId=''){
  if(!attachment?.orderEligible||!['general_message','clarify'].includes(analysis.intent))return analysis;
  const normalized=normalize(text);
  const isAttachCommand=/(^| )(загрузи|загрузите|добавь|добавьте|прикрепи|прикрепите|закинь|закиньте|приложи|приложите|файл|документ|архив|снимок|фото)( |$)/.test(normalized);
  if(!isAttachCommand)return analysis;
  const words=normalized.split(' ').filter(word=>word.length>=3);
  const orders=activeOrdersForClinic(snapshot,clinicId);
  const matches=orders.filter(order=>words.some(word=>patientMatchesReference(order.patient,word)));
  const order=matches.length===1?matches[0]:matches.length===0&&contextOrderId?orders.find(item=>item.id===contextOrderId):null;
  if(!order)return analysis;
  return {
    ...analysis,
    intent:'update_order',
    confidence:Math.max(analysis.confidence,.95),
    orderId:order.id,
    patientSurname:patientSurname(order.patient),
    summary:`Прикрепить файл «${attachment.name}» к заказу ${order.id}`,
    question:''
  };
}

function parseJson(text){
  const raw=String(text||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  const start=raw.indexOf('{'),end=raw.lastIndexOf('}');
  if(start<0||end<start)throw new Error('Модель не вернула структуру команды');
  const json=raw.slice(start,end+1);
  try{return JSON.parse(json)}catch{return JSON.parse(json.replace(/,\s*([}\]])/g,'$1'))}
}

function normalizeVariant(value={}){
  const teeth=safeTeeth(value.teeth||value.selectedTeeth);
  const mode=['Одиночка','Мост','Челюсть','Без зубов'].includes(value.toothMode)?value.toothMode:'';
  const jaw=['upper','lower','both'].includes(value.jaw)?value.jaw:'';
  return {
    work:cleanText(value.work,160),
    material:cleanText(value.material||value.workOption,180),
    teeth,
    toothMode:mode,
    jaw,
    dueDate:/^\d{4}-\d{2}-\d{2}$/.test(value.dueDate||'')?value.dueDate:'',
    productionType:['digital','analog'].includes(value.productionType)?value.productionType:''
  };
}

function normalizedVariants(fields={}){
  const raw=Array.isArray(fields.variants)?fields.variants:[];
  return raw.map(normalizeVariant).filter(item=>item.work||item.material||item.teeth.length||item.toothMode);
}

function normalizeAnalysis(value){
  const fields=value?.fields&&typeof value.fields==='object'&&!Array.isArray(value.fields)?value.fields:{};
  const intent=allowedIntents.has(value?.intent)?value.intent:'clarify';
  return {
    intent,
    confidence:Math.max(0,Math.min(1,Number(value?.confidence)||0)),
    orderId:cleanText(value?.orderId,80),
    patientSurname:cleanText(value?.patientSurname,160),
    fields:{
      patient:cleanText(fields.patient,160),work:cleanText(fields.work,160),material:cleanText(fields.material,180),
      doctorId:cleanText(fields.doctorId,80),
      productionType:['digital','analog'].includes(fields.productionType)?fields.productionType:'',
      teeth:safeTeeth(fields.teeth),toothMode:['Одиночка','Мост','Челюсть','Без зубов'].includes(fields.toothMode)?fields.toothMode:'',
      jaw:['upper','lower','both'].includes(fields.jaw)?fields.jaw:'',
      birthDate:/^\d{4}-\d{2}-\d{2}$/.test(fields.birthDate||'')?fields.birthDate:'',
      dueDate:/^\d{4}-\d{2}-\d{2}$/.test(fields.dueDate||'')?fields.dueDate:'',shade:cleanText(fields.shade,40),
      comment:cleanText(fields.comment,1800),reason:cleanText(fields.reason,1800),requestText:cleanText(fields.requestText,2000),variants:normalizedVariants(fields),addingService:Boolean(fields.addingService)
    },
    summary:cleanText(value?.summary,1500),question:cleanText(value?.question,700)
  };
}

function canonicalizeCatalogSelection(analysis){
  const selection=resolveWorkSelection(analysis.fields.work,analysis.fields.material);
  if(selection.category)analysis.fields.work=selection.category.name;
  if(selection.option)analysis.fields.material=selection.option.name;
  if(selection.option&&isNoTeethSelection(selection.category?.name,selection.option.name)){
    analysis.fields.toothMode='Без зубов';analysis.fields.jaw='';analysis.fields.teeth=[];
  }
  if(isSiliconeKeySelection(analysis.fields.work,analysis.fields.material)){
    analysis.fields.toothMode=analysis.fields.jaw?'Челюсть':'';
    analysis.fields.teeth=analysis.fields.jaw==='both'?[...upperTeeth,...lowerTeeth]:analysis.fields.jaw==='upper'?[...upperTeeth]:analysis.fields.jaw==='lower'?[...lowerTeeth]:[];
  }
  analysis.fields.variants=(analysis.fields.variants||[]).map(variant=>{
    const selected=resolveWorkSelection(variant.work,variant.material);
    const normalized={...variant,work:selected.category?.name||variant.work,material:selected.option?.name||variant.material};
    if(selected.option&&isNoTeethSelection(selected.category?.name,selected.option.name))return {...normalized,toothMode:'Без зубов',jaw:'',teeth:[]};
    if(isSiliconeKeySelection(normalized.work,normalized.material))return {...normalized,toothMode:normalized.jaw?'Челюсть':'',teeth:normalized.jaw==='both'?[...upperTeeth,...lowerTeeth]:normalized.jaw==='upper'?[...upperTeeth]:normalized.jaw==='lower'?[...lowerTeeth]:[]};
    return normalized;
  });
  return analysis;
}

function analysisVariants(analysis){
  const fields=analysis?.fields||{};
  const saved=Array.isArray(fields.variants)?fields.variants:[];
  const current=normalizeVariant({work:fields.work,material:fields.material,teeth:fields.teeth,toothMode:fields.toothMode,jaw:fields.jaw,dueDate:fields.dueDate,productionType:fields.productionType});
  const values=[...saved];
  if(current.work||current.material||current.teeth.length||current.toothMode){
    const duplicate=values.some(item=>item.work===current.work&&item.material===current.material&&item.toothMode===current.toothMode&&item.jaw===current.jaw&&item.dueDate===current.dueDate&&JSON.stringify(item.teeth||[])===JSON.stringify(current.teeth||[]));
    if(!duplicate)values.push(current);
  }
  return values.map(normalizeVariant);
}

function variantNeedsToothInput(variant={}){
  return Boolean(variant.work||variant.material)&&!isNoTeethSelection(variant.work,variant.material);
}

function variantEffectiveTeeth(variant={},fallback=[]){
  if(isNoTeethSelection(variant.work,variant.material))return [];
  if(variant.jaw==='both')return [...upperTeeth,...lowerTeeth];
  if(variant.toothMode==='Челюсть'&&variant.jaw)return variant.jaw==='lower'?[...lowerTeeth]:[...upperTeeth];
  return safeTeeth(variant.teeth?.length?variant.teeth:fallback);
}

function effectiveTeeth(fields,order=null){
  if(isNoTeethSelection(fields.work,fields.material))return [];
  if(fields.jaw==='both')return [...upperTeeth,...lowerTeeth];
  if(fields.toothMode==='Челюсть'&&fields.jaw)return fields.jaw==='lower'?[...lowerTeeth]:[...upperTeeth];
  if(fields.teeth.length)return [...fields.teeth];
  return safeTeeth(order?.teeth||[]);
}

function priceEstimate(analysis,order=null){
  const fields=analysis.fields;
  const variants=analysisVariants(analysis);
  if(variants.length>1){
    const estimates=variants.map(variant=>estimateWork({work:variant.work,option:variant.material,teeth:variantEffectiveTeeth(variant),units:isNoTeethSelection(variant.work,variant.material)?1:isJawSplitSelection(variant.work,variant.material)?(variant.jaw==='both'?2:1):undefined}));
    if(estimates.every(item=>item.amount!==null)){
      const amount=estimates.reduce((sum,item)=>sum+item.amount,0),units=estimates.reduce((sum,item)=>sum+item.units,0);
      return {category:null,option:null,price:amount,units,amount,text:rubles(amount),variants:estimates};
    }
  }
  const work=fields.work||order?.work||'';
  const option=fields.material||(fields.work?'':order?.material||'');
  const teeth=effectiveTeeth(fields,order);
  return estimateWork({work,option,teeth,units:isNoTeethSelection(work,option)?1:isJawSplitSelection(work,option)?(fields.jaw==='both'?2:1):undefined});
}

function priceEstimateDetails(estimate){
  if(!estimate||estimate.amount===null)return '';
  if(Array.isArray(estimate.variants)&&estimate.variants.length>1){
    const lines=estimate.variants.map((item,index)=>{
      const name=item.option?.name||item.category?.name||`Услуга ${index+1}`;
      return `• ${name}: ${rubles(item.price)} × ${item.units} ед. = ${rubles(item.amount)}`;
    });
    return ['Расчёт:',...lines].join('\n');
  }
  return `Расчёт: ${rubles(estimate.price)} × ${estimate.units} ед. = ${rubles(estimate.amount)}`;
}

function hasFullPatientName(value){
  return (String(value||'').match(/[A-Za-zА-Яа-яЁё]+/g)||[]).length>=2;
}

function enforcePatientNameRequirement(analysis,sourceText,previousAnalysis=null){
  const previousPatient=previousAnalysis?.fields?.patient||'';
  const previousWords=(String(previousPatient).match(/[A-Za-zА-Яа-яЁё-]+/g)||[]);
  const words=(String(sourceText||'').match(/[A-Za-zА-Яа-яЁё-]+/g)||[])
    .filter(word=>!['создай','новый','заказ','пациент'].includes(normalize(word)));
  if(words.length!==1)return analysis;
  const next=normalizeAnalysis(analysis);
  if(previousWords.length===1){
    next.fields.patient=titleCasePatientName(`${previousWords[0]} ${words[0]}`);
    next.patientSurname=previousWords[0];
    return next;
  }
  next.fields.patient=titleCasePatientName(words[0]);
  next.patientSurname='';
  return next;
}

function mergePatientNames(beforeValue,afterValue){
  const before=cleanText(beforeValue,160),after=cleanText(afterValue,160);
  if(hasFullPatientName(after)||!before)return after||before;
  if(!after)return before;
  if(normalize(before)===normalize(after))return before;
  return titleCasePatientName(`${before} ${after}`);
}

function titleCasePatientName(value){
  return String(value||'').trim().split(/\s+/).filter(Boolean).map(word=>word.slice(0,1).toLocaleUpperCase('ru-RU')+word.slice(1).toLocaleLowerCase('ru-RU')).join(' ');
}

function extractExplicitPatientName(value){
  const text=String(value||'').replace(/ё/gi,'ё');
  const word='[A-Za-zА-Яа-яЁё-]+';
  const patterns=[
    new RegExp(`нов\\s*ый\\s+заказ\\s+(${word}(?:\\s+${word}){1,2})(?=[\\s,.;:]|$)`,'iu'),
    new RegExp(`пациент(?:а|у|ом)?\\s*[:\\-]?\\s*(${word}(?:\\s+${word}){1,2})(?=[\\s,.;:]|$)`,'iu')
  ];
  for(const pattern of patterns){
    const match=text.match(pattern);
    if(match&&hasFullPatientName(match[1]))return titleCasePatientName(match[1]);
  }
  return '';
}

function repairPatientName(analysis,sourceText){
  const candidate=extractExplicitPatientName(sourceText);
  if(!candidate||!['create_order','update_order'].includes(analysis.intent))return analysis;
  const current=normalize(analysis.fields.patient).split(' ').filter(Boolean);
  const candidateTokens=normalize(candidate).split(' ').filter(Boolean);
  if(candidateTokens.length>=2&&(!current.length||candidateTokens.some(token=>!current.includes(token)))){
    analysis.fields.patient=candidate;
    if(!analysis.patientSurname)analysis.patientSurname=candidateTokens[0];
  }
  return analysis;
}

function missingCreateFields(analysis){
  const missing=[];
  const add=value=>{if(value&&!missing.includes(value))missing.push(value)};
  const fields=analysis.fields||{};
  if(!hasFullPatientName(fields.patient))add('имя и фамилию пациента');

  // Validate every saved service as well as the service currently being edited.
  // Previously the presence of `variants` skipped validation for all of them,
  // which allowed a multi-service order with no teeth or jaw to be created.
  const saved=Array.isArray(fields.variants)?fields.variants:[];
  const current=normalizeVariant({work:fields.work,material:fields.material,teeth:fields.teeth,toothMode:fields.toothMode,jaw:fields.jaw,dueDate:fields.dueDate});
  const candidates=[...saved];
  if(current.work||current.material||current.teeth.length||current.toothMode||fields.addingService)candidates.push(current);
  if(!candidates.length)candidates.push(current);
  for(const variant of candidates){
    const selection=resolveWorkSelection(variant.work,variant.material);
    if(!selection.category){add('вид работы из прайса');continue}
    if(!selection.option){add('точное название услуги из прайса');continue}
    if(Number.isFinite(productionDaysForOrder({work:selection.category.name,workOption:selection.option.name}))&&!variant.dueDate)add('желаемый срок готовности');
    if(isNoTeethSelection(selection.category.name,selection.option.name))continue;
    if(isJawSplitSelection(selection.category.name,selection.option.name)){
      if(!['upper','lower','both'].includes(variant.jaw))add(isSiliconeKeySelection(selection.category.name,selection.option.name)?'челюсть для силиконового ключа':'челюсть для шаблона');
      continue;
    }
    if(!variant.toothMode){add('режим: одиночка, мост или челюсть');continue}
    if(variant.toothMode==='Челюсть'&&!variant.jaw){add('верхнюю или нижнюю челюсть');continue}
    if(variant.toothMode==='Мост'&&variant.teeth.length<2){add('минимум два номера зубов для моста');continue}
    if(variant.toothMode!=='Челюсть'&&!variant.teeth.length)add('номер зуба или номера зубов');
  }
  const keyIssue=siliconeKeySelectionError(analysisVariants(analysis).map(variant=>({work:variant.work,workOption:variant.material,selectedTeeth:variantEffectiveTeeth(variant)})),{requireComplete:false});
  if(keyIssue)add(keyIssue);
  if(!fields.shade)add('цвет/оттенок или «не требуется»');
  return missing;
}

function mergeCreateAnalysis(previous,current){
  const before=normalizeAnalysis(previous||{intent:'create_order',fields:{}}),after=normalizeAnalysis(current||{intent:'create_order',fields:{}});
  const nextWork=after.fields.work||before.fields.work;
  const workChanged=Boolean(after.fields.work&&normalize(after.fields.work)!==normalize(before.fields.work));
  const merged=normalizeAnalysis({
    intent:'create_order',confidence:Math.max(before.confidence,after.confidence),
    patientSurname:after.patientSurname||before.patientSurname,
    fields:{
      patient:mergePatientNames(before.fields.patient,after.fields.patient),
      birthDate:after.fields.birthDate||before.fields.birthDate,
      work:nextWork,
      material:after.fields.material||(workChanged?'':before.fields.material),
      doctorId:after.fields.doctorId||before.fields.doctorId,
      teeth:after.fields.teeth.length?after.fields.teeth:before.fields.teeth,
      toothMode:after.fields.toothMode||before.fields.toothMode,
      jaw:after.fields.jaw||before.fields.jaw,
      variants:after.fields.variants.length?after.fields.variants:before.fields.variants,
      addingService:after.fields.addingService||before.fields.addingService,
      productionType:after.fields.productionType||before.fields.productionType,
      dueDate:after.fields.dueDate||before.fields.dueDate,
      shade:after.fields.shade||before.fields.shade,
      comment:after.fields.comment||before.fields.comment
    },
    summary:[before.summary,after.summary].filter(Boolean).join('; ')
  });
  return canonicalizeCatalogSelection(merged);
}

function createOrderMissingPrompt(analysis){
  const missing=missingCreateFields(analysis),fields=analysis.fields,selection=resolveWorkSelection(fields.work,fields.material);
  const options=[];
  if(missing.includes('имя и фамилию пациента')){
    const patientWords=(String(fields.patient||'').match(/[A-Za-zА-Яа-яЁё-]+/g)||[]);
    options.push(patientWords.length===1?`• Имя «${patientWords[0]}» сохранено. Укажите фамилию пациента.`:'• Пациент: фамилия и имя обязательны; отчество — по желанию. Пример: «Иванов Сергей» или «Иванов Сергей Петрович».');
  }
  if(missing.includes('режим: одиночка, мост или челюсть'))options.push('• Режим: «Одиночка», «Мост» или «Челюсть».');
  if(missing.includes('верхнюю или нижнюю челюсть'))options.push('• Челюсть: верхняя или нижняя.');
  if(missing.includes('челюсть для шаблона'))options.push('• Выберите верхнюю, нижнюю или обе челюсти для шаблона.');
  if(missing.includes('челюсть для силиконового ключа'))options.push('• Выберите верхнюю, нижнюю или обе челюсти для силиконового ключа. На челюсть можно добавить один ключ.');
  if(missing.includes('минимум два номера зубов для моста'))options.push('• Мост: назовите все зубы или его границы, например «11–13».');
  if(missing.includes('номер зуба или номера зубов'))options.push('• Зубы: номера по системе FDI, например «11 и 21».');
  if(missing.includes('вид работы из прайса'))options.push(`• Раздел работы: ${catalogForPrompt().filter(item=>item.services.length).map(item=>item.category).join(' / ')}.`);
  if(missing.includes('точное название услуги из прайса')&&selection.category){
    options.push(`• Услуга из раздела «${selection.category.name}»:`,...selection.category.options.map(option=>`  — ${option.name} — ${rubles(option.price)}`));
  }
  if(missing.includes('желаемый срок готовности'))options.push(`• Срок текущей услуги: конкретная дата или «стандартный срок» — ${displayDate(currentServiceDueDate(analysis))}. Суббота и воскресенье не считаются.`);
  if(missing.includes('цвет/оттенок или «не требуется»'))options.push('• Цвет: A1 / A2 / A3 / B1 / B2 / BL1–BL4 / другой оттенок / «не требуется».');
  if(!fields.productionType)options.push('• Тип работы: «Цифровой» — нужны STL/сканы; «Аналоговый» — нужен гипсовый слепок.');
  const recognized=[];
  if(hasFullPatientName(fields.patient))recognized.push(`пациент — ${fields.patient}`);
  if(fields.toothMode)recognized.push(`режим — ${fields.toothMode}`);
  if(fields.teeth.length)recognized.push(`зубы — ${fields.teeth.join(', ')}`);
  if(fields.jaw)recognized.push(`челюсть — ${fields.jaw==='upper'?'верхняя':'нижняя'}`);
  if(selection.category)recognized.push(`работа — ${selection.category.name}${selection.option?` / ${selection.option.name}`:''}`);
  if(Array.isArray(fields.variants)&&fields.variants.length)recognized.push(`добавлено услуг — ${fields.variants.length}`);
  if(fields.dueDate)recognized.push(`срок — ${displayDate(fields.dueDate)}`);
  if(fields.shade)recognized.push(`цвет — ${fields.shade}`);
  if(fields.productionType)recognized.push(`тип — ${fields.productionType==='analog'?'аналоговый':'цифровой'}`);
  return [`Я сохранил указанную часть заказа.${recognized.length?`\nУже распознано: ${recognized.join('; ')}.`:''}`,'','Чтобы пройти все этапы, добавьте:',...options,'','Можно ответить одним текстовым или голосовым сообщением. Уже названные данные повторять не нужно.','Файлы пациента загрузите после проверки и подтверждения заказа — бот выдаст отдельную кнопку.'].join('\n');
}

function guidedPatientPrompt(patient=''){
  return patient
    ? `Первая часть ФИО «${patient}» сохранена. Укажите вторую часть ФИО пациента.`
    : 'Сначала укажите фамилию и имя пациента одним сообщением. Отчество — по желанию.';
}

function guidedNavigationMarkup(){return {inline_keyboard:[[{text:'◀️ Назад',callback_data:'tgnew:back'},{text:'❌ Отменить заказ',callback_data:'tgnew:cancel'}]]}}
function guidedStartNavigationMarkup(){return {inline_keyboard:[[{text:'❌ Отменить заказ',callback_data:'tgnew:cancel'}]]}}
function patientConfirmationMarkup(){return {inline_keyboard:[[{text:'✅ Верно, продолжить',callback_data:'tgnew:patientconfirm:yes'},{text:'✏️ Исправить',callback_data:'tgnew:patientconfirm:edit'}],[{text:'❌ Отменить заказ',callback_data:'tgnew:cancel'}]]}}
function patientConfirmationPrompt(patient){return `Проверьте распознанное ФИО: «${patient||'—'}». Нажмите «Верно, продолжить» или «Исправить».`}
function productionTypeMarkup(){return {inline_keyboard:[[{text:'Цифровой · STL/сканы',callback_data:'tgnew:type:digital'},{text:'Аналоговый · Слепок',callback_data:'tgnew:type:analog'}],...guidedNavigationMarkup().inline_keyboard]}}
function fileChoiceMarkup(){return {inline_keyboard:[[{text:'📎 Загрузить файлы пациента',callback_data:'tgnew:files:now'}],[{text:'⏭️ Загрузить позже',callback_data:'tgnew:files:later'}],...guidedNavigationMarkup().inline_keyboard]}}
function fileUploadWaitingMarkup(href=''){return {inline_keyboard:[...(href?[[{text:'📎 Открыть страницу загрузки',url:href}]]:[]),[{text:'⏭️ Загрузить позже',callback_data:'tgnew:files:later'}],...guidedNavigationMarkup().inline_keyboard]}}
function fileUploadMarkup(href=''){return {inline_keyboard:[[{text:'✅ Файлы загружены, продолжить',callback_data:'tgnew:files:done'}],...(href?[[{text:'📎 Открыть страницу загрузки',url:href}]]:[]),[{text:'⏭️ Загрузить позже',callback_data:'tgnew:files:later'}],...guidedNavigationMarkup().inline_keyboard]}}
function guidedReadyPrompt(){return 'Все обязательные пункты заполнены. Можно добавить услугу или перейти к проверке заказа. Файлы будут предложены после подтверждения заказа.'}
function guidedReadyMarkup(){return {inline_keyboard:[[{text:'➕ Добавить услугу',callback_data:'tgnew:addservice'},{text:'✅ Перейти к проверке',callback_data:'tgnew:finish'}],...guidedNavigationMarkup().inline_keyboard]}}

function createOrderChoiceMarkup(analysis,wizardStep=''){
  const missing=missingCreateFields(analysis),fields=analysis.fields,catalog=catalogForPrompt();
  if(missing.includes('имя и фамилию пациента'))return null;
  if(missing.includes('вид работы из прайса'))return {inline_keyboard:[...catalog.flatMap((item,index)=>item.services.length?[[{text:item.category,callback_data:`tgnew:work:${index}`}]]:[]),...guidedNavigationMarkup().inline_keyboard]};
  if(missing.includes('точное название услуги из прайса')){
    const categoryIndex=catalog.findIndex(item=>item.category===fields.work),category=catalog[categoryIndex];
    if(category)return {inline_keyboard:[...category.services.map((service,index)=>[{text:`${service.name} · ${rubles(service.price)}`,callback_data:`tgnew:service:${categoryIndex}-${index}`}]),...guidedNavigationMarkup().inline_keyboard]};
  }
  if(missing.includes('челюсть для шаблона')||missing.includes('челюсть для силиконового ключа'))return {inline_keyboard:[[
    {text:'Верхняя челюсть',callback_data:'tgnew:jaw:upper'},
    {text:'Нижняя челюсть',callback_data:'tgnew:jaw:lower'}
  ],[{text:'Обе челюсти',callback_data:'tgnew:jaw:both'}],...guidedNavigationMarkup().inline_keyboard]};
  if(missing.includes('режим: одиночка, мост или челюсть'))return {inline_keyboard:[[
    {text:'Одиночка',callback_data:'tgnew:mode:single'},
    {text:'Мост',callback_data:'tgnew:mode:bridge'},
    {text:'Челюсть',callback_data:'tgnew:mode:jaw'}
  ],...guidedNavigationMarkup().inline_keyboard]};
  if(missing.includes('верхнюю или нижнюю челюсть'))return {inline_keyboard:[[
    {text:'Верхняя челюсть',callback_data:'tgnew:jaw:upper'},
    {text:'Нижняя челюсть',callback_data:'tgnew:jaw:lower'}
  ],[{text:'Обе челюсти',callback_data:'tgnew:jaw:both'}],...guidedNavigationMarkup().inline_keyboard]};
  if(wizardStep==='teeth'||missing.includes('номер зуба или номера зубов')||missing.includes('минимум два номера зубов для моста')){
    const selected=new Set(fields.teeth),rows=[];
    for(const arch of [upperTeeth.slice(0,8),upperTeeth.slice(8),lowerTeeth.slice(0,8),lowerTeeth.slice(8)]){
      const row=arch.filter(number=>!selected.has(number)).map(number=>({text:String(number),callback_data:`tgnew:tooth:${number}`}));
      if(row.length)rows.push(row);
    }
    if(selected.size)rows.push([{text:`✅ Готово · выбрано ${selected.size}`,callback_data:'tgnew:teeth:done'},{text:'Сбросить',callback_data:'tgnew:teeth:reset'}]);
    rows.push(...guidedNavigationMarkup().inline_keyboard);
    return {inline_keyboard:rows};
  }
  if(missing.includes('желаемый срок готовности'))return {inline_keyboard:[[
    {text:`Стандартный · ${displayDate(currentServiceDueDate(analysis))}`,callback_data:'tgnew:due:standard'},
    {text:'Ввести дату',callback_data:'tgnew:due:custom'}
  ],...guidedNavigationMarkup().inline_keyboard]};
  if(missing.includes('цвет/оттенок или «не требуется»')){const shadeRows=[];for(let index=0;index<orderShadeOptions.length;index+=4)shadeRows.push(orderShadeOptions.slice(index,index+4).map(shade=>({text:shade,callback_data:`tgnew:shade:${shade}`})));return {inline_keyboard:[...shadeRows,[{text:'Другой оттенок',callback_data:'tgnew:shade:custom'},{text:'Не требуется',callback_data:'tgnew:shade:none'}],...guidedNavigationMarkup().inline_keyboard]};}
  if(!fields.productionType)return {inline_keyboard:[[
    {text:'Цифровой · нужны STL/сканы',callback_data:'tgnew:type:digital'},
    {text:'Аналоговый · нужен гипсовый слепок',callback_data:'tgnew:type:analog'}
  ],...guidedNavigationMarkup().inline_keyboard]};
  return null;
}

function orderEditMenuMarkup(orderId){return {inline_keyboard:[
  [{text:'👤 Пациент',callback_data:`tgoldedit:patient:${orderId}`},{text:'🎂 Дата рождения',callback_data:`tgoldedit:birth:${orderId}`}],
  [{text:'🦷 Режим / челюсть',callback_data:`tgoldedit:mode:${orderId}`},{text:'🔢 Зубы',callback_data:`tgoldedit:teeth:${orderId}`}],
  [{text:'🧾 Услуга',callback_data:`tgoldedit:service:${orderId}`},{text:'🎨 Цвет',callback_data:`tgoldedit:shade:${orderId}`}],
  [{text:'📅 Срок',callback_data:`tgoldedit:due:${orderId}`},{text:'💬 Комментарий',callback_data:`tgoldedit:comment:${orderId}`}]
]};}
function editChoiceBack(orderId){return [{text:'◀️ Назад',callback_data:`tgorder:edit:${orderId}`}];}
function editModeMarkup(orderId){return {inline_keyboard:[
  [{text:'Одиночка',callback_data:`tgoldchoice:${orderId}:mode|single`},{text:'Мост',callback_data:`tgoldchoice:${orderId}:mode|bridge`}],
  [{text:'Челюсть',callback_data:`tgoldchoice:${orderId}:mode|jaw`}],
  editChoiceBack(orderId)
]};}
function editJawMarkup(orderId){return {inline_keyboard:[
  [{text:'Верхняя челюсть',callback_data:`tgoldchoice:${orderId}:jaw|upper`},{text:'Нижняя челюсть',callback_data:`tgoldchoice:${orderId}:jaw|lower`}],
  [{text:'Обе челюсти',callback_data:`tgoldchoice:${orderId}:jaw|both`}],
  editChoiceBack(orderId)
]};}
function editShadeMarkup(orderId){const rows=[];for(let index=0;index<orderShadeOptions.length;index+=4)rows.push(orderShadeOptions.slice(index,index+4).map(shade=>({text:shade,callback_data:`tgoldchoice:${orderId}:shade|${shade}`})));return {inline_keyboard:[...rows,[{text:'Другой оттенок',callback_data:`tgoldchoice:${orderId}:shade|custom`},{text:'Не требуется',callback_data:`tgoldchoice:${orderId}:shade|none`}],editChoiceBack(orderId)]};}
function editTeethMarkup(orderId,selected=[]){
  const chosen=new Set(safeTeeth(selected)),rows=[];
  for(const arch of [upperTeeth.slice(0,8),upperTeeth.slice(8),lowerTeeth.slice(0,8),lowerTeeth.slice(8)]){
    const row=arch.filter(number=>!chosen.has(number)).map(number=>({text:String(number),callback_data:`tgoldchoice:${orderId}:teeth|${number}`}));
    if(row.length)rows.push(row);
  }
  if(chosen.size)rows.push([{text:`✅ Готово · выбрано ${chosen.size}`,callback_data:`tgoldchoice:${orderId}:teeth|done`},{text:'Сбросить',callback_data:`tgoldchoice:${orderId}:teeth|reset`}]);
  rows.push(editChoiceBack(orderId));
  return {inline_keyboard:rows};
}
function editServiceCategoryMarkup(orderId){
  return {inline_keyboard:[...catalogForPrompt().flatMap((item,index)=>item.services.length?[[{text:item.category,callback_data:`tgoldchoice:${orderId}:servicecat|${index}`}]]:[]),editChoiceBack(orderId)]};
}
function editServiceMarkup(orderId,categoryIndex){
  const category=catalogForPrompt()[Number(categoryIndex)];
  if(!category)return editServiceCategoryMarkup(orderId);
  return {inline_keyboard:[...category.services.map((service,index)=>[{text:`${service.name} · ${rubles(service.price)}`,callback_data:`tgoldchoice:${orderId}:servicesel|${categoryIndex}-${index}`}]),editChoiceBack(orderId)]};
}

function createOrderWizardPrompt(analysis,wizardStep=''){
  const missing=missingCreateFields(analysis),fields=analysis.fields,selection=resolveWorkSelection(fields.work,fields.material);
  if(wizardStep==='teeth'){
    const selected=analysis.fields.teeth;
    return [
      `Выберите зубы${analysis.fields.toothMode==='Мост'?' — для моста минимум два':''}.`,
      selected.length?`Выбрано: ${selected.join(', ')}.`:'Пока ни один зуб не выбран.',
      'После выбора нажмите «Готово».'
    ].join('\n');
  }
  if(missing.includes('имя и фамилию пациента')){
    const patientWords=(String(fields.patient||'').match(/[A-Za-zА-Яа-яЁё-]+/g)||[]);
    return patientWords.length===1?`Имя «${patientWords[0]}» сохранено. Укажите фамилию пациента.`:'Укажите фамилию и имя пациента. Отчество — по желанию.';
  }
  if(missing.includes('вид работы из прайса'))return 'Выберите раздел работы:';
  if(missing.includes('точное название услуги из прайса'))return `Выберите услугу из раздела «${selection.category?.name||fields.work}»:`;
  if(missing.includes('челюсть для шаблона'))return 'Выберите челюсть для шаблона:';
  if(missing.includes('челюсть для силиконового ключа'))return 'Выберите челюсть для силиконового ключа:';
  if(missing.includes('режим: одиночка, мост или челюсть'))return 'Выберите режим работы:';
  if(missing.includes('верхнюю или нижнюю челюсть'))return 'Выберите челюсть:';
  if(missing.includes('желаемый срок готовности'))return 'Выберите срок готовности:';
  if(missing.includes('цвет/оттенок или «не требуется»'))return 'Выберите цвет:';
  if(!fields.productionType)return 'Выберите тип работы:';
  return 'Проверьте данные заказа.';
}

function guidedDuePrompt(analysis,acceptedAt=new Date(),includeMinimum=true){
  const minimum=currentServiceDueDate(analysis,acceptedAt),minimumLine=minimum
    &&includeMinimum ? `\n\nМинимальная дата готовности для выбранной услуги — ${displayDate(minimum)}.`
    : '';
  return `Напишите желаемую дату готовности текстом или отправьте голосовое сообщение.${minimumLine}\n\nНапример: «10 ноября».`;
}
function weekendDateAlternatives(order,dueIso,acceptedAt=new Date()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(dueIso||'')))return null;
  const entered=new Date(`${dueIso}T12:00:00+03:00`);
  if(!Number.isFinite(entered.getTime())||isWorkingDay(entered))return null;
  const findWorkingDate=direction=>{
    const date=new Date(entered);
    for(let step=0;step<14;step++){
      date.setDate(date.getDate()+direction);
      if(isWorkingDay(date))return isoDateLocal(date);
    }
    return '';
  };
  const alternatives={before:findWorkingDate(-1),after:findWorkingDate(1)};
  for(const key of Object.keys(alternatives))if(!alternatives[key]||telegramDeadlineError(order,alternatives[key],acceptedAt))delete alternatives[key];
  return Object.keys(alternatives).length?alternatives:null;
}
function weekendDateChoiceMarkup(alternatives={}){
  const rows=[];
  if(alternatives.before)rows.push([{text:`📅 До выходного · ${displayDate(alternatives.before)}`,callback_data:'tgnew:due:before'}]);
  if(alternatives.after)rows.push([{text:`📅 После выходного · ${displayDate(alternatives.after)}`,callback_data:'tgnew:due:after'}]);
  rows.push([{text:'✍️ Ввести свою дату',callback_data:'tgnew:due:custom'}],...guidedNavigationMarkup().inline_keyboard);
  return {inline_keyboard:rows};
}

function backGuidedOrder(analysis,guided={}){
  const next=canonicalizeCatalogSelection(normalizeAnalysis(analysis||{intent:'create_order',fields:{}}));
  const fields=next.fields;
  let wizardStep='',awaitingInput='',readyForConfirmation=false;
  if(guided.awaitingInput==='productionType'){
    fields.productionType='';awaitingInput='patientConfirm';
  }else if(guided.awaitingInput==='doctor'){
    fields.doctorId='';awaitingInput='patientConfirm';
  }else if(guided.awaitingInput==='patientConfirm'){
    fields.patient='';next.patientSurname='';awaitingInput='patient';
  }else if(guided.awaitingInput==='fileChoice'||guided.awaitingInput==='files'){
    awaitingInput='';readyForConfirmation=true;
  }else if(guided.awaitingInput==='patient'){
    const words=(String(fields.patient||'').match(/[A-Za-zА-Яа-яЁё-]+/g)||[]);
    if(words.length<2)return {cancel:true};
    fields.patient='';next.patientSurname='';awaitingInput='patient';
  }else if(guided.awaitingInput==='due'){
    fields.dueDate='';
    const selection=resolveWorkSelection(fields.work,fields.material);
    if(selection.option&&!isNoTeethSelection(selection.category?.name,selection.option.name))wizardStep='teeth';
  }else if(guided.wizardStep==='teeth'){
    fields.toothMode='';fields.jaw='';fields.teeth=[];
  }else if(guided.readyForConfirmation||(!missingCreateFields(next).length&&fields.productionType)){
    // The previous step before the final review is the shade selection. Do
    // not jump all the way back to the production type.
    fields.shade='';
  }else{
    const missing=missingCreateFields(next);
    if(missing.includes('желаемый срок готовности')){
      fields.dueDate='';
      const selection=resolveWorkSelection(fields.work,fields.material);
      if(selection.option&&!isNoTeethSelection(selection.category?.name,selection.option.name))wizardStep='teeth';
    }else if(missing.includes('цвет/оттенок или «не требуется»')){
      const finiteDays=productionDaysForOrder({work:fields.work,workOption:fields.material,material:fields.material,variants:analysisVariants(next)});
      if(Number.isFinite(finiteDays)&&fields.dueDate)fields.dueDate='';
      else if(fields.productionType){fields.productionType='';awaitingInput='productionType';}
      else if(fields.shade)fields.shade='';
    }else if(missing.includes('минимум два номера зубов для моста')||missing.includes('номер зуба или номера зубов')){
      fields.teeth=[];wizardStep='teeth';
    }else if(missing.includes('челюсть для шаблона')||missing.includes('челюсть для силиконового ключа')||missing.includes('режим: одиночка, мост или челюсть')||missing.includes('верхнюю или нижнюю челюсть')){
      fields.material='';fields.toothMode='';fields.jaw='';fields.teeth=[];
    }else if(missing.includes('точное название услуги из прайса')){
      fields.work='';fields.material='';fields.toothMode='';fields.jaw='';fields.teeth=[];
    }else if(missing.includes('вид работы из прайса')){
      fields.productionType='';awaitingInput='productionType';
    }else if(hasFullPatientName(fields.patient)){
      fields.patient='';next.patientSurname='';awaitingInput='patient';
    }else return {cancel:true};
  }
  return {analysis:next,wizardStep,awaitingInput,readyForConfirmation};
}

function buildPrompt(text,clinic,orders,snapshot,attachment=null){
  const orderList=orders.slice(0,60).map(order=>({id:order.id,patient:order.patient,work:orderWorkLabel(order),material:order.material||'',teeth:order.teeth||[],due:order.date,status:orderStage(snapshot,order)}));
  const attachmentNote=attachment?.orderEligible?`\nК сообщению приложен файл: ${JSON.stringify(attachment.name)} (${attachment.kind==='photo'?'фото':'документ'}).`:'';
  return `Сегодня ${moscowDate()}, часовой пояс Europe/Moscow.\nКлиника: ${clinic.name}; код подключения: ${clinic.telegramCode}.\nДействующие заказы клиники: ${JSON.stringify(orderList)}\n\nАктуальный каталог услуг и цены за единицу в рублях: ${JSON.stringify(catalogForPrompt())}\n\nСообщение клиента: ${JSON.stringify(text)}${attachmentNote}\n\nОпредели намерение и извлеки только прямо сообщенные данные. Верни только JSON без Markdown:\n{"intent":"create_order|update_order|cancel_order|status_request|accept_order|rework_order|general_message|clarify","confidence":0.0,"orderId":"","patientSurname":"","fields":{"patient":"","birthDate":"YYYY-MM-DD или пусто","work":"","material":"","variants":[{"work":"","material":"","teeth":[],"toothMode":"Одиночка|Мост|Челюсть|Без зубов|","jaw":"upper|lower|both|"}],"teeth":[],"toothMode":"Одиночка|Мост|Челюсть|Без зубов|","jaw":"upper|lower|both|","productionType":"digital|analog|","dueDate":"YYYY-MM-DD или пусто","shade":"","comment":"","reason":""},"summary":"краткое содержание","question":"вопрос при нехватке данных"}\n\nПравила:\n- Никогда не придумывай пациента, зубы, режим, работу, материал, цвет, срок, причину или номер заказа.\n- Сохраняй в fields.patient все названные части имени пациента без потерь: имя и фамилию, а также отчество, если оно прозвучало. Не сокращай полное имя до одной фамилии и не переставляй части имени без необходимости.\n- В patientSurname указывай только фамилию пациента в именительном падеже для поиска существующего заказа, например «Мамедову» — «Мамедов».\n- Для нового заказа фамилия и имя обязательны. Если названа только фамилия, обязательно попроси имя. Отчество запрашивать не нужно: если клиент его назвал, сохрани; если не назвал, продолжай без него.\n- Дату рождения пациента помещай в birthDate только если её прямо назвали.\n- Для услуги из каталога укажи в fields.work точное название категории, а в fields.material точное название услуги. Не меняй формулировки каталога.\n- Если в одном сообщении названы несколько услуг, запиши каждую отдельным объектом в fields.variants с её зубами и режимом. Не создавай отдельный тип услуги «Несколько услуг».\n- Если клиент использовал понятное сокращение или разговорное название, выбери соответствующую услугу из каталога только при однозначном соответствии. Иначе запроси уточнение.\n- Для изменения, отмены, статуса, приемки и доработки используй orderId, если он назван. Иначе используй фамилию.\n- Команда «загрузи», «добавь», «прикрепи» или «закинь» приложенный файл к пациенту/заказу означает update_order. Другие поля при этом оставь пустыми.\n- Если речь о новом заказе, intent=create_order. Для создания обязательны фамилия и имя пациента (отчество по желанию), режим выбора, точная услуга из каталога, зубы или челюсть, срок и цвет либо явная фраза «цвет не требуется».\n- Для «Титановое основание Geo Medi» и «Титановое основание Аналог» не запрашивай зубы: это услуги без выбора зубов.\n- Для услуг категорий «Ложки прикуса», «Сплинты» и «Хирургические шаблоны» не выбирай челюсть автоматически: предложи верхнюю, нижнюю или обе челюсти.\n- Если клиент явно сказал «цифра» или «аналог», сохрани это в fields.productionType как digital или analog. Если тип не назван, оставь поле пустым: его выберет клиент кнопкой перед подтверждением.\n- Не угадывай режим. Одиночка — отдельные единицы, Мост — связанная конструкция, Челюсть — вся верхняя или нижняя челюсть.\n- Для всей верхней челюсти укажи toothMode=Челюсть и jaw=upper; для нижней jaw=lower.\n- Фразу «стандартный срок» оставь без даты, если клиент не назвал конкретный срок: бот предложит рассчитанную по услуге рабочую дату.\n- Не преобразуй одно число дня без месяца в дату: «10» или «10 число» недостаточно, в этом случае оставь dueDate пустым и запроси месяц.\n- Вопрос «что с заказом», «когда будет готов» означает status_request.\n- «Работу принимаю», «всё подходит» означает accept_order.\n- Просьба переделать или исправить означает rework_order, причину помести в fields.reason.\n- Обычное сообщение лаборатории без команды означает general_message.\n- Неопределенное намерение означает clarify.\n- Относительные даты преобразуй относительно сегодняшней даты.`;
}

function actionLabel(intent){return ({create_order:'Создать заказ',update_order:'Изменить заказ',cancel_order:'Отменить заказ',accept_order:'Принять работу',rework_order:'Отправить на доработку'})[intent]||'Выполнить действие'}
function summaryLines(analysis,order,clinic){
  const fields=analysis.fields;
  const lines=[actionLabel(analysis.intent),'',`Клиника: ${clinic.name}`];
  if(order)lines.push(`Заказ: ${order.id}`,`Пациент: ${order.patient}`);
  else if(fields.patient||analysis.patientSurname)lines.push(`Пациент: ${fields.patient||analysis.patientSurname}`);
  const doctor=order?.doctor?{name:order.doctor,specialty:order.doctorSpecialty||''}:selectedClinicDoctor(clinic,fields.doctorId);
  if(doctor)lines.push(`Врач: ${doctorLabel(doctor)}`);
  if(fields.birthDate)lines.push(`Дата рождения: ${displayDate(fields.birthDate)}`);
  const variants=analysisVariants(analysis);
  if(variants.length>1){
    lines.push('','Услуги:');
    variants.forEach((variant,index)=>{
      const teeth=variantNeedsToothInput(variant)?variantEffectiveTeeth(variant).join(', ')||'не выбраны':'не требуются';
      if(index)lines.push('');
      lines.push(`${index+1}. Раздел: ${variant.work||'—'}`);
      lines.push(`Конструкция: ${variant.material||'—'}`);
      if(variant.toothMode)lines.push(`Режим: ${variant.toothMode}`);
      if(variant.jaw)lines.push(`Челюсть: ${variant.jaw==='upper'?'верхняя':variant.jaw==='both'?'верхняя и нижняя':'нижняя'}`);
      if(!isSiliconeKeySelection(variant.work,variant.material))lines.push(`Зубы: ${teeth}`);
    });
  }else{
    lines.push('');
    if(fields.work)lines.push(`Раздел: ${fields.work}`);
    if(fields.material)lines.push(`Конструкция: ${fields.material}`);
    if(fields.teeth.length&&!isSiliconeKeySelection(fields.work,fields.material))lines.push(`Зубы: ${fields.teeth.join(', ')}`);
    if(fields.toothMode)lines.push(`Режим: ${fields.toothMode}`);
    if(fields.jaw)lines.push(`Челюсть: ${fields.jaw==='upper'?'верхняя':fields.jaw==='both'?'верхняя и нижняя':'нижняя'}`);
  }
  lines.push('');
  if(fields.productionType)lines.push(`Тип работы: ${fields.productionType==='analog'?'Аналоговый':'Цифровой'}`);
  const dueDate=analysis.intent==='create_order'?latestServiceDueDate(analysis):fields.dueDate;
  if(dueDate)lines.push(`${analysis.intent==='create_order'&&variants.length>1?'Срок готовности всего заказа':'Срок'}: ${displayDate(dueDate)}`);
  if(fields.shade)lines.push(`Цвет: ${fields.shade}`);
  if(fields.reason)lines.push(`Причина: ${fields.reason}`);
  if(fields.comment)lines.push(`Комментарий: ${fields.comment}`);
  if(analysis.summary&&!lines.some(line=>line.endsWith(analysis.summary)))lines.push(`Содержание: ${analysis.summary}`);
  return lines;
}

function changedFields(order,fields){
  const changes={};
  if(fields.patient)changes.patient=fields.patient;
  if(fields.birthDate)changes.birth=fields.birthDate;
  if(fields.work)changes.work=fields.work;
  if(fields.material)changes.material=fields.material;
  if(fields.teeth.length||(fields.toothMode==='Челюсть'&&fields.jaw)){
    changes.teeth=effectiveTeeth(fields);
    changes.quantity=Math.max(1,changes.teeth.length);
  }
  if(fields.toothMode)changes.toothMode=fields.toothMode;
  if(fields.dueDate)changes.date=displayDate(fields.dueDate);
  if(fields.shade)changes.shade=fields.shade;
  if(fields.comment&&!String(order.comment||'').split('\n').includes(fields.comment))changes.comment=[order.comment,fields.comment].filter(Boolean).join('\n');
  return changes;
}

function clientRequestType(intent,changes={}){
  if(intent==='cancel_order')return 'cancel';
  const keys=Object.keys(changes).filter(key=>!['quantity','sum'].includes(key));
  return keys.length===1&&keys[0]==='date'?'deadline':'edit';
}

function changeLines(order,fields){
  if(!order)return [];
  const changes=changedFields(order,fields),labels={patient:'Пациент',birth:'Дата рождения',work:'Раздел',material:'Конструкция',teeth:'Зубы',toothMode:'Режим',date:'Срок',shade:'Цвет',comment:'Комментарий'};
  return Object.entries(changes).filter(([key,value])=>JSON.stringify(order[key]??'')!==JSON.stringify(value)).map(([key,value])=>{
    const before=Array.isArray(order[key])?order[key].join(', '):String(order[key]||'—');
    const after=Array.isArray(value)?value.join(', '):String(value||'—');
    return `${labels[key]||key}: ${before} → ${after}`;
  });
}

async function readSecret(name){
  if(process.env[name])return process.env[name].trim();
  const file=process.env[`${name}_FILE`];
  if(!file)return '';
  try{return (await fs.promises.readFile(file,'utf8')).trim()}catch(error){if(error.code==='ENOENT')return '';throw error}
}

const shipmentDayMs=86400000;
const moscowNotificationHour=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'2-digit',hourCycle:'h23'});

export function nextClinicNotificationTime(now){
  const hour=Number(moscowNotificationHour.format(now));
  if(hour>=9&&hour<23)return now;
  const hoursToMorning=hour<9?9-hour:24-hour+9;
  return now-now%3600000+hoursToMorning*3600000;
}

function shipmentButton(shipment){
  const key=createHash('sha256').update(JSON.stringify([shipment.clinicId,shipment.id,shipment.sentAt])).digest('base64url');
  return {text:'Подтвердить получение',callback_data:'receipt:'+key};
}
export function deliveryNotice(shipment,previous,enabledAt,now,publicUrl){
  if(nextClinicNotificationTime(now)>now)return null;
  const {id,sentAt}=shipment;
  const day=[7,5,2,0].find(day=>sentAt+day*shipmentDayMs<=now);
  if(day===undefined||sentAt+day*shipmentDayMs<enabledAt||
    (previous?.sentAt===sentAt&&previous.day>=day))return null;
  const number='Заказ №'+displayOrderId(id);
  const text={
    0:number+' в пути. Когда получите работу, подтвердите получение.',
    2:number+' отправлен 2 дня назад. Получили работу? Подтвердите получение. Если ещё ждёте, напишите нам.',
    5:number+' отправлен 5 дней назад. Если работа уже у вас, подтвердите получение. Если ещё ждёте, напишите нам.',
    7:number+' отправлен неделю назад. Подтвердите получение или напишите нам — проверим доставку.'
  }[day];
  const url=new URL(pathFor('clinic','detail',id),publicUrl).href;
  return {day,text:text+(shipment.patient?'\nПациент: '+shipment.patient:''),extra:{reply_markup:{inline_keyboard:[[{text:'Открыть заказ',url}],[shipmentButton(shipment)]]}}};
}

export function createTelegramBridge({passwordRequests,saveCadDecision,acceptDelivery,publicUrl='https://createdental.io',onClinicMessage=async()=>{},onBotMessage=async()=>{},loadClinicAttachment=async()=>null}={}){
  let token='',speechKey='',gptKey='',folderId='';
  let botIdentity={};
  let stopped=false,polling=false,state={offset:0,bindings:{},bindingRequests:{},pending:{},completed:{},contexts:{},guided:{},carts:{},messageActions:{},inbox:{}};
  const health={startedAt:'',lastUpdateAt:'',lastTelegramSuccessAt:'',lastYandexSuccessAt:'',lastErrorAt:'',lastError:'',processedUpdates:0};
  const stateFile=process.env.TELEGRAM_STATE_FILE||path.join(process.cwd(),'.data','telegram-bot.json');
  let stateSaveQueue=Promise.resolve();
  const chatQueues=new Map();
  const telegramProxyUrl=String(process.env.TELEGRAM_HTTP_PROXY_URL||'').trim();
  let telegramDispatcher=null;
  if(telegramProxyUrl){
    const {ProxyAgent}=require('undici');
    telegramDispatcher=new ProxyAgent(telegramProxyUrl);
  }

  function telegramFetch(url,options={}){
    return fetch(url,{...options,...(telegramDispatcher?{dispatcher:telegramDispatcher}:{})});
  }

  async function saveState(){
    stateSaveQueue=stateSaveQueue.catch(()=>{}).then(async()=>{
      await fs.promises.mkdir(path.dirname(stateFile),{recursive:true,mode:0o700});
      await fs.promises.writeFile(stateFile+'.tmp',JSON.stringify(state),{mode:0o600});
      await fs.promises.rename(stateFile+'.tmp',stateFile);
    });
    await stateSaveQueue;
  }
  async function api(method,body={}){
    const response=await telegramFetch(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(method==='getUpdates'?45000:15000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.ok)throw Object.assign(new Error(`Telegram ${method}: ${data.description||response.status}`),{retryable:response.status===429||data.error_code===429});
    health.lastTelegramSuccessAt=new Date().toISOString();
    return data.result;
  }
  async function send(chatId,text,extra={},mirror=true){
    const result=await api('sendMessage',{chat_id:chatId,text,disable_web_page_preview:true,...extra});
    if(extra.reply_markup?.inline_keyboard?.length&&result?.message_id&&!result.reply_markup?.inline_keyboard?.length){
      try{await api('editMessageReplyMarkup',{chat_id:chatId,message_id:result.message_id,reply_markup:extra.reply_markup})}
      catch(error){if(!/message is not modified/i.test(error.message))console.error('Telegram keyboard update failed:',error.message)}
    }
    if(mirror){
      const clinicId=Object.entries(state.bindings).find(([,binding])=>String(typeof binding==='object'?binding.chatId:binding)===String(chatId))?.[0];
      if(clinicId)await onBotMessage(clinicId,{text,sender:'Ответ AI',telegramMessageId:result?.message_id,telegramChatId:String(chatId),messageRole:'bot'}).catch(()=>{});
    }
    return result;
  }
  const cad=createCadTelegram({
    state:()=>state,snapshot:portalSnapshot,secret:()=>token,username:()=>botIdentity.username,baseUrl:publicUrl,
    persist:saveState,send,answer:answerCallback,decide:saveCadDecision,mirror:onClinicMessage,
    edit:(chatId,messageId,text,extra)=>api('editMessageText',{chat_id:chatId,message_id:messageId,text,...extra})
  });
  async function answerCallback(id,text){return api('answerCallbackQuery',{callback_query_id:id,text,show_alert:false})}
  function quickMenuMarkup(){
    return {inline_keyboard:[[
      {text:'🔎 Статус заказа',callback_data:'tgquick:status'},
      {text:'👤 Позвать человека',callback_data:'tgquick:human'}
    ]]};
  }
  async function sendPinnedWelcome(chatId){
    const message=await send(chatId,welcomeText,{reply_markup:quickMenuMarkup()},false);
    try{await api('pinChatMessage',{chat_id:chatId,message_id:message.message_id,disable_notification:true})}
    catch(error){
      await send(chatId,'Чтобы закрепить инструкцию для всех участников, выдайте боту права администратора на закрепление сообщений.',{},false).catch(()=>{});
      console.error('Telegram welcome pin failed:',error.message);
    }
    return message;
  }
  async function transcribeVoice(message){
    const voice=message.voice||message.audio;
    if(!voice)throw new Error('В сообщении нет аудио');
    if(Number(voice.duration)>300||Number(voice.file_size)>10*1024*1024)throw new Error('Голосовое сообщение должно быть не длиннее 5 минут и не больше 10 МБ');
    const file=await api('getFile',{file_id:voice.file_id});
    const download=await telegramFetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`,{signal:AbortSignal.timeout(20000)});
    if(!download.ok)throw new Error('Не удалось скачать голосовое сообщение');
    const audio=Buffer.from(await download.arrayBuffer());
    const recognize=async chunk=>{
      const response=await fetch('https://stt.api.cloud.yandex.net/speech/v1/stt:recognize?lang=ru-RU&format=oggopus',{method:'POST',headers:{Authorization:`Api-Key ${speechKey}`,'Content-Type':'application/ogg'},body:chunk,signal:AbortSignal.timeout(35000)});
      const data=await response.json().catch(()=>({}));if(!response.ok||!data.result)throw new Error(data.error_message||data.error_code||'SpeechKit не смог распознать сообщение');return data.result;
    };
    if(Number(voice.duration)<=30&&audio.length<=1024*1024)return cleanText(await recognize(audio),6000);
    const directory=await fs.promises.mkdtemp(path.join(os.tmpdir(),'create-dental-voice-'));
    try{
      const input=path.join(directory,'voice.ogg'),pattern=path.join(directory,'part-%03d.ogg');await fs.promises.writeFile(input,audio,{mode:0o600});
      await execFileAsync('ffmpeg',['-hide_banner','-loglevel','error','-i',input,'-f','segment','-segment_time','25','-c','copy',pattern],{timeout:30000});
      const parts=(await fs.promises.readdir(directory)).filter(name=>/^part-\d+\.ogg$/.test(name)).sort();if(!parts.length)throw new Error('Не удалось разделить аудио');
      const transcript=[];for(const part of parts)transcript.push(await recognize(await fs.promises.readFile(path.join(directory,part))));return cleanText(transcript.join(' '),6000);
    }finally{await fs.promises.rm(directory,{recursive:true,force:true}).catch(()=>{})}
  }

  function boundClinicForMessage(message){
    const chatId=String(message.chat?.id||'');
    const clinicId=Object.entries(state.bindings).find(([,binding])=>String(typeof binding==='object'?binding.chatId:binding)===chatId)?.[0];
    return clinicId?portalClient(clinicId):null;
  }
  function requestedClinicForMessage(message){
    const code=message.sender_chat?codeFromText(message.text):codeFromText(message.chat?.title)||codeFromText(message.text);
    if(!code)return null;
    return portalSnapshot().clients.find(client=>!client.deleted&&String(client.telegramCode).toUpperCase()===code)||null;
  }
  async function requestBinding(message,clinic){
    const chatId=String(message.chat.id);
    const existing=Object.values(state.bindingRequests).find(item=>item.chatId===chatId&&item.clinicId===clinic.id&&item.expiresAt>Date.now());
    if(existing)return send(chatId,'Код принят. Подключение к CRM ожидает подтверждения главного техника. Бот сообщит, когда чат будет подключён.',{},false);
    const requestedBy=message.sender_chat?'Анонимный администратор':actorName(message);
    const id=randomBytes(10).toString('hex');
    state.bindingRequests[id]={id,clinicId:clinic.id,chatId,chatTitle:cleanText(message.chat?.title||'Чат Telegram',180),requestedBy,requestedByUserId:message.sender_chat?'':String(message.from?.id||''),requestedAt:new Date().toISOString(),expiresAt:Date.now()+30*60*1000};
    for(const [key,item] of Object.entries(state.bindingRequests))if(item.expiresAt<Date.now())delete state.bindingRequests[key];
    await saveState();
    await recordPortalEvent('',{role:'telegram',name:requestedBy},'telegram_binding_requested',{clinicId:clinic.id,summary:`${clinic.name} · ${message.chat?.title||'чат Telegram'}`}).catch(()=>{});
    await send(chatId,`Код принят. Запрос на подключение к клинике «${clinic.name}» отправлен главному технику. Бот сообщит, когда чат будет подключён к CRM.`,{},false);
  }
  async function approveBinding(requestId,approvedBy='Главный техник'){
    const request=state.bindingRequests[requestId];
    if(!request||request.expiresAt<Date.now())throw new Error('Запрос устарел');
    const clinic=portalClient(request.clinicId);if(!clinic)throw new Error('Клиника не найдена');
    const previous=state.bindings[clinic.id],previousChatId=typeof previous==='object'?previous?.chatId:previous;
    state.bindings[clinic.id]={chatId:request.chatId,chatTitle:request.chatTitle,approvedBy,approvedAt:new Date().toISOString()};
    delete state.bindingRequests[requestId];await saveState();
    const snapshot=portalSnapshot();await replacePortalCollection('clients',snapshot.clients.map(client=>client.id===clinic.id?{...client,telegramCode:''}:client),{role:'technician',name:approvedBy});
    await send(request.chatId,`✅ Чат успешно подключён к CRM клиники «${clinic.name}». Код подключения больше не нужен.`,{},false).catch(()=>{});
    if(previousChatId&&String(previousChatId)!==String(request.chatId))await send(previousChatId,'Этот чат отключён от CRM, потому что главный техник подключил новый чат клиники.',{},false).catch(()=>{});
    await sendMenu(request.chatId).catch(()=>{});
    return true;
  }
  async function rejectBinding(requestId){
    const request=state.bindingRequests[requestId];if(!request)throw new Error('Запрос не найден');
    delete state.bindingRequests[requestId];await saveState();
    await send(request.chatId,'Запрос на подключение отклонён главным техником.',{},false).catch(()=>{});
    return true;
  }
  async function unbindClinic(clinicId){
    const binding=state.bindings[clinicId];if(!binding)return false;
    const chatId=typeof binding==='object'?binding.chatId:binding;delete state.bindings[clinicId];await saveState();
    await send(chatId,'Связь этого чата с CRM отключена главным техником.',{},false).catch(()=>{});return true;
  }

  function menuActor(chat,from,senderChat){
    if(!['group','supergroup'].includes(chat.type))return '';
    return (cleanText(senderChat?.title,120)||actorName({from})).replace(/\s+/g,' ');
  }
  function menuReply(actor,action,text){
    return actor?`${actor} ${action}.\n\n${text}`:text;
  }
  async function sendOrderStatus(chatId,snapshot,order,actor){
    const source=snapshot.orders.find(item=>(item.id===order.id||item.parentOrderId===order.id)&&cad.ticketFor(snapshot,item));
    const action='выбирает заказ №'+displayOrderId(order.id);
    if(source){
      // The CAD card is edited after a decision. Keep the menu action in the chat history.
      if(actor)await send(chatId,`${actor} ${action}.${order.patient?' Пациент: '+order.patient:''}`);
      const {text,extra}=cad.card(cad.ticketFor(snapshot,source));
      return send(chatId,text,extra,false);
    }
    const [shipment]=await clinicShipments(order.id);
    const buttons=quickMenuMarkup();
    if(shipment)buttons.inline_keyboard=[[shipmentButton(shipment)],...buttons.inline_keyboard];
    const heading=actor?`${actor} ${action}.`:`Заказ ${order.id}`;
    return send(chatId,`${heading}\nПациент: ${order.patient}${orderDoctorText(order)}\nСтатус: ${orderStage(snapshot,order)}\nСрок: ${order.date||'не указан'}${clinicProductionText(snapshot,order)}`,{reply_markup:buttons});
  }
  function orderStatusCallback(id){
    const data=`tgorder:status:${id}`;
    return Buffer.byteLength(data)<=64?data:'tgorder:key:'+createHash('sha256').update(id).digest('base64url');
  }
  async function sendOrderPicker(chatId,clinic,actor,page=0,requestedId=''){
    const snapshot=portalSnapshot(),orders=activeOrdersForClinic(snapshot,clinic.id);
    if(requestedId){
      const order=orders.find(item=>item.id.toUpperCase()===requestedId.toUpperCase());
      if(order)return sendOrderStatus(chatId,snapshot,order,actor);
      return send(chatId,menuReply(actor,'запрашивает статус заказа','Заказ с таким номером не найден среди действующих заказов вашей клиники. Посмотреть список: /status.'));
    }
    if(!orders.length)return send(chatId,menuReply(actor,'открывает список заказов','У клиники пока нет действующих заказов.'),{reply_markup:quickMenuMarkup()});
    const size=8,last=Math.ceil(orders.length/size)-1,index=Math.min(page,last);
    const rows=orders.slice(index*size,(index+1)*size).map(order=>[{
      text:orderPickerLabel(order),callback_data:orderStatusCallback(order.id)
    }]);
    const pages=[];
    if(index>0)pages.push({text:'‹ Назад',callback_data:`tgstatuspage:${index-1}`});
    if(index<last)pages.push({text:'Дальше ›',callback_data:`tgstatuspage:${index+1}`});
    if(pages.length)rows.push(pages);
    const title=last?`Выберите заказ · ${index+1} из ${last+1}`:'Выберите заказ';
    return send(chatId,menuReply(actor,'открывает список заказов',title),{reply_markup:{inline_keyboard:rows}});
  }
  async function handleCallback(callback){
    const message=callback.message,clinic=boundClinicForMessage(message||{});
    if(!clinic)return answerCallback(callback.id,'Чат не подключён');
    const data=String(callback.data||''),chatId=message.chat.id;
    if(data.startsWith('receipt:')){
      const shipment=(await clinicShipments()).find(item=>item.clinicId===clinic.id&&shipmentButton(item).callback_data===data);
      if(!shipment)return answerCallback(callback.id,'Доставка уже принята или кнопка устарела.');
      const order=portalSnapshot().orders.find(item=>item.id===shipment.id&&item.clinicId===clinic.id);
      if(!order||!await cad.authorizeButton({order},clinic,callback.from))return answerCallback(callback.id,'Подтверждает врач заказа с привязанным Telegram. Также можно принять в кабинете клиники.');
      const result=await acceptDelivery(clinic.id,order.id,{role:'clinic',name:order.doctor||callback.from.first_name},shipment.sentAt,order.doctorId);
      if(!result.ok)return answerCallback(callback.id,result.error);
      await answerCallback(callback.id,'Получение подтверждено');
      const url=new URL(pathFor('clinic','detail',order.id),publicUrl).href;
      return api('editMessageText',{chat_id:chatId,message_id:message.message_id,text:'Получение подтверждено · заказ №'+displayOrderId(order.id)+(order.patient?'\nПациент: '+order.patient:'')+'\nПринял(а): '+(order.doctor||callback.from.first_name),reply_markup:{inline_keyboard:[[{text:'Открыть заказ',url}]]}});
    }
    const passwordDecision=/^pw:([yn]):(p[a-f0-9]{32})$/.exec(data);
    if(passwordDecision){
      const ok=!callback.from?.is_bot&&['group','supergroup'].includes(message.chat.type)&&await passwordRequests?.decide('harry',String(chatId),passwordDecision[2],passwordDecision[1]==='y');
      await answerCallback(callback.id,ok?'Готово':'Запрос завершён или устарел.');
      if(ok)await api('editMessageText',{chat_id:chatId,message_id:message.message_id,text:passwordDecision[1]==='y'?'Пароль изменён.':'Восстановление отменено.',reply_markup:{inline_keyboard:[]}});
      return;
    }
    const demo=data.match(/^cad-demo:approve:([a-z0-9_]{1,32})$/);
    if(demo){
      const preview=publicUrl.replace(/\/$/,'')+'/assets/cad-example.html';
      const buttons=message.reply_markup?.inline_keyboard?.flat()||[];
      if(message.from?.id!==botIdentity.id||!buttons.some(button=>button.callback_data===data)||!buttons.some(button=>button.url===preview))
        return answerCallback(callback.id,'Этот пример уже закрыт.');
      if(callback.from?.is_bot||callback.from?.username?.toLowerCase()!==demo[1])
        return answerCallback(callback.id,'Этот пример согласует @'+demo[1]+'.');
      await api('editMessageText',{chat_id:chatId,message_id:message.message_id,
        text:'Демонстрационный CAD согласован\nКоронка · зуб 16\nСогласовал @'+demo[1],
        reply_markup:{inline_keyboard:[[{text:'Открыть КАД',url:preview}]]}});
      return answerCallback(callback.id,'Демонстрационный CAD согласован');
    }
    const decision=data.match(/^cad:(ok|fix):([A-Za-z0-9_-]{43})$/);
    if(decision)return cad.callback(callback,clinic,decision[1],decision[2]);
    const actor=menuActor(message.chat,callback.from);
    if(data==='tgquick:human'){
      await answerCallback(callback.id,'Позвал человека');
      return sendHumanRequest(chatId,actor);
    }
    if(data==='tgquick:status'||/^tgstatuspage:\d+$/.test(data)){
      await answerCallback(callback.id,'Выберите заказ');
      return sendOrderPicker(chatId,clinic,actor,Number(data.split(':')[1])||0);
    }
    if(data.startsWith('tgorder:status:')||data.startsWith('tgorder:key:')){
      const snapshot=portalSnapshot();
      const order=activeOrdersForClinic(snapshot,clinic.id).find(item=>orderStatusCallback(item.id)===data);
      if(!order)return answerCallback(callback.id,'Заказ не найден');
      await answerCallback(callback.id,'Статус готов');
      return sendOrderStatus(chatId,snapshot,order,actor);
    }
    await answerCallback(callback.id,'Эта кнопка устарела. Открываю меню.');
    return sendMenu(chatId,actor);
  }
  function sendHumanRequest(chatId,actor){
    return send(chatId,menuReply(actor,'вызывает сотрудника лаборатории','@CreateDental_io, вас зовут в этот чат.'));
  }
  async function sendMenu(chatId,actor){
    return send(chatId,menuReply(actor,'открывает меню','Что нужно сделать?'),{reply_markup:quickMenuMarkup()});
  }

  async function handleMessage(message){
    if(!message)return;
    if(messageAddsBot(message,botIdentity))await sendPinnedWelcome(message.chat.id);
    // Telegram represents anonymous admins with the group's sender_chat and a bot placeholder.
    // Only accept an explicit connection request from this group, never other bot actions.
    if(message.sender_chat){
      const {chat,sender_chat:sender}=message;
      if(!['group','supergroup'].includes(chat?.type)||sender.id!==chat.id||sender.type!==chat.type||
          message.is_automatic_forward||message.forward_origin||message.forward_from_chat||message.forward_date)return;
      const match=String(message.text||'').trim().match(/^(?:\/connect(?:@(\w+))?\s+)?CD-CL-\d{8}$/i);
      if(!match||(match[1]&&normalizedUsername(match[1])!==normalizedUsername(botIdentity.username)))return;
      if(boundClinicForMessage(message))return;
      const requested=requestedClinicForMessage(message);
      if(requested)await requestBinding(message,requested);
      return;
    }
    if(message.from?.is_bot)return;
    if(message.document||message.photo)return;
    const text=cleanText(message.text,6000);
    const command=(text.split(/\s+/)[0]||'').toLowerCase().split('@')[0];
    const invite=text.match(/^\/start(?:@\w+)?\s+doctor_([A-Za-z0-9_-]{32})$/);
    if(invite&&!message._edited)return cad.claim(message,invite[1]);
    let clinic=boundClinicForMessage(message);
    const code=passwordCommand(text);
    if(code&&passwordRequests){
      if(message._edited||!clinic||!['group','supergroup'].includes(message.chat.type))return;
      let ok=false;
      try{ok=await passwordRequests.confirm('harry',String(message.chat.id),code);}catch{}
      if(ok?.decision){
        const {text,reply_markup}=recoveryKeyboard(ok);
        return send(message.chat.id,text,{reply_markup},false);
      }
      return send(message.chat.id,ok?'Пароль изменён.':'Код не подходит для этого чата или срок запроса истёк.',{},false);
    }
    if(!clinic){
      if(!text&&!message.new_chat_title&&!message.new_chat_members)return;
      const requested=requestedClinicForMessage(message);
      if(requested)await requestBinding(message,requested);
      else if(['/start','/connect','/help'].includes(command))await send(message.chat.id,'Добавьте временный код клиники вида CD-CL-12345678 в название группового чата и отправьте /connect. Главный техник подтвердит подключение в CRM.',{},false);
      return;
    }
    if(text&&message.reply_to_message&&await cad.handleReply(message,clinic))return;
    const actor=menuActor(message.chat,message.from,message.sender_chat);
    if(text&&(['/start','/connect','/help','/menu'].includes(command)||normalizedUsername(text)===normalizedUsername(botIdentity.username)||normalize(text)==='бот'))return sendMenu(message.chat.id,actor);
    if(command==='/status')return sendOrderPicker(message.chat.id,clinic,actor,0,text.split(/\s+/).slice(1).join(' '));
    const statusPage=command.match(/^\/status_([1-9]\d{0,6})$/);
    if(statusPage)return sendOrderPicker(message.chat.id,clinic,actor,Number(statusPage[1])-1);
    if(command==='/human')return sendHumanRequest(message.chat.id,actor);
    if(['/new','/edit','/file','/due','/cancel'].includes(command))return sendMenu(message.chat.id,actor);
    let chatText=text||cleanText(message.caption,6000);
    if(message.voice||message.audio){
      try{chatText=`Расшифровка аудио: ${await transcribeVoice(message)}`}
      catch{chatText='Голосовое сообщение в Telegram. Расшифровка недоступна.'}
    }
    if(chatText){
      const support=isSupportUsername(message.from?.username);
      await onClinicMessage(clinic.id,{text:chatText,attachment:null,sender:actorName(message),senderUsername:message.from?.username||'',senderLabel:support?supportLabel(message.from.username):'',telegramMessageId:message.message_id,telegramChatId:String(message.chat.id),messageRole:support?'support':'client'});
    }
  }

  async function handleUpdate(update){if(update.callback_query)return handleCallback(update.callback_query);if(update.edited_message)return handleMessage({...update.edited_message,_edited:true});if(update.message)return handleMessage(update.message)}
  function updateChatId(update){return String(update.message?.chat?.id||update.callback_query?.message?.chat?.id||'global')}
  function queueUpdate(update){
    const key=updateChatId(update),previous=chatQueues.get(key)||Promise.resolve();
    const next=previous.catch(()=>{}).then(async()=>{
      try{await handleUpdate(update);health.lastUpdateAt=new Date().toISOString();health.processedUpdates+=1}
      catch(error){health.lastErrorAt=new Date().toISOString();health.lastError=cleanText(error.message,300);console.error('Telegram update failed:',error.message)}
      finally{delete state.inbox[String(update.update_id)];await saveState()}
    });
    chatQueues.set(key,next);void next.finally(()=>{if(chatQueues.get(key)===next)chatQueues.delete(key)}).catch(()=>{});return next;
  }
  async function poll(){
    if(polling||stopped||!token)return;polling=true;
    while(!stopped){
      try{
        const updates=await api('getUpdates',{offset:state.offset,timeout:25,allowed_updates:['message','edited_message','callback_query']});
        for(const update of updates){state.inbox[String(update.update_id)]=update;state.offset=Math.max(state.offset,Number(update.update_id)+1)}
        if(updates.length){await saveState();await Promise.all(updates.map(queueUpdate))}
      }catch(error){const normalLongPollTimeout=error?.name==='TimeoutError'||error?.name==='AbortError'||/aborted due to timeout/i.test(String(error?.message||''));if(!normalLongPollTimeout&&!stopped){health.lastErrorAt=new Date().toISOString();health.lastError=cleanText(error.message,300);console.error('Telegram polling failed:',error.message);await new Promise(resolve=>setTimeout(resolve,5000))}}
    }
    polling=false;
  }

  let deliveryTimer,deliveryBusy=false;
  async function flushShipmentNotices(){
    if(deliveryBusy||stopped||!token||!state.deliveryStartedAt)return;
    deliveryBusy=true;
    try{
      const ledger=state.deliveryNotices??={};
      const shipments=await clinicShipments();
      const active=new Set(shipments.map(order=>order.id));
      const obsolete=Object.keys(ledger).filter(id=>!active.has(id));
      for(const id of obsolete)delete ledger[id];
      if(obsolete.length)await saveState();
      for(const shipment of shipments){
        if(stopped||!token)return;
        const previous=ledger[shipment.id];
        const notice=deliveryNotice(shipment,previous,state.deliveryStartedAt,Date.now(),publicUrl);
        if(!notice||!passwordChat(shipment.clinicId)||previous?.retryAt>Date.now()&&previous.sentAt===shipment.sentAt)continue;
        const [current]=await clinicShipments(shipment.id);
        const chatId=passwordChat(shipment.clinicId);
        if(!chatId||current?.sentAt!==shipment.sentAt||current.clinicId!==shipment.clinicId||stopped)continue;
        const now=Date.now();
        if(nextClinicNotificationTime(now)>now)return;
        try{
          await send(chatId,notice.text,notice.extra,false);
          ledger[shipment.id]={sentAt:shipment.sentAt,day:notice.day};
        }catch(error){
          const sameCycle=previous?.sentAt===shipment.sentAt;
          const attempts=(sameCycle?previous.attempts||0:0)+1;
          ledger[shipment.id]={sentAt:shipment.sentAt,day:sameCycle?previous.day:-1,attempts,
            retryAt:Date.now()+Math.min(3600000,60000*2**Math.min(attempts-1,6))};
          console.error('Telegram delivery notice:',error.message);
        }
        await saveState();
      }
    }catch(error){console.error('Telegram delivery checks:',error.message)}
    finally{deliveryBusy=false}
  }

  async function reloadSecrets(){
    [token,speechKey,gptKey,folderId]=await Promise.all([readSecret('TELEGRAM_BOT_TOKEN'),readSecret('YANDEX_SPEECHKIT_API_KEY'),readSecret('YANDEX_GPT_API_KEY'),readSecret('YANDEX_FOLDER_ID')]);
    const configured={telegramBot:Boolean(token),speechKit:Boolean(speechKey),yandexGpt:Boolean(gptKey),folderId:Boolean(folderId)};
    const ready=configured.telegramBot;
    if(ready){
      botIdentity=await api('getMe');
      await api('setMyCommands',{commands:botCommands}).catch(error=>console.error('Telegram commands setup failed:',error.message));
      await api('setChatMenuButton',{menu_button:{type:'commands'}}).catch(error=>console.error('Telegram menu button setup failed:',error.message));
      if(!deliveryTimer&&!stopped){
        if(!state.deliveryStartedAt){state.deliveryStartedAt=Date.now();await saveState()}
        deliveryTimer=setInterval(flushShipmentNotices,60000);
        deliveryTimer.unref();
        void flushShipmentNotices();
      }
      if(!polling&&!stopped)void poll();
    }
    return {...configured,ready,enabled:ready&&!stopped};
  }
  async function start(){
    try{state={offset:0,bindings:{},bindingRequests:{},pending:{},completed:{},contexts:{},guided:{},carts:{},messageActions:{},inbox:{},...JSON.parse(await fs.promises.readFile(stateFile,'utf8'))};state.pending={};state.guided={};state.carts={};state.contexts={};state.messageActions={}}catch(error){if(error.code!=='ENOENT')throw error}
    stopped=false;
    const status=await reloadSecrets();
    if(!status.ready){console.log('Telegram bridge disabled: secret files are not configured');return false}
    if(Object.keys(state.cadOutbox||{}).length)void flushCadOutbox();
    health.startedAt=new Date().toISOString();
    const recovered=Object.values(state.inbox||{});if(recovered.length)await Promise.all(recovered.map(queueUpdate));
    console.log('Telegram bridge enabled');return true;
  }
  function stop(){stopped=true;clearTimeout(cadRetryTimer);clearInterval(deliveryTimer);deliveryTimer=null}
  function status(){
    const configured={telegramBot:Boolean(token),speechKit:Boolean(speechKey),yandexGpt:Boolean(gptKey),folderId:Boolean(folderId)};
    const ready=configured.telegramBot;
    const clients=portalSnapshot().clients;
    const bindings=Object.entries(state.bindings).map(([clinicId,binding])=>{const value=typeof binding==='object'?binding:{chatId:binding};return {clinicId,clinicName:clients.find(client=>client.id===clinicId)?.name||clinicId,...value}});
    const pairingRequests=Object.values(state.bindingRequests).filter(item=>item.expiresAt>Date.now()).map(item=>({...item,clinicName:clients.find(client=>client.id===item.clinicId)?.name||item.clinicId}));
    return {...configured,ready,enabled:ready&&!stopped,polling,bindings,pairingRequests,pendingActions:Object.keys(state.pending).length,queuedUpdates:Object.keys(state.inbox||{}).length,...health};
  }
  async function sendClinicMessage(clinicId,text,attachment){
    const binding=state.bindings[clinicId],chatId=typeof binding==='object'?binding?.chatId:binding;if(!chatId||!token)return false;
    if(attachment){
      const loaded=await loadClinicAttachment(attachment.id);
      if(loaded?.url&&(!loaded.data||text?.length>1024)){
        await send(chatId,text||attachment.name||'Файл',{reply_markup:{inline_keyboard:[[{text:'Скачать файл',url:loaded.url}]]}},false);
        return true;
      }
      if(loaded?.data){
        const caption=text?.length>1024?text.slice(0,1000):text;
        const form=new FormData();form.set('chat_id',chatId);if(caption)form.set('caption',caption);form.set('document',new Blob([loaded.data],{type:attachment.type||'application/octet-stream'}),attachment.name||'file');
        const response=await telegramFetch(`https://api.telegram.org/bot${token}/sendDocument`,{method:'POST',body:form,signal:AbortSignal.timeout(30000)});
        const result=await response.json();
        if(!response.ok||!result.ok)throw Object.assign(new Error('Telegram не принял файл'),{retryable:response.status===429});
        if(text&&caption!==text)await send(chatId,text.slice(caption.length),{},false).catch(error=>{error.retryable=false;throw error});
        return true;
      }
      throw Object.assign(new Error('Вложение пока недоступно'),{retryable:true});
    }
    if(text)await send(chatId,text,{},false);return true;
  }
  async function sendAutomatedMessage(clinicId,text,extra={}){
    const binding=state.bindings[clinicId],chatId=typeof binding==='object'?binding?.chatId:binding;
    if(!chatId||!token)return false;
    if(text)await send(chatId,text,extra,true);
    return true;
  }
  async function syncClinicChatPhoto(clinicId,logo){
    const binding=state.bindings[clinicId],chatId=typeof binding==='object'?binding?.chatId:binding;
    if(!chatId||!token)return false;
    if(!String(logo||'').trim()){
      await api('deleteChatPhoto',{chat_id:chatId});
      return true;
    }
    const temporary=await fs.promises.mkdtemp(path.join(os.tmpdir(),'create-dental-chat-photo-'));
    const input=path.join(temporary,'source.img'),output=path.join(temporary,'chat-photo.jpg');
    try{
      const source=String(logo).trim();
      if(source.startsWith('data:')){
        const comma=source.indexOf(',');
        if(comma<0)throw new Error('Некорректный логотип клиники');
        const header=source.slice(5,comma),payload=source.slice(comma+1);
        const data=header.toLowerCase().includes(';base64')?Buffer.from(payload,'base64'):Buffer.from(decodeURIComponent(payload),'utf8');
        await fs.promises.writeFile(input,data,{mode:0o600});
      }else if(/^https?:\/\//i.test(source)){
        const response=await telegramFetch(source,{signal:AbortSignal.timeout(20000)});
        if(!response.ok)throw new Error(`Не удалось загрузить логотип (${response.status})`);
        await fs.promises.writeFile(input,Buffer.from(await response.arrayBuffer()),{mode:0o600});
      }else throw new Error('Неподдерживаемый источник логотипа');
      await execFileAsync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input,'-frames:v','1','-vf','scale=1000:1000:force_original_aspect_ratio=decrease,pad=1000:1000:(ow-iw)/2:(oh-ih)/2:color=white','-q:v','3',output],{timeout:30000});
      const form=new FormData();
      form.set('chat_id',String(chatId));
      form.set('photo',new Blob([await fs.promises.readFile(output)],{type:'image/jpeg'}),'clinic-chat.jpg');
      const response=await telegramFetch(`https://api.telegram.org/bot${token}/setChatPhoto`,{method:'POST',body:form,signal:AbortSignal.timeout(30000)});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.ok)throw new Error(`Telegram setChatPhoto: ${result.description||response.status}`);
      health.lastTelegramSuccessAt=new Date().toISOString();
      return true;
    }finally{
      await fs.promises.rm(temporary,{recursive:true,force:true}).catch(()=>{});
    }
  }
  async function notifyOrderStage(order,stage){
    if(stage!=='Согласование CAD')return false;
    const current=portalSnapshot(),record=current.orders.find(item=>item.id===order.id);
    const ticket=record&&cad.ticketFor(current,record);
    if(!ticket)return false;
    const {text,extra}=cad.card(ticket);
    const message=await send(ticket.chatId,text,extra,false);
    await cad.rememberCard(ticket,message?.message_id);
    return true;
  }
  let stageDelivery=Promise.resolve(),cadRetryTimer;
  function flushCadOutbox(){
    stageDelivery=stageDelivery.catch(()=>{}).then(async()=>{
      await saveState();
      if(stopped||!token)return;
      for(const [key,item] of Object.entries(state.cadOutbox||{})){
        const ticket=cad.find(key,item.clinicId);
        if(ticket){
          const now=Date.now();
          if(item.nextAttempt>now||nextClinicNotificationTime(now)>now)continue;
          try{await notifyOrderStage(ticket.order,'Согласование CAD')}
          catch(error){
            item.attempts=(item.attempts||0)+1;
            item.nextAttempt=Date.now()+Math.min(300000,5000*2**Math.min(item.attempts,6));
            console.error('Telegram CAD notification failed:',error.message);
            continue;
          }
        }
        delete state.cadOutbox[key];
        await saveState();
      }
      const pending=Object.values(state.cadOutbox||{});
      clearTimeout(cadRetryTimer);
      if(pending.length){
        await saveState();
        const now=Date.now();
        const retryAt=Math.min(...pending.map(item=>nextClinicNotificationTime(Math.max(now,item.nextAttempt||0))));
        cadRetryTimer=setTimeout(flushCadOutbox,Math.max(1000,retryAt-now));
        cadRetryTimer.unref();
      }
    }).catch(error=>console.error('Telegram CAD outbox:',error.message));
    return stageDelivery;
  }
  function notifyStageChanges(before,after){
    void flushShipmentNotices();
    const previous=new Map(before.orders.map(order=>[order.id,order]));
    let added=false;
    for(const order of after.orders){
      const ticket=cad.ticketFor(after,order);
      const old=previous.get(order.id);
      if(!ticket){
        const review=after.orderOverrides?.[order.id]?.cadReview;
        if(old&&review?.reviewedByRole==='clinic'&&before.orderOverrides?.[old.id]?.cadReview?.status==='pending'){
          const prior=cad.ticketFor(before,old);
          if(prior)void cad.syncDecision(prior,after.orderOverrides[order.id]).catch(error=>console.error('Telegram CAD receipt:',error.message));
        }
        continue;
      }
      if(old&&cad.ticketFor(before,old)?.key===ticket.key)continue;
      state.cadOutbox??={};
      state.cadOutbox[ticket.key]??={clinicId:order.clinicId};
      added=true;
    }
    return added?flushCadOutbox():stageDelivery;
  }
  function passwordChat(id){const binding=state.bindings[id];return token&&binding?String(binding.chatId||binding):'';}
  return {passwordChat,passwordUsername:()=>botIdentity.username||'',start,stop,status,linkedDoctorIds:cad.linkedDoctorIds,doctorConnection:cad.doctorConnection,resolveCadPreview:cad.resolveCadPreview,reloadSecrets,sendClinicMessage,sendAutomatedMessage,syncClinicChatPhoto,notifyOrderStage,notifyStageChanges,approveBinding,rejectBinding,unbindClinic};
}

export const telegramInternals={codeFromText,parseJson,normalizeVariant,normalizeAnalysis,canonicalizeCatalogSelection,analysisVariants,isNoTeethSelection,isJawSplitSelection,priceEstimate,findOrder,surnameStem,surnameMatches,patientMatchesReference,attachmentCommandAnalysis,isSupportUsername,supportLabel,telegramMedia,messageAddsBot,welcomeText,hasFullPatientName,enforcePatientNameRequirement,extractExplicitPatientName,repairPatientName,missingCreateFields,mergeCreateAnalysis,createOrderMissingPrompt,createOrderChoiceMarkup,createOrderWizardPrompt,guidedDuePrompt,weekendDateAlternatives,weekendDateChoiceMarkup,backGuidedOrder,parseGuidedTeethInput,parseGuidedPatientInput,guidedPatientPrompt,patientConfirmationMarkup,productionTypeMarkup,fileChoiceMarkup,fileUploadWaitingMarkup,fileUploadMarkup,guidedReadyMarkup,displayDate,isoDateFromDisplay,hasExplicitDueMonth,parseTelegramDate,editRequestFieldHints,orderCanReceiveFiles,orderPickerLabel,clientRequestType,telegramDueDateForAnalysis,currentServiceDueDate,latestServiceDueDate,telegramDeadlineError,summaryLines,activeClinicDoctors,selectedClinicDoctor,doctorLabel,orderDoctorText};
