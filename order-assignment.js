import {productionAssignmentAllowed} from './production-routes.js';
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
 const employee=input.employeeId?snapshot.employees.find(item=>item.id===input.employeeId&&item.status==='active'&&!item.deleted):null;
 if(input.employeeId&&(!employee||employeeFlowRole(employee)!==definition.flow))throw failure(409,'employee_unavailable','Сотрудник недоступен или имеет другую специализацию.');
 const name=employee?.originalName||employee?.name||'',frame=before.frameTechnician||before.technician||'',painter=before.painter||before.ceramicist||'',cad=before.cadOperator||'';
 const change=input.role==='preprod'?{preprodTechnician:name,assignee:name||cad}:
  input.role==='cad'?{cadOperator:name,assignee:frame||painter||name}:
  input.role==='frame'?{frameTechnician:name,technician:name,assignee:name||painter||cad,...(name!==frame?{qualityRequest:null}:{})}:
  input.role==='category1'?{category1Technician:name,assignee:name||painter||frame||cad}:
  {painter:name,ceramicist:name,assignee:frame||name||cad};
 return {order,before,next:assignmentChange(before,{...before,...change},order)};
}
