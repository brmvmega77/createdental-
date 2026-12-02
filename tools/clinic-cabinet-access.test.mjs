import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';

test('chief can enter one approved clinic and return with the browser proof',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'clinic-visit-'));
  const data=path.join(dir,'.data');
  await fs.mkdir(data);
  const clients=['a','b','pending','removed'].map(id=>({id,name:id,approved:id!=='pending',deleted:id==='removed'}));
  await fs.writeFile(path.join(data,'portal.json'),JSON.stringify({clients,orders:[],orderOverrides:{},employees:[],orderHistory:[],tasks:[]}));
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
  const restored=await visit(token,{action:'return'},cookie);
  assert.equal(restored.status,200);
  const {token:chief}=await restored.json();
  assert.equal((await (await api('/api/portal',chief)).json()).user.role,'technician');
  assert.equal((await api('/api/portal',token)).status,401);
  const next=await visit(chief,{clinicId:'b'});
  const nextToken=(await next.json()).token;
  assert.equal((await visit(nextToken,{action:'return'},cookie)).status,403);
  assert.equal((await api('/api/auth/logout',nextToken,{})).status,200);
  assert.equal((await visit(nextToken,{action:'return'},next.headers.get('set-cookie').split(';')[0])).status,403);
});
