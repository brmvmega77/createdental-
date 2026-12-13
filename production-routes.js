// Service-driven production routes. The route definition is persisted with a
// catalogue service, so the chief technician can build a different flow for
// digital, analogue and restoration work without introducing a second source
// of truth.
import {resolveWorkSelection} from './work-catalog.js';

const text = value => String(value || '').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');

const category = value => text(value).replace(/[^а-яa-z0-9]+/gi, ' ').trim();

// Each chief workbench uses the ordinary employee workflow for its specialty.
export const chiefWorkbenches=[
  {role:'cad',specialty:'CAD оператор'},
  {role:'frame',specialty:'CAM оператор'},
  {role:'painter',specialty:'Эстетист'}
].map(({role,specialty})=>({id:'chief-work-'+role,originalName:'Главный техник · '+specialty,name:'Главный техник',specialty,status:'active'}));

export const productionStageDefinitions = [
  {id:'intake',label:'Прием заказа',description:'Принять заказ в производство'},
  {id:'preprod',label:'Препрод техник',description:'Подготовка аналогового заказа'},
  {id:'cad',label:'CAD',description:'Цифровое моделирование'},
  {id:'doctor',label:'Согласование врача',description:'Передать CAD врачу на согласование'},
  {id:'cam',label:'CAM',description:'Производственный этап или фрезеровка'},
  {id:'category1',label:'Техник первой категории',description:'Финишная работа техника'},
  {id:'esthetic',label:'Эстетист',description:'Эстетическая доработка реставрации'},
  {id:'quality',label:'ОТК',description:'Контроль качества'},
  {id:'delivery',label:'Доставка',description:'Подготовить и отправить в клинику'},
  {id:'done',label:'Готово',description:'Работа принята клиникой'}
];
export const productionStageById = Object.fromEntries(productionStageDefinitions.map(stage=>[stage.id,stage]));
export const productionFlowContexts = [
  {id:'digital',label:'Цифровые',shortLabel:'Цифра'},
  {id:'analog',label:'Аналоговые',shortLabel:'Аналог'},
  {id:'restorationDigital',label:'Реставрации · цифра',shortLabel:'Реставрации · цифра'},
  {id:'restorationAnalog',label:'Реставрации · аналог',shortLabel:'Реставрации · аналог'}
];
export const requiredProductionStageIds = ['intake','delivery','done'];
export const optionalProductionStageIds = productionStageDefinitions.map(stage=>stage.id).filter(id=>!requiredProductionStageIds.includes(id));

const contextIsRestoration = context => String(context||'').startsWith('restoration');
const contextIsAnalog = context => String(context||'').endsWith('analog');

export function productionContextForOrder(order={}){
  const restoration=hasRestorationService(order);
  const analog=order.productionType==='analog';
  return restoration?(analog?'restorationAnalog':'restorationDigital'):(analog?'analog':'digital');
}

export function productionContextForService(work='',service='',productionType='digital'){
  const restoration=category(work)==='реставрации';
  return restoration?(productionType==='analog'?'restorationAnalog':'restorationDigital'):(productionType==='analog'?'analog':'digital');
}

export function productionFlowLabel(id){return productionStageById[id]?.label||id}

export function normalizeProductionFlow(flow, fallback=[]){
  const source=Array.isArray(flow)?flow:fallback;
  const allowed=new Set(productionStageDefinitions.map(stage=>stage.id));
  const unique=[];
  for(const id of source){const value=String(id||'');if(allowed.has(value)&&!unique.includes(value))unique.push(value)}
  // Final QC is optional, but when enabled it remains after every specialist.
  return ['intake',...unique.filter(id=>!requiredProductionStageIds.includes(id)&&id!=='quality'),...(unique.includes('quality')?['quality']:[]),'delivery','done'];
}

export function orderServices(order = {}) {
  const variants = Array.isArray(order.variants) && order.variants.length
    ? order.variants
    : [{ work: order.work, workOption: order.material }];
  return variants.map(item => ({
    work: String(item.work || order.work || ''),
    service: String(item.workOption || item.material || order.material || item.work || '')
  }));
}

// Modelling and doctor review are separate decisions. All manufactured
// services use CAD by default. Restorations and wax-ups initiate doctor review;
// a shared review then gates every service in that clinic order.
export function requiresCadForService(work='',service=''){
  return !isDirectCategory1({work,material:service});
}

function serviceNeedsDoctorReview(work='',service=''){
  const selection=resolveWorkSelection(work,service);
  const workName=category(selection.category?.name||work);
  const serviceName=category(selection.option?.name||service);
  if(workName==='реставрации')return true;
  if(workName==='планирование и диагностика')return /wax\s*up|воксап/.test(serviceName);
  return false;
}

export function requiresDoctorCadApproval(order={}){
  if(order.doctorCadApproval===false)return false;
  return supportsCadReview(order);
}

// The laboratory still checks the model when a clinic skips its own review.
export function supportsCadReview(order={}){
  if(order.cadReview?.sharedFrom&&['pending','approved','returned'].includes(order.cadReview.status))return true;
  const services=orderServices(order);
  if(services.some(item=>configuredProductionFlowForService(item.work,item.service,order.productionType==='analog'?'analog':'digital').includes('doctor')))return true;
  // Keep already-started historical CAD orders reviewable after the route rule
  // changes, while new non-CAD services never acquire a CAD stage.
  const hasUnknownService=services.some(item=>!resolveWorkSelection(item.work,item.service).category);
  return hasUnknownService&&Boolean(order.cadReview||['Моделирование','Согласование CAD'].includes(order.stage));
}

export function isRestorationRoute(order = {}) {
  const services = orderServices(order);
  return services.length > 0 && services.every(item => category(item.work) === 'реставрации');
}

export function hasRestorationService(order = {}) {
  return orderServices(order).some(item => category(item.work) === 'реставрации');
}

function serviceMatches(item, patterns) {
  const value = `${category(item.work)} ${category(item.service)}`;
  return patterns.some(pattern => value.includes(pattern));
}

// Every non-restoration service finishes with a category-I technician.
// Restorations finish with an esthetician instead.
export function requiresCategory1AfterCam(order = {}) {
  return !isRestorationRoute(order);
}

export function productionFinishingRole(work=''){
  return category(work)==='реставрации'?'esthetic':'category1';
}

export function normalizeServiceProductionFlow(flow,work='',fallback=[]){
  return normalizeProductionFlow(flow,fallback);
}

export function normalizeCatalogProductionFlows(catalog=[]){
  return catalog.map(group=>({...group,options:(group.options||[]).map(option=>{
    const productionFlows={...option.productionFlows};
    for(const context of productionFlowContexts){
      const fallback=defaultProductionFlowForService(group.name,option.name,context.id.toLowerCase().endsWith('analog')?'analog':'digital');
      productionFlows[context.id]=normalizeServiceProductionFlow(productionFlows[context.id],group.name,fallback);
    }
    return {...option,productionFlows};
  })}));
}

export function isDirectCategory1(order = {}) {
  return orderServices(order).some(item => serviceMatches(item, [
    'анодирован', 'силиконов ключ', 'чек трансфер'
  ]));
}

function legacyDefaultFlow(order={}){
  const analog=order.productionType==='analog';
  const restoration=hasRestorationService(order);
  const category1=requiresCategory1AfterCam(order);
  const direct=isDirectCategory1(order);
  const cadRequired=orderServices(order).some(item=>requiresCadForService(item.work,item.service));
  const doctorRequired=orderServices(order).some(item=>serviceNeedsDoctorReview(item.work,item.service));
  const flow=['intake'];
  if(analog)flow.push('preprod');
  if(!direct){if(cadRequired){flow.push('cad');if(doctorRequired)flow.push('doctor');}flow.push('cam');}
  else if(category1)flow.push('category1');
  if(!direct&&category1)flow.push('category1');
  if(!direct&&restoration)flow.push('esthetic');
  flow.push('quality','delivery','done');
  return normalizeProductionFlow(flow,['intake','delivery','done']);
}

export function defaultProductionFlowForService(work='',service='',productionType='digital',order={}){
  const sample={...order,work,material:service,productionType};
  return normalizeServiceProductionFlow(legacyDefaultFlow(sample),work);
}

export function configuredProductionFlowForService(work='',service='',productionType='digital',catalog=[]){
  const selection=resolveWorkSelection(work,service,catalog.length?catalog:undefined);
  const option=selection.option;
  const context=productionContextForService(selection.category?.name||work,option?.name||service,productionType);
  const fallback=defaultProductionFlowForService(selection.category?.name||work,option?.name||service,productionType);
  return normalizeServiceProductionFlow(option?.productionFlows?.[context],selection.category?.name||work,fallback);
}

export function productionFlowForOrder(order={},catalog=[]){
  const context=productionContextForOrder(order);
  const services=orderServices(order);
  const first=services[0]||{};
  const configured=configuredProductionFlowForService(first.work,first.service,order.productionType==='analog'?'analog':'digital',catalog);
  const flow=order.doctorCadApproval===false?configured.filter(step=>step!=='doctor'):configured;
  if(order.doctorCadApproval!==false&&order.cadReview?.sharedFrom&&['pending','approved','returned'].includes(order.cadReview.status)&&!flow.includes('doctor')){
    const after=flow.includes('cad')?flow.indexOf('cad')+1:flow.includes('preprod')?flow.indexOf('preprod')+1:1;
    flow.splice(after,0,'doctor');
  }
  return {context,flow,labels:flow.map(productionFlowLabel)};
}

export function routeForOrder(order = {}) {
  const analog = order.productionType === 'analog';
  const restoration = hasRestorationService(order);
  const category1 = requiresCategory1AfterCam(order);
  const direct = isDirectCategory1(order);
  const configured=productionFlowForOrder(order);
  const roles=configured.flow.filter(id=>!['intake','delivery','done','doctor','quality'].includes(id));
  return { analog, restoration, directCategory1: direct, category1, roles, context:configured.context, flow:configured.flow, labels:configured.labels };
}

export function nextProductionRole(order = {}) {
  const route = routeForOrder(order);
  return route.flow.slice(route.flow.indexOf('cam')+1).find(id=>['category1','esthetic','cad','preprod','quality','delivery'].includes(id))||'delivery';
}


export function cadReadyForProduction(order={},detail={}){
  const sharedReview=detail.cadReview||order.cadReview;
  if(sharedReview?.sharedFrom)return sharedReview.status==='approved';
  if(!productionFlowForOrder(order).flow.includes('cad'))return true;
  if((detail.skippedProductionStages||order.skippedProductionStages)?.cad&&!requiresDoctorCadApproval({...order,...detail}))return true;
  if(requiresDoctorCadApproval(order))return detail.cadReview?.status==='approved';
  return Boolean(detail.cadQualityApprovedAt)||detail.cadReview?.status==='approved';
}

export function cadIntakeReady(order={}){
 const roles=routeForOrder(order).roles,preprod=roles.indexOf('preprod'),cad=roles.indexOf('cad');
 if(preprod<0||cad<0||preprod>cad)return true;
 return Boolean(order.skippedProductionStages?.preprod)||['Работа сдана','Передал дальше'].includes(order.preprodTechnicianStatus)||Boolean(order.preprodQualityApprovedAt);
}

// Assignment windows follow the active specialist's stage, never a generic QC flag.
export function productionAssignmentAllowed(order={},role){
 const normalized={frame:'cam',painter:'esthetic'}[role]||role;
 const stage=order.stage||'Ожидает распределения';
 if(['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения','Контроль качества','Согласование CAD','Работа принята','В доставке','Принято доктором','Готово к выдаче','Отменён'].includes(stage))return false;
 if((order.work||order.variants?.length)&&!routeForOrder(order).roles.includes(normalized))return false;
 if(stage==='На доработке')return order.reworkKind===normalized;
 if(order.skippedProductionStages?.[normalized])return false;
 if(stage==='Подготовка'&&order.pendingProductionRole&&routeForOrder(order).roles.includes(order.pendingProductionRole))return normalized===order.pendingProductionRole;
 if(normalized==='preprod')return ['Подготовка','Препрод'].includes(stage)&&!order.preprodQualityApprovedAt&&(!order.work&&!order.variants?.length?order.productionType==='analog':true);
 if(normalized==='cad')return stage==='Моделирование'||stage==='Подготовка'&&cadIntakeReady(order);
 if(normalized==='cam')return stage==='Изготовление'&&order.manufacturingStatus==='В работе у Каркасиста';
 if(normalized==='esthetic')return stage==='Изготовление'&&order.manufacturingStatus==='В работе у Красильщика';
 if(normalized==='category1')return stage==='Техник первой категории';
 return false;
}

export function stageSkipReason(order,role){
 if(!productionAssignmentAllowed(order,role))return 'Этот этап сейчас недоступен';
 if(role==='preprod'&&(order.preprodQualityApprovedAt||['Работа сдана','Передал дальше'].includes(order.preprodTechnicianStatus)))return 'Препрод уже завершён';
 if(role==='cad'&&requiresDoctorCadApproval(order)&&order.cadReview?.status!=='approved')return 'Требуется согласование CAD врачом';
 if(role==='frame'&&['sending','uncertain'].includes(order.sharedMilling?.status))return 'Отправка на фрезеровку ещё не завершена';
 return '';
}
