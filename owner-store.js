import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {COST_KEYS,moneyValue,dateKey} from './owner-metrics.js';
import {accountingTypes,applyAccountingChange,linkedCashAmount} from './finance-accounting.js';
import {deliveryRates,missingDeliveryExpenses} from './delivery-expenses.js';
const syncTrips=Symbol('syncTrips');
const initial=()=>({version:0,costs:{},expenses:[],payouts:[],targets:{},audit:[]});
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export const expenseCategories=['Материалы','Аренда','Административная зарплата','Связь и сервисы','Маркетинг','Обслуживание оборудования','Прочее'];
export const activeExpenseCategories=state=>Array.isArray(state?.expenseCategorySettings?.items)?[...state.expenseCategorySettings.items]:[...expenseCategories];
const validDate=(value,today)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&dateKey(value)===value&&value<=today;
const validAmount=amount=>typeof amount==='number'&&amount>0&&amount<=1e9&&Math.abs(amount*100-Math.round(amount*100))<1e-5;
function expenseIndex(state,{id,expectedUpdatedAt}){
  const index=state.expenses.findIndex(expense=>expense.id===id);
  if(index<0)throw fail('Расход не найден',404);
  const expense=state.expenses[index];
  if(expense.autoDelivery)throw fail('Автоматический расход на доставку нельзя изменить вручную.',409);
  if(expectedUpdatedAt!==undefined&&expectedUpdatedAt!==(expense.updatedAt||expense.createdAt)){
    throw fail('Этот расход уже изменился. Откройте актуальную запись в журнале.',409);
  }
  return index;
}
export function applyOwnerChange(state,body,actor,orderIds,now=new Date()){
  const at=now.toISOString();
  if(body?.type===syncTrips){
    const records=missingDeliveryExpenses(state,body.trips,at);
    if(!records.length)return {next:state,unchanged:true};
    const audit={at,actor:'system',type:'delivery-expenses',recordKey:'delivery',value:records.map(row=>row.id)};
    const next={...state,version:state.version+1,expenses:[...state.expenses,...records],audit:[...state.audit,audit].slice(-500)};
    return {next,records,audit};
  }
  const accounting=accountingTypes.includes(body?.type)?applyAccountingChange(state,body,orderIds,at):null;
  if(accounting?.unchanged)return {next:state,unchanged:true};
  if(body?.entryId&&['expense','payout'].includes(body.type)){
    const entries=body.type==='expense'?state.expenses:state.payouts||[];
    const existing=entries.find(entry=>entry.id===body.entryId);
    if(existing){
      const keys=body.type==='expense'?['date','amount','category','note']:['date','amount','workDate','note','employeeId'];
      const sameUnits=body.type!=='expense'||((existing.quantity??1)===(body.quantity??1)&&(existing.unitPrice??existing.amount)===(body.unitPrice??body.amount));
      if(sameUnits&&keys.every(key=>existing[key]===body[key]))return {next:state,unchanged:true};
      throw fail('Эта запись уже сохранена с другими данными. Обновите журнал.',409);
    }
  }
  if(!body||!Number.isSafeInteger(body.version)||body.version!==state.version)throw fail('Данные изменились. Обновите кабинет и повторите сохранение.',409);
  const next=structuredClone(state);let recordKey,record;
  if(accounting){
    ({recordKey,record}=accounting);
    accounting.apply(next);
  }else if(body.type==='delivery-rates'){
    const {lab,door}=body;
    if(![lab,door].every(value=>value===0||validAmount(value)))throw fail('Укажите ставки от 0 до 1 млрд рублей с точностью до копеек.');
    const previous=deliveryRates(state);
    if(previous.lab===lab&&previous.door===door)return {next:state,unchanged:true};
    recordKey='delivery-rates';
    record=[...(state.deliveryRateHistory||[]),{at,lab:moneyValue(lab),door:moneyValue(door)}];
    next.deliveryRateHistory=record;
  }else if(body.type==='add-expense-category'||body.type==='delete-expense-category'){
    const name=typeof body.name==='string'?body.name.normalize('NFC').trim().replace(/\s+/g,' '):'';
    if(!name||name.length>60||/[\u0000-\u001f\u007f]/.test(name))throw fail('Укажите название категории от 1 до 60 символов');
    const categories=activeExpenseCategories(state);
    const existing=categories.find(item=>item.toLocaleLowerCase('ru-RU')===name.toLocaleLowerCase('ru-RU'));
    if(body.type==='add-expense-category'){
      if(existing)throw fail('Такая категория уже есть');
      if(categories.length>=50)throw fail('Можно добавить до 50 категорий');
      categories.push(name);
    }else{
      if(!existing)throw fail('Категория уже удалена. Обновите список.',409);
      categories.splice(categories.indexOf(existing),1);
    }
    recordKey='expense-categories';record={items:categories};next.expenseCategorySettings=record;
  }else if(body.type==='cost'){
    if(typeof body.orderId!=='string'||!orderIds.has(body.orderId))throw fail('Заказ не найден',404);
    const values={};
    for(const key of COST_KEYS){const val=body.values?.[key];if(typeof val!=='number'||!Number.isFinite(val)||val<0||val>1e9||Math.abs(val*100-Math.round(val*100))>1e-5)throw fail('Укажите все прямые затраты, от 0 до 1 млрд рублей, с точностью до копеек');values[key]=moneyValue(val);}
    recordKey='cost:'+body.orderId;record={...values,confirmed:true,updatedAt:at};next.costs[body.orderId]=record;
  }else if(body.type==='expense'||body.type==='edit-expense'){
    if(!validDate(body.date,dateKey(at)))throw fail('Укажите дату расхода не позднее сегодняшней');
    const amount=body.amount;
    if(!validAmount(amount))throw fail('Укажите сумму расхода от 0,01 до 1 млрд рублей');
    const keepsHistoricalCategory=body.type==='edit-expense'&&state.expenses[expenseIndex(state,body)].category===body.category;
    if((!activeExpenseCategories(state).includes(body.category)&&!keepsHistoricalCategory)||typeof body.note!=='string'||body.note.length>300)throw fail('Проверьте категорию и комментарий');
    const quantity=body.quantity??1,unitPrice=body.unitPrice??amount;
    if(!Number.isSafeInteger(quantity)||quantity<1||!validAmount(unitPrice)||Math.round(unitPrice*100)*quantity!==Math.round(amount*100))throw fail('Проверьте количество, цену и итог расхода');
    const values={date:body.date,amount:moneyValue(amount),category:body.category,note:body.note.trim()};
    if(quantity>1)Object.assign(values,{quantity,unitPrice});
    if(body.type==='edit-expense'){
      const index=expenseIndex(next,body);
      if(Math.round(amount*100)<linkedCashAmount(state,'expense',body.id))throw fail('Расход меньше привязанной оплаты. Сначала отмените денежную операцию.',409);
      record={...next.expenses[index],...values,updatedAt:at};
      if(quantity===1){delete record.quantity;delete record.unitPrice;}
      next.expenses[index]=record;
    }else{
      record={id:body.entryId||randomUUID(),...values,createdAt:at};
      if(actor?.creator)record.createdBy=actor.creator;
      next.expenses.push(record);
    }
    recordKey='expense:'+record.id;
  }else if(body.type==='payout'||body.type==='edit-payout'){
    const today=dateKey(at);
    if(!validDate(body.date,today))throw fail('Укажите дату выплаты не позднее сегодняшней');
    if(!validDate(body.workDate,body.date))throw fail('Дата работы должна быть не позднее даты выплаты');
    if(!validAmount(body.amount))throw fail('Укажите сумму выплаты от 0,01 до 1 млрд рублей');
    if(!body.employeeId||!body.employeeName||typeof body.note!=='string'||!body.note.trim()||body.note.length>300)throw fail('Выберите сотрудника и укажите основание выплаты');
    const values={date:body.date,workDate:body.workDate,amount:moneyValue(body.amount),employeeId:body.employeeId,employeeName:body.employeeName,note:body.note.trim()};
    if(body.type==='edit-payout'){
      const index=(next.payouts||[]).findIndex(entry=>entry.id===body.id);
      if(index<0)throw fail('Выплата не найдена',404);
      const old=next.payouts[index];
      if(body.expectedUpdatedAt!==(old.updatedAt||old.createdAt))throw fail('Выплата уже изменилась. Откройте запись заново.',409);
      const paid=linkedCashAmount(state,'payout',body.id);
      if(paid&&(Math.round(body.amount*100)<paid||body.employeeId!==old.employeeId))throw fail('Проверьте привязанную оплату: сотрудник должен совпадать, а сумма выплаты должна покрывать оплату.',409);
      record={...old,...values,updatedAt:at};
      next.payouts[index]=record;
    }else{
      record={id:body.entryId,...values,createdAt:at};
      (next.payouts??=[]).push(record);
    }
    recordKey='payout:'+record.id;
  }else if(body.type==='targets'){
    record={};for(const key of ['monthlyOrders','onTime','margin']){const v=body.values?.[key];if(v===null){record[key]=null;continue;}if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>(key==='monthlyOrders'?1e6:100)||(key==='monthlyOrders'&&!Number.isInteger(v)))throw fail('Проверьте значения целей');record[key]=v;}
    recordKey='targets';next.targets=record;
  }else if(body.type==='delete-payout'){
    const index=(next.payouts||[]).findIndex(entry=>entry.id===body.id);
    if(index<0)throw fail('Выплата не найдена',404);
    if(body.expectedUpdatedAt!==(next.payouts[index].updatedAt||next.payouts[index].createdAt))throw fail('Обновите журнал выплат',409);
    if(linkedCashAmount(state,'payout',body.id))throw fail('К выплате привязана денежная операция. Сначала отмените её.',409);
    next.payouts.splice(index,1);
    recordKey='payout:'+body.id;record=null;
  }else if(body.type==='delete-expense'){
    if(typeof body.id!=='string')throw fail('Расход не найден',404);
    if(linkedCashAmount(state,'expense',body.id))throw fail('К расходу привязана оплата. Сначала отмените денежную операцию.',409);
    next.expenses.splice(expenseIndex(next,body),1);recordKey='expense:'+body.id;record=null;
  }else throw fail('Неизвестная операция');
  next.version++;
  const previous=recordKey==='delivery-rates'?deliveryRates(state):['delete-payout','edit-payout'].includes(body.type)?state.payouts.find(entry=>entry.id===body.id):accounting?accounting.previous:recordKey.startsWith('cost:')?state.costs[body.orderId]||null:recordKey.startsWith('expense:')?state.expenses.find(e=>'expense:'+e.id===recordKey)||null:recordKey==='expense-categories'?{items:activeExpenseCategories(state)}:recordKey==='targets'?state.targets:null;
  const audit={at,actor:actor?.id??actor,type:body.type,recordKey,previous,value:recordKey==='delivery-rates'?record.at(-1):record};next.audit=[...state.audit,audit].slice(-500);
  return {next,recordKey,record,audit};
}
export function createOwnerStore({pool=null,file}){
  let initPromise,queue=Promise.resolve();
  async function init(){if(!pool)return;if(!initPromise)initPromise=pool.query(`CREATE TABLE IF NOT EXISTS owner_finance_meta (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0);
    INSERT INTO owner_finance_meta(id,revision) VALUES(1,0) ON CONFLICT DO NOTHING;
    CREATE TABLE IF NOT EXISTS owner_finance_records(record_key TEXT PRIMARY KEY, data JSONB NOT NULL);
    CREATE TABLE IF NOT EXISTS owner_finance_audit(id BIGSERIAL PRIMARY KEY, data JSONB NOT NULL);`).catch(e=>{initPromise=null;throw e});await initPromise;}
  async function dbRead(client){
    const result=initial(),meta=await client.query('SELECT revision FROM owner_finance_meta WHERE id=1');result.version=meta.rows[0].revision;
    const rows=await client.query('SELECT record_key,data FROM owner_finance_records');
    for(const {record_key:k,data} of rows.rows){if(k.startsWith('cost:'))result.costs[k.slice(5)]=data;else if(k.startsWith('expense:'))result.expenses.push(data);else if(k.startsWith('payout:'))result.payouts.push(data);else if(k==='delivery-rates')result.deliveryRateHistory=data;else if(k==='targets')result.targets=data;else if(k==='expense-categories')result.expenseCategorySettings=data;}
    const collections={'cash-account':'accounts','cash-movement':'movements','order-accounting':'orderAccounting','expense-accounting':'expenseAccounting'};
    for(const {record_key:key,data} of rows.rows){
      if(key==='accounting-model'){result.accountingModel=data;continue;}
      const prefix=key.slice(0,key.indexOf(':')),collection=collections[prefix];
      if(collection)(result[collection]??={})[key.slice(prefix.length+1)]=data;
    }
    result.audit=(await client.query('SELECT data FROM owner_finance_audit ORDER BY id DESC LIMIT 500')).rows.map(r=>r.data).reverse();return result;
  }
  async function localRead(){try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return initial();throw e;}}
  return {
    syncDeliveries(trips){return this.change({type:syncTrips,trips},'system');},
    async read(){await init();if(!pool){await queue;return localRead();}const client=await pool.connect();try{await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const state=await dbRead(client);await client.query('COMMIT');return state;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}},
    async change(body,actor,orderIds){await init();
      if(pool){
        const client=await pool.connect();
        try{
          await client.query('BEGIN');
          await client.query('SELECT revision FROM owner_finance_meta WHERE id=1 FOR UPDATE');
          const result=applyOwnerChange(await dbRead(client),body,actor,orderIds);
          if(!result.unchanged){
            if(result.records)await client.query(
              "INSERT INTO owner_finance_records(record_key,data) SELECT 'expense:'||(item->>'id'),item FROM jsonb_array_elements($1::jsonb) item",
              [JSON.stringify(result.records)]);
            else if(result.record===null)await client.query('DELETE FROM owner_finance_records WHERE record_key=$1',[result.recordKey]);
            else await client.query('INSERT INTO owner_finance_records(record_key,data) VALUES($1,$2::jsonb) ON CONFLICT(record_key) DO UPDATE SET data=EXCLUDED.data',[result.recordKey,JSON.stringify(result.record)]);
            await client.query('UPDATE owner_finance_meta SET revision=$1 WHERE id=1',[result.next.version]);
            await client.query('INSERT INTO owner_finance_audit(data) VALUES($1::jsonb)',[JSON.stringify(result.audit)]);
          }
          await client.query('COMMIT');
          return result.next.version;
        }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
      }
      const work=queue.catch(()=>{}).then(async()=>{
        const result=applyOwnerChange(await localRead(),body,actor,orderIds);
        if(result.unchanged)return result.next.version;
        await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
        const tmp=file+'.'+randomUUID()+'.tmp';
        await fs.writeFile(tmp,JSON.stringify(result.next),{mode:0o600});
        await fs.rename(tmp,file);
        return result.next.version;
      });
      queue=work.catch(()=>{});
      return work;
    }
  };
}
