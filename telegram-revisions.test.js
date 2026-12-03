import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {pathToFileURL} from 'node:url';
test('Harry serves status and human contact while rejecting retired order actions, including pending edits',()=>{
 const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'cd-telegram-revisions-')),data=path.join(temporary,'.data');fs.mkdirSync(data);
 const orders=['MULTI','NATURAL'].map(id=>({id,clinicId:'a',clinic:'Test Clinic',patient:'Тестовый Пациент',work:'Несколько услуг (2)',material:'Вкладка культевая · Вкладка культевая',status:'Новый',sum:'7 000 ₽',date:'30.11.2026',createdAt:'2026-10-22T12:00:00Z',variants:[{work:'Вкладки',workOption:'Вкладка культевая',selectedTeeth:[11],toothMode:'Одиночка',unitPrice:3500},{work:'Вкладки',workOption:'Вкладка культевая',selectedTeeth:[21],toothMode:'Одиночка',unitPrice:3500}]}));
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders,orderOverrides:{},clients:[{id:'a',name:'Test Clinic',originalName:'Test Clinic',approved:true,telegramCode:'CD-CL-12345678'}],employees:[],clientRequests:[],tasks:[],orderHistory:[],payrollVersion:1,salaryAccruals:[]}));
 const source=`
 import assert from 'node:assert/strict';import fs from 'node:fs';
 const {createTelegramBridge,telegramInternals}=await import(${JSON.stringify(pathToFileURL(path.resolve('telegram-bot.js')).href)});
 const {portalSnapshot}=await import(${JSON.stringify(pathToFileURL(path.resolve('portal-data.js')).href)});
 const message={message_id:1,chat:{id:123,type:'group'}},from={id:42,first_name:'Tester'};
 const item={id:'natural',chatId:'123',clinicId:'a',userId:'42',actor:'Tester',analysis:telegramInternals.normalizeAnalysis({intent:'update_order',orderId:'NATURAL',fields:{teeth:[12]}}),orderId:'NATURAL',attachments:[],createdAt:new Date().toISOString(),expiresAt:Date.now()+3600000};
 fs.writeFileSync('.data/telegram-bot.json',JSON.stringify({bindings:{a:{chatId:'123'}},pending:{natural:item}}));
 const callbacks=['tgquick:new','tgquick:file','tgquick:edit','tgquick:cancel','tgnew:finish','tglarge:MULTI','tgcad:approve:MULTI','tgquick:status','tgorder:status:MULTI','tgquick:human','tgoldedit:teeth:MULTI','tgoldvariant:teeth:MULTI|1','tgoldchoice:MULTI:teeth|reset','tgoldchoice:MULTI:teeth|22','tgoldchoice:MULTI:teeth|done','tgconfirm:natural','tgvariant:natural:0'];
 const updates=callbacks.map((data,index)=>({update_id:index+1,callback_query:{id:String(index+1),from,message,data}}));
 for(const text of ['/new','/edit','/file','/due','/cancel','/menu@fake_bot','/status@fake_bot','/status@fake_bot NATURAL','/status FOREIGN','/human@fake_bot'])updates.push({update_id:updates.length+1,message:{...message,from,text}});
 const photo=[{file_id:'photo'}],document={file_id:'file'};
 const mediaUpdates=[
   {document},{photo,media_group_id:'album',caption:'Снимки'},{photo,media_group_id:'album'},{photo,media_group_id:'album'},
   {document,caption:'/menu'},{video:{file_id:'video'},caption:'/status'},{sticker:{file_id:'sticker'}},
   {photo,chat:{id:789,type:'supergroup',title:'CD-CL-12345678'}}
 ].map((media,i)=>({update_id:updates.length+i+1,message:{...message,from,message_id:100+i,...media}}));
 mediaUpdates.push({update_id:updates.length+mediaUpdates.length+1,edited_message:{...message,from,message_id:101,photo,caption:'/human'}});
 const sent=[],repaired=[],registered=[];let poll=0,mediaStart,bridge,done;const completed=new Promise(resolve=>done=resolve);
 globalThis.fetch=async(url,options)=>{assert.ok(String(url).startsWith('https://api.telegram.org/'),'No real external calls in tests');const method=String(url).split('/').at(-1),body=JSON.parse(options.body||'{}');let result=true;
 if(method==='editMessageReplyMarkup')repaired.push(body);
 if(method==='setMyCommands')registered.push(...body.commands.map(command=>command.command));
 if(method==='getMe')result={id:1,username:'fake_bot'};
 if(method==='getUpdates'){
   poll++;
   if(poll===1)result=updates;
   else if(poll===2){mediaStart=sent.length;result=mediaUpdates;}
   else{bridge.stop();done();result=[];}
 }
 if(method==='sendMessage'||method==='editMessageText'){sent.push(body);result={message_id:sent.length,chat:{id:123}};}
 return new Response(JSON.stringify({ok:true,result}),{headers:{'Content-Type':'application/json'}});};
 bridge=createTelegramBridge();assert.equal(await bridge.start(),true);await completed;
 const snapshot=portalSnapshot();
 assert.equal(snapshot.clientRequests.length,0);
 assert.equal(snapshot.orders.length,2);
 assert.deepEqual(snapshot.orders[0].variants.map(row=>row.selectedTeeth),[[11],[21]]);
 assert.ok(sent.some(m=>m.text.includes('Статус: Новый')));
 assert.ok(sent.some(m=>m.text.includes('@CreateDental_io')));
 assert.equal(sent.length,mediaStart,'Attachments, album items and caption edits must not generate chat replies');
 for(const row of sent.flatMap(m=>m.reply_markup?.inline_keyboard.flat()||[]))assert.match(row.callback_data,/^(tgquick:(status|human)|tgorder:status:)/);
 assert.ok(sent.some(m=>m.reply_markup?.inline_keyboard.flat().map(b=>b.callback_data).join(',')==='tgquick:status,tgquick:human'));
 const list=sent.find(m=>m.text==='Tester открывает список заказов.\\n\\nВыберите заказ');
 assert.ok(list);
 assert.deepEqual(list.reply_markup.inline_keyboard.map(([b])=>b.callback_data).sort(),['tgorder:status:MULTI','tgorder:status:NATURAL']);
 assert.ok(sent.some(m=>m.text.startsWith('Tester выбирает заказ №MULTI.')&&m.text.includes('Статус: Новый')&&m.text.includes('Срок: 30.11.2026')));
 assert.ok(sent.some(m=>m.text.startsWith('Tester выбирает заказ №NATURAL.')&&m.text.includes('Статус: Новый')));
 assert.ok(sent.some(m=>m.text.startsWith('Tester запрашивает статус заказа.\\n\\nЗаказ с таким номером не найден')));
 const menuIndex=sent.findIndex(m=>m.text==='Tester открывает меню.\\n\\nЧто нужно сделать?');
 assert.notEqual(menuIndex,-1);
 assert.deepEqual(sent[menuIndex].reply_markup.inline_keyboard,[[{text:'🔎 Статус заказа',callback_data:'tgquick:status'},{text:'👤 Позвать человека',callback_data:'tgquick:human'}]]);
 assert.deepEqual(repaired.find(m=>m.message_id===menuIndex+1)?.reply_markup,sent[menuIndex].reply_markup);
 assert.deepEqual(registered,['menu']);
 assert.equal(sent.filter(m=>m.text.includes('@CreateDental_io')).length,2);
 const after={...snapshot,orderOverrides:{...snapshot.orderOverrides,MULTI:{stage:'В доставке'}}};
 const count=sent.length;
 await bridge.notifyStageChanges(snapshot,after);await bridge.notifyStageChanges(after,after);
 assert.equal(sent.length,count,'Delivery and repeated snapshots must not notify the clinic');
 assert.equal(bridge.status().lastError,'');console.log('Telegram position flow passed');
 `;
 try{const output=execFileSync(process.execPath,['--input-type=module','-e',source],{cwd:temporary,env:{...process.env,PORTAL_DATABASE_URL:'',DATABASE_URL:'',TELEGRAM_BOT_TOKEN:'fake',YANDEX_SPEECHKIT_API_KEY:'fake',YANDEX_GPT_API_KEY:'fake',YANDEX_FOLDER_ID:'fake',TELEGRAM_HTTP_PROXY_URL:''},encoding:'utf8',timeout:10000});assert.match(output,/Telegram position flow passed/);}finally{fs.rmSync(temporary,{recursive:true,force:true});}
});
