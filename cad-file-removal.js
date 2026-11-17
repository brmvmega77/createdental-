// Deleting a draft CAD withdraws its review, never an approved production decision.
export function cadFileRemovalReason(user,order,file,snapshot,employee,cadOperator=false){
 if(!order||file?.purpose!=='cad-review'||!/^.+\.html$/i.test(file.name||''))return 'Удалять здесь можно только CAD HTML';
 if(user?.role!=='technician'){
  const detail=snapshot.orderOverrides[order.id]||{};
  if(user?.role!=='worker'||!employee||!cadOperator||(detail.cadOperator||detail.assignee)!==employee.originalName)return 'Удалить файл может только назначенный CAD-оператор';
  const own=file.uploadedById?file.uploadedById===`worker:${employee.id}`:[employee.name,employee.originalName].filter(Boolean).includes(file.uploadedBy);
  if(!own)return 'Можно удалить только свой загруженный HTML-файл';
 }
 const scope=order.parentOrderId||order.id,related=snapshot.orders.filter(item=>(item.parentOrderId||item.id)===scope),references=related.map(item=>snapshot.orderOverrides[item.id]||{}).filter(detail=>detail.cadReview?.fileId===file.id);
 if(references.some(detail=>detail.cadReview.status==='approved'))return 'CAD уже одобрен врачом. Для замены обратитесь к главному технику';
 if(references.some(detail=>!['Моделирование','Согласование CAD'].includes(detail.stage)&&!(detail.stage==='Контроль качества'&&detail.qualityRequest?.kind==='cad')))return 'Текущий этап не позволяет удалить CAD. Обратитесь к главному технику';
 return '';
}
export function cadFileRemovalOverrides(order,file,snapshot,actor,at){
 const next=structuredClone(snapshot.orderOverrides),scope=order.parentOrderId||order.id;
 for(const item of snapshot.orders.filter(item=>(item.parentOrderId||item.id)===scope)){
  const detail=next[item.id]||{};
  if(detail.cadReview?.fileId!==file.id)continue;
  next[item.id]={...detail,stage:'Моделирование',cadOperatorStatus:'В работе',cadQualityApprovedAt:'',qualityRequest:null,qualityDecision:detail.qualityDecision?.kind==='cad'?null:detail.qualityDecision,cadRevision:Math.max(Number(detail.cadRevision)||0,Number(detail.cadReview.revision)||0),cadReview:null};
 }
 const detail=next[order.id]||{};
 next[order.id]={...detail,removedCadFiles:[...(detail.removedCadFiles||[]),{fileId:file.id,name:file.name,removedAt:at,removedBy:actor}]};
 return next;
}
