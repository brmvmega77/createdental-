import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {workCatalog} from '../work-catalog.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const analogName='Аналог имплантата (лабораторный)';
const line=(work,workOption,selectedTeeth,extra={})=>({work,workOption,selectedTeeth,toothMode:'Одиночка',bridgeRanges:[],...extra});
const restoration=(teeth=[26])=>line('Реставрации','PMMA коронка CAD/CAM',teeth);
const planning=()=>line('Планирование и диагностика','Wax up цифровой',[11]);
const analog=(teeth=[26],implantSystem='Ankylos')=>line('Протетика',analogName,teeth,{implantSystem});
const ok=result=>{assert.equal(result.status,200,JSON.stringify(result));return result.data};
const invalid=(result,pattern)=>{assert.equal(result.status,400,JSON.stringify(result));assert.match(result.data.error,pattern)};

async function fixture(t,{legacy=false}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-shade-analog-api-')),data=path.join(dir,'.data');fs.mkdirSync(data);
 const catalog=structuredClone(workCatalog);
 catalog.find(item=>item.name==='Протетика').options.push({id:'svc-lab-analog-api',name:analogName,price:500,productionDays:null});
 const future=new Date();future.setDate(future.getDate()+120);while([0,6].includes(future.getDay()))future.setDate(future.getDate()+1);
 const due=[String(future.getDate()).padStart(2,'0'),String(future.getMonth()+1).padStart(2,'0'),future.getFullYear()].join('.');
 let sequence=0;
 const draft=(variants,shade)=>({id:`CD-SHADE${++sequence}-A1234567`,clinicId:'clinic',clinic:'Тестовая клиника',doctorId:'',patient:'Тестовый пациент',work:variants[0].work,material:variants[0].workOption,teeth:[...new Set(variants.flatMap(v=>v.selectedTeeth))],variants,shade,date:due,productionType:'digital',status:'Новый',createdAt:new Date().toISOString(),sum:'1 ₽'});
 const legacyOrder={...draft([analog([14],'ADIN')],'Не требуется'),id:'LEGACY-ANALOG',sum:'500 ₽',servicesTotal:500,deliveryFee:0};
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders:legacy?[legacyOrder]:[],clients:[{id:'clinic',name:'Тестовая клиника',approved:true}],employees:[],workCatalog:catalog,orderOverrides:{},orderHistory:[],tasks:[],promoCodes:[],deliverySettings:{freeThreshold:4000,fee:500}}));
 fs.writeFileSync(path.join(data,'accounts.json'),'[]');
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','clinic'].map(id=>['sha256:'+createHash('sha256').update('shade-analog-'+id).digest('hex'),{role:id==='chief'?'technician':'clinic',subjectId:id,expires:Date.now()+3600000}])));
 const bootstrap=path.join(dir,'start.mjs');
 fs.writeFileSync(bootstrap,`globalThis.fetch=async input=>{const url=String(input?.url||input);if(url.startsWith('https://cloud-api.yandex.net/'))return Response.json({public_url:'https://example.invalid/shade-analog-order'});throw new Error('External fetch disabled in shade/analog API test');};await import(${JSON.stringify(pathToFileURL(path.join(root,'server.js')).href)});`);
 const reservation=createServer();await new Promise((resolve,reject)=>{reservation.once('error',reject);reservation.listen(0,'127.0.0.1',resolve)});
 const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
 let child,errors='';
 const start=async()=>{
  errors='';child=spawn(process.execPath,[bootstrap],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATA_FILE:path.join(data,'portal.json'),AUTH_DATA_FILE:path.join(data,'accounts.json'),SESSION_DATA_FILE:path.join(data,'sessions.json'),PORTAL_DATABASE_URL:'',DATABASE_URL:'',YANDEX_DISK_TOKEN:'fictional-shade-test-token',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(errors||'Server startup timeout')),7000);child.stderr.on('data',v=>errors+=v);child.once('error',error=>{clearTimeout(timer);reject(error)});child.once('exit',()=>{clearTimeout(timer);reject(Error(errors||'Server exited'))});child.stdout.on('data',v=>{if(String(v).includes('Create Dental:')){clearTimeout(timer);resolve()}})});
 };
 const stop=async()=>{if(child?.exitCode===null){const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited}};
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true,force:true})});await start();
 const api=async(role,method='GET',body,version)=>{
  const response=await fetch(`http://127.0.0.1:${port}/api/portal${method==='GET'?'':'/orders'}`,{method,headers:{'X-Portal-Token':role?'shade-analog-'+role:'','Content-Type':'application/json',...(version===undefined?{}:{'X-Portal-Version':String(version)})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:response.status,data:await response.json()};
 };
 const snapshot=async(role='clinic')=>ok(await api(role));
 const read=async id=>(await snapshot()).orders.find(order=>order.id===id);
 const create=async(role,variants,shade)=>{
  const order=draft(variants,shade),before=await snapshot(role);
  const response=role==='chief'?await api(role,'POST',order):await api(role,'PUT',[order,...before.orders],before.collectionVersions.orders||0);
  return {...response,id:order.id};
 };
 const edit=async(id,change)=>{
  const before=await snapshot('chief'),direct=before.orders.find(order=>order.id===id),original=direct||await read(id);
  assert.ok(original,`Order ${id} is available through the production API`);
  const updated=change(structuredClone(original)),orders=before.orders.map(order=>order.id===id?updated:order);
  if(!direct)orders.push(updated);
  return api('chief','PUT',orders,before.collectionVersions.orders||0);
 };
 return {api,create,read,edit,snapshot,draft,restart:async()=>{await stop();await start()}};
}

test('new clinic and chief orders require shade only when a restoration is present',async t=>{
 const f=await fixture(t);
 assert.equal((await f.api('')).status,401);
 assert.equal((await f.api('clinic','POST',f.draft([planning()],''))).status,403);
 for(const role of ['clinic','chief']){
  const noShade=await f.create(role,[planning()],'');ok(noShade);
  assert.equal((await f.read(noShade.id)).shade,'Не требуется');
  for(const variants of [[restoration()],[restoration(),planning()]]){
   for(const shade of ['','Не требуется']){
    const result=await f.create(role,variants,shade);invalid(result,/цвет|оттенок/i);
    assert.equal(await f.read(result.id),undefined);
   }
   const colored=await f.create(role,variants,'A2');ok(colored);
   assert.equal((await f.read(colored.id)).shade,'A2');
  }
 }
});

test('new clinic and chief analogs are restricted to teeth of the selected restorations',async t=>{
 const f=await fixture(t);
 for(const role of ['clinic','chief']){
  for(const variants of [[analog()],[restoration(),analog([37])]]){
   const result=await f.create(role,variants,variants.length>1?'A2':'');invalid(result,/реставраци|зуб/i);
   assert.equal(await f.read(result.id),undefined);
  }
  const result=await f.create(role,[restoration(),analog()],'A2');ok(result);
  const saved=(await f.read(result.id)).variants.find(v=>v.workOption===analogName);
  assert.deepEqual(saved.selectedTeeth,[26]);assert.equal(saved.implantSystem,'Ankylos');
 }
});

test('editing order composition revalidates shade and analog teeth before saving',async t=>{
 const f=await fixture(t),created=await f.create('chief',[planning()],'');ok(created);
 const id=created.id;
 for(const shade of ['','Не требуется'])invalid(await f.edit(id,order=>({...order,variants:[restoration()],shade})),/цвет|оттенок/i);
 assert.equal((await f.read(id)).variants[0].work,'Планирование и диагностика');
 ok(await f.edit(id,order=>({...order,variants:[restoration()],shade:'A2'})));
 assert.equal((await f.read(id)).shade,'A2');
 invalid(await f.edit(id,order=>({...order,variants:[restoration(),analog([37])]})),/реставраци|зуб/i);
 assert.equal((await f.read(id)).variants.length,1);
 ok(await f.edit(id,order=>({...order,variants:[restoration(),analog()]})));
 const child=(await f.snapshot('chief')).orders.find(order=>order.parentOrderId===id&&order.work==='Протетика');assert.ok(child);
 invalid(await f.edit(child.id,order=>({...order,variants:order.variants.map(v=>({...v,selectedTeeth:[37]}))})),/реставраци|зуб/i);
 assert.deepEqual((await f.read(id)).variants.find(v=>v.workOption===analogName).selectedTeeth,[26]);
 invalid(await f.edit(id,order=>({...order,variants:order.variants.filter(v=>v.work==='Протетика')})),/реставраци|зуб/i);
 ok(await f.edit(id,order=>({...order,variants:[planning()]})));
 assert.equal((await f.read(id)).shade,'Не требуется');
 assert.equal((await f.read(id)).variants.length,1);
});

test('child shades preserve the parent restoration shade and manual analog systems persist',async t=>{
 const f=await fixture(t,{legacy:true}),created=await f.create('chief',[restoration(),analog(),planning()],'A2');ok(created);
 const id=created.id,legacyBefore=(await f.read('LEGACY-ANALOG')).variants;
 const children=(await f.snapshot('chief')).orders.filter(order=>order.parentOrderId===id);
 const crown=children.find(order=>order.work==='Реставрации'),accessory=children.find(order=>order.work==='Протетика'),diagnostic=children.find(order=>order.work==='Планирование и диагностика');
 assert.ok(crown&&accessory&&diagnostic);assert.equal(crown.shade,'A2');assert.equal(accessory.shade,'Не требуется');assert.equal(diagnostic.shade,'Не требуется');
 ok(await f.edit(diagnostic.id,order=>({...order,shade:'B3',comment:'Комментарий к планированию'})));
 assert.equal((await f.read(id)).shade,'A2');
 assert.equal((await f.snapshot('chief')).orders.find(order=>order.id===diagnostic.id).shade,'Не требуется');
 ok(await f.edit(accessory.id,order=>({...order,variants:order.variants.map(v=>({...v,implantSystem:'Osstem'}))})));
 let parent=await f.read(id);assert.equal(parent.shade,'A2');assert.equal(parent.variants.find(v=>v.workOption===analogName).implantSystem,'Osstem');
 ok(await f.edit('LEGACY-ANALOG',order=>({...order,comment:'Сохранение исторической позиции'})));
 assert.deepEqual((await f.read('LEGACY-ANALOG')).variants,legacyBefore);
 await f.restart();parent=await f.read(id);
 assert.equal(parent.shade,'A2');assert.equal(parent.variants.find(v=>v.workOption===analogName).implantSystem,'Osstem');
 assert.deepEqual((await f.read('LEGACY-ANALOG')).variants,legacyBefore);
});
