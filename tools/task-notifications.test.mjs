import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import {spawn} from 'node:child_process';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
const cad={id:'cad',name:'Моделировщик',originalName:'CAD',specialty:'CAD/CAM оператор',status:'active'};
import {recordTaskChanges,withTaskNotifications} from '../task-notifications.js';

test('Task events stay with the original author and ignore supplied history and self-edits',()=>{
 const author={role:'technician',subjectId:'author'},other={...author,subjectId:'other'};
 const tasks=recordTaskChanges([{id:'t',assigneeId:'cad',status:'backlog',_notices:{author:'other'}}],[],author);
 const moved=recordTaskChanges([{...tasks[0],status:'review'}],tasks,{role:'worker'});
 const edited=recordTaskChanges([{...moved[0],status:'done'}],moved,other);
 const feed={items:[],unreadCount:0};
 assert.equal(withTaskNotifications(feed,edited,author).unreadCount,1);
 assert.equal(withTaskNotifications(feed,edited,other).unreadCount,0);
 assert.equal(withTaskNotifications(feed,edited,{role:'clinic',subjectId:'cad'}).unreadCount,0);
});

test('Task assignment, reassignment, status history and read state through the portal API',async t=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-cad-notify-')),data=path.join(dir,'.data');fs.mkdirSync(data);
 const orders=[],employees=[cad,{id:'other',name:'Другой CAD',originalName:'OTHER',specialty:'CAD/CAM оператор',status:'active'},{id:'pre',name:'PRE',originalName:'PRE',specialty:'Препрод техник',status:'active'}];
 fs.writeFileSync(path.join(data,'portal.json'),JSON.stringify({orders,employees,clients:[{id:'clinic',name:'Демо',approved:true}],orderOverrides:{},orderHistory:[],tasks:[]}));
 fs.writeFileSync(path.join(data,'accounts.json'),JSON.stringify([{id:'chief',role:'technician',subjectId:'chief',displayName:'Главный техник',email:'chief@example.invalid',avatar:'data:image/png;base64,YQ=='}]));
 fs.writeFileSync(path.join(data,'sessions.json'),JSON.stringify(['chief','chief2','cad','other','pre','clinic'].map(id=>['sha256:'+createHash('sha256').update('fixture-'+id).digest('hex'),{role:id.startsWith('chief')?'technician':id==='clinic'?'clinic':'worker',subjectId:id,expires:Date.now()+3600000}])));
 const probe=net.createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const diskMock=path.join(dir,'disk-mock.cjs');
 fs.writeFileSync(diskMock,`global.fetch=async(url,options={})=>{
   if(url==='https://disk.invalid/test')return new Response('abc');
   if(!String(url).startsWith('https://cloud-api.yandex.net/'))throw Error('Unexpected request');
   if(!new URL(url).searchParams.get('path').startsWith('/Задачи'))throw Error('Unexpected folder');
   return Response.json({size:3,href:'https://disk.invalid/test'});
 };`);
 const child=spawn(process.execPath,['--require',diskMock,path.join(root,'server.js')],{cwd:dir,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATABASE_URL:'',PORTAL_DATABASE_URL:'',YANDEX_DISK_TOKEN:'fixture',TELEGRAM_BOT_TOKEN:'',EMPLOYEE_TELEGRAM_BOT_TOKEN:''},stdio:['ignore','pipe','pipe']});t.after(async()=>{if(child.exitCode===null){const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped}fs.rmSync(dir,{recursive:true,force:true})});
 await new Promise((resolve,reject)=>{let errors='';const timer=setTimeout(()=>reject(Error(errors||'startup timeout')),7000);child.stderr.on('data',v=>errors+=v);child.once('exit',()=>{clearTimeout(timer);reject(Error(errors))});child.stdout.on('data',v=>{if(String(v).includes('Create Dental:')){clearTimeout(timer);resolve()}})});
 const api=async(route,user='cad',method='GET',body,expected=200)=>{const res=await fetch(`http://127.0.0.1:${port}${route}`,{method,headers:{'X-Portal-Token':'fixture-'+user,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const value=await res.json();assert.equal(res.status,expected,JSON.stringify(value));return value};

 const notices=async who=>(await api('/api/notifications',who)).items.filter(n=>n.type==='task');
 const save=async(who,task)=>(await api('/api/portal/tasks',who,'PUT',[task])).saved[0];
 let task=await save('chief',{id:'task-1',title:'Проверить сканы',description:'',assigneeId:'cad',assigneeName:cad.name,priority:'normal',status:'backlog'});
 assert.equal(task._notices,undefined);
 const portraits=await api('/api/portal/task-avatars','cad');
 assert.deepEqual(portraits.authors,[[task.id,'chief']]);
 assert.equal(portraits.avatars.chief,'data:image/png;base64,YQ==');
 assert.deepEqual((await api('/api/portal/task-avatars','other')).avatars,{});
 await api('/api/portal/task-avatars','clinic','GET',null,403);
 assert.equal((await notices('cad'))[0].taskId,task.id);
 for(const id of ['other','chief','clinic'])assert.equal((await notices(id)).length,0);
 await api('/api/notifications','cad','POST');
 assert.equal((await notices('cad'))[0].read,true);
 task=await save('cad',{...task,status:'in_progress'});
 task=await save('cad',{...task,status:'review'});
 assert.equal((await notices('chief')).length,2);
 assert.match((await notices('chief'))[0].text,/В процессе → На проверке/);
 assert.equal((await notices('cad')).length,1);
 task=await save('chief',{...task,title:'Уточнить сканы'});
 assert.equal((await notices('chief')).length,2);
 assert.equal((await notices('cad'))[0].read,true);
 task=await save('chief',{...task,assigneeId:'pre',assigneeName:'PRE'});
 assert.equal((await notices('cad')).length,0);
 assert.equal((await notices('pre')).length,1);
 await api('/api/notifications','chief','POST');
 assert.equal((await api('/api/notifications','chief')).unreadCount,0);
 task=await save('pre',{...task,status:'done'});
 assert.equal((await api('/api/notifications','chief')).unreadCount,1);

 const own=await save('cad',{id:'self-cad',assigneeId:'cad',personalRole:'worker',title:'Проверить файлы',description:'',priority:'normal',status:'done',createdBy:'spoof'});
 assert.equal(own.createdBy,cad.name);
 assert.equal(own.status,'backlog');
 assert.equal(own.completedAt,'');
 const reject=async(who,t)=>api('/api/portal/tasks',who,'PUT',[t],403);
 await reject('other',{...own,assigneeId:'other',status:'done'});
 await reject('cad',{...own,assigneeId:'other'});
 await reject('pre',{...task,title:'Подмена'});
 await reject('chief',{...own,title:'Подмена'});
 const edited=await save('cad',{...own,title:'Файлы',status:'done',dueDate:'2026-12-24'});
 assert.ok(edited.completedAt);
 assert.equal(edited.title,'Файлы');
 for(const who of ['chief','pre','other']){
   const visible=(await api('/api/portal/tasks',who)).tasks;
   assert.ok(!visible.some(t=>t.id===own.id));
 }
 const chiefTasks=(await api('/api/portal/tasks','chief','PUT',[task,{...own,id:'chief-task',status:'review',assigneeId:'chief-self-chief'}])).saved;
 assert.equal(chiefTasks.length,2);
 assert.equal(chiefTasks[1].status,'backlog');
 assert.equal(chiefTasks[0].status,'done');
 assert.equal(chiefTasks[1].personalRole,'technician');
 assert.equal((await notices('cad')).length,0);
 assert.equal((await notices('chief')).filter(n=>n.taskId!==task.id).length,0);
 const updated=await save('cad',{...edited,status:'in_progress'});
 assert.equal(updated.createdAt,own.createdAt);
 assert.equal(updated.completedAt,'');

 const upload='/api/uploads/task/';
 const info={size:3,name:'Скан.stl'};
 await api(upload+'init','clinic','POST',info,403);
 await api(upload+'init','cad','POST',{...info,name:'bad.html'},400);
 const draft=await api(upload+'init','pre','POST',info);
 await api(upload+draft.id,'other','POST',{},404);
 await api(upload+draft.id,'pre','POST',{});
 await api('/api/portal/tasks','cad','PUT',[{...updated,pendingFiles:[draft.id]}],400);
 const linked=await save('pre',{...task,pendingFiles:[draft.id]});
 assert.equal(linked.attachments[0].name,info.name);
 assert.equal(linked.attachments[0].diskPath,undefined);
 await reject('pre',{...linked,attachments:[{id:'forged'}]});
 await api('/api/portal/tasks','pre','PUT',[{...linked,pendingFiles:[draft.id]}],400);
 const download=upload+draft.id+'?task='+task.id;
 await api(download,'cad','GET',null,404);
 for(const who of ['chief','pre']){
   const response=await fetch('http://127.0.0.1:'+port+download,{headers:{'X-Portal-Token':'fixture-'+who}});
   assert.match(response.headers.get('content-disposition'),/attachment/);
   assert.equal(await response.text(),'abc');
 }
 assert.deepEqual((await save('pre',{...linked,status:'review'})).attachments,linked.attachments);

 const erase=t=>({id:t.id,_revision:t._revision,_delete:true});
 await reject('pre',{...erase(linked),personalRole:'worker',canDelete:true});
 await reject('other',erase(updated));
 await api('/api/portal/tasks','cad','PUT',[erase(own)],409);
 const view=async who=>(await api('/api/portal/tasks',who)).tasks;
 assert.equal((await view('chief2')).find(t=>t.id===task.id).canDelete,false);
 await api('/api/portal/tasks','chief2','PUT',[],403);
 assert.equal((await view('chief')).find(t=>t.id===task.id).canDelete,true);
 const remaining=await api('/api/portal/tasks','cad','PUT',[erase(updated)]);
 assert.equal(remaining.saved.length,0);
 assert.equal((await view('pre')).length,1);
 const chiefList=await view('chief');
 await api('/api/portal/tasks','chief','PUT',chiefList.filter(t=>t.id!==task.id));
 assert.equal((await view('pre')).length,0);
 await api(download,'pre','GET',null,404);
 assert.equal((await view('chief')).length,1);
});
