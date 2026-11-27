import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {chatReadingPosition,restoreChatPosition} from '../public/assets/chat-scroll.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
function harness(){
 let html='';const bubbles={scrollHeight:1400,clientHeight:400,scrollTop:250,children:[{}],innerHTML:''},context={chatReadingPosition,restoreChatPosition,state:{page:'messages',role:'clinic',messages:[{id:'old'}],chatStatus:'Онлайн',chatText:'',chatAttachment:null},portalReady:true,portalUser:{subjectId:'clinic'},messagesRequestController:null,AbortController,portalToken:()=> 'fixture',fetch:async()=>({ok:true,json:async()=>({messages:[{id:'new'}]})}),$:selector=>selector==='#chat-bubbles'?bubbles:null,shell:value=>html=value,title:()=>'<div class="page-title"><h1>Сообщения</h1></div>',escapeHtml:value=>value,clinicChatOrderContext:()=>'',clinicChatOrder:()=>null,chatMessageMarkup:message=>message.id,requestAnimationFrame:fn=>fn()};
 vm.createContext(context);Object.assign(context,{clinicIntlLocale:()=> 'ru-RU'});vm.runInContext(source.slice(source.indexOf('function clinicMessagesMarkup('),source.indexOf('function clinicChatOrder(){')),context);vm.runInContext(source.slice(source.indexOf('function clinicChatScrollElement(){'),source.indexOf('function imageChatPreview(')),context);vm.runInContext(source.slice(source.indexOf('async function loadMessages(){'),source.indexOf('function clinicRecord(){')),context);return {context,bubbles,html:()=>html};
}
test('all screen sizes scroll the message log, never the document',()=>{
 const {context:c,bubbles:b}=harness();assert.equal(c.clinicChatScrollElement(),b);assert.equal(c.clinicChatNearEnd(),false);c.scrollClinicChatToEnd();assert.equal(b.scrollTop,b.scrollHeight);b.scrollTop=b.scrollHeight-b.clientHeight-20;assert.equal(c.clinicChatNearEnd(),true);
});
test('rendering attachment or order context preserves the position in the log',()=>{
 const {context:c,bubbles:b,html}=harness();c.messagesPage();assert.equal(b.scrollTop,250);assert.match(html(),/messages-layout clinic-messages-layout/);assert.match(html(),/id="chat-bubbles" role="log"[^>]+tabindex="0"/);
});
test('incoming messages preserve reading position and follow only when already near the end',async()=>{
 const {context:c,bubbles:b}=harness();await c.loadMessages();assert.equal(b.scrollTop,250);assert.match(b.innerHTML,/chat-date-divider/);assert.match(b.innerHTML,/new$/);
 c.state.messages=[{id:'old'}];b.scrollTop=b.scrollHeight-b.clientHeight-20;await c.loadMessages();assert.equal(b.scrollTop,b.scrollHeight);
});

test('opening a clinic conversation with cached messages starts at the latest one',()=>{
 const {context:c,bubbles:b}=harness();
 let mounted=false;
 c.$=selector=>mounted&&selector==='#chat-bubbles'?b:null;
 c.shell=()=>{mounted=true};
 c.messagesPage();
 assert.equal(b.scrollTop,b.scrollHeight);
});
