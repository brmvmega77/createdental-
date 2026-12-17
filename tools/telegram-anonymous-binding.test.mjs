import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('Harry accepts a same-group anonymous admin code only for a pending clinic binding',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'harry-binding-'));
  const env={PORTAL_DATA_FILE:path.join(dir,'portal.json'),PORTAL_DATABASE_URL:'',DATABASE_URL:'',
    TELEGRAM_STATE_FILE:path.join(dir,'telegram.json'),TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_HTTP_PROXY_URL:''};
  const before={...process.env};
  Object.assign(process.env,env);
  t.after(async()=>{
    for(const key of Object.keys(env))if(before[key]===undefined)delete process.env[key];else process.env[key]=before[key];
    await fs.rm(dir,{recursive:true,force:true});
  });

  const code='CD-CL-12345678',other='CD-CL-87654321';
  await fs.writeFile(env.PORTAL_DATA_FILE,JSON.stringify({orders:[],clients:[
    {id:'existing',name:'Подключённая клиника',telegramCode:'CD-CL-22222222',approved:true},
    {id:'clinic-a',name:'Клиника А',telegramCode:code,approved:true},
    {id:'clinic-b',name:'Клиника Б',telegramCode:other,approved:true}
  ]}));
  const group={id:-100111,type:'supergroup',title:'Тестовая группа'};
  const anonymous={chat:group,sender_chat:group,from:{id:1087968824,is_bot:true,username:'GroupAnonymousBot'},text:code};
  const messages=[
    {...anonymous,sender_chat:{id:-100222,type:'channel'}},
    {...anonymous,sender_chat:{...group,id:-100222}},
    {...anonymous,is_automatic_forward:true},
    {...anonymous,forward_origin:{type:'channel'}},
    {...anonymous,sender_chat:undefined},
    {...anonymous,text:'/connect@other_bot '+code},
    {...anonymous,text:'CD-CL-00000000'},
    {...anonymous,text:'/menu'},
    {...anonymous,chat:{...group,title:other},text:'Привет'},
    {...anonymous,chat:{...group,title:other},text:'  '+code.toLowerCase()+' '},
    {...anonymous,text:'/connect@fixture_bot '+code},
    {...anonymous,chat:{...group,id:-100333},sender_chat:{...group,id:-100333},text:code},
    {chat:{...group,id:-100444},from:{id:123,first_name:'Техник'},text:other}
  ];
  const inbox=Object.fromEntries(messages.map((message,i)=>[i+1,{update_id:i+1,message:{...message,message_id:i+1}}]));
  await fs.writeFile(env.TELEGRAM_STATE_FILE,JSON.stringify({inbox,bindings:{existing:{chatId:'-100333'}}}));
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const method=String(url).split('/').at(-1);
    if(method==='getUpdates')return new Promise(()=>{});
    if(method==='sendMessage')sent.push(JSON.parse(opts.body));
    return Response.json({ok:true,result:method==='getMe'?{id:99,username:'fixture_bot'}:true});
  });
  const {createTelegramBridge}=await import('../telegram-bot.js');
  const bridge=createTelegramBridge();
  t.after(()=>bridge.stop());
  await bridge.start();
  const status=bridge.status();
  assert.equal(status.lastError,'');
  assert.equal(status.processedUpdates,messages.length);
  assert.equal(status.pairingRequests.length,2);
  const request=status.pairingRequests.find(row=>row.chatId===String(group.id));
  assert.equal(request.clinicId,'clinic-a');
  assert.equal(request.requestedBy,'Анонимный администратор');
  assert.equal(request.requestedByUserId,'');
  assert.equal(status.pairingRequests.find(row=>row.chatId==='-100444').requestedBy,'Техник');
  assert.equal(status.bindings.length,1);
  assert.equal(sent.length,3);
  const replies=sent.filter(row=>String(row.chat_id)===String(group.id));
  assert.match(replies[0].text,/Код принят.*главному технику/);
  assert.match(replies[1].text,/ожидает подтверждения/);
  await bridge.approveBinding(request.id);
  assert.equal(bridge.status().bindings.find(row=>row.clinicId==='clinic-a').chatId,String(group.id));
});
