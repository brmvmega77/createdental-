import {camMethodForOrder} from './work-catalog.js';

export const camWorkflowStages=['Ожидает принятия','В работе','Отправлено на фрезеровку','Фрезеровка завершена','ОТК','Передал дальше'];
export const genericCamWorkflowStages=['Ожидает принятия','В работе','ОТК','Передал дальше'];

const workStatuses=['Принял работу','Принял в работу','В работе'];
export function camWorkflowStatus(order={}){
  const status=order.frameTechnicianStatus||'';
  if(['Работа сдана','Передал дальше'].includes(status))return 'Передал дальше';
  if(status==='ОТК')return 'ОТК';
  if(!workStatuses.includes(status))return 'Ожидает принятия';
  if(camMethodForOrder(order)==='manufacturing')return 'В работе';
  if(order.milling?.completedAt)return 'Фрезеровка завершена';
  return order.milling?.sentAt?'Отправлено на фрезеровку':'В работе';
}
export function camCanAccept(order={}){
  const camStage=order.stage==='Изготовление'&&order.manufacturingStatus==='В работе у Каркасиста'||order.stage==='На доработке'&&(!order.reworkKind||order.reworkKind==='cam');
  return Boolean(camStage&&camWorkflowStatus(order)==='Ожидает принятия');
}
export function camCanSendMilling(order={}){
  return order.stage==='Изготовление'&&order.manufacturingStatus==='В работе у Каркасиста'&&camMethodForOrder(order)==='milling'&&workStatuses.includes(order.frameTechnicianStatus||'')&&!order.milling?.completedAt;
}
export function camCanCompleteMilling(order={}){
  return camCanSendMilling(order)&&Boolean(order.milling?.sentAt)&&(!order.milling.status||order.milling.status==='sent');
}
export function camCanSubmitQuality(order={}){
  return order.stage==='Изготовление'&&order.manufacturingStatus==='В работе у Каркасиста'&&(camMethodForOrder(order)==='manufacturing'||Boolean(order.milling?.completedAt))&&workStatuses.includes(order.frameTechnicianStatus||'');
}
export function camWorkflowStagesForOrder(order={}){
  return camMethodForOrder(order)==='manufacturing'?genericCamWorkflowStages:camWorkflowStages;
}
export function camAfterMilling(order={},completedAt,employee={}){
  return {...order,milling:{...order.milling,completedAt,completedBy:employee.id},stage:'Контроль качества',frameTechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest:{kind:'cam',employeeId:employee.id,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:completedAt,next:'Следующий этап маршрута'}};
}
export function camWorkflowProgress(order={}){
  const stages=camWorkflowStagesForOrder(order),index=stages.indexOf(camWorkflowStatus(order));
  if(index<0)return 0;
  return Math.round(index/(stages.length-1)*100);
}
