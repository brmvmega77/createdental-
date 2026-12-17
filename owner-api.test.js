import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash,randomBytes,randomUUID,scryptSync} from 'node:crypto';
const sessionKey=t=>'sha256:'+createHash('sha256').update(t).digest('hex');
export async function ownerFixture(){
 const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'create-dental-owner-')),data=path.join(temporary,'.data'),root=process.cwd();await fs.mkdir(data);
 const today=new Date().toISOString().slice(0,10),created=today+'T10:00:00Z';
 const portal={orders:[{id:'CD-OWNER-A',clinicId:'clinic-1',clinic:'Клиника Альфа',patient:'PRIVATE_PATIENT',sum:'15 000 ₽',date:today,createdAt:created,variants:[{work:'Реставрации',workOption:'Керамическая коронка'}]},{id:'CD-OWNER-B',clinicId:'clinic-1',clinic:'Клиника Альфа',patient:'PRIVATE_PATIENT_B',sum:'8 000 ₽',date:today,createdAt:created}],orderOverrides:{'CD-OWNER-A':{stage:'Моделирование',cadOperator:'Техник'},'CD-OWNER-B':{stage:'В доставке',paidAmount:2000,paymentDueDate:today}},clients:[{id:'clinic-1',name:'Клиника Альфа',originalName:'Клиника Альфа',approved:true}],employees:[{id:'worker-1',name:'Техник',originalName:'Техник',specialty:'CAD',status:'active',wipLimit:1}],orderHistory:[],tasks:[]};
 await fs.writeFile(path.join(data,'portal.json'),JSON.stringify(portal));
 const password='Fixture-'+randomBytes(15).toString('hex'),salt=randomBytes(16).toString('hex');await fs.writeFile(path.join(data,'accounts.json'),JSON.stringify([{id:'owner-1',email:'owner@example.test',role:'owner',subjectId:'owner-1',passwordHash:salt+':'+scryptSync(password,salt,64).toString('hex')},{id:'chief-1',email:'owner@example.test',role:'technician',subjectId:'chief',displayName:'Артём Техник',passwordHash:salt+':'+scryptSync(password+'chief',salt,64).toString('hex')}]),{mode:0o600});
 await fs.writeFile(path.join(data,'sessions.json'),JSON.stringify(['owner','chief','clinic','worker'].map(role=>[sessionKey(role+'-token'),{role:role==='chief'?'technician':role,subjectId:role==='chief'?'chief':role==='clinic'?'clinic-1':role==='worker'?'worker-1':'owner-1',expires:Date.now()+3600000}])));
 for(const name of await fs.readdir(root)){if(/\.(js|html|css)$/.test(name))await fs.symlink(path.join(root,name),path.join(temporary,name));}await fs.symlink(path.join(root,'public'),path.join(temporary,'public'));
 const port=45000+Math.floor(Math.random()*1000),child=spawn(process.execPath,[path.join(root,'server.js')],{cwd:temporary,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATABASE_URL:'',DATABASE_URL:'',HTTPS_REDIRECT:'0'},stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{let errors='';const timer=setTimeout(()=>reject(new Error('Owner test startup timeout: '+errors)),10000);child.stderr.on('data',c=>errors+=c);child.once('exit',code=>{clearTimeout(timer);reject(new Error('Owner test server exited '+code+': '+errors));});child.stdout.on('data',chunk=>{if(String(chunk).includes('Create Dental:')){clearTimeout(timer);resolve();}});});
 return {base:`http://127.0.0.1:${port}`,password,today,temporary,async close(){child.kill('SIGTERM');await new Promise(resolve=>child.once('exit',resolve));await fs.rm(temporary,{recursive:true,force:true});}};
}
test('chief accounting stores cash movements and leaves the owner report separate',async()=>{
 const fixture=await ownerFixture();
 try{
   const route='/api/chief-finance/accounting';
   const request=async(token,body,path=route)=>{
     const response=await fetch(fixture.base+path,{method:body?'POST':'GET',
       headers:{'X-Portal-Token':token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
     return {status:response.status,data:await response.json()};
   };
   const first=(await request('chief-token')).data;
   const account={type:'cash-account',id:randomUUID(),version:first.version,name:'Касса',openingDate:fixture.today,openingBalance:250};
   for(const [token,status] of [['',401],['owner-token',403],['worker-token',403],['clinic-token',403]]){
     assert.equal((await request(token)).status,status);
     assert.equal((await request(token,account)).status,status);
   }
   const accountSaved=await request('chief-token',account);
   assert.equal(accountSaved.status,200);
   const cash={type:'cash-movement',id:randomUUID(),version:accountSaved.data.version,kind:'receipt',date:fixture.today,
     amount:1000,accountId:account.id,note:'Частичная оплата',allocations:[{orderId:'CD-OWNER-A',amount:500},{orderId:'CD-OWNER-B',amount:500}]};
   assert.equal((await request('chief-token',cash)).status,200);
   assert.equal((await request('chief-token',cash)).status,200);
   const report=(await request('chief-token')).data;
   assert.equal(report.cash.closing,1250);
   assert.equal(report.cash.intake,1000);
   assert.equal(report.orders.find(row=>row.id==='CD-OWNER-A').paid,500);
   assert.equal(report.pnl.revenue,0);
   assert.equal((await request('chief-token',{...cash,id:randomUUID(),amount:1,version:report.version})).status,400);
   assert.deepEqual((await request('owner-token',undefined,'/api/owner/report')).data.audit,[]);
 }finally{await fixture.close();}
});
test('owner financial access is isolated; writes conflict safely; password change revokes sessions',async()=>{
 const fixture=await ownerFixture();
 try{
 const request=async(route,token,body)=>{const response=await fetch(fixture.base+route,{method:body?'POST':'GET',headers:{'X-Portal-Token':token||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()};};
 for(const [token,status] of [['',401],['chief-token',403],['clinic-token',403],['worker-token',403]])assert.equal((await request('/api/owner/report',token)).status,status);
 assert.equal((await request('/api/portal','owner-token')).status,403);
 const first=await request('/api/owner/report','owner-token');assert.equal(first.status,200);assert.equal(first.data.summary.orders,2);assert.equal(first.data.summary.knownOutstanding,6000);assert.equal(JSON.stringify(first.data).includes('PRIVATE_PATIENT'),false);
 const change={type:'cost',version:0,orderId:'CD-OWNER-A',values:{materials:1000,labor:2000,outsourcing:0,delivery:0,rework:0}};
 assert.equal((await request('/api/owner/finance','chief-token',change)).status,403);
 assert.equal((await request('/api/owner/finance','owner-token',change)).status,200);
 assert.equal((await request('/api/owner/finance','owner-token',change)).status,409);
 const current=await request('/api/owner/report','owner-token');assert.equal(current.data.summary.contribution,12000);
 assert.equal((await request('/api/owner/login','',{email:'owner@example.test',password:'wrong'})).status,401);
 const login=await request('/api/owner/login','',{email:'owner@example.test',password:fixture.password});assert.equal(login.status,200);
 assert.equal((await request('/api/auth/login','',{email:'owner@example.test',password:fixture.password})).status,401);
 assert.equal((await request('/api/auth/login','',{email:'owner@example.test',password:fixture.password+'chief'})).status,200);
 assert.equal((await request('/api/owner/login','',{email:'owner@example.test',password:fixture.password+'chief'})).status,401);
 const updated=await request('/api/owner/password',login.data.token,{currentPassword:fixture.password,password:fixture.password+'new'});assert.equal(updated.status,200);
 assert.equal((await request('/api/owner/report','owner-token')).status,401);assert.equal((await request('/api/owner/report',updated.data.token)).status,200);
 const page=await fetch(fixture.base+'/owner/economics');assert.equal(page.status,200);assert.match(await page.text(),/owner.js/);
 assert.equal((await fetch(fixture.base+'/owner-api.js')).status,404);
 }finally{await fixture.close();}
});

test('chief finance records an expense and an actual payout once, with separate dates and restricted access',async()=>{
 const fixture=await ownerFixture();
 try{
   const request=async(route,token,body)=>{
     const response=await fetch(fixture.base+route,{
       method:body?'POST':'GET',
       headers:{'X-Portal-Token':token,'Content-Type':'application/json'},
       body:body?JSON.stringify(body):undefined
     });
     return {status:response.status,data:await response.json()};
   };
   const route='/api/chief-finance';
   const first=await request(route,'chief-token');
   for(const [token,status] of [['',401],['clinic-token',403],['worker-token',403],['owner-token',403]]){
     assert.equal((await request(route+'/telegram',token)).status,status);
     assert.equal((await request(route+'/telegram',token,{action:'start'})).status,status);
   }
   assert.equal((await request(route+'/telegram','chief-token')).data.connected,false);
   assert.equal(first.status,200);
   assert.deepEqual(first.data.expenses,[]);
   assert.ok(first.data.categories.includes('Материалы'));
   const expense={type:'expense',entryId:randomUUID(),version:first.data.version,date:fixture.today,amount:1750.45,category:'Материалы',note:'Покупка красок',
     createdBy:{source:'telegram',name:'Подмена',telegramId:'74'}};
   for(const [token,status] of [['',401],['clinic-token',403],['worker-token',403],['owner-token',403]]){
     assert.equal((await request(route,token)).status,status);
     assert.equal((await request(route,token,expense)).status,status);
   }
   assert.equal((await request(route,'chief-token',{...expense,date:'2025-02-29'})).status,400);
   const writes=await Promise.all([request(route,'chief-token',expense),request(route,'chief-token',expense)]);
   assert.deepEqual(writes.map(result=>result.status),[200,200]);
   assert.equal(writes[0].data.version,writes[1].data.version);
   const workDate=new Date(Date.parse(fixture.today)-86400000).toISOString().slice(0,10);
   const payout={type:'payout',entryId:randomUUID(),version:writes[0].data.version,date:fixture.today,workDate,amount:9300,employeeId:'worker-1',note:'Подготовка моделей'};
   assert.equal((await request(route,'chief-token',{...payout,employeeId:'unknown'})).status,400);
   assert.equal((await request(route,'chief-token',{...payout,version:0})).status,409);
   assert.equal((await request(route,'chief-token',payout)).status,200);
   assert.equal((await request(route,'chief-token',{...payout,amount:100})).status,409);
   const {data:journal}=await request(route,'chief-token');
   assert.deepEqual(journal.expenses.map(({amount,note})=>({amount,note})),[{amount:1750.45,note:'Покупка красок'}]);
   assert.deepEqual(journal.payouts.map(({date,workDate,employeeName,note,amount})=>({date,workDate,employeeName,note,amount})),[
     {date:fixture.today,workDate,employeeName:'Техник',note:'Подготовка моделей',amount:9300}
   ]);
   assert.equal((await request('/api/owner/report','owner-token')).data.summary.expenses,1750.45);
   assert.deepEqual((await request('/api/payroll','worker-token')).data.accruals,[]);
   assert.equal((await fetch(fixture.base+'/technician/finance')).status,200);
   assert.equal((await fetch(fixture.base+'/assets/chief-finance.js?v=1')).status,200);
   const original=journal.expenses[0];
   assert.deepEqual(original.createdBy,{source:'web',name:'Артём Техник'});
   const edit={type:'edit-expense',id:original.id,expectedUpdatedAt:original.createdAt,version:journal.version,
     date:workDate,amount:2000,category:'Обслуживание оборудования',note:'Покупка расходников',createdBy:expense.createdBy};
   assert.equal((await request(route,'worker-token',edit)).status,403);
   assert.equal((await request(route,'chief-token',{...edit,expectedUpdatedAt:'stale'})).status,409);
   const saved=await request(route,'chief-token',edit);
   assert.equal(saved.status,200);
   const updated=(await request(route,'chief-token')).data.expenses[0];
   assert.deepEqual(updated,{...original,date:workDate,amount:2000,category:'Обслуживание оборудования',note:'Покупка расходников',updatedAt:updated.updatedAt});
   assert.ok(updated.updatedAt);
   assert.equal((await request('/api/owner/report','owner-token')).data.summary.expenses,2000);
   const remove={type:'delete-expense',id:original.id,expectedUpdatedAt:updated.updatedAt,version:saved.data.version};
   assert.equal((await request(route,'clinic-token',remove)).status,403);
   assert.equal((await request(route,'chief-token',{...remove,expectedUpdatedAt:original.createdAt})).status,409);
   assert.equal((await request(route,'chief-token',{...remove,id:payout.entryId})).status,404);
   assert.equal((await request(route,'chief-token',remove)).status,200);
   const after=(await request(route,'chief-token')).data;
   assert.deepEqual(after.expenses,[]);
   assert.deepEqual(after.payouts,journal.payouts);
   const adjustment={...payout,type:'edit-payout',id:payout.entryId,version:after.version,expectedUpdatedAt:after.payouts[0].createdAt,amount:1000,note:'Исправленная выплата'};
   assert.equal((await request(route,'worker-token',adjustment)).status,403);
   assert.equal((await request(route,'chief-token',adjustment)).status,200);
   const adjusted=(await request(route,'chief-token')).data;
   assert.equal(adjusted.payouts.length,1);
   assert.equal(adjusted.payouts[0].amount,1000);
   assert.equal((await request(route,'chief-token',{...adjustment,version:adjusted.version})).status,409);
   const deletePayout={type:'delete-payout',id:payout.entryId,version:adjusted.version,expectedUpdatedAt:adjusted.payouts[0].updatedAt};
   assert.equal((await request(route,'worker-token',deletePayout)).status,403);
   assert.equal((await request(route,'chief-token',deletePayout)).status,200);
   assert.deepEqual((await request(route,'chief-token')).data.payouts,[]);
   const report=(await request('/api/owner/report','owner-token')).data;
   assert.equal(report.summary.expenses,0);
   assert.equal(report.audit.find(event=>event.type==='delete-expense').previous.amount,2000);
 }finally{await fixture.close();}
});

test('expense categories are shared, persistent and removable without changing historical expenses',async()=>{
 const fixture=await ownerFixture();
 try{
  const request=async(body,token='chief-token')=>{const response=await fetch(fixture.base+'/api/chief-finance',{method:body?'POST':'GET',headers:{'X-Portal-Token':token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()};};
  let current=(await request()).data;
  const add={type:'add-expense-category',name:'  Доставка   курьером  ',version:current.version};
  for(const token of ['worker-token','clinic-token','owner-token'])assert.equal((await request(add,token)).status,403);
  assert.equal((await request(add)).status,200);
  assert.equal((await request({...add,name:'Другое'})).status,409);
  current=(await request()).data;
  assert.ok(current.categories.includes('Доставка курьером'));
  assert.equal((await request({...add,name:'доставка КУРЬЕРОМ',version:current.version})).status,400);
  for(const name of ['', ' '.repeat(3),'X'.repeat(61)])assert.equal((await request({...add,name,version:current.version})).status,400);
  const expense={type:'expense',entryId:randomUUID(),version:current.version,date:fixture.today,category:'Доставка курьером',amount:500,note:'Курьер'};
  assert.equal((await request(expense)).status,200);
  current=(await request()).data;
  const original=current.expenses[0];
  assert.equal((await request({type:'delete-expense-category',name:expense.category,version:current.version})).status,200);
  current=(await request()).data;
  assert.deepEqual(current.expenses,[original]);
  assert.ok(!current.categories.includes(expense.category));
  assert.equal((await request({...expense,entryId:randomUUID(),version:current.version})).status,400);
  assert.equal((await request({...expense,type:'edit-expense',id:original.id,entryId:undefined,expectedUpdatedAt:original.createdAt,note:'Уточнение',version:current.version})).status,200);
  current=(await request()).data;
  for(const name of [...current.categories]){
   assert.equal((await request({type:'delete-expense-category',name,version:current.version})).status,200);
   current=(await request()).data;
  }
  assert.deepEqual(current.categories,[]);
  assert.equal(current.expenses[0].amount,500);
  const persisted=JSON.parse(await fs.readFile(path.join(fixture.temporary,'.data','owner-finance.json'),'utf8'));
  assert.deepEqual(persisted.expenseCategorySettings.items,[]);
  assert.equal((await request({type:'add-expense-category',name:'Новая',version:current.version})).status,200);
  assert.deepEqual((await request()).data.categories,['Новая']);
 }finally{await fixture.close();}
});

test('manual bonus is earned once, independently of orders and cash payouts',async()=>{
  const fixture=await ownerFixture();
  try{
    const finance='/api/chief-finance';
    const call=async(route,body,token='chief-token')=>{
      const response=await fetch(fixture.base+route,{method:body?'POST':'GET',
        headers:{'X-Portal-Token':token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
      return {status:response.status,data:await response.json()};
    };
    const bonus={type:'bonus',entryId:randomUUID(),employeeId:'worker-1',date:fixture.today,amount:5000,note:'Премия за месяц'};
    assert.equal((await call(finance,bonus,'worker-token')).status,403);
    for(const invalid of [{amount:0},{amount:1.234},{employeeId:'missing'},{note:' '},{date:'2099-02-31'}])
      assert.equal((await call(finance,{...bonus,...invalid})).status,400);
    const saves=await Promise.all([call(finance,bonus),call(finance,bonus)]);
    assert.deepEqual(saves.map(item=>item.status),[200,200]);
    assert.equal((await call(finance,{...bonus,amount:9000})).status,409);
    const second=await call(finance,{...bonus,entryId:randomUUID(),amount:125.50,note:'Доплата за подготовку'});
    assert.equal(second.status,200);
    const journal=(await call(finance)).data;
    assert.equal(journal.bonuses.length,2);
    assert.ok(Array.isArray(journal.autoAccruals));
    assert.ok(journal.autoAccruals.every(item=>item.orderId&&item.date&&!item.note));
    assert.ok(!journal.autoAccruals.some(item=>item.amount===5000||item.amount===125.50));
    assert.deepEqual(journal.payouts,[]);
    assert.deepEqual(journal.expenses,[]);
    const worker=(await call('/api/payroll',null,'worker-token')).data;
    assert.equal(worker.accruals.find(item=>item.note===bonus.note).amount,5000);
    const report=(await call(finance+'/accounting')).data;
    assert.equal(report.payroll[0].accrued,5125.50);
    assert.equal(report.payroll[0].remaining,5125.50);
    assert.equal(report.payroll[0].settled,0);
    assert.equal(report.pnl.overhead,5125.50);
    assert.ok(!report.sources.length);
  }finally{await fixture.close();}
});
