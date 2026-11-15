import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
function harness(){const c={clinicIntlLocale:()=> 'ru-RU',escapeHtml:value=>String(value).replaceAll('<','&lt;').replaceAll('>','&gt;'),clinicMessageOrderContext:m=>m.orderId?'<a>Заказ '+m.orderId+'</a>':'',formattedChatText:value=>value,chatAttachmentMarkup:value=>value?'<button>Файл</button>':''};vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function chatMessageMarkup('),source.indexOf('function clinicChatOrder(){')),c);return c;}
test('clinic chat restores one date divider per calendar day with clocks, attachments and order links intact',()=>{
 const c=harness(),now=new Date(2026,10,15,12),messages=[{time:new Date(2026,10,10,23,59).toISOString(),text:'Первое',from:'client',orderId:'TEST'},{time:new Date(2026,10,10,23,59,30).toISOString(),attachment:{name:'Файл'}},{time:new Date(2026,10,14,8).toISOString(),text:'Вчерашнее'},{time:new Date(2026,10,15,9).toISOString(),text:'Сегодняшнее'}],before=structuredClone(messages),html=c.clinicMessagesMarkup(messages,now);
 assert.equal((html.match(/class="chat-date-divider"/g)||[]).length,3);assert.match(html,/10 ноября 2026/);assert.match(html,/>Вчера<\/time>/);assert.match(html,/>Сегодня<\/time>/);assert.match(html,/datetime="2026-11-10"/);assert.match(html,/23:59/);assert.match(html,/<a>Заказ TEST<\/a>/);assert.match(html,/<button>Файл<\/button>/);assert.deepEqual(messages,before);
});
test('dates distinguish years, handle midnight/month boundaries and never invent a missing date',()=>{
 const c=harness(),now=new Date(2026,0,1,0,5),html=c.clinicMessagesMarkup([{time:new Date(2025,11,31,23,58).toISOString()},{time:new Date(2026,0,1,0,1).toISOString()},{time:'bad'},{text:'Без даты'}],now);
 assert.match(html,/>Вчера<\/time>/);assert.match(html,/>Сегодня<\/time>/);assert.match(html,/Дата не указана/);assert.doesNotMatch(html,/Invalid Date|1970/);assert.equal((html.match(/class="chat-date-divider"/g)||[]).length,3);assert.equal(c.clinicMessagesMarkup([],now),'');
 const years=c.clinicMessagesMarkup([{time:new Date(2024,0,1).toISOString()},{time:new Date(2025,0,1).toISOString()}],now);assert.match(years,/2024/);assert.match(years,/2025/);assert.equal((years.match(/class="chat-date-divider"/g)||[]).length,2);
});
