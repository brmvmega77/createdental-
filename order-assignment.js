import {afterProductionStep} from './lab-orders.js';
import {chiefWorkbenches,productionAssignmentAllowed,stageSkipReason} from './production-routes.js';
import {assignmentChange,employeeFlowRole} from './flow-rules.js';

const roles={preprod:{field:'preprodTechnician',flow:'preprod'},cad:{field:'cadOperator',flow:'cad'},frame:{field:'frameTechnician',flow:'cam'},category1:{field:'category1Technician',flow:'category1'},painter:{field:'painter',flow:'esthetic'}};
const failure=(status,code,message)=>Object.assign(new Error(message),{status,code});

// A selection compares only its own order revision. Other orders are read from
// the current snapshot and remain untouched, including during a concurrent save.
export function orderAssignmentUpdate(snapshot,id,input){
 const definition=roles[input?.role],order=snapshot.orders.find(item=>item.id===id),before=snapshot.orderOverrides[id];
 if(!order||!before)throw failure(404,'order_not_found','Заказ не найден. Обновите список заказов.');
 if(!definition||typeof input.employeeId!=='string'||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw failure(400,'invalid_assignment','Неверные данные назначения');
 if((before._revision||0)!==input.expectedRevision)throw failure(409,'assignment_conflict','Этот заказ изменился. Данные обновлены; проверьте этап и повторите назначение.');
 if(order.labWorkIds?.length||!productionAssignmentAllowed({...order,...before},input.role))throw failure(409,'assignment_stage_unavailable','Назначение недоступно на текущем этапе заказа.');
 const employee=input.employeeId?[...snapshot.employees,...chiefWorkbenches].find(item=>item.id===input.employeeId&&item.status==='active'&&!item.deleted):null;
 if(input.employeeId&&(!employee||employeeFlowRole(employee)!==definition.flow))throw failure(409,'employee_unavailable','Сотрудник недоступен или имеет другую специализацию.');
 const name=employee?.originalName||employee?.name||'',frame=before.frameTechnician||before.technician||'',painter=before.painter||before.ceramicist||'',cad=before.cadOperator||'';
 const change=input.role==='preprod'?{preprodTechnician:name,assignee:name||cad}:
  input.role==='cad'?{cadOperator:name,assignee:frame||painter||name}:
  input.role==='frame'?{frameTechnician:name,technician:name,assignee:name||painter||cad,...(name!==frame?{qualityRequest:null}:{})}:
  input.role==='category1'?{category1Technician:name,assignee:name||painter||frame||cad}:
  {painter:name,ceramicist:name,assignee:frame||name||cad};
 return {order,before,next:assignmentChange(before,{...before,...change},order)};
}

export function groupCadAssignmentChanges(snapshot,parent,name,role='cad',revisions){
 if(!Object.hasOwn(roles,role))throw failure(400,'invalid_role','Неизвестная специализация');
 const employee=name&&[...(snapshot.employees||[]),...chiefWorkbenches].find(item=>item.originalName===name&&item.status==='active'&&!item.deleted&&employeeFlowRole(item)===roles[role].flow);
 if(role!=='cad'&&name&&!employee)throw failure(400,'employee_unavailable','Сотрудник недоступен для этой специализации');
 const changes={};
 let count=0;
 for(const id of parent.labWorkIds){
  const work=snapshot.orders.find(item=>item.id===id&&item.parentOrderId===parent.id);
  if(!work)throw failure(409,'assignment_conflict','Состав заказа изменился. Обновите страницу.');
  const before=snapshot.orderOverrides[id]||{};
  if(!productionAssignmentAllowed({...work,...before},role))continue;
  if(revisions&&revisions[id]!== (before._revision||0))throw failure(409,'assignment_conflict','Подзаказ изменился. Обновите страницу и повторите назначение.');
  count++;
  if(role!=='cad'){
   if((before[roles[role].field]||'')!==name)changes[id]=orderAssignmentUpdate(snapshot,id,{role,employeeId:employee?.id||'',expectedRevision:before._revision||0}).next;
   continue;
  }
  if((before.cadOperator||'')!==name)changes[id]=assignmentChange(before,{...before,cadOperator:name},work);
 }
 if(revisions&&Object.keys(revisions).length!==count)throw failure(409,'assignment_conflict','Состав доступных услуг изменился. Обновите страницу.');
 if(!count)throw failure(409,'assignment_stage_unavailable','Сейчас ни в одном подзаказе нельзя назначить специалиста.');
 return {changes,count};
}

export function skipAssignmentStages(snapshot,id,input,at=new Date().toISOString()){
 const order=snapshot.orders.find(item=>item.id===id);
 if(!order)throw failure(404,'order_not_found','Заказ не найден');
 const role=input.role,definition=Object.hasOwn(roles,role)&&roles[role];
 if(!definition)throw failure(400,'invalid_role','Неизвестный этап');
 const group=Boolean(order.labWorkIds?.length);
 const revisions=input.revisions;
 if(!revisions||typeof revisions!=='object'||Array.isArray(revisions)||group&&role!=='cad')throw failure(400,'invalid_skip','Неверные данные для пропуска этапа');
 const changes={};
 const ids=group?order.labWorkIds:[id];
 for(const workId of ids){
  const work=group?snapshot.orders.find(item=>item.id===workId&&item.parentOrderId===id):order;
  const before=snapshot.orderOverrides[workId];
  if(!work||!before)throw failure(409,'skip_conflict','Состав заказа изменился. Откройте заказ повторно.');
  const current={...work,...before};
  if(group&&!productionAssignmentAllowed(current,role))continue;
  if(!Object.hasOwn(revisions,workId)||revisions[workId]!== (before._revision||0))throw failure(409,'skip_conflict','Заказ изменился. Проверьте текущий этап.');
  const reason=stageSkipReason({...current,sharedMilling:snapshot.orderOverrides[work.parentOrderId||id]?.sharedMilling},role);
  if(reason)throw failure(409,'skip_unavailable',reason);
  const fields={preprod:['preprodTechnician','preprod','preprodTechnicianStatus'],cad:['cadOperator','cadOperatorStatus'],frame:['frameTechnician','technician','frameTechnicianStatus'],category1:['category1Technician','category1TechnicianStatus'],painter:['painter','ceramicist','painterStatus','ceramicistStatus']}[role];
  const next={...before,...afterProductionStep(current,definition.flow,at),reworkKind:'',reworkNeedsAssignment:false,
   skippedProductionStages:{...before.skippedProductionStages,[definition.flow]:at},
   workerAcceptances:Object.fromEntries(Object.entries(before.workerAcceptances||{}).filter(([,item])=>item?.role!==role))};
  for(const field of fields)next[field]='';
  next.assignee=next.frameTechnician||next.painter||next.category1Technician||next.cadOperator||next.preprodTechnician||'';
  changes[workId]=next;
 }
 if(!Object.keys(changes).length||Object.keys(changes).length!==Object.keys(revisions).length)throw failure(409,'skip_conflict','Доступные этапы изменились. Проверьте заказ.');
 return changes;
}
