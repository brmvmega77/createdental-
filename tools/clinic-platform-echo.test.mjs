import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

test('clinic platform posts reach only their bound chat, including file captions; incoming Telegram text stays single',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'cd-platform-echo-'));
  const data=path.join(dir,'.data');
  const save=(file,value)=>fs.writeFile(path.join(data,file),JSON.stringify(value));
  await fs.mkdir(path.join(data,'clinic-message-files'),{recursive:true});
  const clinics=[{id:'one',name:'ЦИС'},{id:'two',name:'Другая клиника'}];
  await save('portal.json',{clients:clinics,orders:[],employees:[]});
  await save('sessions.json',['one','two','chief'].map(id=>['sha256:'+createHash('sha256').update(id).digest('hex'),
    {role:id==='chief'?'technician':'clinic',subjectId:id,expires:Date.now()+3600000}]));
  await save('telegram-bot.json',{offset:0,bindings:{one:{chatId:'-101'}}});
  const file='a'.repeat(36);
  await save('clinic-message-files.json',{[file]:{id:file,clinicId:'one',name:'фото.png',type:'image/png',size:5,uploadedAt:new Date().toISOString()}});
  await fs.writeFile(path.join(data,'clinic-message-files',file),'photo');
  const fixture=path.join(dir,'fixture.mjs');
  await fs.writeFile(fixture,`
    import fs from 'node:fs';
    globalThis.fetch=async (url,{body})=>{
      if(!String(url).startsWith('https://api.telegram.org/botfixture/'))throw Error('Unexpected request');
      const method=String(url).split('/').pop();
      let result=true;
      if(method==='getMe')result={id:100,username:'fixture_bot'};
      if(method==='getUpdates'){
        if(!fs.existsSync('polled')){
          fs.writeFileSync('polled','1');
          result=[{update_id:20,message:{message_id:60,from:{id:123},chat:{id:-101,type:'group'},text:'Сообщение из Telegram'}}];
        }else return new Promise(()=>{});
      }
      if(method==='sendMessage'||method==='sendDocument'){
        const data=typeof body==='string'?JSON.parse(body):{chat_id:body.get('chat_id'),caption:body.get('caption'),file:body.get('document').name};
        fs.appendFileSync('sent',JSON.stringify(data)+'\\n');result={message_id:42};
      }
      return Response.json({ok:true,result});
    };
    await import(${JSON.stringify(new URL('../server.js',import.meta.url).href)});
  `);
  const port=54000+Math.floor(Math.random()*2000);
  const child=spawn(process.execPath,[fixture],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',
    TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_STATE_FILE:path.join(data,'telegram-bot.json'),SESSION_DATA_FILE:path.join(data,'sessions.json'),
    PORTAL_DATABASE_URL:'',DATABASE_URL:'',TELEGRAM_HTTP_PROXY_URL:''},stdio:['ignore','pipe','pipe']});
  t.after(async()=>{if(child.exitCode===null){const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited}await fs.rm(dir,{recursive:true,force:true})});
  const api=async(id,body)=>fetch('http://127.0.0.1:'+port+'/api/clinic-messages',{method:body?'POST':'GET',
    headers:{'X-Portal-Token':id,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await delay(60)}assert.fail('Timeout waiting for chat state')}
  await until(async()=>{try{return (await (await api('one')).json()).messages?.some(m=>m.source==='telegram')}catch{return false}});
  const long='Вопрос по коронке '.repeat(60);
  assert.equal((await api('one',{text:long})).status,201);
  assert.equal((await api('one',{text:'Фото <до> примерки',attachment:{id:file}})).status,201);
  assert.equal((await api('two',{text:'Только в кабинете'})).status,201);
  assert.equal((await api('two',{attachment:{id:file}})).status,400);
  await until(async()=>{const {messages}=await (await api('one')).json();return messages.filter(m=>m.deliveryStatus==='delivered').length===2});
  const reply=body=>fetch('http://127.0.0.1:'+port+'/api/chief/conversations/one/reply',{method:'POST',
    headers:{'X-Portal-Token':'chief','Content-Type':'application/json'},body:JSON.stringify(body)});
  const response=await reply({text:'Добрый день!'});
  assert.equal(response.status,201);
  assert.equal((await response.json()).message.text,'Добрый день!');
  assert.equal((await reply({attachment:{id:file}})).status,201);
  const sent=(await fs.readFile(path.join(dir,'sent'),'utf8')).trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(sent.length,4);
  assert.ok(sent.every(m=>m.chat_id==='-101'));
  assert.ok(sent.some(m=>m.text==='ЦИС · сообщение с платформы\n\n'+long.trim()));
  assert.ok(sent.some(m=>m.caption==='ЦИС · сообщение с платформы\n\nФото <до> примерки'&&m.file==='фото.png'));
  assert.ok(sent.some(m=>m.text==='Главный техник: Добрый день!'));
  assert.ok(sent.some(m=>m.caption==='Главный техник: Послано изображение'&&m.file==='фото.png'));
  assert.equal((await (await api('one')).json()).messages.length,5);
  assert.equal((await (await api('two')).json()).messages[0].deliveryStatus,'portal');
});
