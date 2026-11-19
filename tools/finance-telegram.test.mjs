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
  assert.equal(sent.at(-1).rows.at(-1)[0].url,'https://createdental.io/technician/finance');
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
