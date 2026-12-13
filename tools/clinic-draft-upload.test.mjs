import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {workCatalog} from '../work-catalog.js';

test('clinic uploads are private and durable until placed in a single order, with recovery after a Disk error',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-clinic-draft-'));
  const data=path.join(dir,'.data'),log=path.join(dir,'disk.log'),fail=path.join(dir,'fail-copy');
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({
    orders:[],clients:[{id:'own',name:'Клиника',approved:true},{id:'other',name:'Другая клиника',approved:true}]
  }));
  fs.writeFileSync(path.join(data,'accounts.json'),'[]');
  fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['own','other','chief'].map(id=>[
    'sha256:'+createHash('sha256').update(id+'-token').digest('hex'),
    {role:id==='chief'?'technician':'clinic',subjectId:id,expires:Date.now()+3600000}
  ])));
  const bootstrap=path.join(dir,'start.mjs');
  fs.writeFileSync(bootstrap,`
    import fs from 'node:fs';
    const native=globalThis.fetch;
    globalThis.fetch=async(input,options={})=>{
      const url=new URL(String(input));
      if(url.origin!=='https://cloud-api.yandex.net')return native(input,options);
      const pathname=url.pathname.split('/disk')[1],method=options.method||'GET',diskPath=url.searchParams.get('path'),from=url.searchParams.get('from');
      fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({pathname,method,diskPath,from})+'\\n');
      if(pathname==='/resources/upload')return Response.json({href:'https://disk.fixture/upload',method:'PUT'});
      if(pathname==='/resources/copy'&&fs.existsSync(${JSON.stringify(fail)})&&from.endsWith('scan.stl'))return Response.json({message:'Copy failed'},{status:503});
      return Response.json({public_url:'https://disk.fixture/folder',size:123,md5:diskPath});
    };
    await import(${JSON.stringify(new URL('../server.js',import.meta.url).href)});
  `);
  const probe=net.createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));
  const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  let child;
  const stop=async()=>{
    if(!child||child.exitCode!==null)return;
    const stopped=new Promise(resolve=>child.once('exit',resolve));
    child.kill();await stopped;child=null;
  };
  t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true,force:true})});
  const start=async()=>{
    child=spawn(process.execPath,[bootstrap],{cwd:dir,env:{
      ...process.env,PORT:String(port),HOST:'127.0.0.1',DATA_DIR:data,PORTAL_DATABASE_URL:'',DATABASE_URL:'',
      YANDEX_DISK_TOKEN:'fixture',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''
    },stdio:['ignore','pipe','pipe']});
    await new Promise((resolve,reject)=>{
      let errors='';
      const timer=setTimeout(()=>reject(Error(errors||'Startup timed out')),7000);
      child.stderr.on('data',chunk=>{errors+=chunk});
      child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});
      child.stdout.on('data',chunk=>{if(String(chunk).includes('Create Dental:')){clearTimeout(timer);resolve()}});
    });
  };
  const api=async(route,user='own',method='GET',body)=>{
    const response=await fetch(`http://127.0.0.1:${port}${route}`,{
      method,headers:{'X-Portal-Token':user+'-token','Content-Type':'application/json'},
      ...(body!==undefined?{body:JSON.stringify(body)}:{})
    });
    return {status:response.status,data:await response.json()};
  };
  const expectStatus=(result,status)=>{assert.equal(result.status,status,JSON.stringify(result));return result.data};
  const init=async(name,user='own')=>api('/api/uploads/init',user,'POST',{target:'clinic-order-draft',name,size:123});
  const complete=(id,user='own')=>api('/api/uploads/'+id+'/complete',user,'POST',{});
  const category=workCatalog.find(item=>item.name==='Каппы'),service=category.options[0];
  const due=new Date(Date.now()+30*86400000).toLocaleDateString('ru-RU');
  const draftOrder=(id,clinicId,draftUploadIds)=>({
    id,clinicId,clinic:'Клиника',patient:'Тестовый пациент',work:category.name,material:service.name,
    status:'Новый',date:due,urgent:true,createdAt:'2026-11-25T12:00:00Z',sum:'2 000 ₽',
    variants:[{work:category.name,workOption:service.name,selectedTeeth:[11],toothMode:'Одиночка'}],draftUploadIds
  });
  const diskCalls=()=>fs.readFileSync(log,'utf8').trim().split('\n').map(line=>JSON.parse(line));

  await start();
  expectStatus(await init('forbidden.NEF','chief'),403);
  const first=expectStatus(await init('photo.NEF'),200),second=expectStatus(await init('scan.stl'),200);
  const removed=expectStatus(await init('discard.CR3'),200);
  expectStatus(await complete(first.uploadId,'other'),404);
  expectStatus(await api('/api/uploads/'+removed.uploadId,'other','DELETE'),404);
  expectStatus(await api('/api/uploads/'+removed.uploadId,'own','DELETE'),200);
  expectStatus(await complete(removed.uploadId),404);
  const finished=expectStatus(await complete(first.uploadId),201);
  assert.equal(finished.file.id,first.uploadId);
  assert(!Object.hasOwn(finished.file,'diskPath'));
  expectStatus(await api('/api/order-files/'+first.uploadId),404);
  expectStatus(await complete(second.uploadId),201);
  assert(diskCalls().filter(call=>call.pathname==='/resources/upload').every(call=>call.diskPath.includes('/Черновики заказов/own/')));
  assert(!diskCalls().some(call=>call.pathname==='/resources/publish'));
  await stop();await start();

  const extraNames=['lower.ply','bite.obj','slice.dcm','models.zip','photos.zip',...Array.from({length:7},(_,i)=>'scan-'+i+'.stl')];
  const extraIds=[];
  for(const name of extraNames){
    const upload=expectStatus(await init(name),200);
    expectStatus(await complete(upload.uploadId),201);
    extraIds.push(upload.uploadId);
  }
  const ids=[first.uploadId,second.uploadId,...extraIds];
  expectStatus(await complete(first.uploadId),200);
  expectStatus(await api('/api/portal/orders','other','PUT',[draftOrder('CD-OTHER','other',ids)]),409);
  expectStatus(await api('/api/portal/orders','own','PUT',[draftOrder('CD-DUPLICATE','own',[ids[0],ids[0]])]),400);
  fs.writeFileSync(fail,'1');
  const order=draftOrder('CD-FILES','own',ids);
  const restoration=workCatalog.find(item=>item.name==='Реставрации');
  const variants=[...order.variants,{workId:restoration.id,serviceId:restoration.options[0].id,selectedTeeth:[12]}];
  for(const shade of [undefined,'','   ']){
    const rejected=expectStatus(await api('/api/portal/orders','own','PUT',[{...order,variants,shade}]),400);
    assert.match(rejected.error,/Выберите цвет/);
  }
  assert(!diskCalls().some(call=>call.pathname==='/resources/copy'));

  expectStatus(await api('/api/portal/orders','own','PUT',[order]),502);
  assert.equal(expectStatus(await api('/api/portal/orders'),200).orders.length,0);
  expectStatus(await api('/api/order-files/'+first.uploadId),404);
  fs.unlinkSync(fail);
  let result;
  for(let attempt=0;attempt<12;attempt++){
    result=await api('/api/portal/orders','own','PUT',[order]);
    if(result.status!==409)break;
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  const saved=expectStatus(result,200).saved;
  assert.equal(saved.length,1);
  assert.equal(saved[0].shade,'Не требуется');
  assert(!Object.hasOwn(saved[0],'draftUploadIds'));
  expectStatus(await api('/api/portal/orders','own','PUT',[draftOrder('CD-REUSE','own',ids),saved[0]]),409);
  expectStatus(await api('/api/orders/CD-FILES/files','other'),404);
  assert.deepEqual(expectStatus(await api('/api/orders/CD-FILES/files'),200).files.map(file=>file.name),['photo.NEF','scan.stl',...extraNames]);
  const calls=diskCalls();
  assert.equal(calls.filter(call=>call.pathname==='/resources/upload').length,3+extraNames.length);
  assert(calls.filter(call=>call.pathname==='/resources/copy').every(call=>call.from.includes('/Черновики заказов/own/')&&call.diskPath.startsWith('/clients/2026/11/FILES/')));
  await stop();await start();
  assert.equal(expectStatus(await api('/api/orders/CD-FILES/files'),200).files.length,ids.length);
});
