import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createFinanceTelegram,createFinanceTelegramBridge} from '../finance-telegram.js';
import {createOwnerStore} from '../owner-store.js';

const chief='chief',chat={id:12,type:'private'},from={id:12,first_name:'Эмиль',last_name:'Техник',username:'fixture_chief'};
const status=code=>error=>error.status===code;

test('private verified Telegram can create, list, edit and delete the same website expenses',async t=>{
  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'finance-bot-'));
  t.after(()=>fs.rm(temporary,{recursive:true,force:true}));
  const ledger=createOwnerStore({file:path.join(temporary,'owner-finance.json')});
  const state={bindings:{},pairings:{},drafts:{}},sent=[],answers=[];
  const bot=createFinanceTelegram({
    state:()=>state,save:async()=>{},username:()=>'FinanceTestBot',ledger,
    clock:()=>Date.parse('2026-11-20T10:00:00Z'),accountExists:id=>id===chief,
    send:async(_chatId,text,extra,mirror)=>{assert.equal(_chatId,chat.id);assert.equal(mirror,false);sent.push({text,rows:extra.reply_markup.inline_keyboard});},
    answer:async(_id,text)=>answers.push(text)
  });
  const push=text=>bot.message({chat,from,text});
  const action=(data,sender=from)=>bot.callback({id:'callback',message:{chat},from:sender,data});
  const button=label=>sent.at(-1).rows.flat().find(item=>item.text===label)?.callback_data;
  const press=label=>{const data=button(label);assert.ok(data,label);return action(data);};

  await assert.rejects(bot.manage('worker',{action:'start'}),status(403));
  await bot.callback({id:'group',message:{chat:{id:-20,type:'group'}},from,data:'fx:list'});
  assert.match(answers.at(-1),/закрыт/);
  await push('/expenses');
  assert.match(sent.at(-1).text,/Подключите Telegram/);
  assert.equal(sent.at(-1).rows[0][0].url,'https://createdental.io/technician/profile');
  const pairing=await bot.manage(chief,{action:'start'});
  const start=new URL(pairing.link).searchParams.get('start');
  await push('/start '+start);
  const code=sent.at(-1).text.match(/\b\d{6}\b/)[0];
  assert.equal(sent.at(-1).rows[0][0].url,'https://createdental.io/technician/profile');
  await assert.rejects(bot.manage(chief,{action:'confirm',code:code==='111111'?'111112':'111111'}),status(400));
  assert.equal((await bot.manage(chief,{action:'confirm',code})).connected,true);
  await assert.rejects(bot.manage(chief,{action:'confirm',code}),status(400));

  await push('/expenses');
  assert.deepEqual(sent.at(-1).rows.map(row=>row.map(button=>button.text)),[['Добавить расход']]);
  await press('Добавить расход');
  await push('30.02.2026');
  assert.match(sent.at(-1).text,/Укажите дату/);
  await push('19.11.2026');
  await press('Материалы');
  await push('1 750,50');
  await push('Покупка красок');
  assert.match(sent.at(-1).text,/Проверьте расход/);
  const save=button('Сохранить');
  await action(save);
  await action(save);
  let journal=await ledger.read();
  assert.equal(journal.expenses.length,1);
  const [expense]=journal.expenses;
  assert.equal(expense.amount,1750.5);
  assert.equal(expense.date,'2026-11-19');
  assert.equal(expense.note,'Покупка красок');
  assert.deepEqual(expense.createdBy,{source:'telegram',name:'Эмиль Техник',username:'fixture_chief',telegramId:'12'});
  assert.equal(journal.audit[0].actor,chief);
  await action('fx:list:2026-11');
  assert.match(sent.at(-1).text,/1.750,5/s);
  await action('fx:open:'+expense.id);
  assert.match(sent.at(-1).text,/Добавил: Эмиль Техник \(@fixture_chief\) · Telegram/);
  await press('Изменить');
  await action(sent.at(-1).rows.flat().find(item=>item.text.startsWith('Оставить')).callback_data);
  await press('Материалы');
  await push('2100');
  await push('Краски и кисти');
  await action(button('Сохранить'),{id:12,first_name:'Новое имя'});
  journal=await ledger.read();
  assert.equal(journal.expenses[0].id,expense.id);
  assert.equal(journal.expenses[0].amount,2100);
  assert.deepEqual(journal.expenses[0].createdBy,expense.createdBy);

  await action('fx:open:'+expense.id);
  await press('Удалить');
  await press('Отмена');
  assert.equal((await ledger.read()).expenses.length,1);
  await action('fx:open:'+expense.id);
  await press('Удалить');
  await press('Да, удалить');
  assert.equal((await ledger.read()).expenses.length,0);

  await press('Добавить расход');
  await push('20.11.2026');
  await press('Материалы');
  await push('90');
  await push('Кисть');
  await action(button('Сохранить'),{id:12,first_name:'Эмиль'});
  const [withoutUsername]=(await ledger.read()).expenses;
  await action('fx:open:'+withoutUsername.id);
  assert.match(sent.at(-1).text,/Добавил: Эмиль \(ID 12\) · Telegram/);
  await bot.manage(chief,{action:'disconnect'});
  await action('fx:list');
  assert.match(answers.at(-1),/закрыт/);
});

test('the separate token is verified, stored privately and survives restart',async t=>{
  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'finance-telegram-config-'));
  const file=path.join(temporary,'bot.json'),updates=[],messages=[];
  const token='123456:'+('X'.repeat(30));
  const transport=async(url,options)=>{
    assert.equal(new URL(url).hostname,'api.telegram.org');
    const method=url.split('/').at(-1);
    const body=JSON.parse(options.body);
    let result=true;
    if(method==='getMe')result={id:123456,is_bot:true,username:'FinanceTestBot'};
    if(method==='getWebhookInfo')result={url:''};
    if(method==='sendMessage')messages.push(body);
    if(method==='getUpdates'){
      await new Promise(resolve=>setTimeout(resolve,10));
      result=updates.splice(0);
    }
    return new Response(JSON.stringify({ok:true,result}));
  };
  const args={file,ledger:{},accountExists:id=>id===chief,otherBotIds:()=>['654321'],transport};
  const bridge=createFinanceTelegramBridge(args),restored=createFinanceTelegramBridge(args);
  t.after(async()=>{bridge.stop();restored.stop();await fs.rm(temporary,{recursive:true,force:true});});
  assert.equal((await bridge.manage(chief,null)).available,false);
  await assert.rejects(bridge.manage(chief,{action:'configure',token:'654321:'+('X'.repeat(30))}),/другим ботом/);
  const configured=await bridge.manage(chief,{action:'configure',token});
  assert.deepEqual(configured,{available:true,connected:false,pending:false,url:'https://t.me/FinanceTestBot',health:''});
  const {link}=await bridge.manage(chief,{action:'start'});
  updates.push({update_id:10,message:{chat,from,text:'/start '+new URL(link).searchParams.get('start')}});
  for(let i=0;i<60&&!messages.length;i++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(messages.length,1);
  const code=messages[0].text.match(/\b\d{6}\b/)[0];
  assert.equal((await bridge.manage(chief,{action:'confirm',code})).connected,true);
  bridge.stop();
  assert.equal((await fs.stat(file)).mode&0o777,0o600);
  assert.equal((await restored.manage(chief,null)).connected,true);
});

import {expenseDraftFromAnalysis,createExpenseInterpreter,transcribeExpenseAudio} from '../finance-assistant.js';
const today='2026-11-24';
const parsed=fields=>expenseDraftFromAnalysis({fields,categoryCertain:true},today);
test('expense extraction validates quantities and kopecks without inventing missing numbers or categories',()=>{
  assert.deepEqual(parsed({note:'Гипс',category:'Материалы',quantity:3,unitPrice:1200}),{fields:{note:'Гипс',date:today,category:'Материалы',quantity:3,unitPrice:1200,amount:3600},question:''});
  const total=parsed({note:'Гипс 5 кг',amount:3600,category:'Материалы'});
  assert.equal(total.fields.quantity,undefined);assert.equal(total.fields.unitPrice,undefined);assert.equal(total.question,'');
  assert.match(parsed({note:'Гипс',quantity:3}).question,/общую сумму/);
  assert.match(parsed({note:'Гипс',quantity:3,unitPrice:1200,amount:1200}).question,/не совпадает/);
  assert.match(parsed({note:'Гипс',quantity:3,amount:100}).question,/не делится/);
  assert.match(parsed({note:'Гипс',unitPrice:1200}).question,/Сколько/);
  assert.equal(parsed({note:'Гипс',quantity:3,unitPrice:0.1}).fields.amount,0.3);
  assert.equal(parsed({note:'Гипс',quantity:3,amount:3600}).fields.unitPrice,1200);
  assert.equal(expenseDraftFromAnalysis({fields:{note:'Покупка',amount:800,category:'Прочее'},categoryCertain:false},today).fields.category,undefined);
  assert.equal(parsed({note:'Гипс',amount:800,date:'2026-11-25'}).fields.date,undefined);
  assert.match(expenseDraftFromAnalysis({fields:{note:'Расход',amount:20},foreignCurrency:true},today).question,/рублях/);
  assert.match(expenseDraftFromAnalysis({fields:{note:'Расход',amount:200},multiple:true},today).question,/каждый отдельно/);
});

test('voice drafts require confirmation, allow correction and retain quantity in the shared ledger',async t=>{
  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'arthur-voice-test-'));t.after(()=>fs.rm(temporary,{recursive:true,force:true}));
  const ledger=createOwnerStore({file:path.join(temporary,'ledger.json')});
  const state={bindings:{chief:{bot:'ArthurTestBot',chatId:'12'}},pairings:{},drafts:{}},sent=[];
  let transcriptions=0,analyses=0,allowed=true;
  const bot=createFinanceTelegram({state:()=>state,save:async()=>{},username:()=>'ArthurTestBot',ledger,accountExists:id=>id===chief&&allowed,clock:()=>Date.parse(today+'T12:00:00Z'),send:async(id,text,extra)=>sent.push({text,rows:extra.reply_markup.inline_keyboard}),answer:async()=>{},
    transcribe:async()=>{transcriptions++;return 'Три упаковки гипса по 1200 рублей';},
    interpret:async(text,context)=>{analyses++;if(text==='сбой')throw new Error('private provider error');if(text==='непонятный расход')return expenseDraftFromAnalysis({fields:{note:'Расход',amount:800},categoryCertain:false},today);if(text==='три упаковки 1200')return {...parsed({note:'Гипс',quantity:3}),question:'1200 — за штуку или за всё?'};if(text==='по 1200'){assert.equal(context.previous.fields.quantity,3);return parsed({...context.previous.fields,unitPrice:1200,category:'Материалы'});}return parsed({note:'Гипс',category:'Материалы',quantity:text==='четыре упаковки'?4:3,unitPrice:1200});}
  });
  const message=text=>bot.message({chat,from,text});
  const action=data=>bot.callback({id:'q',message:{chat},from,data});
  const button=label=>{const value=sent.at(-1).rows.flat().find(b=>b.text===label)?.callback_data;assert.ok(value,label);return value;};
  await bot.message({chat:{id:99,type:'private'},from:{id:99},voice:{file_id:'secret'}});
  await bot.message({chat:{id:-1,type:'group'},from,voice:{file_id:'secret'}});
  assert.equal(transcriptions,0);assert.equal(analyses,0);
  await bot.message({chat,from,voice:{file_id:'voice'}});
  assert.equal(transcriptions,1);assert.match(sent.at(-1).text,/Распознал/);assert.match(sent.at(-1).text,/3 шт\. ×/);
  assert.equal((await ledger.read()).expenses.length,0);
  const stale=button('Сохранить');await action(button('Изменить'));await message('четыре упаковки');
  const confirm=button('Сохранить');await action(stale);assert.equal((await ledger.read()).expenses.length,0);
  await action(confirm);await action(confirm);
  let [expense]=(await ledger.read()).expenses;assert.equal(expense.quantity,4);assert.equal(expense.unitPrice,1200);assert.equal(expense.amount,4800);
  // Editing an existing website expense must preserve quantity and unit price.
  await action('fx:edit:'+expense.id);
  for(let i=0;i<4;i++)await action(sent.at(-1).rows.flat().find(b=>b.text.startsWith('Оставить')).callback_data);
  await action(button('Сохранить'));[expense]=(await ledger.read()).expenses;assert.equal(expense.quantity,4);assert.equal(expense.unitPrice,1200);
  await message('непонятный расход');assert.equal(state.drafts.chief.step,'category');assert.ok(!sent.at(-1).rows.flat().some(b=>b.text==='Сохранить'));
  await action(button('Связь и сервисы'));assert.equal(state.drafts.chief.step,'review');await action(button('Категория'));await action(button('Прочее'));await action(button('Сохранить'));
  assert.equal((await ledger.read()).expenses.at(-1).category,'Прочее');
  await message('три упаковки 1200');assert.match(sent.at(-1).text,/за штуку/);assert.equal(state.drafts.chief.step,'clarify');
  await message('по 1200');assert.equal(state.drafts.chief.fields.amount,3600);
  await message('сбой');assert.doesNotMatch(sent.at(-1).text,/private provider/);assert.equal(state.drafts.chief.fields.amount,3600);
  await action(button('Добавить расход'));assert.equal(state.drafts.chief.quick,undefined);assert.equal(state.drafts.chief.step,'date');
  await message('/cancel');assert.equal(state.drafts.chief,undefined);
  allowed=false;await bot.message({chat,from,voice:{file_id:'voice'}});assert.equal(transcriptions,1);
});

test('speech and interpretation adapters limit input and send only draft text to providers',async()=>{
  let calls=0;
  const secret=async name=>name==='YANDEX_FOLDER_ID'?'folder':'test-key';
  const text=await transcribeExpenseAudio(Buffer.from('fixture'),{secret,split:async()=>[Buffer.from('one'),Buffer.from('two')],transport:async(url,options)=>{assert.match(url,/stt:recognize/);assert.equal(options.headers['Content-Type'],'application/ogg');calls++;return new Response(JSON.stringify({result:calls===1?'Три упаковки гипса':'по 1200 рублей'}));}});
  assert.equal(text,'Три упаковки гипса по 1200 рублей');assert.equal(calls,2);
  await assert.rejects(transcribeExpenseAudio(Buffer.alloc(10*1024*1024+1),{secret}),/10 МБ/);
  await assert.rejects(transcribeExpenseAudio(Buffer.from('x'),{secret,split:async()=>[Buffer.from('x')],transport:async()=>new Response('{}',{status:500})}),/Не удалось распознать/);
  const interpret=createExpenseInterpreter({secret,transport:async(url,options)=>{const body=JSON.parse(options.body);assert.match(body.messages[0].text,/Не относить неизвестное/);assert.equal(JSON.parse(body.messages[1].text).text,text);return new Response(JSON.stringify({result:{alternatives:[{message:{text:JSON.stringify({fields:{note:'Гипс',quantity:3,unitPrice:1200,category:'Материалы'},categoryCertain:true})}}]}}));}});
  assert.equal((await interpret(text,{today})).fields.amount,3600);
  await assert.rejects(createExpenseInterpreter({secret:async()=>''})(text,{today}),/недоступен/);
});

test('Arthur uses current custom categories and never remaps stale category buttons',async t=>{
 const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'finance-categories-'));
 t.after(()=>fs.rm(temporary,{recursive:true,force:true}));
 const ledger=createOwnerStore({file:path.join(temporary,'ledger.json')});
 const change=async(type,name)=>ledger.change({type,name,version:(await ledger.read()).version},chief,new Set());
 for(let n=0;n<5;n++)await change('add-expense-category','Категория '+n);
 const state={bindings:{chief:{bot:'ArthurTestBot',chatId:'12'}},pairings:{},drafts:{}},sent=[];
 const bot=createFinanceTelegram({state:()=>state,save:async()=>{},username:()=>'ArthurTestBot',ledger,accountExists:id=>id===chief,clock:()=>Date.parse('2026-11-20T10:00:00Z'),send:async(_id,text,extra)=>sent.push({text,rows:extra.reply_markup.inline_keyboard}),answer:async()=>{},interpret:async(text,context)=>{
  assert.ok(context.categories.includes('Категория 4'));
  return expenseDraftFromAnalysis({fields:{note:'Покупка',amount:100,category:'Категория 4'},categoryCertain:true},today,context.categories);
 }});
 const push=text=>bot.message({chat,from,text});
 const action=data=>bot.callback({id:'callback',message:{chat},from,data});
 const button=label=>{const found=sent.at(-1).rows.flat().find(item=>item.text===label);assert.ok(found,label);return found.callback_data;};
 await push('/menu');await action(button('Добавить расход'));await action(button('Сегодня'));
 const old=button('Категория 4');assert.match(old,/cat11:/);
 await change('delete-expense-category','Материалы');
 await action(old);assert.equal(state.drafts.chief.fields.category,'Категория 4');
 await push('100');await push('Курьер');
 await change('delete-expense-category','Категория 4');
 await action(button('Сохранить'));
 assert.equal((await ledger.read()).expenses.length,0);
 assert.equal(state.drafts.chief.step,'category');
 const deleted=button('Категория 3');
 await change('delete-expense-category','Категория 3');
 await action(deleted);
 assert.equal(state.drafts.chief.step,'category');
 assert.ok(!sent.at(-1).rows.flat().some(item=>item.text==='Категория 3'));
 await change('add-expense-category','Категория 4');
 await push('Запиши покупку');assert.equal(state.drafts.chief.fields.category,'Категория 4');
 assert.equal(expenseDraftFromAnalysis({fields:{note:'Покупка',amount:100,category:'Материалы'},categoryCertain:true},today,['Категория 4']).fields.category,undefined);
});
