// Compare minimal, per-employee observations. No historical notification blast on first run.
export function employeeTelegramChanges(previous,next){
  const groups=new Map();
  const add=(order,text)=>{
    const id=order.parentId||order.id;
    if(!groups.has(id))groups.set(id,{orderId:order.id,parentId:id,patient:order.patient,changes:[],salaryMonths:[]});
    const group=groups.get(id);
    if(!group.changes.includes(text))group.changes.push(text);
    return group;
  };
  if(!previous)return [];
  for(const [id,order] of Object.entries(next.orders||{})){
    const before=previous.orders?.[id];
    if(order.ready&&(!before||!before.ready))add(order,'Назначена работа: '+order.work);
    if(!before)continue;
    if(order.millingAt&&order.millingAt!==before.millingAt)add(order,'Фрезеровка завершена: '+order.work);
    if(order.ready&&before.date!==order.date)add(order,'Новый срок: '+(order.date||'не задан')+' · '+order.work);
    const reviewed=order.qualityAt&&order.qualityAt!==before.qualityAt;
    const doctorReviewed=order.cadReviewedAt&&order.cadReviewedAt!==before.cadReviewedAt;
    if((reviewed&&order.qualityResult==='rejected')||(doctorReviewed&&order.cadStatus==='returned')){
      add(order,'Вернули на доработку: '+order.work+'\nПричина: '+(order.reason||'Откройте карточку заказа'));
    }else if((reviewed&&order.qualityResult==='approved')||(doctorReviewed&&order.cadStatus==='approved')){
      add(order,'Работа принята: '+order.work);
    }else if(order.ready&&order.reason&&order.reason!==before.reason){
      add(order,'Доработка: '+order.work+'\nПричина: '+order.reason);
    }
  }
  for(const [id,item] of Object.entries(next.accruals||{})){
    if(previous.accruals?.[id])continue;
    const order=next.orders?.[item.orderId]||previous.orders?.[item.orderId]||{id:item.orderId,parentId:item.orderId,patient:''};
    const amount=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(item.amount)+' ₽';
    if(item.bonusNote){
      groups.set(id,{changes:['Доначислено '+amount+' · '+item.bonusNote],salaryMonths:[item.month]});
      continue;
    }
    const group=add(order,'Начислено: '+amount+' · '+(order.work||item.orderId));
    if(!group.salaryMonths.includes(item.month))group.salaryMonths.push(item.month);
  }
  return [...groups.values()];
}
