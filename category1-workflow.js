export const isCategory1Employee=employee=>/техник\s+(?:первой|i|1)\s+категории/i.test(String(employee?.specialty||''));
export function category1WorkerStatus(order={}){
 const status=order.category1TechnicianStatus||'';
 if(order.stage==='Контроль качества'&&order.qualityRequest?.kind==='category1')return 'ОТК';
 if(['Работа сдана','Передал дальше'].includes(status))return 'Передал дальше';
 if(order.stage==='Техник первой категории'||order.stage==='На доработке'&&order.reworkKind==='category1')return ['Принял работу','Принял в работу','В работе'].includes(status)?'В работе':'Ожидает принятия';
 if(order.category1QualityApprovedAt)return 'Передал дальше';
 return '';
}
export function category1OrderVisible(order,employee){
 if(!employee?.originalName||order.category1Technician!==employee.originalName)return false;
 return Boolean(category1WorkerStatus(order));
}
export function category1WorkerChange(order,employee,action,at){
 if(!isCategory1Employee(employee)||!category1OrderVisible(order,employee))return null;
 const status=category1WorkerStatus(order),active=order.stage==='Техник первой категории'||order.stage==='На доработке'&&order.reworkKind==='category1'&&!order.reworkNeedsAssignment;
 if(!active)return null;
 if(action==='accept'&&status==='Ожидает принятия')return {stage:'Техник первой категории',category1TechnicianStatus:'В работе',technicianStatus:'В работе',workerAcceptances:{...(order.workerAcceptances||{}),[employee.id]:{at,name:employee.name,role:'category1'}}};
 if(action==='advance'&&status==='В работе')return {stage:'Контроль качества',category1TechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest:{kind:'category1',employeeId:employee.id,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:at,next:'Следующий этап производства'}};
 return null;
}
