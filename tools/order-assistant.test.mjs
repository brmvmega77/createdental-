import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankRow,buildLines,missing,noPart,plainTeeth,proposal,requiresScheme,restorationRequest} from '../public/assets/order-assistant-model.js';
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

test('Словарь охватывает системы каталога, не подменяет количество и даты',async()=>{
 const {implantSystems}=await import('../work-catalog.js');
 const {dentalTranscript}=await import('../public/assets/order-assistant-vocabulary.js');
 const {pronunciations}=await import('../public/assets/order-assistant-pronunciations.js');
 for(const system of implantSystems){
   assert.ok(pronunciations[system]?.length,system);
   assert.equal(dentalTranscript('Система '+pronunciations[system][0]),'Система '+system);
 }
 assert.equal(dentalTranscript('Система один, нужен один винт. Контакт есть.'),'Система один, нужен один винт. Контакт есть.');
 assert.equal(dentalTranscript('Система адин'),'Система ADIN');
 assert.deepEqual(plainTeeth('Семнадцатый зуб, примерка 18 декабря'),[17]);
 assert.equal(dentalTranscript('семнадцатого декабря','tooth'),'семнадцатого декабря');
});

test('Неточное совпадение предлагает систему для подтверждения и различает модели',async()=>{
 const {catalogReplies,definiteCatalogReply}=await import('../public/assets/order-assistant-model.js');
 const values=['Alpha-Bio Internal','Alpha-Bio Conical','Osstem','Osstem Multi-Unit'];
 const near='альфа био интернаал';
 const matches=catalogReplies('system',near,values);
 assert.deepEqual(matches,[values[0]]);
 assert.equal(definiteCatalogReply('system',near,matches),undefined);
 assert.equal(definiteCatalogReply('system','альфа био интернал',matches),values[0]);
 assert.deepEqual(catalogReplies('system','не альфа био интернал',values),[]);
 assert.deepEqual(catalogReplies('system','один',['ADIN']),[]);
 assert.deepEqual(catalogReplies('material','цирконий или дисиликат',cat.materials),[]);
 const full='На 17 Osstem Multi-Unit';
 const suggest=(text,system,quote)=>proposal(text,{rows:[{tooth:17,system,systemQuote:quote}]},{...cat,systems:values}).rows[0].system;
 assert.equal(suggest(full,'Osstem','Osstem'),'');
 assert.equal(suggest(full,'Osstem Multi-Unit','Osstem Multi-Unit'),'Osstem Multi-Unit');
 assert.equal(suggest('На 17 не Osstem','Osstem','Osstem'),'');
});

test('Разговорный заказ с материалом сразу переходит к выбору исполнения',async()=>{
 const {materialOnlyDraft}=await import('../public/assets/order-assistant-model.js');
 for(const [phrase,teeth] of [
   ['Дестиликат лития на 17-й зуб.',[17]],
   ['мне нужен дистиликат лития на 18 зуб',[18]],
   ['Мне нужна реставрация из дестиликата лития для 18-го зуба',[18]],
   ['На восемнадцатый зуб нужен дисиликат лития',[18]],
   ['Сделайте, пожалуйста, дисиликат лития на 17‑й и 18‑й зубы',[17,18]],
   ['На зубы № 17, 18 и 27 дисиликат лития',[17,18,27]],
   ['Мне нужен дисиликат лития на семнадцатый и восемнадцатый',[17,18]],
 ]){
   const draft=materialOnlyDraft(phrase,cat);
   assert.deepEqual(draft?.rows,teeth.map(tooth=>({...blankRow(),tooth,material:cat.materials[0]})),phrase);
   assert.deepEqual(draft.issues,[]);
   assert.equal(missing(draft.rows,cat).field,'service');
 }
 for(const phrase of [
   'Мне не нужен дисиликат лития на 18 зуб','Дисиликат на 17-й или 18-й зуб',
   'Дисиликат лития на 18 зуб и на 17 цирконий','Дисиликат лития на 18 зуб, нужен абатмент',
   'Мне нужен дисиликат лития на 18 декабря','Дисиликат лития за 18 рублей',
   'Дисиликат лития на 18-й зуб, мастер','Дисиликат лития на 17–18',
   'Дисиликат лития на 19 зуб','@ на зуб 18','Дисиликат лития на #',
 ])assert.equal(materialOnlyDraft(phrase,cat),null,phrase);
});

test('Свободное описание техники сохраняет материал и предлагает исполнение для подтверждения',()=>{
 const text='Коллеги, на восемнадцатый хочу из дисиликата лития. Сделайте с послойной облицовкой.';
 const master='Реставрация · мастер';
 const catalog={...cat,services:[...cat.services,{name:master,category:'Реставрации',material:true}]};
 const draft=proposal(text,{rows:[{tooth:18,service:master,serviceQuote:'с послойной облицовкой',material:cat.materials[0],materialQuote:'дисиликата лития'}],unresolved:['с послойной облицовкой']},catalog);
 assert.deepEqual(draft.issues,[]);
 assert.equal(draft.rows[0].tooth,18);
 assert.equal(draft.rows[0].material,cat.materials[0]);
 assert.equal(draft.rows[0].service,'');
 assert.equal(draft.rows[0].suggestions.service.value,master);
 assert.equal(missing(draft.rows,catalog).field,'service');
 for(const [text,quote] of [['На 18 не мастер, а стандарт','мастер'],['На 18 только стандарт','облицовка']]){
   const row=proposal(text,{rows:[{tooth:18,service:master,serviceQuote:quote}]},catalog).rows[0];
   assert.equal(row.service,'');assert.equal(row.suggestions?.service,undefined);
 }
});

test('Для пропущенных моделью материалов Гарри предлагает сверку по каждому зубу',()=>{
 const draft=proposal('Слушай, для семнадцатого давай дисиликат лития, а на 18 я бы взял диоксид циркония.',{rows:[],unresolved:['дисиликат лития','диоксид циркония']},cat);
 assert.deepEqual(draft.rows.map(r=>[r.tooth,r.material,r.suggestions.material.value]),[[17,'',cat.materials[0]],[18,'',cat.materials[1]]]);
 assert.deepEqual(draft.issues,[]);assert.equal(missing(draft.rows,cat).field,'material');
 for(const text of ['17 и 18, на один цирконий','На 18 не дисиликат лития','На 18 дисиликат или цирконий','На 17 дисиликат лития. На 17 диоксид циркония.']){
   assert.ok(proposal(text,{rows:[]},cat).rows.every(r=>!r.material&&!r.suggestions?.material),text);
 }
});

test('Модель может запросить подтверждение даже при буквальном совпадении',()=>{
 const draft=proposal('На 18, может быть, стандарт. Цвет C2.',{rows:[{tooth:18,service:standard,serviceQuote:'стандарт',confirm:['service']}],unresolved:['стандарт','Цвет C2.']},cat);
 assert.equal(draft.rows[0].service,'');assert.equal(draft.rows[0].suggestions.service.value,standard);
 assert.deepEqual(draft.issues,['Цвет C2.']);
 assert.deepEqual(plainTeeth('Для семнадцатого, через 18 дней. Контроль на восемнадцатый день.'),[17]);
});

test('Коронка и реставрация задают раздел каталога, исполнение выбирает врач',async()=>{
 const {restorationRequest,catalogReplies}=await import('../public/assets/order-assistant-model.js');
 for(const [phrase,tooth] of [['Слушай, ну мне нужна реставрация на 17 зуб',17],['Нужна коронка',0],['Коронку, пожалуйста, для восемнадцатого зуба',18]]){
   const draft=restorationRequest(phrase,cat);
   assert.deepEqual(draft.rows,[{...blankRow(),tooth,serviceCategory:'Реставрации'}]);
   assert.equal(missing(draft.rows,cat).field,tooth?'service':'tooth');
 }
 for(const phrase of ['Снимите коронку на 17','Не нужна коронка','Нужна коронка на 17, цвет C2','Коронка или вкладка на 17','Нужна временная коронка на 17','Коронка на 17–18']){
   assert.equal(restorationRequest(phrase,cat),null,phrase);
 }
 for(const answer of ['на 17-й','семнадцатый','для 17-го зуба'])assert.deepEqual(catalogReplies('tooth',answer,[17,27]),[17]);
 const data={rows:[{tooth:17,category:'Реставрации',categoryQuote:'коронку',service:standard,serviceQuote:'коронку'}]};
 const draft=proposal('Коллеги, закажите коронку на 17, по цвету позже.',data,cat);
 assert.equal(draft.rows[0].serviceCategory,'Реставрации');assert.equal(draft.rows[0].service,'');assert.equal(draft.rows[0].suggestions,undefined);
});

test('Wax up и WhatsApp различаются по заказу и действию врача',async()=>{
 const {waxRequest,waxClarification}=await import('../public/assets/order-assistant-model.js');
 const {dentalTranscript}=await import('../public/assets/order-assistant-vocabulary.js');
 const catalog={...cat,services:['Wax up цифровой','Wax up аналоговый','Wax up по Славичеку'].map(name=>({name,category:'Планирование и диагностика'}))};
 for(const word of ['воксап','вокс-ап','ваксап']){
   const draft=waxRequest('Нужен '+word+' на 17 зуб',catalog);
   assert.equal(draft.rows[0].tooth,17);assert.equal(draft.rows[0].serviceFamily,'Wax up');assert.equal(draft.rows[0].service,'');
 }
 for(const word of ['whatapp','WhatsApp','ватсап','воксоп']){
   const text='Нужен '+word+' на семнадцатый зуб.';
   assert.ok(dentalTranscript(text).includes(word));
   const check=waxClarification(text,catalog);
   assert.equal(check.heard,word);assert.equal(waxRequest(check.corrected,catalog).rows[0].tooth,17);
 }
 assert.equal(waxRequest('Сделайте цифровой воксап на 18-й зуб.',catalog).rows[0].service,'Wax up цифровой');
 for(const text of ['Пришлите фото в WhatsApp','На 17 зуб пришлите фото в whatapp','В WhatsApp обсудили 18 зуб','Нужен не ватсап','Воксап на 17, фото в WhatsApp']){
   assert.equal(waxClarification(text,catalog),null,text);
 }
 assert.equal(waxClarification('Нужен whatapp на 17',cat),null);
 const d=proposal('На 17 зуб пришлите фото в WhatsApp',{rows:[{tooth:17,service:catalog.services[0].name,serviceQuote:'WhatsApp'}]},catalog);
 assert.equal(d.rows[0].service,'');assert.equal(d.rows[0].suggestions,undefined);assert.ok(d.issues.length);
});

test('Поправки врача записываются один раз, с коротким фрагментом и проверкой каталога клиники',async t=>{
 const {saveOrderFeedback}=await import('../order-assistant-feedback.js');
 const fs=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const directory=await fs.mkdtemp(join(tmpdir(),'garry-feedback-'));
 t.after(()=>fs.rm(directory,{force:true,recursive:true}));
 const call=(value,user={role:'clinic',subjectId:'demo'},method='POST')=>saveOrderFeedback({method},null,{
   directory,user,readBody:async()=>value,json:(_,status)=>status,pricing:()=>({workCatalog:[{name:'Планирование',options:[{name:'Wax up цифровой'}]}]})
 });
 const word={id:crypto.randomUUID(),kind:'word',heard:'whatapp',corrected:'воксап',inputMode:'dictation',text:'Исходное сообщение',patient:'Данные пациента'};
 assert.equal(await call(word,null),401);assert.equal(await call(word,{role:'worker'}),403);assert.equal(await call(word,undefined,'GET'),405);
 assert.deepEqual(await Promise.all([call(word),call(word)]),[200,200]);
 assert.deepEqual(await fs.readdir(directory),[word.id+'.json']);
 assert.deepEqual(JSON.parse(await fs.readFile(join(directory,word.id+'.json'),'utf8')),{kind:'word',inputMode:'dictation',heard:'whatapp',corrected:'воксап'});
 assert.equal(await call({...word,corrected:'другой термин'}),409);
 assert.equal(await call({...word,id:'bad'}),400);
 assert.equal(await call({...word,corrected:'whatapp'}),400);
 assert.equal(await call({...word,kind:'service',corrected:'Чужая услуга'}),400);
 assert.equal(await call({...word,id:crypto.randomUUID(),kind:'service',corrected:'Wax up цифровой'}),200);
});

test('Вариант произношения и название конструкции указывают на реставрации без выбора техники',async()=>{
 const {restorationRequest,catalogReplies,definiteCatalogReply}=await import('../public/assets/order-assistant-model.js');
 const {spokenPreview}=await import('../public/assets/order-assistant-preview.js');
 for(const [text,tooth] of [['ристафрация',0],['Нужна ристафрация на 17 зуб',17],['Слушай, мне нужна реставрация на 17-й зуб.',17],['Нужен винир',0],['Нужен винер на одиннадцатый зуб.',11],['Виниры на 11 зуб',11]]){
   const draft=restorationRequest(text,cat);
   assert.deepEqual(draft?.rows,[{...blankRow(),tooth,serviceCategory:'Реставрации'}],text);
   assert.equal(missing(draft.rows,cat).field,tooth?'service':'tooth');
   if(tooth)assert.equal(spokenPreview(text)[0][1],'Реставрация',text);
 }
 for(const text of ['Винер просил перезвонить','Нужна регистрация на 17','Не нужен винир','Винир на 11, материал ещё не решили','Винир на рефракторе на 11']){
   assert.equal(restorationRequest(text,cat),null,text);
 }
 const options=['Композитная реставрация','Временная реставрация PMMA'];
 const matches=catalogReplies('service','компазитная',options);
 assert.deepEqual(matches,[options[0]]);
 assert.equal(definiteCatalogReply('service','компазитная',matches),undefined);
 assert.deepEqual(catalogReplies('service','не компазитная',options),[]);
});

test('Правка материала сохраняет соседний зуб и обе комплектующие',async()=>{
 const {materialCommand,previewEdits}=await import('../public/assets/order-assistant-context.js');
 const rows=[item(17,'ADIN'),item(18,'Alpha-Bio Internal')];
 const ask=materialCommand('На 18-м поменяй только материал, а на 17-м оставь как было',rows,cat);
 assert.equal(ask.index,1);assert.equal(ask.field,'material');assert.equal(ask.changes,undefined);
 const plan=materialCommand('На 18-м поменяй только материал на цирконий, а на 17-м оставь как было.',rows,cat);
 const {result,differences}=previewEdits(rows,plan.changes,cat);
 assert.deepEqual(result,[rows[0],{...rows[1],material:cat.materials[1]}]);
 assert.equal(differences.length,1);assert.equal(rows[1].material,cat.materials[0]);
 assert.equal(materialCommand('На 18-м поменяй материал на цирконий или дисиликат',rows,cat),null);
 assert.equal(materialCommand('На 18-м поменяй материал на цирконий',[...rows,rows[1]],cat),null);
 assert.throws(()=>previewEdits(rows,[...plan.changes,{index:3,field:'system',value:'ADIN'}],cat));
 assert.throws(()=>previewEdits(rows,[{index:0,field:'system',value:'Любая система'}],cat));
});

test('Запрос правки включает позиции и текущий вопрос, исключает посторонние поля',async()=>{
 const context={rows:[item(17,'ADIN'),item(18,'Alpha-Bio Internal')],active:{indices:[1],field:'material',question:'Какой материал?',options:cat.materials},patient:'private'};
 let request,result;
 await interpretOrder({method:'POST'},{},{user:{role:'clinic',subjectId:'demo'},readBody:async()=>({text:'Второй вариант',context}),secret:async()=>'test',pricing:()=>({workCatalog:[]}),json:(_,status,data)=>{assert.equal(status,200);result=data;},transport:async(_,init)=>{
   request=JSON.parse(JSON.parse(init.body).messages[1].text);
   return {ok:true,json:async()=>({result:{alternatives:[{message:{text:JSON.stringify({changes:[{index:1,field:'material',value:cat.materials[1]}],question:''})}}]}})};
 }});
 assert.deepEqual(request.context.active,context.active);
 assert.equal(request.context.rows[1].tooth,18);assert.equal(request.context.patient,undefined);
 assert.equal(result.changes[0].index,1);
});

test('Гарри на главной находит заказ по ФИО и номеру, уточняет совпадения и неизвестные вопросы',async()=>{
 const {lookupStatus}=await import('../public/assets/home-order-assistant.js');
 const orders=[
  {id:'CD-MX01-15',patient:'Иванов Сергей Петрович',status:'Моделирование'},
  {id:'CD-MX02-16',patient:'Иванов Илья Олегович',status:'Доставка'}
 ];
 assert.equal(lookupStatus('На каком этапе заказ Иванова Сергея Петровича?',orders).order?.id,orders[0].id);
 assert.equal(lookupStatus('Статус заказа № MX02-16',orders).order?.id,orders[1].id);
 assert.equal(lookupStatus('Иванова',orders).kind,'choose');
 assert.equal(lookupStatus('На каком этапе заказ?',orders).kind,'ask');
 assert.equal(lookupStatus('Какой сейчас статус?',orders,orders[1].id).order?.id,orders[1].id);
 assert.equal(lookupStatus('Сколько стоит заказ Иванова?',orders).kind,'unknown');
 assert.equal(lookupStatus('Заказ Иванова Андрея',orders).kind,'missing');
 assert.equal(lookupStatus('CD-MX01-15',[]).kind,'missing');
});

test('Прайс клиники ограничивает голосовые подсказки, созвучия требуют подтверждения',async()=>{
 const {priceServiceRequest,catalogReplies,waxClarification,waxRequest,definiteCatalogReply}=await import('../public/assets/order-assistant-model.js');
 const {priceHints,isWaxService}=await import('../public/assets/order-price-lexicon.js');
 const names=['Wax up цифровой','Wax up функциональный (использование КТ)','Сплинт с функциональными буграми (без учёта WAX UP)','Бруксчекер','Депрограмматор Койса','Реставрация на рефракторе','Модель (гипс)','Модель (3D-печать)'];
 const catalog={services:names.map(name=>({name}))};
 const concrete=[
  ['Пожалуйста, вогсап на 17 зуб',''], // generic interpretation, outside the short grammar
  ['Сделайте депрограматор коиса на 11 зуб','Депрограмматор Койса'],
  ['Нужен брукс чеккер на 17 и 18 зубы','Бруксчекер'],
  ['Хочу винир на рифракторе на 12 зуб','Реставрация на рефракторе'],
  ['Нужна модель из гипса на 18','Модель (гипс)']
 ];
 for(const [text,expected] of concrete){
   const draft=priceServiceRequest(text,catalog);
   if(!expected){assert.equal(draft,null);continue;}
   assert.equal(draft.rows[0].service,'');assert.equal(draft.rows[0].suggestions.service.value,expected);
 }
 const wax='Нужен вогсап на 18 зуб';
 assert.equal(waxClarification(wax,catalog).heard,'вогсап');
 assert.equal(waxRequest(wax,catalog),null);
 assert.equal(waxRequest(waxClarification(wax,catalog).corrected,catalog).rows[0].tooth,18);
 for(const text of ['В вогсап пришлите ссылку','На 18 зуб отправьте фото в вогсап','Не нужен вогсап','Бруксчекер не нужен на 18','Нужен винир на 17 или 18']){
   assert.equal(priceServiceRequest(text,catalog),null,text);assert.equal(waxClarification(text,catalog),null,text);
 }
 assert.equal(isWaxService(names[2]),false);
 assert.equal(waxClarification(wax,{services:[{name:names[2]}]}),null);
 const titanium='Индивидуальный титановый Ti абатмент (включая винт)';
 assert.deepEqual(catalogReplies('part','абутмент из титана с винтом',[titanium]),[titanium]);
 assert.deepEqual(catalogReplies('part','абутмент из титана с винтом',[]),[]);
 const systems=['Astra Tech EV','Astra Tech OsseoSpeed TX'];
 assert.deepEqual(catalogReplies('system','астро тех и ви',systems),[systems[0]]);
 assert.deepEqual(priceHints('На один зуб',[],['ADIN'],[]),[]);
 const hints=priceHints('Для следующей работы возьмем брукс чеккер', [{name:'Каппы',options:['Бруксчекер']}],[],[]);
 assert.deepEqual(hints,[{field:'service',heard:'брукс чеккер',options:['Бруксчекер']}]);
 assert.equal(definiteCatalogReply('service','брукс чеккер',['Бруксчекер']),undefined);
});

test('По одному названию бренда Гарри предлагает исполнения доступные этой клинике',async()=>{
 const {catalogReplies,definiteCatalogReply}=await import('../public/assets/order-assistant-model.js');
 const systems=['MegaGen AnyOne','MegaGen AnyRidge','Osstem'];
 const matches=catalogReplies('system','Мега джен',systems);
 assert.deepEqual(matches,systems.slice(0,2));assert.equal(definiteCatalogReply('system','мега джен',matches),undefined);
 assert.deepEqual(catalogReplies('system','Мега джен',['Osstem']),[]);
 const services=['Wax up цифровой','Заживляющий протез без учёта WAX UP','Wax up по Славичеку'];
 assert.deepEqual(catalogReplies('service','вогсап',services),[services[0],services[2]]);
});

test('Гарри узнаёт голосовые оттенки из палитры заказа отдельно от зубов и услуг',async()=>{
 const {orderShadePhrase}=await import('../public/assets/order-assistant-shades.js');
 const {restorationShadeGroups}=await import('../work-catalog.js');
 const allowed=restorationShadeGroups.flatMap(([,codes])=>codes);
 for(const code of allowed)assert.deepEqual(orderShadePhrase(code,allowed),{values:[code],rest:'',clarify:false});
 for(const [code,forms] of Object.entries({BL1:['бл1','блич1','бли1','би эл один'],BL2:['блич 2','блич два','bleach 2'],D4:['d4','дэ4','ди4','ди четыре','дэ четыре'], 'A3.5':['а3,5','цвет а три с половиной']})){
   for(const form of forms)assert.deepEqual(orderShadePhrase('Реставрация на 18 зуб, '+form,allowed),{values:[code],rest:'Реставрация на 18 зуб',clarify:false},form);
 }
 for(const phrase of ['Реставрация на 18, а два зуба позже','с 3 декабря','D1','BL12','ADIN','CAD4','BL2.5'])
   assert.equal(orderShadePhrase(phrase,allowed),null,phrase);
 for(const phrase of ['D4 или блич два','не цвет D4','не BL2','цвет D4?'])
   assert.ok(orderShadePhrase(phrase,allowed).clarify,phrase);
 assert.deepEqual(orderShadePhrase('цвет BL2', ['D4']),null);
 assert.deepEqual(orderShadePhrase('поменяй цвет на ди4',allowed),{values:['D4'],rest:'',clarify:false});
});

test('Переход с главной сохраняет текст заказа и переносит явно названного пациента в форму',async()=>{
 const {homeOrderDraft}=await import('../public/assets/home-order-assistant.js');
 const raw='Пациент Иванов Иван Иванович, реставрация на 18, цвет BL2';
 assert.deepEqual(homeOrderDraft(raw),{raw,patient:{surname:'Иванов',initials:'Иван',patronymic:'Иванович'},instruction:'реставрация на 18, цвет BL2'});
 for(const phrase of ['Коронка на 18','Пациент просит реставрацию на 18','Пациент без аллергии, коронка на 18','Цвет D4']){
   assert.deepEqual(homeOrderDraft(phrase),{raw:phrase,patient:{},instruction:phrase});
 }
});

test('Капа на челюсть дополняет заказ на 17 и 18 и считается по челюстям',async()=>{
 const {capRequest,jawAnswer,capMatches,trailingCapRequest,jawLine}=await import('../public/assets/order-assistant-jaws.js');
 const {priceUnitsForSelection}=await import('../work-catalog.js');
 const catalog={...cat,caps:['Каппа ретенционная','Каппа для отбеливания'].map(name=>({name,category:'Каппы'})),
   arches:{upper:Array.from({length:16},(_,i)=>i<8?11+i:21+i-8),lower:Array.from({length:16},(_,i)=>i<8?31+i:41+i-8)}};
 const rows=[item(17,'ADIN'),item(18,'Alpha-Bio Internal')],prior=buildLines(rows,catalog);
 for(const phrase of ['Нужна капа на всю нижнюю челюсть','а ещё каппу на нижнюю','капа снизу']){
   assert.deepEqual(capRequest(phrase,catalog.caps),{jaw:'lower',name:''});
 }
 assert.equal(jawAnswer('вся нижняя челюсть'),'lower');
 assert.equal(jawAnswer('на обе челюсти'),'both');
 assert.equal(capMatches('ретенционную',catalog.caps)[0].name,'Каппа ретенционная');
 assert.equal(capRequest('верхняя челюсть',catalog.caps),null);
 for(const phrase of ['не нужна капа на всю нижнюю челюсть','капа на нижнюю челюсть кроме 38','сколько стоит капа на обе челюсти?']){
   assert.equal(capRequest(phrase,catalog.caps),null);
 }
 const combo=trailingCapRequest('реставрация на 17 и 18, а ещё капа на всю нижнюю челюсть',catalog.caps);
 assert.deepEqual(restorationRequest(combo.prior,catalog).rows.map(row=>row.tooth),[17,18]);
 assert.deepEqual(combo.cap,{jaw:'lower',name:''});
 for(const jaw of ['lower','upper','both']){
   const record=jawLine({name:catalog.caps[0].name,jaw},catalog);
   const combined=[...buildLines(rows,catalog),record];
   assert.deepEqual(combined.slice(0,-1),prior);
   assert.equal(record.toothMode,'Челюсть');
   assert.equal(record.selectedTeeth.length,jaw==='both'?32:16);
   assert.equal(priceUnitsForSelection(record.work,record.selectedTeeth,undefined,undefined,record.workOption),jaw==='both'?2:1);
 }
});

test('Смешанная диктовка сохраняет границы каждой конструкции и уточняет сокращения',async()=>{
 const {constructionRequests,bridgeEndpoints}=await import('../public/assets/order-assistant-constructions.js');
 const caps=[{name:'Каппа ретенционная',category:'Каппы'}];
 assert.deepEqual(constructionRequests('Мост 14–16, одиночки 17 и 18, капа на обе челюсти',caps),[
   {kind:'bridge',ends:[14,16]},{kind:'single',teeth:[17,18]},{kind:'cap',jaw:'both',name:''}]);
 assert.deepEqual(constructionRequests('Ещё нужен мост',caps),[{kind:'bridge',ends:null}]);
 for(const spelling of ['две','2']){
   assert.deepEqual(constructionRequests('капу на '+spelling,caps),[{kind:'cap',jaw:'',name:'',confirmBoth:true}]);
   assert.equal(constructionRequests('капу на '+spelling+' челюсти',caps)[0].jaw,'both');
 }
 assert.deepEqual(bridgeEndpoints('с четырнадцатого по шестнадцатый'),[14,16]);
 for(const phrase of ['не нужен мост 14–16','мост 14–16 кроме 15','мост 14–16 за 20000','что такое мост?'])
   assert.equal(constructionRequests(phrase,caps),null);
});

test('Мост и одиночки одного тарифа образуют разные позиции и комплектуются отдельно',async()=>{
 const {previewEdits}=await import('../public/assets/order-assistant-context.js');
 const bridge=[14,15,16].map(tooth=>({...item(tooth,'ADIN'),bridgeRange:[14,15,16]}));
 const singles=[item(17,'ADIN'),item(18,'Alpha-Bio Internal')];
 const rows=[...bridge,...singles];
 const lines=buildLines(rows,cat).filter(line=>line.work==='Реставрации');
 assert.deepEqual(lines.map(l=>[l.toothMode,l.selectedTeeth,l.bridgeRanges]),[
   ['Мост',[14,15,16],[[14,15,16]]],['Одиночка',[17,18],[]]]);
 assert.equal(missing([...bridge.map(r=>({...r,part:noPart})),...singles],cat).required,true);
 const edited=previewEdits(rows,[{index:1,field:'service',value:refractory}],cat).result;
 assert.deepEqual(edited.map(r=>r.service),[refractory,refractory,refractory,standard,standard]);
 assert.throws(()=>buildLines([...bridge.slice(1),...singles],cat),/границы/);
});
