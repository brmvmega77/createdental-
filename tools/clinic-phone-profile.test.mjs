import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

test('Mobile clinic profile persists settings, isolates Telegram badges and leaves credentials untouched',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-profile-check-'));
  const data=path.join(dir,'.data');
  fs.mkdirSync(data);
  const write=(name,value)=>fs.writeFileSync(path.join(data,name+'.json'),JSON.stringify(value));
  const clients=['first','second'].map((id,i)=>({
    id,name:id,telegramCode:'CD-CL-1234567'+i,approved:true,
    doctors:['active','saved','archived'].map(key=>({id:key,name:'Doctor '+key,active:key!=='archived'}))
  }));
  write('portal',{clients,employees:[],orders:[],orderHistory:[],orderOverrides:{},tasks:[]});
  write('accounts',[]);
  write('sessions',clients.map(({id})=>['sha256:'+createHash('sha256').update(id).digest('hex'),
    {role:'clinic',subjectId:id,expires:Date.now()+60000}]));
  const doctorConnections={};
  for(const doctorId of ['active','saved','archived']){
    doctorConnections[JSON.stringify(['first',doctorId])]={clinicId:'first',doctorId,handle:'example',active:doctorId!=='saved'};
  }
  write('telegram-bot',{doctorConnections});
  const port=42500+Math.floor(Math.random()*1000);
  const server=spawn(process.execPath,[fileURLToPath(new URL('../server.js',import.meta.url))],{
    cwd:dir,env:{PORT:String(port),HOST:'127.0.0.1',HTTPS_REDIRECT:'0'},stdio:['ignore','pipe','pipe']
  });
  t.after(async()=>{
    if(server.exitCode===null){
      const stopped=new Promise(resolve=>server.once('exit',resolve));
      server.kill();await stopped;
    }
    fs.rmSync(dir,{recursive:true,force:true});
  });
  let errors='';
  server.stderr.on('data',c=>errors+=c);
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(errors||'Test server timed out')),7000);
    server.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});
    server.stdout.on('data',chunk=>{if(String(chunk).includes('Telegram bridge disabled:')){clearTimeout(timer);resolve()}});
  });
  const call=(url,token,body)=>fetch('http://127.0.0.1:'+port+'/api/'+url,{
    headers:{'X-Portal-Token':token,'Content-Type':'application/json'},
    ...(body?{method:'PUT',body:JSON.stringify(body)}:{})
  });
  const badges='clinic/doctors/telegram';
  assert.equal((await call(badges,'')).status,403);
  assert.deepEqual(await (await call(badges,'first')).json(),{linked:['active']});
  assert.deepEqual(await (await call(badges,'second')).json(),{linked:[]});
  const url='portal/clients';
  const profile=async token=>(await (await call(url,token)).json()).clients[0];
  const first=await profile('first');
  const prefs={contactEmail:'mail@example.invalid',deliveryPreference:'Курьер',paymentTerms:'По счёту',
    accessManager:'Администратор',securityPhone:'1234',securityNotes:'В рабочее время'};
  assert.equal((await call(url,'first',[{...first,contactEmail:{}}])).status,400);
  assert.equal((await call(url,'second',[first])).status,403);
  const res=await call(url,'first',[{...first,...prefs,loginEmail:'test@example.invalid',doctorCadApproval:true,cadApprovalMinUnits:3}]);
  assert.equal(res.status,200,await res.text());
  const saved=await profile('first');
  for(const [k,v] of Object.entries(prefs))assert.equal(saved[k],v);
  assert.equal(saved.loginEmail,undefined);
  assert.equal(saved.cadApprovalMinUnits,3);
  assert.equal((await profile('second')).deliveryPreference,undefined);
});
