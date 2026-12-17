import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {createHash, generateKeyPairSync, verify} from 'node:crypto';
import {once} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';

test('staff chat sends private mobile notifications once, to current sessions of the recipient', async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-staff-push-'));
  const data=path.join(dir,'.data');
  fs.mkdirSync(data);
  const write=(name,value)=>fs.writeFileSync(path.join(data,name),JSON.stringify(value));
  const sessionId=id=>'sha256:'+createHash('sha256').update(`fixture-${id}`).digest('hex');
  const expires=Date.now()+3600000;
  const workers=['sender','recipient','bystander','pre','chief-work-cad'];
  const {workCatalog}=await import('../work-catalog.js');
  const preprodOrder={id:'CD-5678',clinicId:'clinic',patient:'Private patient',work:'Реставрации',
    material:workCatalog.find(c=>c.name==='Реставрации').options[0].name,productionType:'analog',date:'31.12.2026',
    createdAt:'2025-01-01T00:00:00Z',status:'В работе',teeth:[11],sum:'4 000 ₽'};
  write('portal.json',{
    orders:[preprodOrder,{id:'CD-1234',clinicId:'clinic',patient:'Private patient',work:'Test',teeth:[11]}],clients:[{id:'clinic',name:'Test clinic',approved:true}],
    employees:workers.map(id=>({id,name:id,originalName:id,status:'active',specialty:id==='pre'?'Препрод техник':''})),
    orderOverrides:{'CD-1234':{assignee:'recipient'},'CD-5678':{stage:'Подготовка',preprodTechnician:'pre'}},
    orderHistory:[{id:'old',orderId:'CD-1234',action:'file_uploaded',actorRole:'technician',at:'2025-01-01T00:00:00Z'}],tasks:[]
  });
  write('accounts.json',[]);
  write('sessions.json',Object.entries({
    pre:{role:'worker',subjectId:'pre'},
    chief:{role:'technician',subjectId:'chief'},
    sender:{role:'worker',subjectId:'sender'},
    recipient:{role:'worker',subjectId:'recipient'},
    second:{role:'worker',subjectId:'recipient'},
    bystander:{role:'worker',subjectId:'bystander'},
    station:{role:'worker',subjectId:'chief-work-cad'},
    stationVisit:{role:'worker',subjectId:'chief-work-cad',chiefSession:{role:'technician',subjectId:'chief'}},
    clinic:{role:'clinic',subjectId:'clinic'},
    visit:{role:'worker',subjectId:'recipient',chiefSession:{role:'technician',subjectId:'chief'}}
  }).map(([id,session])=>[sessionId(id),{...session,expires}]));
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const email='messaging@fixture-project.iam.gserviceaccount.com';
  const credentialsFile=path.join(dir,'firebase-service-account.json');
  fs.writeFileSync(credentialsFile,JSON.stringify({
    type:'service_account',project_id:'fixture-project',client_email:email,
    private_key:privateKey.export({type:'pkcs8',format:'pem'})
  }));

  const callsFile=path.join(dir,'firebase-requests.jsonl');
  fs.writeFileSync(callsFile,'');
  const startup=path.join(dir,'startup.mjs');
  fs.writeFileSync(startup,`
    import {appendFileSync} from 'node:fs';
    import http from 'node:http';
    const listen=http.Server.prototype.listen;
    http.Server.prototype.listen=function(...args){
      this.once('listening',()=>process.send(this.address().port));
      return listen.apply(this,args);
    };
    const record=value=>appendFileSync(${JSON.stringify(callsFile)}, JSON.stringify(value)+'\\n');
    globalThis.fetch=async (url,options)=>{
      if(url==='https://oauth2.googleapis.com/token'){
        record({oauth:Object.fromEntries(options.body)});
        return Response.json({access_token:'test-access-token',expires_in:3600});
      }
      if(url==='https://fcm.googleapis.com/v1/projects/fixture-project/messages:send'){
        const {message}=JSON.parse(options.body);
        record({message,authorization:options.headers.Authorization});
        if(message.token==='stale-device')return Response.json({error:{details:[{errorCode:'UNREGISTERED'}]}},{status:404});
        return Response.json({name:'projects/fixture-project/messages/test'});
      }
      throw Error('Unexpected test network call');
    };
    await import(${JSON.stringify(new URL('../server.js',import.meta.url).href)});
    const {recordPortalEvent}=await import(${JSON.stringify(new URL('../portal-data.js',import.meta.url).href)});
    process.on('message',async action=>{
      const prep=action.startsWith('preprod_');
      await recordPortalEvent(prep?'CD-5678':'CD-1234',{role:'technician'},action,prep?{employeeKey:'pre'}:{summary:'Private comment'});
      process.send('committed');
    });
  `);
  const child=fork(startup,[],{
    cwd:dir,silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:data,
      AUTH_DATA_FILE:path.join(data,'accounts.json'),SESSION_DATA_FILE:path.join(data,'sessions.json'),
      PORTAL_DATABASE_URL:'',DATABASE_URL:'',FIREBASE_SERVICE_ACCOUNT_FILE:credentialsFile,GOOGLE_APPLICATION_CREDENTIALS:'',
      SUPPORT_TOKEN:'',SUPPORT_TOKEN_FILE:'',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:'',HTTPS_REDIRECT:'0'}
  });
  let errors='';
  child.stderr.setEncoding('utf8').on('data',chunk=>errors+=chunk);
  t.after(async()=>{
    if(child.exitCode===null&&child.signalCode===null){
      const stopped=once(child,'exit');
      child.kill();
      await stopped;
    }
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const port=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(errors||'Server did not start')),7000);
    child.once('message',value=>{clearTimeout(timer);resolve(value)});
    child.once('exit',()=>{clearTimeout(timer);reject(Error(errors||'Server exited'))});
  });
  async function api(id,route,method,body){
    const response=await fetch(`http://127.0.0.1:${port}/api/${route}`,{
      method,headers:{'X-Portal-Token':`fixture-${id}`,'Content-Type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{})
    });
    return {status:response.status,...await response.json()};
  }
  const device=(id,token,method='PUT')=>api(id,'staff-chat/push-device',method,{token});
  const send=requestId=>api('sender','staff-chat/messages','POST',{
    peerId:'worker:recipient',requestId,text:'Private chat contents',recipientId:'worker:bystander'
  });
  const registrations=()=>new Map(JSON.parse(fs.readFileSync(path.join(data,'staff-push-devices.json'),'utf8')));
  const calls=()=>fs.readFileSync(callsFile,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
  const deliveries=()=>calls().filter(call=>call.message);
  async function waitFor(ready){
    const deadline=Date.now()+3000;
    while(!ready()&&Date.now()<deadline)await delay(20);
    assert.ok(ready(),errors||'Timed out waiting for a Firebase request');
  }

  assert.equal((await device('unknown','valid-token')).status,401);
  assert.equal((await device('clinic','valid-token')).status,403);
  assert.equal((await device('visit','valid-token')).status,403);
  assert.equal((await device('station','shared-station')).status,401);
  assert.equal((await device('stationVisit','shared-visit')).status,403);
  assert.equal((await device('recipient','not a token')).status,400);
  assert.equal((await api('recipient','staff-chat/push-device','GET')).status,405);
  assert.equal((await device('sender','sender-device')).status,200);
  assert.equal(registrations().has('shared-station'),false);
  assert.equal(registrations().has('shared-visit'),false);
  assert.equal((await device('bystander','bystander-device')).status,200);
  assert.equal((await device('recipient','replacement-device')).status,200);
  assert.equal((await device('recipient','recipient:latest_device')).status,200);
  assert.equal((await device('second','stale-device')).status,200);
  assert.equal((await device('bystander','recipient:latest_device','DELETE')).status,200);
  assert.equal(registrations().has('replacement-device'),false);
  assert.deepEqual(registrations().get('recipient:latest_device'),{sessionKey:sessionId('recipient'),recipientId:'worker:recipient'});
  assert.equal(calls().length,0);

  const [first,replayed]=await Promise.all([send('shared-id'),send('shared-id')]);
  assert.equal(first.status,200);
  assert.equal(first.message.id,replayed.message.id);
  await waitFor(()=>deliveries().length>=2&&!registrations().has('stale-device'));

  const authorization=calls().find(call=>call.oauth).oauth;
  assert.equal(authorization.grant_type,'urn:ietf:params:oauth:grant-type:jwt-bearer');
  const [header,claims,signature]=authorization.assertion.split('.');
  assert.ok(verify('sha256',Buffer.from(`${header}.${claims}`),publicKey,Buffer.from(signature,'base64url')));
  const authClaims=JSON.parse(Buffer.from(claims,'base64url'));
  assert.equal(authClaims.iss,email);
  assert.equal(authClaims.aud,'https://oauth2.googleapis.com/token');
  assert.equal(authClaims.scope,'https://www.googleapis.com/auth/firebase.messaging');
  assert.equal(authClaims.exp-authClaims.iat,3600);
  assert.equal(calls().filter(call=>call.oauth).length,1);
  assert.deepEqual(deliveries().map(call=>call.message.token).sort(),['recipient:latest_device','stale-device']);
  for(const delivery of deliveries()){
    assert.equal(delivery.authorization,'Bearer test-access-token');
    assert.equal(delivery.message.android.restricted_package_name,'com.example.createdental_crm');
    assert.equal(delivery.message.android.priority,'high');
    assert.deepEqual(delivery.message.data,{type:'staff_chat',peerId:'worker:sender',recipientId:'worker:recipient',messageId:first.message.id});
    assert.equal(delivery.message.notification,undefined);
    assert.equal(JSON.stringify(delivery).includes('Private chat contents'),false);
  }

  assert.equal((await api('recipient','auth/logout','POST',{})).status,200);
  assert.equal((await send('after-logout')).status,200);
  assert.equal((await device('second','new-device')).status,200);
  const next=await send('new-device');
  await waitFor(()=>deliveries().length>=3);
  assert.deepEqual(deliveries().slice(2).map(call=>[call.message.token,call.message.data.messageId]),[['new-device',next.message.id]]);
  assert.equal((await device('second','new-device','DELETE')).status,200);
  assert.equal(registrations().has('new-device'),false);

  await t.test('bell pushes match assigned work, exclude read notices and never replay tasks or chat',async()=>{
    const notices=()=>deliveries().filter(call=>call.message.data.type==='staff_notice').map(call=>call.message);
    const saveTask=async task=>{
      const response=await api('chief','portal/tasks','PUT',[task]);
      assert.equal(response.status,200,JSON.stringify(response));
      return response.saved[0];
    };
    assert.equal((await device('second','notice-device')).status,200);
    let task=await saveTask({id:'task-1',title:'Private task title',description:'Private instructions',assigneeId:'recipient',assigneeName:'recipient',priority:'normal',status:'backlog'});
    await waitFor(()=>notices().length>0);
    assert.equal(notices().length,1);
    const first=notices()[0];
    assert.equal(first.token,'notice-device');
    assert.match(first.data.noticeId,/^[a-f0-9]{64}$/);
    assert.deepEqual(first.data,{type:'staff_notice',recipientId:'worker:recipient',kind:'task',orderId:'',noticeId:first.data.noticeId});
    assert.equal(first.notification,undefined);
    assert.equal((await api('second','notifications','GET')).items.some(n=>n.taskId===task.id&&!n.read),true);
    task=await saveTask({...task,title:'Edited private task'});
    task=await saveTask({...task,assigneeId:'bystander',assigneeName:'bystander'});
    await waitFor(()=>notices().length>=2);
    assert.deepEqual(notices().map(m=>[m.token,m.data.kind]),[['notice-device','task'],['bystander-device','task']]);
    assert.equal((await api('second','notifications','GET')).items.some(n=>n.taskId===task.id),false);
    task=await saveTask({...task,assigneeId:'recipient',assigneeName:'recipient'});
    assert.equal((await api('second','notifications','POST',{})).status,200);
    await delay(600);
    assert.equal(notices().length,2);
    const emit=async action=>{
      const done=once(child,'message');
      child.send(action);
      const [response]=await done;
      assert.equal(response,'committed');
    };
    await emit('file_uploaded');
    await waitFor(()=>notices().length>=3);
    const file=notices()[2];
    assert.deepEqual(file.data,{type:'staff_notice',recipientId:'worker:recipient',kind:'file',orderId:'CD-1234',noticeId:file.data.noticeId});
    assert.equal(file.token,'notice-device');
    assert.equal(JSON.stringify(notices()).includes('Private'),false);
    await emit('file_uploaded');
    assert.equal((await device('second','notice-device','DELETE')).status,200);
    await delay(650);
    assert.equal(notices().length,3);
    assert.equal(deliveries().filter(c=>c.message.data.type==='staff_chat').length,3);
    assert.equal((await device('pre','pre-device')).status,200);
    await emit('preprod_ready');
    await waitFor(()=>notices().length>=4);
    assert.deepEqual(notices()[3].data,{type:'staff_notice',recipientId:'worker:pre',kind:'order',orderId:'CD-5678',noticeId:notices()[3].data.noticeId});
    await emit('preprod_schedule_changed');
    await emit('preprod_schedule_changed');
    await waitFor(()=>notices().length>=5);
    await delay(500);
    assert.deepEqual(notices().slice(3).map(m=>[m.token,m.data.kind]),[['pre-device','order'],['pre-device','schedule']]);
    assert.equal(JSON.stringify(notices()).includes('Private'),false);
  });
});

test('CAD notice survives temporary OAuth and delivery failures without resending to successful devices', async t=>{
  const {createStaffChatPush}=await import('../staff-chat-push.js');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'staff-push-retry-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const credentialsFile=path.join(dir,'creds.json');
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  fs.writeFileSync(credentialsFile,JSON.stringify({type:'service_account',project_id:'fixture-project',
    client_email:'test@example.invalid',private_key:privateKey.export({type:'pkcs8',format:'pem'})}));
  const push=createStaffChatPush({credentialsFile,file:path.join(dir,'devices.json'),isActive:()=>true});
  const recipientId='worker:cad',noticeId='a'.repeat(64);
  const send=()=>push.sendNotice({recipientId,noticeId,kind:'approved',orderId:'CD-1234'});
  const calls=[],logs=[];
  let oauth=0;
  t.mock.method(console,'warn',(...fields)=>logs.push(fields.join(' ')));
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url==='https://oauth2.googleapis.com/token'){
      if(++oauth===1)throw new DOMException('private detail','TimeoutError');
      return Response.json({access_token:'test-access-token',expires_in:3600});
    }
    const {message}=JSON.parse(options.body);
    calls.push(message);
    if(message.token==='expired-device'){
      await push.unregister(message.token,'session');
      return Response.json({}, {status:503});
    }
    if(message.token==='bad-device')return Response.json({}, {status:400});
    if(message.token==='slow-device'&&calls.filter(x=>x.token===message.token).length===1)
      return Response.json({}, {status:503,headers:{'retry-after':'1'}});
    return Response.json({name:'ok'});
  });
  for(const token of ['fast-device','slow-device','expired-device'])await push.register(token,token==='expired-device'?'session':token,recipientId);
  await send();
  assert.equal(oauth,2);
  assert.deepEqual(calls.map(call=>call.token),['fast-device','slow-device','expired-device','slow-device']);
  assert.deepEqual(calls[1],calls[3]);
  assert.equal(calls[1].data.noticeId,noticeId);
  await push.register('bad-device','bad',recipientId);
  await assert.rejects(send(),/Unable to send/);
  assert.equal(calls.filter(x=>x.token==='bad-device').length,1);
  assert.match(logs.join(' '),/oauth timeout attempt 1 retry/);
  assert.match(logs.join(' '),/staff_notice HTTP 503 attempt 1 retry/);
  assert.doesNotMatch(logs.join(' '),/private detail|CD-1234|worker:cad|device|test-access-token/);
});
