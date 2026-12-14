import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {reconcileLabOrders} from '../lab-orders.js';
const root=fileURLToPath(new URL('../',import.meta.url)),source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
test('clinic rename retains identity, omitted profile fields, all orders and production state after restart',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-clinic-identity-')),file=path.join(dir,'portal.json');
 const client={id:'clinic-real',name:'Прежнее имя',telegramCode:'CD-CL-12345678',approved:true,logo:'saved-logo',promoCode:'FRIENDS',inn:'123',labNotes:'Важно',doctors:[{id:'doctor-real',name:'Врач',active:true}],doctorsRevision:2};
 const orders=[{id:'REAL-GROUP',clinicId:client.id,clinic:client.name,patient:'Тест',work:'Несколько услуг',sum:'5000 ₽',status:'Новый',variants:[{work:'Реставрации',workOption:'PMMA коронка CAD/CAM',selectedTeeth:[11],unitPrice:4000},{work:'Каппы',workOption:'Каппа разобщающая',selectedTeeth:[21],unitPrice:1000}]}, {id:'OTHER',clinicId:'other-clinic',clinic:client.name,patient:'Другой',work:'Каппы',sum:'1000 ₽',status:'Новый'}];
 const fixture=reconcileLabOrders({clients:[client,{id:'other-clinic',name:client.name,approved:true,telegramCode:'CD-CL-87654321',_revision:0}],orders,orderOverrides:{},orderHistory:[],tasks:[],employees:[],flowIntegrityVersion:1,payrollVersion:1,labOrdersVersion:1});
 const child=fixture.orders.find(o=>o.parentOrderId==='REAL-GROUP');fixture.orderOverrides[child.id]={clinic:client.name,stage:'Изготовление',cadOperator:'CAD',cadReview:{status:'approved'},milling:{requestId:'sent'}};
 fs.writeFileSync(file,JSON.stringify(fixture));
 const env={...process.env,PORTAL_DATA_FILE:file,PORTAL_DATABASE_URL:'',DATABASE_URL:''},module=JSON.stringify(pathToFileURL(path.join(root,'portal-data.js')).href);
 try{
  execFileSync(process.execPath,['--input-type=module','-e',`
   import assert from 'node:assert/strict';const {portalSnapshot,replacePortalCollection}=await import(${module});
   const before=portalSnapshot(),client=before.clients.find(c=>c.id==='clinic-real'),child=before.orders.find(o=>o.parentOrderId==='REAL-GROUP');
   // Compact/partial profile updates must preserve data that was not in the form.
   const next=before.clients.map(c=>c.id===client.id?{id:c.id,name:'Новое имя',telegramCode:c.telegramCode,phone:'new phone',_revision:c._revision}:c);
   await replacePortalCollection('clients',next,{role:'technician',name:'Тест'},{expectedVersion:before.collectionVersions.clients||0});
   const after=portalSnapshot(),saved=after.clients.find(c=>c.id===client.id);
   for(const field of ['id','telegramCode','approved','logo','promoCode','inn','labNotes','doctors','doctorsRevision'])assert.deepEqual(saved[field],client[field]);
   assert.equal(saved.originalName,client.name);assert.equal(saved.name,'Новое имя');assert.equal(saved.phone,'new phone');
   assert.equal(after.orders.length,before.orders.length);
   const withoutName=({clinic,_revision,...order})=>order;
   for(const order of after.orders){const old=before.orders.find(o=>o.id===order.id);assert.deepEqual(withoutName(order),withoutName(old));assert.equal(order.clinic,order.clinicId===client.id?'Новое имя':old.clinic)}
   assert.deepEqual(after.clients.find(c=>c.id==='other-clinic'),before.clients.find(c=>c.id==='other-clinic'));
   assert.deepEqual(withoutName(after.orderOverrides[child.id]),withoutName(before.orderOverrides[child.id]));
   assert.deepEqual(after.orderHistory,before.orderHistory);
   const current=portalSnapshot();await replacePortalCollection('clients',current.clients.map(c=>c.id===client.id?{...c,name:'Ещё одно имя'}:c),{role:'technician'});
   assert.equal(portalSnapshot().clients.find(c=>c.id===client.id).originalName,client.name);
   const latest=portalSnapshot();await assert.rejects(replacePortalCollection('clients',next,{role:'technician'},{expectedVersion:before.collectionVersions.clients||0}),/collection_conflict/);assert.deepEqual(portalSnapshot().orders,latest.orders);
  `],{cwd:dir,env,encoding:'utf8',timeout:10000});
  const restored=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',`const {portalSnapshot}=await import(${module});const s=portalSnapshot();console.log(JSON.stringify({clinic:s.clients.find(c=>c.id==='clinic-real').name,ids:s.orders.filter(o=>o.clinicId==='clinic-real').map(o=>o.id),names:s.orders.filter(o=>o.clinicId==='clinic-real').map(o=>o.clinic)}));`],{cwd:dir,env,encoding:'utf8',timeout:10000}));
  assert.equal(restored.clinic,'Ещё одно имя');assert.deepEqual(restored.ids.sort(),fixture.orders.filter(o=>o.clinicId===client.id).map(o=>o.id).sort());assert.ok(restored.names.every(name=>name==='Ещё одно имя'));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
function formHarness(){
 let submitHandler,resolve,reject;const pending=new Promise((yes,no)=>{resolve=yes;reject=no}),messages=[],cache=new Map(),button={};
 const clients=[{id:'real',name:'Прежнее имя',telegramCode:'CD-CL-12345678',promoCode:'FRIENDS',doctors:[{id:'doc'}]}],state={editClientId:'real',clientSearch:'Прежнее имя'};
 const context={clients,state,structuredClone,isActive:()=>true,document:{addEventListener:(_type,callback)=>submitHandler=callback},savePortal:async()=>pending,localStorage:{setItem:(key,value)=>cache.set(key,value)},render:()=>{},toast:msg=>messages.push(msg),nextTelegramCode:()=>''};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('async function saveClients('),source.indexOf('function nextTelegramCode(')),context);
 vm.runInContext(source.slice(source.indexOf("document.addEventListener('submit',async event=>{\n    if(!isActive()||event.target.id!=='tech-client-form')"),source.indexOf("document.addEventListener('toggle',event=>{")),context);
 const fields={name:'Новое имя',contact:'Контакт',phone:'123',email:'a@example.test',city:'Город',address:'Адрес'},event={preventDefault(){},target:{id:'tech-client-form',elements:{namedItem:name=>({value:fields[name]})},querySelector:()=>button}};
 return {context,state,clients,messages,cache,resolve,reject,submit:()=>submitHandler(event)};
}
test('chief form waits for server, prevents duplicate submit and preserves clinic ID and unedited fields',async()=>{
 const h=formHarness(),saving=h.submit();await h.submit();assert.equal(h.clients[0].name,'Прежнее имя');assert.equal(h.cache.size,0);assert.equal(h.state.editClientId,'real');assert.equal(h.messages.length,0);
 h.resolve({ok:true});await saving;
 assert.equal(h.context.clients[0].id,'real');assert.equal(h.context.clients[0].name,'Новое имя');assert.equal(h.context.clients[0].promoCode,'FRIENDS');assert.equal(h.context.clients[0].doctors[0].id,'doc');assert.equal(h.state.editClientId,null);assert.equal(h.state.clientSearch,'');assert.match(h.messages.at(-1),/сохранены$/);
});
test('chief form leaves clinic unchanged and shows no false success when server rejects the update',async()=>{
 const h=formHarness(),saving=h.submit();h.reject(Error('Конфликт данных'));await saving;assert.equal(h.context.clients[0].name,'Прежнее имя');assert.equal(h.cache.size,0);assert.equal(h.state.editClientId,'real');assert.equal(h.state.clientSaving,false);assert.match(h.messages.at(-1),/Не удалось сохранить клинику: Конфликт данных/);
});
test('displayed clinic name resolves by stable ID even without originalName or with a colliding old name',()=>{
 const context={clients:[{id:'one',name:'Новое имя'},{id:'two',name:'Другая клиника',originalName:'Прежнее имя'}]};vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function clientName('),source.indexOf('function saveTeam(')),context);
 assert.equal(context.clientName('Прежнее имя','one'),'Новое имя');assert.equal(context.clientName('Прежнее имя','two'),'Другая клиника');assert.equal(context.clientName('Архивная клиника','missing'),'Архивная клиника');
});

import {compactClinicName} from '../order-list-utils.js';
test('Staff labels preserve manual names, brands and branches and shorten formal names',()=>{
 const full='Функциональная стоматология Доктора Даламан';
 assert.equal(compactClinicName(full,'  Даламан  '),'Даламан');
 assert.equal(compactClinicName(full,'  '),'Доктор Даламан');
 assert.equal(compactClinicName('Меньшова Яна Алексеевна'),'Меньшова Я. А.');
 assert.equal(compactClinicName('ООО «Стоматологическая клиника „Дента“ на Арбате»'),'„Дента“ на Арбате');
 for(const name of ['ЦИС','КварталСтом','G&G clinic','Стоматология на Арбате','Центр эстетики и здоровья'])assert.equal(compactClinicName(name),name);
});
