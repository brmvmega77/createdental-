import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fork} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {qualityApprovalChange} from '../technician.js';
import {doctorSalutation} from '../telegram-cad.js';

test('CAD prompts omit the surname from the doctor’s salutation',()=>{
  assert.equal(doctorSalutation(' Петров   Сергей  Михайлович '),'Сергей Михайлович');
  assert.equal(doctorSalutation('Петров Сергей'),'Сергей');
  assert.equal(doctorSalutation('Соколова-Петрова Анна-Мария'),'Анна-Мария');
  assert.equal(doctorSalutation('Петров'),'Доктор');
  assert.equal(doctorSalutation(undefined),'Доктор');
});

test('Harry delivers one CAD card, binds the appointed doctor, accepts a revision or routes their reply to the chief', async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'harry-cad-')),data=path.join(dir,'.data');
  await fs.mkdir(path.join(data,'order-files'),{recursive:true});
  const write=(name,value)=>fs.writeFile(path.join(data,name),JSON.stringify(value));
  const html='<html><body>Fixture model</body></html>',doctors=[{id:'d1',name:'Петров Сергей Михайлович',active:true},{id:'d2',name:'Врач Два',active:true}];
  const orders=['APPROVE','RETURN','SKIP'].map(id=>({id,clinicId:'c',clinic:'Клиника',doctorId:'d1',doctor:doctors[0].name,patient:'Тест',work:'Реставрации',material:'Композитная реставрация',date:'30.11.2026',sum:'7000 ₽',status:'В работе',teeth:[11],doctorCadApproval:id!=='SKIP'}));
  const files={};
  for(const [i,order] of orders.entries()){
    const id=String(i+1).repeat(36);
    files[order.id]=[{id,purpose:'cad-review',type:'text/html',name:'cad.html',size:html.length}];
    await fs.writeFile(path.join(data,'order-files',id),html);
  }
  const revisedId='4'.repeat(36);
  files.RETURN.push({...files.RETURN[0],id:revisedId});
  await fs.writeFile(path.join(data,'order-files',revisedId),'Revised model');
  await write('order-files.json',files);
  await write('accounts.json',[{id:'ac',role:'clinic',subjectId:'c',email:'clinic@example.test',passwordHash:'inactive-fixture-hash'}]);
  const shipment={...orders[0],id:'DELIVERY',patient:'Пациент Тестовый Иванович',status:'В пути к вам'};
  await write('portal.json',{orders:[...orders,shipment],orderOverrides:{...Object.fromEntries(orders.map(o=>[o.id,{stage:'Моделирование',assignee:'CAD'}])),DELIVERY:{stage:'В доставке',groupDeliveryAt:new Date().toISOString()}},employees:[{id:'w',originalName:'CAD',name:'CAD',specialty:'CAD оператор',status:'active'}],clients:[{id:'c',name:'Клиника',approved:true,doctors},{id:'foreign',name:'Другая клиника',approved:true}],orderHistory:[]});
  await write('sessions.json',['tech','chief','c','w','foreign'].map(id=>['sha256:'+createHash('sha256').update(id).digest('hex'),{subjectId:id,role:({tech:'technician',chief:'technician',w:'worker'})[id]||'clinic',expires:Date.now()+120000}]));
  await write('telegram-bot.json',{bindings:{c:{chatId:'-1001'},foreign:{chatId:'-1002'}}});
  const fixture=path.join(dir,'fixture.mjs');
  await fs.writeFile(fixture,`
    import net from 'node:net';
    const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));process.env.PORT=String(port);
    // Run order notifications in a deterministic Moscow daytime window.
    const realNow=Date.now,started=realNow();
    const noon=new Date(started-86400000).setUTCHours(9,0,0,0);
    let quiet=false;
    Date.now=()=>quiet?noon-3*3600000-1000:noon+realNow()-started;
    const queue=[],native=fetch;let messageId=0;
    process.on('message',m=>{
      if(typeof m.quiet==='boolean'){quiet=m.quiet;process.send({quiet});return}
      queue.push(m);
    });
    globalThis.fetch=async (url,options={})=>{
      if(!String(url).startsWith('https://api.telegram.org/')){if(!String(url).startsWith('http://127.0.0.1'))throw Error('External call blocked by fixture');return native(url,options)}
      const method=String(url).split('/').at(-1),body=JSON.parse(options.body||'{}');
      let result=true;
      if(method==='getUpdates'){await new Promise(r=>setTimeout(r,15));result=queue.splice(0)}
      else if(method==='getMe')result={id:999,username:'test_harry_bot'};
      else {if(method==='sendMessage')result={message_id:++messageId,reply_markup:body.reply_markup};process.send({method,body,messageId})}
      return Response.json({ok:true,result});
    };
    await import(${JSON.stringify(new URL('../server.js',import.meta.url).href)});
    process.send({port});
  `);
  const child=fork(fixture,[],{cwd:dir,silent:true,env:{...process.env,PORTAL_DATABASE_URL:'',DATABASE_URL:'',HOST:'127.0.0.1',DATA_DIR:data,TELEGRAM_STATE_FILE:path.join(data,'telegram-bot.json'),TELEGRAM_HTTP_PROXY_URL:'',TELEGRAM_BOT_TOKEN:'test',EMPLOYEE_TELEGRAM_BOT_TOKEN:'',FINANCE_TELEGRAM_BOT_TOKEN:'',YANDEX_DISK_TOKEN:''}});
  t.after(async()=>{if(child.exitCode===null){const exited=once(child,'exit');child.kill();await exited}await fs.rm(dir,{recursive:true,force:true})});
  const calls=[];let port,quietClock,stderr='';
  child.on('message',m=>{if(m.port)port=m.port;else if(typeof m.quiet==='boolean')quietClock=m.quiet;else calls.push(m)});child.stderr.on('data',v=>stderr+=v);
  const until=async fn=>{for(let n=0;n<300;n++){const result=fn();if(result)return result;await delay(15)}throw Error('Timed out: '+stderr)};
  await until(()=>port&&calls.some(c=>c.method==='setMyCommands'));
  const api=async(route,user='tech',method='GET',body)=>{const response=await fetch('http://127.0.0.1:'+port+route,{method,headers:{'X-Portal-Token':user,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,data:await response.json()}};
  const link='/api/clinic/doctors/d1/telegram',act=(action,extra={})=>api(link,'c','POST',{action,...extra});
  assert.equal((await api(link,'foreign')).status,404);
  assert.equal((await api(link,'w')).status,403);
  let seq=40;
  const handles={10:'Doctor_Test',20:'Another_Doctor'};
  const tgUser=id=>({id,username:handles[id],first_name:'Тест '+id});
  const chat={id:-1001,type:'supergroup'};
  function message(from,where,text,reply){const id=++seq;child.send({update_id:id,message:{message_id:id,chat:where,from:tgUser(from),text,...(reply?{reply_to_message:{message_id:reply}}:{})}});return id}
  const sendAndMatch=(start,pred)=>until(()=>calls.slice(start).find(pred));
  async function pickMenuButton(card,from,data){
    assert(card.body.reply_markup.inline_keyboard.flat().some(button=>button.callback_data===data));
    const id=++seq,start=calls.length;
    child.send({update_id:id,callback_query:{id:String(id),from:tgUser(from),message:{chat,message_id:card.messageId,from:{id:999,is_bot:true}},data}});
    return sendAndMatch(start,call=>call.method==='sendMessage'&&call.body.chat_id===chat.id);
  }
  message(10,chat,'/menu');
  const menu=await sendAndMatch(0,c=>c.method==='sendMessage'&&c.body.text.startsWith('Тест 10 открывает меню.'));
  const picker=await pickMenuButton(menu,10,'tgquick:status');
  assert.equal(picker.body.text,'Тест 10 открывает список заказов.\n\nВыберите заказ');
  const selected=await pickMenuButton(picker,20,'tgorder:status:SKIP');
  assert.match(selected.body.text,/^Тест 20 выбирает заказ №SKIP\.\nПациент:/);
  const another=await pickMenuButton(picker,10,'tgorder:status:RETURN');
  assert.match(another.body.text,/^Тест 10 выбирает заказ №RETURN\./);
  assert(!calls.some(c=>['editMessageText','editMessageReplyMarkup','deleteMessage'].includes(c.method)&&c.body.message_id===picker.messageId));
  const help=await pickMenuButton(menu,20,'tgquick:human');
  assert.match(help.body.text,/^Тест 20 вызывает сотрудника лаборатории\./);
  const endpoint='/api/auth/password-change',change=await api(endpoint,'c','POST',{password:'New-Clinic-Password'});
  assert.equal(change.status,200);assert.match(change.data.code,/^\d{6}$/);
  message(20,{...chat,id:-1002},'/password '+change.data.code);
  await until(()=>calls.some(c=>c.body.text?.includes('не подходит для этого чата')));
  assert.equal((await api(endpoint+'?id='+change.data.id,'c')).data.state,'pending');
  message(20,chat,'/password '+change.data.code);
  await until(()=>calls.some(c=>c.body.text==='Пароль изменён.'));
  assert.equal((await api(endpoint+'?id='+change.data.id,'c')).data.state,'confirmed');
  assert.equal((await api('/api/auth/login','','POST',{email:'clinic@example.test',password:'New-Clinic-Password'})).status,200);
  const visit=await api('/api/auth/clinic-access','chief','POST',{clinicId:'c'});
  assert.equal(visit.status,200);
  const chiefAct=(action,extra={})=>api(link,visit.data.token,'POST',{action,...extra});
  assert.equal((await chiefAct('handle',{handle:'@Doctor_Test'})).status,200);
  assert.equal((await api(link,'c')).data.handle,'doctor_test');
  for(const action of ['invite','unlink','confirm'])assert.equal((await chiefAct(action)).status,403);
  const invite=(await act('invite')).data.url;
  message(10,{id:10,type:'private'},'/start '+new URL(invite).searchParams.get('start'));
  await until(()=>calls.some(c=>c.body.text?.startsWith('Аккаунт найден')));
  const candidate=(await api(link,'c')).data;
  assert.equal(candidate.state,'confirm');
  assert.equal((await chiefAct('confirm',{confirmKey:candidate.confirmKey})).status,403);
  assert.equal((await act('confirm',{confirmKey:'wrong'})).status,409);
  assert.equal((await act('confirm',{confirmKey:candidate.confirmKey})).data.state,'linked');
  assert.equal((await chiefAct('handle',{handle:'@Different_Doctor'})).status,409);
  assert.equal((await chiefAct('unlink')).status,403);
  assert.equal((await api(link,visit.data.token)).data.state,'linked');
  assert.equal((await act('unlink')).data.state,'none');
  assert.equal((await act('handle',{handle:'https://t.me/example/extra'})).status,400);
  const saved=await act('handle',{handle:' https://t.me/DOCTOR_test '});
  assert.deepEqual(saved.data,{state:'saved',handle:'doctor_test'});
  assert.equal((await api('/api/clinic/doctors/d2/telegram','c','POST',{action:'handle',handle:'@Doctor_Test'})).status,409);
  async function toReview(id,fileId=files[id][0].id){
    const submit=await api('/api/orders/'+id+'/cad-review','w','POST',{action:'submit',fileId});
    assert.equal(submit.status,201,JSON.stringify(submit));
    const s=(await api('/api/portal')).data,detail=s.orderOverrides[id];
    const change=qualityApprovalChange({...s.orders.find(o=>o.id===id),...detail},'cad',new Date().toISOString());
    const save=await api('/api/portal/orderOverrides','tech','PUT',{...s.orderOverrides,[id]:{...detail,...change}});
    assert.equal(save.status,200,JSON.stringify(save));
  }
  async function press(card,from,where,action){
    const item=card.body.reply_markup.inline_keyboard.flat().find(b=>b.callback_data?.startsWith('cad:'+action+':'));
    const id=String(++seq),start=calls.length;
    child.send({update_id:seq,callback_query:{id,from:tgUser(from),message:{chat:where,message_id:card.messageId},data:item.callback_data}});
    return sendAndMatch(start,c=>c.method==='answerCallbackQuery'&&c.body.callback_query_id===id);
  }
  const cards=()=>calls.filter(c=>c.method==='sendMessage'&&c.body.text?.startsWith('<b>CAD на согласовании'));
  await toReview('SKIP');
  assert.equal((await api('/api/portal')).data.orderOverrides.SKIP.stage,'Изготовление');
  assert.equal(cards().length,0);
  child.send({quiet:true});
  await until(()=>quietClock===true);
  await toReview('APPROVE');
  for(let n=0;n<100;n++){
    const saved=JSON.parse(await fs.readFile(path.join(data,'telegram-bot.json'),'utf8'));
    if(Object.keys(saved.cadOutbox||{}).length)break;
    await delay(15);
  }
  assert.ok(Object.keys(JSON.parse(await fs.readFile(path.join(data,'telegram-bot.json'),'utf8')).cadOutbox||{}).length);
  assert.equal(cards().length,0);
  child.send({quiet:false});
  const first=await until(()=>cards()[0]),keys=first.body.reply_markup.inline_keyboard.flat();
  assert.deepEqual(keys.map(b=>b.text),['Открыть КАД','Согласовать КАД','Отправить КАД на доработку']);
  const previewUrl=new URL('/assets/cad-example.html',keys[0].url).href;
  const demoData='cad-demo:approve:doctor_test';
  const demoMessage={chat,message_id:370,from:{id:999},reply_markup:{inline_keyboard:[
    [{text:'Открыть КАД',url:previewUrl}],[{text:'Согласовать КАД',callback_data:demoData}]]}};
  async function pressDemo(from,message){
    const id=String(++seq),start=calls.length;
    child.send({update_id:seq,callback_query:{id,from:tgUser(from),message,data:demoData}});
    return (await sendAndMatch(start,c=>c.method==='answerCallbackQuery'&&c.body.callback_query_id===id)).body.text;
  }
  assert.match(await pressDemo(20,demoMessage),/@doctor_test/);
  assert.match(await pressDemo(10,{...demoMessage,reply_markup:{inline_keyboard:[]}}),/закрыт/);
  assert.match(await pressDemo(10,demoMessage),/согласован/);
  assert(calls.some(c=>c.method==='editMessageText'&&c.body.message_id===370&&c.body.reply_markup.inline_keyboard.flat().length===1));
  assert.equal((await api('/api/portal')).data.orderOverrides.APPROVE.cadReview.status,'pending');
  const token=new URL(keys[0].url).searchParams.get('token');
  const open=()=>fetch('http://127.0.0.1:'+port+'/api/cad-preview/'+token);
  assert.match(await (await open()).text(),/Fixture model/);
  assert.match((await press(first,20,chat,'ok')).body.text,/назначенному врачу/);
  assert.match((await press(first,10,{...chat,id:-1002},'ok')).body.text,/закрыта/);
  assert.match((await press(first,10,chat,'ok')).body.text,/согласован/);
  assert.equal((await open()).status,410);
  assert.match((await press(first,10,chat,'fix')).body.text,/закрыта/);
  assert.equal((await api(link,'c')).data.state,'linked');
  handles[10]='Renamed_Doctor';handles[20]='Doctor_Test';
  await toReview('RETURN');
  const second=await until(()=>cards()[1]);
  assert.match((await press(second,20,chat,'fix')).body.text,/назначенному врачу/);
  await press(second,10,chat,'fix');
  const prompt=await until(()=>calls.find(c=>c.body.reply_markup?.force_reply));
  assert.ok(prompt.body.text.startsWith('<a href="tg://user?id=10">Сергей Михайлович</a>, что нужно изменить в CAD заказа '));
  message(20,chat,'Комментарий другого участника',prompt.messageId);
  message(10,chat,'Исправить контакт у 11 зуба',prompt.messageId);
  await until(()=>calls.find(c=>c.method==='editMessageText'&&c.body.text.includes('Исправить контакт')));
  const final=(await api('/api/portal')).data;
  assert.equal(final.orderOverrides.APPROVE.cadReview.reviewedBy,doctors[0].name);
  assert.equal(final.orderOverrides.RETURN.stage,'Моделирование');
  assert.equal(final.orderOverrides.RETURN.cadReview.comment,'Исправить контакт у 11 зуба');
  assert(final.orderHistory.some(e=>e.action==='cad_review_returned'&&e.comment==='Исправить контакт у 11 зуба'));
  assert.equal(cards().length,2);
  async function receiptLink(card,revision){
    const receipt=await until(()=>calls.find(call=>call.method==='editMessageText'&&call.body.message_id===card.messageId));
    assert.match(receipt.body.text,new RegExp('версия '+revision));
    const buttons=receipt.body.reply_markup.inline_keyboard.flat();
    assert.deepEqual(buttons.map(b=>b.text),['Открыть КАД']);
    assert.equal(buttons[0].callback_data,undefined);
    const token=new URL(buttons[0].url).searchParams.get('token');
    return 'http://127.0.0.1:'+port+'/api/cad-preview/'+token;
  }
  assert.equal(await (await fetch(await receiptLink(first,1))).text(),html);
  const oldPreview=await receiptLink(second,1);
  await toReview('RETURN',revisedId);
  const revised=await until(()=>cards()[2]);
  const decision=await api('/api/orders/RETURN/cad-review','c','POST',{action:'approve',fileId:revisedId,revision:2});
  assert.equal(decision.status,200);
  assert.equal(await (await fetch(await receiptLink(revised,2))).text(),'Revised model');
  assert.equal(await (await fetch(oldPreview)).text(),html);
  assert.match((await press(second,10,chat,'ok')).body.text,/закрыта/);
  const delivery=await pickMenuButton(picker,10,'tgorder:status:DELIVERY');
  assert.match(delivery.body.text,/Пациент Тестовый Иванович/);
  const receiptButton=delivery.body.reply_markup.inline_keyboard.flat().find(button=>button.text==='Подтвердить получение');
  assert.ok(receiptButton);
  async function receive(from,where){
    const id=String(++seq),start=calls.length;
    child.send({update_id:seq,callback_query:{id,from:tgUser(from),message:{chat:where,message_id:delivery.messageId},data:receiptButton.callback_data}});
    return sendAndMatch(start,call=>call.method==='answerCallbackQuery'&&call.body.callback_query_id===id);
  }
  assert.match((await receive(20,chat)).body.text,/врач заказа/);
  assert.match((await receive(10,{...chat,id:-1002})).body.text,/устарела/);
  assert.equal((await api('/api/portal')).data.orderOverrides.DELIVERY.stage,'В доставке');
  assert.match((await receive(10,chat)).body.text,/Получение подтверждено/);
  assert.equal((await api('/api/portal')).data.orderOverrides.DELIVERY.stage,'Принято доктором');
  assert.match((await receive(10,chat)).body.text,/уже принята/);
  assert.equal((await act('unlink')).data.state,'none');
});
