import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';

test('chief lead registry survives restart, deduplicates, and preserves concurrent communications',async t=>{
  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'cd-leads-'));
  const directory=path.join(temporary,'.data');
  await fs.mkdir(directory);
  const seed={name:'Врач Тестов Тестович',clinic:'Клиника',address:'Тестовая улица, 1, Москва',phone:'+7 495 000-00-00',website:'https://example.test/',map:'https://yandex.ru/maps/org/123/'};
  await fs.writeFile(path.join(directory,'chief-leads-import.json'),JSON.stringify([seed,seed]));
  await fs.writeFile(path.join(directory,'portal.json'),JSON.stringify({clients:[{id:'clinic-test',name:'Клиника',approved:true}],employees:[]}));
  await fs.writeFile(path.join(directory,'accounts.json'),'[]');
  const sessions=['technician','clinic'].map(role=>['sha256:'+createHash('sha256').update(role).digest('hex'),{role,subjectId:role==='clinic'?'clinic-test':'chief',displayName:'Тест',expires:Date.now()+60000}]);
  await fs.writeFile(path.join(directory,'sessions.json'),JSON.stringify(sessions));
  const port=48500+Math.floor(Math.random()*500);
  let child;
  async function stop(){
    if(child?.exitCode!==null)return;
    const stopped=new Promise(resolve=>child.once('exit',resolve));
    child.kill();
    await stopped;
  }
  async function start(){
    child=spawn(process.execPath,[path.resolve('server.js')],{cwd:temporary,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),PORTAL_DATABASE_URL:'',DATABASE_URL:'',PORTAL_DATA_FILE:'',CHIEF_LEADS_IMPORT_FILE:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''}});
    await new Promise((resolve,reject)=>{
      let errors='';
      child.stderr.on('data',data=>{errors+=data;});
      const timer=setTimeout(()=>reject(new Error(errors||'Server did not start')),7000);
      child.once('exit',()=>{clearTimeout(timer);reject(new Error(errors));});
      child.stdout.on('data',data=>{if(String(data).includes('Create Dental:')){clearTimeout(timer);resolve();}});
    });
  }
  t.after(async()=>{if(child)await stop();await fs.rm(temporary,{recursive:true,force:true});});
  await start();
  async function request(suffix='',method='GET',body,role='technician',base='/api/chief/leads'){
    const response=await fetch(`http://127.0.0.1:${port}${base}${suffix}`,{method,headers:{'X-Portal-Token':role,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
    return {status:response.status,data:await response.json()};
  }
  assert.equal((await request('','GET',undefined,'')).status,401);
  assert.equal((await request('','GET',undefined,'clinic')).status,403);
  const {leads}= (await request()).data;
  assert.equal(leads.length,1);
  const [lead]=leads;
  assert.equal(lead.status,'unprocessed');
  assert.equal(lead.website,seed.website);
  assert.deepEqual(lead.tags,['Армяне','Ортодонты','Москва']);
  assert.equal((await request('','POST',{...seed,address:'Тестовая улица, 1'})).status,409);
  assert.equal((await request('','POST',{...seed,website:'javascript:alert(1)'})).status,400);
  const created=await request('','POST',{...seed,address:'Тестовая улица, 2'});
  assert.equal(created.status,201);
  assert.equal(created.data.lead.status,'unprocessed');
  const started=await request('/'+created.data.lead.id,'PATCH',{status:'open',revision:created.data.lead.revision});
  assert.equal(started.status,200);
  assert.deepEqual(started.data.lead,{...created.data.lead,status:'open',revision:created.data.lead.revision+1});
  assert.deepEqual(created.data.lead.tags,[]);
  const id='/'+lead.id;
  const won=(await request(id,'PATCH',{status:'won',revision:lead.revision})).data.lead;
  assert.equal(won.status,'won');
  assert.equal((await request(id,'PATCH',{status:'excluded',revision:lead.revision})).status,409);
  const excluded=(await request(id,'PATCH',{status:'excluded',revision:won.revision})).data.lead;
  assert.equal(excluded.status,'excluded');
  assert.equal((await request(id,'PATCH',{status:'open',revision:excluded.revision})).data.lead.status,'open');
  const updates=await Promise.all([
    request(id+'/communications','POST',{date:'2026-11-17',channel:'email',note:'Отправили письмо'}),
    request(id+'/communications','POST',{date:'2026-11-19',channel:'call',note:'Позвонили'})
  ]);
  assert.deepEqual(updates.map(result=>result.status),[201,201]);
  assert.equal((await request(id+'/communications','POST',{date:'2026-11-31',channel:'call',note:'Тест'})).status,400);
  const latest=(await request()).data.leads.find(item=>item.id===lead.id);
  const edited=await request(id,'PATCH',{...seed,phone:'+7 495 000-00-01',tags:['  Москва ','мОсква','Повторный контакт'],revision:latest.revision});
  assert.equal(edited.data.lead.communications.length,2);
  assert.deepEqual(edited.data.lead.tags,['Москва','Повторный контакт']);
  const schedule={revision:edited.data.lead.revision,nextContact:'2026-12-18T15:30'};
  assert.equal((await request(id,'PATCH',{...schedule,nextContact:'2026-11-31T15:30'})).status,400);
  assert.equal((await request(id,'PATCH',{...schedule,nextContact:'2026-12-18T25:00'})).status,400);
  assert.equal((await request(id,'PATCH',schedule)).data.lead.nextContact,schedule.nextContact);
  assert.equal((await request(id,'PATCH',schedule)).status,409);
  assert.equal(Object.hasOwn((await request('','GET',undefined,'technician','/api/portal')).data,'chiefLeads'),false);
  await stop();
  await start();
  const persisted=(await request()).data.leads;
  assert.equal(persisted.length,2);
  assert.equal(persisted.find(item=>item.id===lead.id).nextContact,schedule.nextContact);
  assert.equal(persisted.find(item=>item.id===lead.id).phone,'+7 495 000-00-01');
  assert.deepEqual(persisted.find(item=>item.id===lead.id).tags,['Москва','Повторный контакт']);
  assert.deepEqual(persisted.find(item=>item.id===created.data.lead.id).tags,[]);
  assert.deepEqual(persisted.find(item=>item.id===lead.id).communications.map(item=>item.note).sort(),['Отправили письмо','Позвонили']);
  // Simulate records created before the one-time regrouping.
  await stop();
  const file=path.join(directory,'portal.json');
  const before=JSON.parse(await fs.readFile(file,'utf8'));
  delete before.chiefLeads.closedLeadsSorted;
  const closed=before.chiefLeads.rows.find(row=>row.id===lead.id);
  closed.status='won';
  const untouched=before.chiefLeads.rows.find(row=>row.id!==lead.id);
  await fs.writeFile(file,JSON.stringify(before));
  await start();
  const regrouped=(await request()).data.leads;
  assert.deepEqual(regrouped.find(row=>row.id===closed.id),{...closed,status:'unprocessed',revision:closed.revision+1});
  assert.deepEqual(regrouped.find(row=>row.id===untouched.id),untouched);
  const reopened=await request(id,'PATCH',{...seed,status:'won',revision:closed.revision+1,phone:closed.phone,tags:closed.tags});
  assert.equal(reopened.data.lead.status,'won');
  await stop();
  await start();
  assert.equal((await request()).data.leads.find(row=>row.id===closed.id).status,'won');
  // Recreate the saved state from the release immediately before tags.
  await stop();
  const registryPath=path.join(directory,'portal.json');
  const legacy=JSON.parse(await fs.readFile(registryPath,'utf8'));
  delete legacy.chiefLeads.registryTagsApplied;
  for(const row of legacy.chiefLeads.rows)delete row.tags;
  await fs.writeFile(registryPath,JSON.stringify(legacy));
  await start();
  const migrated=(await request()).data.leads;
  assert.equal(migrated.length,2);
  assert.ok(migrated.every(item=>JSON.stringify(item.tags)===JSON.stringify(['Армяне','Ортодонты','Москва'])));
  assert.equal(migrated.find(item=>item.id===lead.id).communications.length,2);
  const entry=migrated.find(item=>item.id===lead.id).communications[0];
  const pathToEntry=id+'/communications/'+entry.id;
  const changes={date:'2026-11-24',channel:'email',note:'Уточнили дату',revision:1};
  assert.equal((await request(pathToEntry,'PATCH',changes,'clinic')).status,403);
  const updated=await request(pathToEntry,'PATCH',changes);
  assert.equal(updated.status,200);
  const saved=updated.data.lead.communications.find(item=>item.id===entry.id);
  assert.equal(saved.note,changes.note);
  assert.equal(saved.author,entry.author);
  assert.equal((await request(pathToEntry,'DELETE',{revision:1})).status,409);
  assert.equal((await request(pathToEntry,'DELETE',{revision:saved.revision})).data.lead.communications.length,1);
  assert.equal((await request(pathToEntry,'PATCH',changes)).status,404);
});
