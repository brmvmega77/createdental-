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
  const workers=['sender','recipient','bystander','chief-work-cad'];
  write('portal.json',{
    orders:[],clients:[{id:'clinic',name:'Test clinic',approved:true}],
    employees:workers.map(id=>({id,name:id,originalName:id,status:'active'})),orderOverrides:{},orderHistory:[],tasks:[]
  });
  write('accounts.json',[]);
  write('sessions.json',Object.entries({
    sender:{role:'worker',subjectId:'sender'},
    recipient:{role:'worker',subjectId:'recipient'},
    second:{role:'worker',subjectId:'recipient'},
    bystander:{role:'worker',subjectId:'bystander'},
    station:{role:'worker',subjectId:'chief-work-cad'},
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
  assert.equal((await device('station','shared-station')).status,403);
  assert.equal((await device('recipient','not a token')).status,400);
  assert.equal((await api('recipient','staff-chat/push-device','GET')).status,405);
  assert.equal((await device('sender','sender-device')).status,200);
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
});
