import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {employeePayrollProfile,employeePayrollText} from './payroll-telegram.js';

const employee={id:'cad-1',name:'Иван',specialty:'CAD/CAM оператор',rank:4};
const accrual=(id,at,amount=251)=>({id,employeeId:employee.id,orderId:id,at,amount,rank:2,lines:[{service:'Коронка',units:2,rate:125.5,amount}]});
test('Telegram uses the shared ledger, keeps historical rank and Moscow month boundaries',()=>{
  const text=employeePayrollText(employee,{salaryAccruals:[accrual('OCT','2026-09-30T21:30:00Z'),accrual('SEP','2026-09-30T20:30:00Z',100),{...accrual('OTHER','2026-10-01T00:00:00Z',99999),employeeId:'other'}]},{now:'2026-10-01T00:00:00Z'});
  assert.match(text,/Ранг: 4 из 5/);
  assert.match(text,/Ранг при начислении: 2/);
  assert.match(text,/за текущий месяц: 251 ₽/);
  assert.match(text,/Всего начислено: 351 ₽/);
  assert.match(text,/2 ед\. × 125,5 ₽ = 251 ₽/);
  assert.doesNotMatch(text,/OTHER|99999|900 ₽/);
});
test('Telegram shows empty payroll and fallback rank without inventing earnings',()=>{
  assert.match(employeePayrollProfile({name:'Техник',specialty:'Препрод техник'}),/Препрод техник\nРанг: 1 из 5/);
  assert.match(employeePayrollText(employee,{salaryAccruals:[]}),/Всего начислено: 0 ₽/);
  assert.match(employeePayrollText(employee,{}),/Начислений пока нет/);
});
test('Telegram payroll stays within one message for large histories and service names',()=>{
  const items=Array.from({length:100},(_,index)=>({...accrual('CD-'+index,'2026-10-01T12:00:00Z'),lines:Array.from({length:10},()=>({service:'Услуга '.repeat(1000),units:32,rate:125.5,amount:4016}))}));
  const text=employeePayrollText(employee,{salaryAccruals:items});
  assert.ok(text.length<4096);
  assert.match(text,/Полная детализация/);
});

test('Real employee bot routes salary commands and profile buttons to the shared payroll without sending real messages',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'payroll-telegram-'));
  try{
    fs.mkdirSync(path.join(dir,'.data'));
    fs.writeFileSync(path.join(dir,'.data/portal.json'),JSON.stringify({employees:[{...employee,status:'active'}, {id:'other',name:'Другой',specialty:'CAM оператор',rank:5,status:'active'}],payrollVersion:1,salaryAccruals:[accrual('MY-ORDER',new Date().toISOString()),{...accrual('PRIVATE-OTHER',new Date().toISOString(),99999),employeeId:'other'}]}));
    fs.writeFileSync(path.join(dir,'bindings.json'),JSON.stringify({bindings:{[employee.id]:{chatId:101},other:{chatId:202}}}));
    const script=`
      const messages=[];
      let updates=[{update_id:1,message:{chat:{id:101,type:'private'},text:'/salary'}},{update_id:2,callback_query:{id:'p',data:'emp:profile',message:{chat:{id:101},message_id:1}}},{update_id:3,callback_query:{id:'s',data:'emp:earnings:'+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'}).slice(0,7),message:{chat:{id:202},message_id:2}}}];
      globalThis.fetch=async(url,options)=>{
        if(!String(url).startsWith('https://api.telegram.org/'))throw Error('Unexpected network request');
        const method=String(url).split('/').pop(),body=JSON.parse(options.body);let result=true;
        if(method==='getMe')result={id:1,username:'test'};
        if(method==='getUpdates'){result=updates;updates=[]}
        if(method==='sendMessage'||method==='editMessageText'){messages.push(body);result={message_id:messages.length}}
        return {ok:true,json:async()=>({ok:true,result})};
      };
      const {createEmployeeTelegramBridge}=await import(${JSON.stringify(pathToFileURL(path.resolve('employee-telegram-bot.js')).href)});
      const bridge=createEmployeeTelegramBridge({stateFile:'bindings.json'});await bridge.start();
      for(let i=0;i<100&&messages.length<3;i++)await new Promise(resolve=>setTimeout(resolve,10));
      await bridge.stop();console.log('RESULT:'+JSON.stringify(messages));
    `;
    const output=execFileSync(process.execPath,['--input-type=module','-e',script],{cwd:dir,encoding:'utf8',timeout:6000,env:{...process.env,EMPLOYEE_TELEGRAM_BOT_TOKEN:'test-only',TELEGRAM_HTTP_PROXY_URL:'',PORTAL_DATABASE_URL:'',DATABASE_URL:'',PORTAL_DATA_FILE:path.join(dir,'.data/portal.json')}});
    const messages=JSON.parse(output.split('RESULT:')[1].trim());
    assert.equal(messages.length,3);
    for(const message of messages.filter(item=>item.chat_id===101)){
      assert.match(message.text,/Ранг: 4 из 5/);
      assert.doesNotMatch(message.text,/PRIVATE-OTHER|99\s*999/);
    }
    assert.match(messages[0].text,/Начислено за/);
    assert.ok(messages[0].reply_markup.inline_keyboard.flat().some(button=>button.callback_data.startsWith('emp:earnings:')));
    assert.match(messages[2].text,/Коронка \(1\) — 99\s*999 ₽/);
    assert.doesNotMatch(messages[2].text,/PRIVATE-OTHER|251 ₽/);
    assert.doesNotMatch(messages[2].text,/MY-ORDER/);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

import {employeeTelegramChanges} from './employee-telegram-updates.js';
import {employeePayrollEntries} from './payroll-telegram.js';

const felixEmployee={...employee,originalName:'Иван',status:'active'};
const felixOrder=(id,extra={})=>({id,clinicId:'clinic',clinic:'Клиника',patient:'Иванов',work:'Реставрации',material:'PMMA коронка CAD/CAM',productionType:'digital',date:'01.12.2026',status:'Новый',teeth:[11],variants:[{work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[11],toothMode:'Одиночка',unitPrice:4000}],...extra});
const felixMessage=text=>({message:{chat:{id:101,type:'private'},text}});
const felixCallback=data=>({callback_query:{id:data,data,message:{chat:{id:101,type:'private'},message_id:1}}});
function runFelix(fixture,steps,{upload=false,afterUpload=''}={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'felix-workflow-'));
  try{
    fs.mkdirSync(path.join(dir,'.data'));
    fs.writeFileSync(path.join(dir,'.data/portal.json'),JSON.stringify({employees:[felixEmployee],orders:[],orderOverrides:{},tasks:[],salaryAccruals:[],payrollVersion:1,...fixture}));
    fs.writeFileSync(path.join(dir,'bindings.json'),JSON.stringify({bindings:{[employee.id]:{chatId:101}}}));
    const script=`
      import fs from 'node:fs';
      const {portalSnapshot,replacePortalCollection}=await import(${JSON.stringify(pathToFileURL(path.resolve('portal-data.js')).href)});
      const messages=[],files=[];let updates=${JSON.stringify(steps.map((item,index)=>({...item,update_id:index+1})))};
      globalThis.fetch=async(url,options={})=>{
        if(!String(url).startsWith('https://api.telegram.org/'))throw Error('Unexpected network request');
        if(String(url).includes('/file/bot'))return new Response('<html>CAD</html>');
        const method=String(url).split('/').pop(),body=JSON.parse(options.body);let result=true;
        if(method==='getMe')result={id:1,username:'test'};
        if(method==='getFile')result={file_path:'test.html'};
        if(method==='getUpdates'){result=updates;updates=[]}
        if(method==='sendMessage'||method==='editMessageText'){messages.push({...body,orders:portalSnapshot().orderOverrides,tasks:portalSnapshot().tasks});result={message_id:messages.length}}
        return {ok:true,json:async()=>({ok:true,result})};
      };
      const uploadCadFile=async ({order,name})=>{const file={id:'file-'+(files.length+1),name,orderId:order.id};files.push(file);${afterUpload};return {file}};
      uploadCadFile.findFile=async(orderId,fileId)=>files.find(file=>file.id===fileId&&file.orderId===orderId)||null;
      const {createEmployeeTelegramBridge}=await import(${JSON.stringify(pathToFileURL(path.resolve('employee-telegram-bot.js')).href)});
      for(const update of updates){const q=update.callback_query;if(q?.data.endsWith(':CURRENT')){const value=q.data;Object.defineProperty(q,'data',{get:()=>value.replace(':CURRENT',':'+(JSON.parse(fs.readFileSync('bindings.json','utf8')).pendingCad?.['101']?.nonce||'expired'))})}}
      const bridge=createEmployeeTelegramBridge({stateFile:'bindings.json',uploadCadFile:${upload?'uploadCadFile':'null'}});await bridge.start();
      for(let i=0;i<300;i++){let state;try{state=JSON.parse(fs.readFileSync('bindings.json','utf8'))}catch{}if(state?.offset===${steps.length})break;await new Promise(resolve=>setTimeout(resolve,10));}
      await bridge.stop();console.log('RESULT:'+JSON.stringify({messages,files,snapshot:portalSnapshot(),state:JSON.parse(fs.readFileSync('bindings.json','utf8'))}));
    `;
    const output=execFileSync(process.execPath,['--input-type=module','-e',script],{cwd:dir,encoding:'utf8',timeout:7000,env:{...process.env,EMPLOYEE_TELEGRAM_BOT_TOKEN:'test-only',TELEGRAM_HTTP_PROXY_URL:'',PORTAL_DATABASE_URL:'',DATABASE_URL:'',PORTAL_DATA_FILE:path.join(dir,'.data/portal.json')}});
    return JSON.parse(output.split('RESULT:')[1].trim());
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

test('Felix groups subworks, searches only assigned patients, pages results and opens /orders directly',()=>{
  const orders=[felixOrder('GROUP',{patient:'Петров',date:'30.11.2026',variants:[...felixOrder('G').variants,{work:'Планирование и диагностика',workOption:'Wax up цифровой',selectedTeeth:[12],toothMode:'Одиночка',unitPrice:2000}]}),felixOrder('PRIVATE',{patient:'Секретный'})];
  for(let i=0;i<12;i++)orders.push(felixOrder('ORDER-'+i,{patient:'Иванов '+i,date:'02.12.2026'}));
  const orderOverrides=Object.fromEntries(orders.map(order=>[order.id,{stage:'Подготовка',cadOperator:order.id==='PRIVATE'?'Другой':'Иван',cadOperatorStatus:'Ожидает принятия'}]));
  const result=runFelix({orders,orderOverrides},[felixMessage('/orders'),felixCallback('emp:group:GROUP_W1'),felixMessage('Иванов'),felixCallback('emp:search:1'),felixMessage('Секретный'),felixMessage('/menu')]);
  assert.equal(result.state.offset,6);
  const [list,group,search,page,empty,menu]=result.messages;
  assert.match(list.text,/Моя работа · 13 заказов/);
  assert.equal(list.reply_markup.inline_keyboard[0][0].callback_data,'emp:group:GROUP_W1');
  assert.doesNotMatch(group.text,/_W[12]/);
  assert.deepEqual(group.reply_markup.inline_keyboard.slice(0,2).map(row=>row[0].callback_data),['emp:detail:GROUP_W1','emp:detail:GROUP_W2']);
  assert.ok(search.reply_markup.inline_keyboard.flat().some(b=>b.callback_data==='emp:search:1'));
  assert.equal(page.reply_markup.inline_keyboard.filter(row=>row[0].callback_data.startsWith('emp:group:')).length,2);
  assert.match(empty.text,/нет/);
  assert.doesNotMatch(JSON.stringify(result.messages),/Секретный|emp:detail:PRIVATE/);
  assert.deepEqual(menu.reply_markup.inline_keyboard.flat().map(b=>b.callback_data),['emp:orders','emp:tasks','emp:salary','emp:settings']);
});

test('Felix task actions cannot skip review, self-approve, alter another assignee or use disabled account',()=>{
  const tasks=[{id:'task-1',title:'Проверить',assigneeId:employee.id,status:'backlog',priority:'normal'},{id:'other-task',title:'Чужая',assigneeId:'other',status:'backlog',priority:'normal'}].map(task=>({...task,assigneeName:'Иван',createdAt:'2026-11-01T12:00:00Z',updatedAt:'2026-11-01T12:00:00Z'}));
  const result=runFelix({tasks},[felixCallback('emp:taskstatus:task-1:done'),felixCallback('emp:taskstatus:other-task:in_progress'),felixCallback('emp:taskstatus:task-1:in_progress'),felixCallback('emp:taskstatus:task-1:review'),felixCallback('emp:taskstatus:task-1:done')]);
  assert.equal(result.snapshot.tasks.find(t=>t.id==='task-1').status,'review');
  assert.equal(result.snapshot.tasks.find(t=>t.id==='other-task').status,'backlog');
  assert.equal(result.messages[0].tasks.find(t=>t.id==='task-1').status,'backlog');
  const disabled=runFelix({tasks,employees:[{...felixEmployee,status:'disabled'}]},[felixCallback('emp:taskstatus:task-1:in_progress')]);
  assert.equal(disabled.snapshot.tasks.find(t=>t.id==='task-1').status,'backlog');
});

test('Felix keeps CAD upload in modelling, confirms the replacement file and makes stale confirmation harmless',()=>{
  const document=name=>({message:{chat:{id:101,type:'private'},document:{file_name:name,file_id:'telegram-file',mime_type:'text/html',file_size:100}}});
  const fixture={orders:[felixOrder('CAD')],orderOverrides:{CAD:{stage:'Моделирование',cadOperator:'Иван',cadOperatorStatus:'В работе'}}};
  const result=runFelix(fixture,[felixCallback('emp:upload:CAD'),document('first.html'),felixCallback('emp:upload:CAD'),document('second.html'),felixCallback('emp:confirm:CAD:stale'),felixCallback('emp:confirm:CAD:CURRENT'),felixCallback('emp:confirm:CAD:CURRENT')],{upload:true});
  const previews=result.messages.filter(m=>m.text.startsWith('Результат загружен'));
  assert.equal(previews.length,2);
  for(const preview of previews)assert.equal(preview.orders.CAD.stage,'Моделирование');
  assert.equal(result.snapshot.orderOverrides.CAD.stage,'Контроль качества');
  assert.equal(result.snapshot.orderOverrides.CAD.cadReview.fileId,'file-2');
  assert.equal(result.snapshot.orderOverrides.CAD.cadReview.revision,1);
  assert.deepEqual(result.state.pendingCad,{});
  assert.equal(result.files.length,2);
  const changed=runFelix(fixture,[document('first.html')],{upload:true,afterUpload:"const current=portalSnapshot();await replacePortalCollection('orderOverrides',{...current.orderOverrides,CAD:{...current.orderOverrides.CAD,cadOperator:'Другой'}},{role:'technician',name:'Главный'})"});
  assert.equal(changed.snapshot.orderOverrides.CAD.cadOperator,'Другой');
  assert.notEqual(changed.snapshot.orderOverrides.CAD.stage,'Контроль качества');
  assert.deepEqual(changed.state.pendingCad,{});
});

test('Felix batches service updates per parent, suppresses startup history and uses recorded earnings',()=>{
  const base={orders:{W1:{id:'W1',parentId:'P',patient:'Пациент',work:'Коронка',ready:true,date:'01.12.2026'},W2:{id:'W2',parentId:'P',patient:'Пациент',work:'Вкладка',ready:false,date:'01.12.2026'}},accruals:{}};
  assert.deepEqual(employeeTelegramChanges(null,base),[]);
  const next=structuredClone(base);
  Object.assign(next.orders.W1,{qualityAt:'now',qualityResult:'approved',date:'02.12.2026'});
  Object.assign(next.orders.W2,{ready:true,qualityAt:'now',qualityResult:'rejected',reason:'Поправить контакт'});
  next.accruals.A={orderId:'W1',amount:450,month:'2026-11'};
  const changes=employeeTelegramChanges(base,next);
  assert.equal(changes.length,1);
  assert.deepEqual(changes[0].salaryMonths,['2026-11']);
  assert.match(changes[0].changes.join('\n'),/Начислено: 450 ₽/);
  assert.match(changes[0].changes.join('\n'),/Причина: Поправить контакт/);
  assert.match(changes[0].changes.join('\n'),/Новый срок: 02.12.2026/);
  assert.deepEqual(employeeTelegramChanges(next,next),[]);
});

test('Selected payroll month pages every service without mixing another month or employee',()=>{
  const snapshot={salaryAccruals:[{...accrual('NOV','2026-11-01T10:00:00Z'),lines:Array.from({length:19},(_,i)=>({service:'Услуга '+i,units:2,rate:125.5,amount:251}))},accrual('OCT','2026-10-01T10:00:00Z'),{...accrual('PRIVATE','2026-11-01T10:00:00Z'),employeeId:'other'}]};
  assert.equal(employeePayrollEntries(employee,snapshot,'2026-11').length,19);
  const pages=[0,1,2].map(page=>employeePayrollText(employee,snapshot,{selectedMonth:'2026-11',page}));
  for(const text of pages){assert.ok(text.length<4096);assert.doesNotMatch(text,/OCT|PRIVATE/)}
  assert.match(pages[2],/Услуга 18/);
});

import {textParts,bold,muted,card,messageContent,payrollCard} from './employee-telegram-presentation.js';
test('Telegram formatting uses literal user data and UTF-16 entity offsets, including emoji',()=>{
  const value=card('Феликс',textParts('🦷 ',bold('<Иван & Анна>'),'\n',muted('Модель 📎.html')));
  assert.equal(value.text,'Феликс\n\n🦷 <Иван & Анна>\nМодель 📎.html');
  assert.deepEqual(value.entities.map(e=>value.text.slice(e.offset,e.offset+e.length)),['Феликс','<Иван & Анна>','Модель 📎.html']);
  assert.equal(value.entities[1].offset,11);
  assert.equal(messageContent(value),value);
  assert.equal(messageContent('Файл\n<b>literal</b>').text,'Файл\n<b>literal</b>');
});
test('Styled payroll retains all earnings across pages and keeps user data literal',()=>{
  const snapshot={salaryAccruals:[{...accrual('OWN','2026-11-01T10:00:00Z',2259),lines:Array.from({length:9},(_,i)=>({service:'<Услуга> '+i,units:2,rate:125.5,amount:251}))},{...accrual('OTHER','2026-11-01T10:00:00Z'),employeeId:'other'}]};
  const cards=[0,1,2].map(page=>payrollCard(employee,snapshot,{selectedMonth:'2026-11',details:true,page}));
  assert.match(cards[2].text,/<Услуга> 8/);
  for(const value of cards){assert.doesNotMatch(value.text,/OTHER/);assert.ok(value.text.length<=4096);for(const entity of value.entities){assert.ok(entity.offset>=0&&entity.length>0&&entity.offset+entity.length<=value.text.length)}}
  const result=runFelix({salaryAccruals:snapshot.salaryAccruals},[felixMessage('/salary'),felixCallback('emp:payrollhelp:2026-11'),felixCallback('emp:earnings:2026-11:2')]);
  for(const message of result.messages){assert.ok(Array.isArray(message.entities));assert.equal(message.parse_mode,undefined)}
  assert.match(result.messages[1].text,/Количество единиц × ставка/);
  assert.match(result.messages[2].text,/<Услуга> 8/);
});

test('Test acceptance acknowledges the button without creating or changing production data',()=>{
  const fixture={orders:[felixOrder('REAL')],orderOverrides:{REAL:{stage:'Подготовка',cadOperator:'Иван'}},salaryAccruals:[accrual('EARNING','2026-11-01T10:00:00Z')]};
  const result=runFelix(fixture,[felixCallback('emp:testaccept'),felixCallback('emp:testaccept')]);
  assert.equal(result.snapshot.orders.length,1);
  assert.equal(result.snapshot.orderOverrides.REAL.stage,'Подготовка');
  assert.equal(result.snapshot.salaryAccruals.length,1);
  assert.equal(result.snapshot.tasks.length,0);
  for(const message of result.messages){assert.match(message.text,/Тестовая работа принята/);assert.match(message.text,/не создаются/);assert.deepEqual(message.reply_markup.inline_keyboard.flat().map(b=>b.callback_data),['emp:menu'])}
});

import {acceptanceSample,acceptanceSampleCard,workCard} from './employee-telegram-presentation.js';
test('Realistic acceptance sample uses the production renderer and only changes isolated state',()=>{
  assert.deepEqual(acceptanceSampleCard(),workCard(acceptanceSample));
  const result=runFelix({orders:[felixOrder('REAL')],orderOverrides:{REAL:{stage:'Подготовка',cadOperator:'Иван'}}},[felixCallback('emp:sample:view'),felixCallback('emp:sample:accept'),felixCallback('emp:sample:view'),felixCallback('emp:sample:stages')]);
  assert.equal(result.snapshot.orders.length,1);
  assert.equal(result.snapshot.orderOverrides.REAL.stage,'Подготовка');
  assert.equal(result.snapshot.salaryAccruals.length,0);
  assert.match(result.messages[1].text,/принят и взят в работу/);
  assert.match(result.messages[2].text,/Моделирование\nВ работе/);
  assert.ok(!result.messages[2].reply_markup.inline_keyboard.flat().some(b=>b.callback_data==='emp:sample:accept'));
  for(const message of result.messages)assert.doesNotMatch(message.text,/тест|проверка бота|учебн/i);
});

import {employeePayrollSummary} from './payroll-telegram.js';
test('Monthly service count counts distinct services per order, not teeth, roles or parent orders',()=>{
  const snapshot={salaryAccruals:[
    {...accrual('A','2026-10-31T21:30:00Z',900),orderId:'ORDER',lines:[{key:'service:crown',service:'Коронка',units:8},{key:'service:crown',service:'Коронка',units:2},{key:'service:wax',service:'Wax up',units:16}]},
    {...accrual('B','2026-11-05T10:00:00Z',300),orderId:'ORDER',role:'cam',lines:[{key:'service:crown',service:'Коронка',units:8}]},
    {...accrual('C','2026-11-05T10:00:00Z',450),orderId:'ORDER2',lines:[{key:'service:crown',service:'Коронка',units:1}]},
    accrual('OCT','2026-10-31T20:59:59Z',200),
    {...accrual('OTHER','2026-11-05T10:00:00Z',99999),employeeId:'other'}
  ]};
  assert.deepEqual(employeePayrollSummary(employee,snapshot,'2026-11'),{services:3,amount:1650,incomplete:false});
  assert.deepEqual(employeePayrollSummary(employee,snapshot,'2026-09'),{services:0,amount:0,incomplete:false});
  assert.deepEqual(employeePayrollSummary(employee,{salaryAccruals:[{...accrual('OLD','2026-11-05T10:00:00Z',450),lines:[]}]},'2026-11'),{services:0,amount:450,incomplete:true});
});
test('Salary month selector includes empty months and previous years with correct monthly totals',()=>{
  const snapshot={salaryAccruals:[accrual('NOV','2026-11-01T10:00:00Z',900),accrual('OCT','2026-10-01T10:00:00Z',450)]};
  const result=runFelix(snapshot,[felixCallback('emp:salary:2026-11'),felixCallback('emp:months:2026:2026-11'),felixCallback('emp:salary:2026-10'),felixCallback('emp:salary:2026-09'),felixCallback('emp:months:2025:2026-09')]);
  assert.match(result.messages[0].text,/1 услуга · 900 ₽/);
  assert.match(result.messages[0].text,/Ноябрь 2026/);
  assert.equal(result.messages[1].reply_markup.inline_keyboard.flat().filter(b=>/^emp:salary:2026-\d{2}$/.test(b.callback_data)&&b.text!=='‹ Зарплата').length,12);
  assert.match(result.messages[2].text,/1 услуга · 450 ₽/);
  assert.match(result.messages[3].text,/0 услуг · 0 ₽/);
  assert.ok(result.messages[4].reply_markup.inline_keyboard.flat().some(b=>b.callback_data==='emp:salary:2025-01'));
  assert.ok(result.messages[4].reply_markup.inline_keyboard.flat().some(b=>b.callback_data==='emp:salary:2026-09'&&b.text==='‹ Зарплата'));
  assert.ok(result.messages[0].reply_markup.inline_keyboard.flat().some(b=>b.text==='Другой месяц'));
});

import {employeePayrollGroups} from './payroll-telegram.js';
test('Monthly payroll groups services with counts and money, without patients or individual orders',()=>{
  const at='2026-11-10T12:00:00Z';
  const restoration={...accrual('REST',at,900),lines:[{key:'r',work:'Реставрации',service:'Коронка',units:4,amount:600},{key:'r',work:'Реставрации',service:'Коронка',units:2,amount:300}]};
  const wax=Array.from({length:7},(_,i)=>({...accrual('WAX-'+i,at,i===0?600:700),lines:[{key:'wax',work:'Планирование и диагностика',service:i%2?'Wax up цифровой':'Wax up по Славичеку',units:10,amount:i===0?600:700}]}));
  const snapshot={orders:[{id:'REST',patient:'Скрытый пациент'}],salaryAccruals:[restoration,...wax,accrual('OCT','2026-10-10T12:00:00Z',999),{...restoration,employeeId:'other'}]};
  const groups=employeePayrollGroups(employee,snapshot,'2026-11');
  assert.deepEqual(groups.find(g=>g.label==='Реставрации'),{label:'Реставрации',count:1,amount:900});
  assert.deepEqual(groups.find(g=>g.label==='Wax Up'),{label:'Wax Up',count:7,amount:4800});
  assert.equal(groups.reduce((sum,g)=>sum+g.amount,0),5700);
  const text=payrollCard(employee,snapshot,{selectedMonth:'2026-11',details:true}).text;
  assert.match(text,/Реставрации \(1\) — 900 ₽/);
  assert.match(text,/Wax Up \(7\) — 4.?800 ₽/);
  assert.doesNotMatch(text,/Скрытый|REST|WAX-|Коронка|Славичеку|Ранг|ед\. ×/);
  const result=runFelix(snapshot,[felixCallback('emp:earnings:2026-11:9')]);
  assert.match(result.messages[0].text,/Реставрации \(1\) — 900 ₽/);
  assert.ok(!result.messages[0].reply_markup.inline_keyboard.flat().some(b=>b.text==='Далее'));
  assert.deepEqual(employeePayrollGroups(employee,{salaryAccruals:[{...accrual('OLD',at,100),lines:[]}]},'2026-11'),[{label:'Без указанной услуги',count:null,amount:100}]);
});
