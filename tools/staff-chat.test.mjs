import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createStaffChatStore} from '../staff-chat-store.js';
import {staffMessageDate,staffMessagesMarkup} from '../public/assets/staff-chat-ui.js';
import {pathFor,routeFromPath} from '../routes.js';
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'staff-chat-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const data={employees:[{id:'w1',name:'Сотрудник 1',status:'active'},{id:'w2',name:'Сотрудник 2',status:'active'}],orders:[{id:'P',labWorkIds:['P_W1']},{id:'P_W1',parentOrderId:'P',employee:'w1'},{id:'OTHER',employee:'w2'}]};
 const options={file:path.join(dir,'chat.json'),snapshot:()=>data,chiefs:()=>[{id:'c1',name:'Главный 1'},{id:'c2',name:'Главный 2'}],canAccessOrder:(user,order)=>order.employee===user.subjectId||order.employees?.includes(user.subjectId)};
 return {data,options,store:createStaffChatStore(options),w1:{role:'worker',subjectId:'w1'},w2:{role:'worker',subjectId:'w2'},c1:{role:'technician',subjectId:'c1'},c2:{role:'technician',subjectId:'c2'}};
}
test('staff directory and open thread use the current profile avatar',t=>{
 const {options,data,c1}=fixture(t);
 let avatar='first';
 data.employees[0].avatar='directory-photo';
 const store=createStaffChatStore({...options,workerAvatar:id=>id==='w1'?avatar:''});
 assert.equal(store.directory(c1).find(person=>person.id==='worker:w1').avatar,'first');
 avatar='updated';
 assert.equal(store.thread(c1,'worker:w1').peer.avatar,'updated');
 assert.equal(store.thread(c1,'worker:w2').peer.avatar,'');
});
test('private pairs, order authorization, safe parent links and read markers survive restart',async t=>{
 const {data,options,store,w1,w2,c1,c2}=fixture(t);
 assert.deepEqual(store.directory(w1).map(p=>p.id),['technician:c1','technician:c2','worker:w2']);assert.deepEqual(store.directory(c1,'P').map(p=>p.id),['technician:c2','worker:w1','worker:w2']);
 assert.throws(()=>store.directory({role:'clinic',subjectId:'w1'}),/только сотрудникам/);
 await assert.rejects(store.send(w1,{peerId:'c1',text:'Чужой заказ',orderId:'OTHER'}),/недоступен/);
 const first=await store.send(w1,{peerId:'c1',text:'Проверьте заказ',orderId:'P',requestId:'same'});
 assert.equal(first.openOrderId,'P_W1');assert.equal(store.thread(c1,'w1').messages[0].openOrderId,'P');
 assert.equal(store.thread(c2,'w1').messages.length,0);assert.equal(store.thread(w2,'c1').messages.length,0);assert.equal(store.conversations(c2).length,0);
 const duplicate=await store.send(w1,{peerId:'c1',text:'Проверьте заказ',orderId:'P',requestId:'same'});assert.equal(duplicate.id,first.id);
 assert.equal(store.conversations(c1)[0].unreadCount,1);await store.markRead(c1,'w1',first.id);assert.equal(store.conversations(c1)[0].unreadCount,0);
 await assert.rejects(store.markRead(c2,'w1',first.id),/Диалог не найден/);
 const reply=await store.send(c1,{peerId:'w1',text:'Готово',orderId:'P_W1',fromRole:'worker',fromId:'w2'});assert.equal(reply.fromRole,'technician');assert.equal(reply.fromId,'c1');
 assert.equal(store.conversations(w1)[0].unreadCount,1);const restored=createStaffChatStore(options);assert.equal(restored.thread(w1,'c1').messages.length,2);
 assert.equal(restored.conversations(w1)[0].unreadCount,1);
 data.orders=[];assert.equal(restored.thread(w1,'c1').messages[0].orderAvailable,false);assert.equal(restored.thread(c1,'w1').messages[0].orderAvailable,false);
 data.employees[0].status='fired';assert.throws(()=>restored.thread(w1,'c1'),/отключён/);assert.equal(restored.thread(c1,'w1').peer.inactive,true);await assert.rejects(restored.send(c1,{peerId:'w1',text:'test'}),/Получатель не найден/);
});
test('concurrent sends have unique sequences, pagination is complete and failed writes do not publish messages',async t=>{
 const {options,store,w1,c1}=fixture(t);
 await Promise.all(Array.from({length:105},(_,i)=>store.send(w1,{peerId:'c1',text:'Сообщение '+i,requestId:'n'+i})));
 const last=store.thread(c1,'w1');assert.equal(last.messages.length,100);assert.equal(last.hasEarlier,true);assert.equal(last.messages[0].sequence,6);
 const earlier=store.thread(c1,'w1',{before:6});assert.equal(earlier.messages.length,5);assert.equal(earlier.hasEarlier,false);assert.equal(store.thread(c1,'w1',{after:103}).messages.length,2);
 fs.mkdirSync(options.file+'.tmp');await assert.rejects(store.send(w1,{peerId:'c1',text:'Не сохранено'}));assert.equal(store.thread(w1,'c1').messages.at(-1).sequence,105);
 fs.rmdirSync(options.file+'.tmp');await store.send(w1,{peerId:'c1',text:'Сохранено'});assert.equal(store.thread(w1,'c1').messages.at(-1).sequence,106);
});
test('messages escape content and show dates, role-specific order URLs and inactive links',()=>{
 const base={id:'m',time:'2026-11-16T12:00:00Z',fromRole:'worker',author:'<script>',text:'<img src=x onerror=alert(1)>',orderId:'P',openOrderId:'P_W1',orderLabel:'P',orderAvailable:true};
 const html=staffMessagesMarkup([base,{...base,id:'m2',time:'2026-11-17T12:00:00Z'}],'worker');assert.ok(!html.includes('<script>'));assert.match(html,/&lt;img/);assert.equal((html.match(/chat-date-divider/g)||[]).length,2);assert.ok(html.includes(pathFor('worker','detail','P_W1')));
 assert.ok(!staffMessagesMarkup([{...base,orderAvailable:false}],'worker').includes('data-staff-order='));
 assert.equal(staffMessageDate('2026-11-16T10:00:00',new Date('2026-11-16T20:00:00')),'Сегодня');
 for(const role of ['worker','technician'])assert.equal(routeFromPath(pathFor(role,'staff-messages')).page,'staff-messages');
});
test('attachments are private to their pair, cannot be forged or stolen and persist with file-only messages',async t=>{
 const {store,options,w1,w2,c1,c2}=fixture(t),record={id:'a'.repeat(36),name:'снимок.txt',size:5,type:'text/plain',diskPath:'/private/test-file'};
 const uploaded=await store.registerFile(w1,'c1',record);assert.equal(uploaded.diskPath,undefined);assert.equal(store.file(w1,record.id).diskPath,record.diskPath);
 assert.throws(()=>store.file(c1,record.id),/Файл не найден/);assert.throws(()=>store.file(w2,record.id),/Файл не найден/);assert.throws(()=>store.file(c2,record.id),/Файл не найден/);
 await assert.rejects(store.send(w1,{peerId:'c2',attachments:[record.id]}),/недоступен/);await assert.rejects(store.send(w2,{peerId:'c1',attachments:[record.id]}),/недоступен/);await assert.rejects(store.send(c1,{peerId:'w1',attachments:[record.id]}),/недоступен/);
 const message=await store.send(w1,{peerId:'c1',attachments:[record.id],requestId:'file-only'});assert.equal(message.text,'');assert.deepEqual(message.attachments,[uploaded]);assert.equal(store.conversations(c1)[0].lastMessage,'Файл: снимок.txt');assert.equal(store.file(c1,record.id).size,5);
 const restored=createStaffChatStore(options);assert.equal(restored.thread(c1,'w1').messages[0].attachments[0].name,record.name);assert.equal(restored.file(c1,record.id).diskPath,record.diskPath);assert.throws(()=>restored.file(c2,record.id),/Файл не найден/);
 const html=staffMessagesMarkup([message],'technician');assert.match(html,/data-staff-file=/);assert.match(html,/Скачать снимок.txt/);assert.ok(!html.includes('/private/'));
});
test('all cabinet entry points use the same fresh route module, including an already cached worker cabinet',()=>{
 const imports=['app.js','worker.js','technician.js','public/assets/staff-chat-ui.js'].map(name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8').match(/from ['"](?:\.\.\/\.\.\/|\.\/)routes\.js\?v=([^'"]+)/)?.[1]);
 assert.ok(imports.every(Boolean));assert.equal(new Set(imports).size,1);assert.ok(!imports.includes('order-route-1'));
});
test('any colleague can message another colleague; same-role replies, unread counts and attachments stay private',async t=>{
 const {data,store,options,w1,w2,c1}=fixture(t);data.employees.push({id:'w3',name:'Третий',status:'active'});const w3={role:'worker',subjectId:'w3'};
 assert.ok(store.directory(w1).some(peer=>peer.id==='worker:w2'));assert.ok(!store.directory(w1).some(peer=>peer.id==='worker:w1'));
 await assert.rejects(store.send(w1,{peerId:'worker:w1',text:'self'}),/Получатель не найден/);
 const first=await store.send(w1,{peerId:'worker:w2',text:'Привет, коллега',requestId:'same'});assert.equal(first.isOwn,true);
 const incoming=store.thread(w2,'worker:w1');assert.equal(incoming.messages[0].isOwn,false);assert.equal(store.conversations(w2)[0].unreadCount,1);assert.equal(store.conversations(w1)[0].unreadCount,0);
 const reply=await store.send(w2,{peerId:'worker:w1',text:'Привет',requestId:'same'});assert.notEqual(reply.id,first.id);assert.equal(store.thread(w1,'worker:w2').id,incoming.id);assert.equal(store.thread(w1,'worker:w2').messages.length,2);assert.equal(store.conversations(w1)[0].unreadCount,1);assert.equal(store.conversations(w2)[0].unreadCount,0);
 await store.markRead(w1,'worker:w2',reply.id);assert.equal(store.conversations(w1)[0].unreadCount,0);
 assert.equal(store.conversations(c1).length,0);assert.equal(store.thread(c1,'worker:w1').messages.length,0);assert.equal(store.thread(w3,'worker:w1').messages.length,0);
 await store.send(w1,{peerId:'worker:w2',text:'Вопрос по заказу',orderId:'P'});assert.equal(store.thread(w2,'worker:w1').messages.at(-1).orderAvailable,false);await assert.rejects(store.send(w2,{peerId:'worker:w1',text:'Недоступный отправителю заказ',orderId:'P'}),/недоступен/);
 data.orders.push({id:'SHARED',employee:'w1',employees:['w2']});await store.send(w1,{peerId:'worker:w2',text:'Общий заказ',orderId:'SHARED'});assert.equal(store.thread(w2,'worker:w1').messages.at(-1).orderAvailable,true);
 const file={id:'b'.repeat(36),name:'коллеге.txt',size:4,type:'text/plain',diskPath:'/staff/private'};await store.registerFile(w2,'worker:w1',file);await store.send(w2,{peerId:'worker:w1',attachments:[file.id]});assert.equal(store.file(w1,file.id).size,4);assert.throws(()=>store.file(c1,file.id),/не найден/);assert.throws(()=>store.file(w3,file.id),/не найден/);
 const restored=createStaffChatStore(options);assert.equal(restored.thread(w1,'worker:w2').messages.length,5);assert.equal(restored.file(w1,file.id).name,file.name);
 const html=staffMessagesMarkup(store.thread(w1,'worker:w2').messages,'worker');assert.equal((html.match(/staff-bubble is-own/g)||[]).length,3);assert.equal((html.match(/staff-bubble  from-worker/g)||[]).length,2);
});
test('old employee/chief conversations and files keep their identifiers, history and read markers',async t=>{
 const {options,w1,c1}=fixture(t),fileId='c'.repeat(36),message={id:'old',sequence:1,fromRole:'worker',fromId:'w1',author:'Сотрудник 1',text:'Старое сообщение',time:'2026-11-16T20:00:00Z',attachments:[{id:fileId,name:'старый.txt',size:5,type:'text/plain'}]};
 fs.writeFileSync(options.file,JSON.stringify({threads:[{id:'legacy',employeeId:'w1',chiefId:'c1',messages:[message],reads:{'technician:c1':1}}],files:[{id:fileId,employeeId:'w1',chiefId:'c1',owner:'worker:w1',name:'старый.txt',size:5,type:'text/plain',diskPath:'/old/private'}]}));
 const store=createStaffChatStore(options);assert.equal(store.thread(w1,'technician:c1').id,'legacy');assert.equal(store.thread(c1,'worker:w1').messages[0].id,'old');assert.equal(store.conversations(c1)[0].unreadCount,0);assert.equal(store.file(c1,fileId).diskPath,'/old/private');
 await store.send(c1,{peerId:'worker:w1',text:'Ответ в прежний диалог'});assert.equal(store.thread(w1,'technician:c1').messages.length,2);assert.equal(store.conversations(w1).length,1);assert.equal(store.conversations(c1)[0].id,'legacy');
});
test('chief-to-chief dialogues work and matching subject IDs in different roles do not collide',async t=>{
 const {data,store,w1,c1,c2}=fixture(t);data.employees.push({id:'c1',name:'Техник с совпавшим ID',status:'active'});
 const message=await store.send(c1,{peerId:'technician:c2',text:'Коллега'});assert.equal(store.thread(c2,'technician:c1').messages[0].id,message.id);assert.equal(store.conversations({role:'worker',subjectId:'c1'}).length,0);
 await store.send(w1,{peerId:'worker:c1',text:'Сотруднику'});assert.equal(store.thread({role:'worker',subjectId:'c1'},'worker:w1').messages.length,1);assert.equal(store.thread(c1,'worker:w1').messages.length,0);
});

test('a read receipt only clears messages through the displayed sequence in that conversation',async t=>{
 const {store,w1,w2,c1}=fixture(t);
 const first=await store.send(w1,{peerId:'c1',text:'Первое'});
 const newer=await store.send(w1,{peerId:'c1',text:'Следующее'});
 await store.send(w2,{peerId:'c1',text:'Другой диалог'});
 const counts=()=>Object.fromEntries(store.conversations(c1).map(c=>[c.peer.id,c.unreadCount]));
 await store.markRead(c1,'worker:w1',first.id);
 assert.equal(store.conversations(c1).find(c=>c.peer.id==='worker:w1').lastSequence,newer.sequence);
 assert.deepEqual(counts(),{'worker:w1':1,'worker:w2':1});
 await store.markRead(c1,'worker:w1',newer.id);
 await store.markRead(c1,'worker:w1',first.id);
 assert.deepEqual(counts(),{'worker:w1':0,'worker:w2':1});
});
