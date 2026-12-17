import {deliveryRates} from './delivery-expenses.js';
import path from 'node:path';
import {loginOwner,issueSession,sessionFor,revokeSession,updateOwnerPassword,chiefMessageRecipients} from './auth-data.js';
import {portalSnapshot,portalSnapshotForDatabase,portalDatabasePool,portalEmployee,portalSalaryAccruals,addManualAccrual} from './portal-data.js';
import {buildOwnerReport,reportingPeriod,dateKey} from './owner-metrics.js';
import {createOwnerStore,activeExpenseCategories} from './owner-store.js';
import {accountingOrders,accountingTypes,buildAccountingReport} from './finance-accounting.js';
const store=createOwnerStore({pool:portalDatabasePool(),file:process.env.OWNER_FINANCE_FILE||path.join(process.env.DATA_DIR||path.join(process.cwd(),'.data'),'owner-finance.json')});
export const financeLedger=store;
const attempts=new Map();
async function bodyOf(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>16000)throw Object.assign(new Error('Слишком большой запрос'),{status:413});}try{return JSON.parse(s||'{}');}catch{throw Object.assign(new Error('Неверный формат данных'),{status:400});}}
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
const webActor=(user,name)=>({id:user.subjectId,creator:{source:'web',name}});
export async function handleOwner(req,res,url){
 try{
  if(url.pathname==='/api/owner/login'&&req.method==='POST'){
    const now=Date.now(),key=req.socket.remoteAddress||'unknown';
    for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);
    const entry=attempts.get(key)||{count:0,until:now+15*60000};
    if(entry.count>=10)return send(res,429,{error:'Слишком много попыток. Повторите через 15 минут.'});
    const body=await bodyOf(req);entry.count++;attempts.set(key,entry);
    if(typeof body.email!=='string'||typeof body.password!=='string'||body.password.length>200)return send(res,401,{error:'Проверьте email и пароль владельца'});
    const account=loginOwner(body.email,body.password);
    if(!account||account.role!=='owner')return send(res,401,{error:'Проверьте email и пароль владельца'});
    attempts.delete(key);return send(res,200,{token:issueSession('owner',account.subjectId,'Владелец'),user:{role:'owner',email:account.email},mustChangePassword:Boolean(account.mustChangePassword)});
  }
  const user=sessionFor(req.headers['x-portal-token']);
  if(!user)return send(res,401,{error:'Войдите в кабинет владельца'});
  if(user.role!=='owner')return send(res,403,{error:'Доступ только для владельца лаборатории'});
  if(url.pathname==='/api/owner/logout'&&req.method==='POST'){revokeSession(req.headers['x-portal-token']);return send(res,200,{ok:true});}
  if(url.pathname==='/api/owner/password'&&req.method==='POST'){const body=await bodyOf(req);await updateOwnerPassword(user.subjectId,body.currentPassword,body.password);const token=issueSession('owner',user.subjectId,'Владелец');return send(res,200,{ok:true,token});}
  if(url.pathname==='/api/owner/report'&&req.method==='GET'){
    let period;try{period=reportingPeriod(url.searchParams.get('from'),url.searchParams.get('to'));}catch(e){return send(res,400,{error:e.message});}
    const [snapshot,ledger]=await Promise.all([portalSnapshotForDatabase('technician','chief'),store.read()]);
    return send(res,200,buildOwnerReport({...snapshot,orders:snapshot.orders.filter(order=>!order.parentOrderId)},
      {...ledger,audit:(ledger.audit||[]).filter(entry=>!accountingTypes.includes(entry.type))},period));
  }
  if(url.pathname==='/api/owner/finance'&&req.method==='POST'){
    const body=await bodyOf(req),snapshot=await portalSnapshotForDatabase('technician','chief','compact');
    if(!['cost','expense','targets','delete-expense'].includes(body?.type)||body.entryId!==undefined)return send(res,400,{error:'Неизвестная операция'});
    const version=await store.change(body,webActor(user,user.displayName||'Владелец'),new Set(snapshot.orders.filter(order=>!order.parentOrderId).map(o=>o.id)));return send(res,200,{ok:true,version});
  }
  return send(res,404,{error:'Раздел не найден'});
 }catch(error){if(!error.status)console.error('Owner cabinet request failed:',error.message);return send(res,error.status||500,{error:error.status?error.message:'Не удалось загрузить или сохранить данные. Повторите попытку.'});}
}

export async function handleChiefAccounting(req,res,url,user){
  if(!user)return send(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return send(res,403,{error:'Раздел доступен главному технику'});
  if(!['GET','POST'].includes(req.method))return send(res,405,{error:'Метод не поддерживается'});
  try{
    const readOrders=async (view,accruals=[])=>accountingOrders({
      ...await portalSnapshotForDatabase('technician',user.subjectId,view),
      salaryAccruals:accruals
    });
    if(req.method==='GET'){
      const today=dateKey(new Date().toISOString());
      let period;
      try{period=reportingPeriod(url.searchParams.get('from')||today.slice(0,7)+'-01',url.searchParams.get('to'),new Date());}
      catch(error){return send(res,400,{error:error.message});}
      const accruals=portalSalaryAccruals();
      const [ledger,orders]=await Promise.all([store.read(),readOrders('',accruals)]);
      return send(res,200,buildAccountingReport(ledger,orders,period,accruals));
    }
    const body=await bodyOf(req);
    if(!accountingTypes.includes(body?.type))return send(res,400,{error:'Неизвестная операция'});
    const needsOrders=['order-accounting','allocate-cash'].includes(body.type)||(body.type==='cash-movement'&&['receipt','refund'].includes(body.kind));
    const version=await store.change(body,user.subjectId,needsOrders?await readOrders('compact'):new Map());
    return send(res,200,{ok:true,version});
  }catch(error){
    if(!error.status)console.error('Chief accounting request failed:',error.message);
    return send(res,error.status||500,{error:error.status?error.message:'Не удалось обновить финансовые данные. Повторите попытку.'});
  }
}

export async function handleChiefFinance(req,res,user){
  if(!user)return send(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return send(res,403,{error:'Раздел доступен главному технику'});
  try{
    if(req.method==='GET'){
      const ledger=await store.read();
      const accruals=portalSalaryAccruals();
      const employees=portalSnapshot().employees.filter(employee=>!employee.deleted)
        .map(({id,name,status})=>({id,name,status}));
      return send(res,200,{
        version:ledger.version,today:dateKey(new Date().toISOString()),
        bonuses:accruals.filter(item=>item.role==='bonus'),
        autoAccruals:accruals.filter(item=>item.role!=='bonus').map(item=>({
          date:dateKey(item.at),createdAt:item.at,employeeId:item.employeeId,employeeName:item.employeeName,amount:item.amount,
          orderId:item.payrollOrderId||item.orderId,services:[...new Set((item.lines||[]).map(line=>line.service||line.work).filter(Boolean))].join(', ')
        })),
        deliveryRates:deliveryRates(ledger),expenses:ledger.expenses,payouts:ledger.payouts||[],employees,categories:activeExpenseCategories(ledger)
      });
    }
    if(req.method!=='POST')return send(res,405,{error:'Метод не поддерживается'});
    const body=await bodyOf(req);
    if(body?.type==='delivery-rates'){
      const version=await store.change({type:body.type,lab:body.lab,door:body.door,version:body.version},user.subjectId,new Set());
      return send(res,200,{ok:true,version});
    }
    if(['add-expense-category','delete-expense-category'].includes(body?.type)){
      const version=await store.change({type:body.type,name:body.name,version:body.version},user.subjectId,new Set());
      return send(res,200,{ok:true,version});
    }
    const modifies=['edit-expense','delete-expense','delete-payout','edit-payout'].includes(body?.type);
    const id=modifies?body.id:body?.entryId;
    if(!['expense','payout','bonus','edit-expense','delete-expense','delete-payout','edit-payout'].includes(body?.type)||typeof id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)){
      return send(res,400,{error:'Обновите страницу и повторите сохранение'});
    }
    const entry={type:body.type,version:body.version};
    if(modifies){
      if(typeof body.expectedUpdatedAt!=='string'||body.expectedUpdatedAt.length>40)return send(res,400,{error:'Обновите журнал расходов'});
      Object.assign(entry,{id,expectedUpdatedAt:body.expectedUpdatedAt});
    }else entry.entryId=id;
    if(body.type==='delete-expense'||body.type==='delete-payout'){
      const version=await store.change(entry,user.subjectId,new Set());
      return send(res,200,{ok:true,version});
    }
    const note=typeof body.note==='string'?body.note.trim():'';
    if((!note&&!modifies)||note.length>300)return send(res,400,{error:'Укажите назначение записи (до 300 символов)'});
    if(body.type==='bonus'){
      const {date,amount,employeeId}=body;
      if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||dateKey(date)!==date||date>dateKey(new Date().toISOString()))
        return send(res,400,{error:'Выберите дату начисления не позднее сегодняшней.'});
      if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0.01||amount>1e9||Math.round(amount*100)/100!==amount)
        return send(res,400,{error:'Введите положительную сумму до 1 млрд ₽ с точностью до копеек.'});
      await addManualAccrual({entryId:id,employeeId,date,amount,note},user.subjectId);
      return send(res,200,{ok:true});
    }
    Object.assign(entry,{date:body.date,amount:body.amount,note});
    if(body.type!=='payout'&&body.type!=='edit-payout')Object.assign(entry,{category:body.category,quantity:body.quantity,unitPrice:body.unitPrice});
    else{
      const employee=typeof body.employeeId==='string'?portalEmployee(body.employeeId):null;
      if(!employee||employee.deleted)return send(res,400,{error:'Выберите сотрудника из списка'});
      Object.assign(entry,{employeeId:employee.id,employeeName:employee.name,workDate:body.workDate});
    }
    const name=chiefMessageRecipients().find(chief=>chief.id===user.subjectId)?.name||user.displayName||'Главный техник';
    const version=await store.change(entry,webActor(user,name),new Set());
    return send(res,200,{ok:true,version});
  }catch(error){
    if(!error.status)console.error('Chief finance request failed:',error.message);
    return send(res,error.status||500,{error:error.status?error.message:'Не удалось загрузить или сохранить данные. Повторите попытку.'});
  }
}
