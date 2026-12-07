import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankRow,buildLines,missing,noPart,plainTeeth,proposal,requiresScheme} from '../public/assets/order-assistant-model.js';
import {interpretOrder} from '../order-assistant.js';

const standard='Реставрация стандарт', refractory='На рефракторе', part='Титановый абатмент';
const cat={services:[{name:standard,category:'Реставрации',material:true},{name:refractory,category:'Реставрации'}],parts:[part],materials:['Дисиликат лития','Диоксид циркония'],systems:['ADIN','Alpha-Bio Internal']};
const item=(tooth,system,material=cat.materials[0])=>({tooth,service:standard,material,part,system});
test('Разные системы и материалы остаются на своих зубах',()=>{
 const lines=buildLines([item(16,'ADIN'),item(17,'Alpha-Bio Internal',cat.materials[1])],cat);
 assert.deepEqual(lines[0].restorationMaterialsByTooth,{16:cat.materials[0],17:cat.materials[1]});
 assert.deepEqual(lines.slice(1).map(l=>[l.selectedTeeth,l.implantSystem]),[[[16],'ADIN'],[[17],'Alpha-Bio Internal']]);
});
test('Комплектующая для части зубов и исключение рефрактора',()=>{
 const rows=[item(16,'ADIN'),{...item(17,''),part:noPart}];
 assert.equal(buildLines(rows,cat).length,2);
 assert.equal(missing(rows.slice(1),cat).required,true);
 assert.equal(missing([{...blankRow(),tooth:16,service:refractory}],cat),null);
 assert.throws(()=>buildLines([rows[0],rows[0]],cat),/дважды/);
});
test('Ассистент уточняет неопознанную систему, неполное название и незаданный материал',()=>{
 const draft=proposal('зуб 16 стандарт, дисиликат лития, абатмент, система один',{rows:[{tooth:16,service:standard,serviceQuote:'стандарт',material:cat.materials[0],materialQuote:'дисиликат лития',part,partQuote:'абатмент',system:'ADIN',systemQuote:'один'}]},cat);
 assert.equal(draft.rows[0].part,'');assert.equal(draft.rows[0].system,'');assert.equal(draft.hints['0:system'],'один');
 assert.equal(missing(draft.rows,cat).field,'part');
 assert.equal(missing([{...draft.rows[0],material:''}],cat).field,'material');
});
test('Номер даты или суммы не становится зубом, для моста нужна схема',()=>{
 assert.deepEqual(plainTeeth('16-й и 27, к 21.12.2026 за 15 000 ₽'),[16,27]);
 assert.equal(requiresScheme('сделайте мост на 14–16'),true);
 assert.equal(requiresScheme('на всю верхнюю челюсть'),true);
 assert.equal(requiresScheme('зубы 11 и 21 верхней челюсти'),false);
});
test('Разбор требует авторизации клиники',async()=>{
 for(const [user,status] of [[undefined,401],[{role:'worker'},403]]){
   assert.equal(await interpretOrder({method:'POST'},null,{user,json:(_,code)=>code}),status);
 }
});
test('Один явно названный зуб объединяет отдельную реплику об абатменте, система остаётся вопросом',()=>{
 const text='Зуб 16, стандарт, дисиликат лития. Нужен титановый абатмент. Систему уточню.';
 const data={rows:[{tooth:16,service:standard,serviceQuote:'стандарт',material:cat.materials[0],materialQuote:'дисиликат лития'},{service:part,serviceQuote:'титановый абатмент'}],unresolved:['Систему уточню.']};
 const draft=proposal(text,data,cat);
 assert.equal(draft.rows.length,1);assert.equal(draft.rows[0].part,part);assert.deepEqual(draft.issues,[]);
 assert.equal(missing(draft.rows,cat).field,'system');
 const multiple=proposal(text+' Также 17.',data,cat);
 assert.equal(multiple.rows.find(r=>r.tooth===16).part,'');
});
test('Фраза врача сохраняет материал на двух зубах и оставляет выбор услуги открытым',async()=>{
 const {materialOnlyDraft,catalogReplies}=await import('../public/assets/order-assistant-model.js');
 for(const phrase of ['дистиликат 17 18 зуб','На 17 и 18 дисиликат лития.']){
   const d=materialOnlyDraft(phrase,cat);
   assert.deepEqual(d.rows.map(r=>[r.tooth,r.material,r.service]),[[17,cat.materials[0],''],[18,cat.materials[0],'']]);
   assert.equal(missing(d.rows,cat).field,'service');
 }
 for(const phrase of ['дистиликат 17 или 18 зуб','не дисиликат 17','дисиликат 17 и 18, срок завтра','дисиликат 17–18','дисиликат 17.12.2026'])assert.equal(materialOnlyDraft(phrase,cat),null);
 assert.deepEqual(catalogReplies('material','из дистиликата лития',cat.materials),[cat.materials[0]]);
 assert.deepEqual(catalogReplies('system','альфа био интернал',cat.systems),['Alpha-Bio Internal']);
 assert.deepEqual(catalogReplies('system','один',cat.systems),[]);
});
test('Черновик диктовки показывает только упомянутые позиции на названных зубах',async()=>{
 const {spokenPreview}=await import('../public/assets/order-assistant-preview.js');
 assert.deepEqual(spokenPreview('На 16-й и 17-й — реставрация стандарт, обе из дисиликата лития. На 16-й ещё абатмент'),[
   ['16, 17','Реставрация · стандарт','Дисиликат лития'],['16','Абатмент','Вид пока не указан']
 ]);
 assert.deepEqual(spokenPreview('дистиликат 17 18 зуб'),[['17, 18','Услуга пока не указана','Дисиликат лития']]);
 assert.deepEqual(spokenPreview('На 25 циркониевый абатмент'),[['25','Циркониевый абатмент','']]);
 assert.deepEqual(spokenPreview(''),[]);
});
test('Неуверенную расшифровку можно поправить явно, а отдельная фраза «обе из…» относится к предыдущей паре',async()=>{
 const {unclearLithium,spokenPreview}=await import('../public/assets/order-assistant-preview.js');
 const text='На 16 и 17-й зубы реставрация «Стандарт», обе с Disley Catalidia, на 16-й ещё и Абатмент.';
 assert.equal(unclearLithium(text),'Disley Catalidia');
 assert.equal(unclearLithium('просто Каталития'),'');
 assert.equal(spokenPreview(text)[0][2],'');
 assert.equal(spokenPreview(text.replace(unclearLithium(text),'дисиликата лития'))[0][2],'Дисиликат лития');
 assert.deepEqual(spokenPreview('На 16 и 17 реставрация стандарт. Обе из дисиликата лития. На 16 ещё абатмент'),[
 ['16, 17','Реставрация · стандарт','Дисиликат лития'],['16','Абатмент','Вид пока не указан']]);
});

test('Гарри сопоставляет ошибку диктовки с материалом, сохраняя выбор исполнения',async()=>{
 const {normalizeLithium}=await import('../public/assets/order-assistant-vocabulary.js');
 const {materialOnlyDraft}=await import('../public/assets/order-assistant-model.js');
 const {spokenPreview}=await import('../public/assets/order-assistant-preview.js');
 const phrase='На 17 зуб реставрацию из десятиликата лития';
 assert.equal(normalizeLithium(phrase),'На 17 зуб реставрацию из дисиликата лития');
 assert.equal(normalizeLithium('Десятиликат другой'),'Десятиликат другой');
 assert.equal(spokenPreview(phrase)[0][2],cat.materials[0]);
 const d=materialOnlyDraft(phrase,cat);
 assert.deepEqual(d.rows,[{...blankRow(),tooth:17,material:cat.materials[0]}]);
 assert.deepEqual(d.issues,[]);
 assert.equal(missing(d.rows,cat).field,'service');
 for(const extra of [' или цирконий',' не стандарт',' срок завтра'])assert.equal(materialOnlyDraft(phrase+extra,cat),null);
 const data={rows:[{tooth:17,material:cat.materials[0],materialQuote:'десятиликата лития'}],unresolved:['десятиликат лития','Цвет C2']};
 assert.deepEqual(proposal(phrase,data,cat).issues,['Цвет C2']);
 assert.ok(proposal(phrase+' или цирконий',data,cat).issues.includes('десятиликат лития'));
});

test('Стоимость черновика и корзины опирается на одинаковые зубы и количество комплектующих',async()=>{
 const {draftLines}=await import('../public/assets/order-assistant-model.js');
 const rows=[17,18].map(tooth=>({...blankRow(),service:standard,tooth,material:cat.materials[0]}));
 assert.deepEqual(draftLines(rows,cat).map(l=>l.selectedTeeth),[[17,18]]);
 rows[0].part=part;
 assert.deepEqual(draftLines(rows,cat).map(l=>l.selectedTeeth),[[17,18],[17]]);
 rows[0].system=cat.systems[0];rows[1].part=noPart;
 assert.deepEqual(draftLines(rows,cat),buildLines(rows,cat));
 rows[1].part=part;rows[1].system=cat.systems[0];
 assert.deepEqual(draftLines(rows,cat).map(l=>l.selectedTeeth),[[17,18],[17,18]]);
});
