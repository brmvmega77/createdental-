import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {reconcileLabOrders} from '../lab-orders.js';

test('chief can enter one approved clinic and return with the browser proof',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'clinic-visit-'));
  const data=path.join(dir,'.data');
  await fs.mkdir(data);
  const clients=['a','b','pending','removed'].map(id=>({id,name:id,approved:id!=='pending',deleted:id==='removed'}));
  const orders=['group','single','foreign','unfinished'].map(id=>({id,clinicId:id==='foreign'?'b':'a',patient:'Тестовый пациент',status:'Новый'}));
  orders[0].variants=[
    {work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[11]},
    {work:'Протетика',workOption:'Титановое основание Аналог',selectedTeeth:[11]}
  ];
  const initial=reconcileLabOrders({clients,orders,orderOverrides:{single:{stage:'В доставке'},foreign:{stage:'В доставке'}}});
  const group=initial.orders.find(order=>order.id==='group');
  const sentAt='2026-11-28T10:00:00Z';
  initial.orderOverrides.group={stage:'В доставке',groupDeliveryAt:sentAt};
  for(const id of group.labWorkIds)initial.orderOverrides[id]={stage:'Работа принята',finalQualityApprovedAt:sentAt};
  await fs.writeFile(path.join(data,'portal.json'),JSON.stringify({...initial,employees:['worker','other','disabled','removed'].map(id=>({id,originalName:id,name:id,status:id==='disabled'?'disabled':'active',deleted:id==='removed'})),orderHistory:[],tasks:[]}));
  const entries=[['chief','technician'],['a','clinic'],['worker','worker']];
  await fs.writeFile(path.join(data,'sessions.json'),JSON.stringify(entries.map(([id,role])=>[
    'sha256:'+createHash('sha256').update(id).digest('hex'),{subjectId:id,role,expires:Date.now()+600000}
  ])));
  const port=51000+Math.floor(Math.random()*2500);
  const server=spawn(process.execPath,[path.resolve('server.js')],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATABASE_URL:'',PORTAL_DATABASE_URL:'',HTTPS_REDIRECT:'0',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});
  t.after(async()=>{if(server.exitCode===null){const exited=once(server,'exit');server.kill();await exited}await fs.rm(dir,{recursive:true,force:true})});
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Server startup timed out')),10000);
    server.once('exit',()=>{clearTimeout(timer);reject(Error('Server exited'))});
    server.stdout.on('data',v=>{if(String(v).includes('Create Dental:')){clearTimeout(timer);resolve()}});
  });
  const api=(url,token,body,cookie)=>fetch('http://127.0.0.1:'+port+url,{method:body?'POST':'GET',headers:{'X-Portal-Token':token,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:body&&JSON.stringify(body)});
  const visit=(token,body,cookie)=>api('/api/auth/clinic-access',token,body,cookie);
  for(const id of ['pending','removed','missing'])assert.equal((await visit('chief',{clinicId:id})).status,404);
  for(const token of ['a','worker',''])assert.equal((await visit(token,{clinicId:'b'})).status,403);
  const opened=await visit('chief',{clinicId:'a'});
  assert.equal(opened.status,200);
  assert.match(opened.headers.get('set-cookie'),/HttpOnly/);
  const cookie=opened.headers.get('set-cookie').split(';')[0];
  const {token}=await opened.json();
  const view=await (await api('/api/portal',token)).json();
  assert.equal(view.user.chiefVisit,true);
  assert.equal(view.user.role,'clinic');
  assert.deepEqual(view.clients.map(c=>c.id),['a']);
  assert.equal(view.user.returnHash,undefined);
  assert.equal(view.user.chiefSession,undefined);
  assert.equal((await api('/api/portal','chief')).status,401);
  assert.equal((await visit(token,{clinicId:'b'})).status,403);
  assert.equal((await api('/api/auth/password-change',token,{password:'example-password'})).status,403);
  assert.equal((await visit(token,{action:'return'})).status,403);
  assert.equal((await visit('a',{action:'return'},cookie)).status,403);
  const accept=(id,sessionToken)=>api('/api/orders/'+id+'/accept-delivery',sessionToken,{});
  assert.equal((await accept('foreign',token)).status,404);
  assert.equal((await accept(group.labWorkIds[0],token)).status,404);
  assert.equal((await accept('unfinished',token)).status,409);
  assert.equal((await accept('single','worker')).status,403);
  assert.equal((await api('/api/orders/group/rework',token,{reason:'Test reason'})).status,403);
  assert.deepEqual(await Promise.all([accept('group',token),accept('group',token)]).then(rs=>rs.map(r=>r.status)),[200,200]);
  const after=await (await api('/api/portal',token)).json();
  assert.equal(after.orderOverrides.group.stage,'Принято доктором');
  assert.equal(after.orderOverrides.group.progress,100);
  assert.equal(after.orderOverrides.single.stage,'В доставке');
  assert.equal((await accept('single','a')).status,200);
  const restored=await visit(token,{action:'return'},cookie);
  assert.equal(restored.status,200);
  const {token:chief}=await restored.json();
  const lab=await (await api('/api/portal',chief)).json();
  for(const id of group.labWorkIds){
    assert.equal(lab.orderOverrides[id].stage,'Принято доктором');
    assert.ok(lab.orderOverrides[id].doctorAcceptedAt);
    assert.equal(lab.orderOverrides[id].doctorAcceptedAt,lab.orderOverrides[group.labWorkIds[0]].doctorAcceptedAt);
  }
  const receipts=lab.orderHistory.filter(event=>event.action==='stage_changed'&&event.to==='Принято доктором');
  for(const id of group.labWorkIds){
    const events=receipts.filter(event=>event.orderId===id);
    assert.equal(events.length,1);
    assert.equal(events[0].actor,'Главный техник');
    assert.equal(events[0].actorRole,'technician');
  }
  assert.ok(receipts.some(event=>event.orderId==='single'&&event.actorRole==='clinic'));
  assert.equal((await (await api('/api/portal',chief)).json()).user.role,'technician');
  assert.equal((await api('/api/portal',token)).status,401);
  const workerAccess=(token,body,cookie)=>api('/api/auth/worker-access',token,body,cookie);
  for(const id of ['disabled','removed','missing'])assert.equal((await workerAccess(chief,{employeeId:id})).status,404);
  assert.equal((await workerAccess('worker',{employeeId:'other'})).status,403);
  const response=await workerAccess(chief,{employeeId:'other'});
  assert.equal(response.status,200);
  const employeeCookie=response.headers.get('set-cookie').split(';')[0];
  const workerToken=(await response.json()).token;
  const workerView=await (await api('/api/portal',workerToken)).json();
  assert.equal(workerView.user.chiefVisit,true);
  assert.equal(workerView.user.subjectId,'other');
  assert.equal(workerView.user.role,'worker');
  assert.deepEqual(workerView.employees.map(employee=>employee.id),['other']);
  assert.equal((await api('/api/portal',chief)).status,401);
  assert.equal((await api('/api/auth/password-change',workerToken,{password:'example-password'})).status,403);
  assert.equal((await api('/api/employee-telegram/pair',workerToken,{})).status,403);
  assert.equal((await workerAccess(workerToken,{action:'return'},cookie)).status,403);
  const back=await workerAccess(workerToken,{action:'return'},employeeCookie);
  assert.equal(back.status,200);
  assert.equal((await api('/api/portal',workerToken)).status,401);
  const next=await visit((await back.json()).token,{clinicId:'b'});
  const nextToken=(await next.json()).token;
  assert.equal((await visit(nextToken,{action:'return'},cookie)).status,403);
  assert.equal((await api('/api/auth/logout',nextToken,{})).status,200);
  assert.equal((await visit(nextToken,{action:'return'},next.headers.get('set-cookie').split(';')[0])).status,403);
});
