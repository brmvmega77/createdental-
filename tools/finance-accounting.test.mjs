import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {accountingOrders,buildAccountingReport} from '../finance-accounting.js';
import {applyOwnerChange} from '../owner-store.js';
import {parseFinanceStatement} from '../public/assets/finance-statement.js';
import {pathFor,routeFromPath} from '../routes.js';

test('finance sidebar sections have distinct routes and the old link opens expenses',()=>{
  const pages={
    finance:'expenses',
    'finance-payouts':'payouts',
    'finance-pnl':'pnl',
    'finance-cash-flow':'cash-flow',
    'finance-journal':'journal',
    'finance-settings':'settings'
  };
  for(const [page,slug] of Object.entries(pages)){
    const path='/technician/finance/'+slug;
    assert.equal(pathFor('technician',page),path);
    assert.deepEqual(routeFromPath(path),{role:'technician',page,orderId:null,locale:null});
  }
  assert.equal(routeFromPath('/technician/finance').page,'finance');
  assert.equal(routeFromPath('/worker/finance/pnl').page,'overview');
});

test('reports recognize delivered orders once and show the actual dates of related cash flows',()=>{
  const now=new Date('2026-11-20T10:00:00Z');
  let state={version:0,costs:{},expenses:[],payouts:[],targets:{},audit:[]};
  const orders=accountingOrders({
    orders:[{id:'CD-A',clinicId:'clinic',sum:'18 000 ₽',stage:'Принято доктором',createdAt:'2026-09-25'},
      {id:'CD-A_W1',parentOrderId:'CD-A',sum:'18 000 ₽',stage:'Принято доктором'},
      {id:'CD-B',clinicId:'clinic',sum:9000,stage:'В доставке',createdAt:'2026-10-19'},
      {id:'CD-C',clinicId:'clinic',sum:5000,stage:'Принято доктором',createdAt:'2026-10-19'},
      {id:'CD-D',clinicId:'clinic',sum:5000,stage:'Отменён'}],
    orderHistory:[{orderId:'CD-A',at:'2026-10-02T10:00:00Z',action:'stage_changed',to:'Принято доктором'}],
    salaryAccruals:[{orderId:'CD-A_W1',amount:4500}]
  });
  const apply=body=>{state=applyOwnerChange(state,{version:state.version,...body},'chief',orders,now).next;};
  const bank=randomUUID(),cash=randomUUID(),receiptId=randomUUID(),bill=randomUUID(),supply=randomUUID(),payout=randomUUID(),paidBill=randomUUID();
  apply({type:'cash-account',id:bank,name:'Расчётный счёт',openingDate:'2026-10-01',openingBalance:4000});
  apply({type:'cash-account',id:cash,name:'Касса',openingDate:'2026-10-01',openingBalance:0});
  apply({type:'order-accounting',orderId:'CD-A',deliveryLegs:2,openingPaid:null,labor:null,materials:2000,delivery:null,outsourcing:0,rework:0});
  apply({type:'expense',entryId:bill,date:'2026-10-05',category:'Аренда',amount:3000,note:'Аренда'});
  apply({type:'expense',entryId:supply,date:'2026-10-05',category:'Материалы',amount:7000,note:'Керамика'});
  apply({type:'payout',entryId:payout,date:'2026-11-03',workDate:'2026-10-02',amount:4500,employeeId:'tech',employeeName:'Техник',note:'Работа'});
  const receipt={type:'cash-movement',id:receiptId,date:'2026-11-03',kind:'receipt',amount:19000,accountId:bank,note:'Два заказа',
    allocations:[{orderId:'CD-A',amount:16000},{orderId:'CD-B',amount:2000}]};
  apply(receipt);
  const revision=state.version;
  apply({...receipt,version:revision-1});
  assert.equal(state.version,revision);
  const cashEvent=(kind,amount,extra)=>apply({type:'cash-movement',kind,id:randomUUID(),date:'2026-11-03',amount,accountId:bank,note:kind,...extra});
  cashEvent('expense',3000,{linkId:bill,id:paidBill});
  cashEvent('payout',4500,{linkId:payout,payrollSettlement:true});
  cashEvent('tax',1260);
  cashEvent('transfer',1000,{targetAccountId:cash});
  cashEvent('refund',500,{allocations:[{orderId:'CD-A',amount:500}]});

  const october=buildAccountingReport(state,orders,{from:'2026-10-01',to:'2026-10-31'});
  assert.deepEqual(october.pnl.orderIds,['CD-A']);
  assert.equal(october.pnl.revenue,18000);
  assert.equal(october.pnl.costs.labor,4500);
  assert.equal(october.pnl.costs.delivery,1600);
  assert.equal(october.pnl.materialsPurchased,7000);
  assert.equal(october.pnl.tax,1260);
  assert.equal(october.pnl.overhead,3000);
  assert.equal(october.pnl.profit,5640);
  assert.equal(october.pnl.missingHandoff,1);
  assert.equal(october.pnl.debt,18000);
  assert.equal(october.cash.net,0);
  assert.equal(october.orders.find(order=>order.id==='CD-A').margin,59.1);
  const november=buildAccountingReport(state,orders,{from:'2026-11-01',to:'2026-11-19'});
  assert.equal(november.pnl.revenue,0);
  assert.equal(november.pnl.debt,2500);
  assert.equal(november.cash.intake,19000);
  assert.equal(november.cash.outlay,9260);
  assert.equal(november.cash.unallocated,1000);
  assert.equal(november.cash.closing,13740);
  assert.deepEqual(november.cash.accounts.map(account=>account.closing),[12740,1000]);
  assert.equal(november.sources.find(row=>row.id===payout).remaining,0);
  const workers=[{orderId:'CD-A_W1',employeeId:'tech',employeeName:'Техник',at:'2026-10-02',amount:4500}];
  assert.deepEqual(buildAccountingReport(state,orders,{from:'2026-10-01',to:'2026-11-19'},workers).payroll,
    [{name:'Техник',accrued:4500,settled:4500,remaining:0}]);
  const bankMatch={accountId:bank,reference:'receipt-13',date:'2026-11-03',amount:19000};
  apply({type:'reconcile-cash',id:receiptId,bankMatch});
  assert.equal(state.movements[receiptId].bankMatches[0].reference,'receipt-13');
  assert.throws(()=>apply({...receipt,id:randomUUID(),bankMatch}),{status:409});
  assert.equal(buildAccountingReport(state,orders,{from:'2026-11-01',to:'2026-11-19'}).cash.intake,19000);
  assert.throws(()=>apply({type:'delete-expense',id:bill}),{status:409});
  assert.throws(()=>cashEvent('expense',1,{linkId:bill}),{status:409});
  apply({type:'void-cash',id:paidBill,reason:'Внесено дважды'});
  assert.equal(buildAccountingReport(state,orders,{from:'2026-11-01',to:'2026-11-19'}).cash.outlay,6260);
  assert.equal(state.audit.at(-1).previous.id,paidBill);
});

test('CSV reconciliation parses signed values and rejects repeated references or invalid dates',()=>{
  const header='\ufeffДата;Сумма;Назначение;Номер операции\r\n';
  const rows=parseFinanceStatement(header+'03.11.2026;"19 000,50";"Клиника; оплата";01\r\n2026-11-04;-250;Такси;02');
  assert.deepEqual(rows,[
    {date:'2026-11-03',amount:19000.5,note:'Клиника; оплата',reference:'01'},
    {date:'2026-11-04',amount:-250,note:'Такси',reference:'02'}
  ]);
  assert.throws(()=>parseFinanceStatement(header+'31.11.2026;12;Такси;01'),/строку 2/);
  assert.throws(()=>parseFinanceStatement(header+'2026-11-03;12;Такси;01\n2026-11-03;12;Такси;01'),/строку 3/);
});
