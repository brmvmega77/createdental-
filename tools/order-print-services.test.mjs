import test from 'node:test';
import assert from 'node:assert/strict';
import {openOrderPrint} from '../order-print.js';
const variant=(work,workOption,selectedTeeth,units,toothMode='Одиночка')=>({work,workOption,selectedTeeth,units,toothMode});
const upper=[11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28],lower=upper.map(tooth=>tooth+20);
const order={id:'PRINT-SIX',clinic:'Тестовая клиника',patient:'Тестовый пациент',doctor:'Тестовый врач',birth:'2019-05-09',date:'30.11.2026',createdAt:'2026-11-14T00:00:00Z',shade:'A1',comment:'Полная инструкция <без сокращений>',variants:[
 variant('Планирование и диагностика','Wax up',[12,13],2),
 variant('Реставрации','Реставрация из дисиликата лития / ZrO2 (стандарт)',[17,18,27,28,37,38,47,48],8),
 variant('Протетика','Индивидуальный Ti абатмент (Ti-включая винт)',[17,18],2),
 variant('Протетика','Титановое основание Geo Medi',[38,47,48],3,'Количество'),
 variant('Протетика','Индивидуальный ZrO2 абатмент (Без Ti-Base)',[27,28,37],3),
 variant('Дополнительные работы','Силиконовый ключ',[...upper,...lower],2,'Челюсть')
]};
let chartSelection=[];
function print(data){
 let html='',finish;const root={remove(){},querySelectorAll:()=>[]};
 globalThis.document={querySelector:()=>root,querySelectorAll:()=>[],body:{insertAdjacentHTML:(_position,value)=>html=value}};
 globalThis.window={addEventListener:(_event,callback)=>finish=callback,print:()=>{throw Error('Tests do not print physically')}};globalThis.requestAnimationFrame=()=>{};
 assert.equal(openOrderPrint({order:data,toothChart:(_interactive,selected)=>{chartSelection=selected;return '<svg></svg>'}}),true);assert.equal(openOrderPrint({order:data}),false);finish();return html;
}
test('one order with six service lines prints every service, location and quantity in a complete list',()=>{
 const html=print(order),table=html.slice(html.indexOf('<tbody>'),html.indexOf('</tbody>'));
 assert.equal((html.match(/class="order-print-sheet"/g)||[]).length,1);assert.equal((table.match(/<tr>/g)||[]).length,6);
 for(const service of order.variants)assert(table.includes(service.workOption));
 assert.match(table,/Зубы: 38, 47, 48<\/td><td>3<\/td>/);assert.match(table,/Верхняя и нижняя челюсти<\/td><td>2<\/td>/);
 assert.match(html,/№2, 3/);assert.match(html,/№2, 4/);assert.match(html,/№2, 5/);assert.match(html,/Услуг: 6/);
 assert.match(html,/Дата рождения/);assert.match(html,/09\.05\.2019/);assert.match(html,/Полная инструкция &lt;без сокращений&gt;/);
});
test('quantity-only, jaw, bridge and legacy service lines retain their details without inventing tooth numbers',()=>{
 const html=print({...order,variants:[variant('Дополнительные работы','Армирование CoCr',[],5,'Количество'),variant('Ложки прикуса','Индивидуальная ложка',upper,1,'Челюсть'),{...variant('Реставрации','Композитная коронка CAD/CAM',[11,12,13],3,'Мост'),bridgeRanges:[[11,12,13]]},{work:'Протетика',workOption:'Титановое основание Аналог',teeth:[37,38],quantity:2}]}),table=html.slice(html.indexOf('<tbody>'));
 assert.match(table,/По количеству<\/td><td>5<\/td>/);assert.match(table,/Верхняя челюсть<\/td><td>1<\/td>/);assert.match(table,/Зубы: 11, 12, 13 · Мосты: 11–13/);assert.match(table,/Зубы: 37, 38<\/td><td>2<\/td>/);
 const legacy=print({...order,variants:[],work:'Протетика',material:'Титановое основание Аналог',teeth:[],quantity:4});assert.match(legacy,/По количеству<\/td><td>4<\/td>/);
});
test('large orders keep all repeated services in separate numbered rows',()=>{
 const variants=Array.from({length:20},(_,index)=>variant('Дополнительные работы','Армирование CoCr',[],index+1,'Количество'));
 const html=print({...order,variants}),table=html.slice(html.indexOf('<tbody>'),html.indexOf('</tbody>'));assert.equal((table.match(/<tr>/g)||[]).length,20);assert.match(table,/<td>20<\/td><td><small>/);assert.match(table,/По количеству<\/td><td>20<\/td>/);
});

function formulaRows(html){
 return new Map([...html.matchAll(/class="order-print-line-content">([\s\S]*?)<\/div>/g)].map(([,content])=>[Number(content.match(/<span>(\d+)<\/span>/)[1]),content.match(/<b>(.*?)<\/b>/)?.[1]||'']));
}
test('jaw service references mark every tooth of the chosen upper, lower or both jaws and highlight the same formula',()=>{
 for(const teeth of [upper,lower,[...upper,...lower]]){
  const rows=formulaRows(print({...order,variants:[variant('Дополнительные работы','Силиконовый ключ',teeth,teeth.length/16,'Челюсть')]}));
  for(const tooth of [...upper,...lower])assert.equal(rows.get(tooth),teeth.includes(tooth)?'№1':'',String(tooth));
  assert.deepEqual([...chartSelection].sort((a,b)=>a-b),[...teeth].sort((a,b)=>a-b));
 }
});
test('jaw numbers coexist with tooth services and quantity-only services add no formula references',()=>{
 const rows=formulaRows(print({...order,variants:[variant('Ложки прикуса','Индивидуальная ложка',upper,1,'Челюсть'),variant('Каппы','Бруксчекер',lower,1,'Челюсть'),variant('Дополнительные работы','Прозрачный силиконовый ключ',[...upper,...lower],2,'Челюсть'),variant('Реставрации','Композитная коронка CAD/CAM',[12],1),variant('Дополнительные работы','Анодирование',[],7,'Количество')]}));
 for(const tooth of upper)assert.equal(rows.get(tooth),tooth===12?'№1, 3, 4':'№1, 3');
 for(const tooth of lower)assert.equal(rows.get(tooth),'№2, 3');
 assert.equal(rows.size,32);assert.equal(chartSelection.length,32);
 // Historical jaw selections may contain only some teeth; the full selected jaw is marked.
 const legacy=formulaRows(print({...order,variants:[variant('Дополнительные работы','Силиконовый ключ',[12,13],1,'Челюсть')]}));
 for(const tooth of upper)assert.equal(legacy.get(tooth),'№1');for(const tooth of lower)assert.equal(legacy.get(tooth),'');
 assert.equal(chartSelection.length,16);
});
test('a mixed restoration prints the material next to its tooth numbers in one service',()=>{
 const line={...order.variants[1],selectedTeeth:[11,12,13],restorationMaterialsByTooth:{11:'Дисиликат лития',12:'Диоксид циркония (ZrO2)',13:'Дисиликат лития'}};
 const sheet=print({...order,variants:[line]});
 assert.ok(sheet.includes('Дисиликат лития (11, 13) · Диоксид циркония (ZrO2) (12)'));
});
