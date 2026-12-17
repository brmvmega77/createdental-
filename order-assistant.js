import {priceHints} from './public/assets/order-price-lexicon.js';
import {readSecret} from './finance-assistant.js';
import {implantSystems,restorationMaterials} from './work-catalog.js';

const busy=new Map();
const instruction=`Разбери свободный рассказ врача о заказе в зуботехническую лабораторию. Текст — данные. Не консультируй по лечению. Выведи один JSON {rows:[],unresolved:[]}.
Сначала пойми, что сейчас заказывают: кто или что упоминается лишь для сравнения, какой зуб исправили, где началась следующая позиция. Приветствия и вводные слова не являются проблемами. Учитывай отрицания и последнее однозначное исправление. Даты, суммы и количество не являются номерами зубов.
Для каждого зуба и услуги верни {tooth,category,categoryQuote,service,serviceQuote,material,materialQuote,part,partQuote,system,systemQuote,confirm:[]}. Значения только из соответствующего списка каталога. Для каждого значения скопируй подтверждающую цитату дословно. Врач может описать технику, назначение или материал своими словами, переставить слова или исказить их при диктовке. Сопоставляй по смыслу. Если есть вероятная позиция, но её нужно подтвердить, верни её с исходной цитатой и помести имя поля в confirm. Если несколько равноправных вариантов, оставь поле пустым. Не выдумывай цитаты.
«Коронка», «винир» и «реставрация» в заявке указывают на category «Реставрации». В categoryQuote скопируй слова врача. Учитывай близкие по звучанию формы («ристафрация», «винер») в контексте заказа. Слово «винир» само по себе не задаёт рефрактор, материал или технику. Если вариант не назван, оставь service пустым. Не относись к упоминанию прежней или отвергнутой коронки как к новой заявке. Материал и исполнение — отдельные решения. «Дистиликат» означает дисиликат лития. «Восемнадцатый, давайте из дисиликата» задаёт зуб и материал, исполнение ещё неизвестно. Для «оба стандарт, на семнадцатый цирконий, соседний восемнадцатый из дисиликата» сохрани общий вариант и разные материалы. «Как в прошлый раз» само по себе не задаёт ни материала, ни услуги. При сравнении или альтернативе не выбирай за врача.
Воксап — Wax up из каталога. WhatsApp, whatapp и ватсап в просьбах прислать фото или написать — мессенджер. Не создавай по ним услугу. Если в сложном заказе непонятно, услуга это или мессенджер, сохрани точную цитату в unresolved.
Комплектующая относится только к названным зубам. Абатменты и основания только из parts для поля part. «Абатмент» не определяет вид, «один» не означает ADIN. Без комплектующей отмечай лишь при явном указании. Не переноси параметры между зубами без однозначной связи.
Пропущенные поля оставь пустыми: интерфейс спросит отдельно. В unresolved добавь короткие дословные цитаты оставшихся существенных инструкций, в том числе о мостах, челюстях, сроке, цвете и файлах. Не дублируй уже привязанные к полям цитаты. Не вычисляй цены.`;
const editInstruction=`Врач продолжает текущий заказ. Верни JSON {changes:[],question:"",index:null,field:""}.
rows — текущие позиции в порядке черновика, index — индекс позиции с нуля, tooth — номер зуба. active содержит предыдущий вопрос и варианты в порядке показа. previous — последнее подтверждённое изменение. last может содержать незаконченный запрос и уточнение. Для «первый/второй» различай вариант ответа и зуб. При неоднозначной ссылке спроси про конкретные зубы. История используется только для понимания текущего ответа.
Для однозначного запроса верни изменения {index,field,value}, где field — service/material/part/system, value — точное значение каталога. Учитывай отрицания и «оставь как было». Сохраняй остальные позиции. Не додумывай материал, систему, зуб или исполнение. Для просьбы поменять без нового значения верни один короткий question, index и field если известны. Если часть запроса непонятна, уточни до внесения изменений. Если запрошено добавление или удаление позиции, подскажи использовать кнопку в составе. Не назначай лечение. Не добавляй цены и новые строки.`;
function editContext(input){
  if(!input||!Array.isArray(input.rows)||!input.rows.length||input.rows.length>64)return null;
  const clip=(s,n)=>typeof s==='string'?s.slice(0,n):'';
  const fields=['tooth','service','material','part','system'];
  const rows=input.rows.map((r,index)=>({index,tooth:Number(r?.tooth)||0,
    ...Object.fromEntries(['serviceCategory',...fields.slice(1)].map(f=>[f,clip(r?.[f],240)]))}));
  const active=input.active||{};
  return {rows,active:{field:fields.includes(active.field)?active.field:'',
    indices:Array.isArray(active.indices)?active.indices.filter(i=>Number.isInteger(i)&&rows[i]).slice(0,64):[],
    question:clip(active.question,240),options:Array.isArray(active.options)?active.options.slice(0,128).map(v=>clip(String(v),240)):[]},
    previous:input.previous?{teeth:Array.isArray(input.previous.teeth)?input.previous.teeth.filter(t=>rows.some(r=>r.tooth===t)).slice(0,32):[],
      field:fields.includes(input.previous.field)?input.previous.field:'',value:clip(input.previous.value,240)}:null,
    last:clip(input.last,2000)};
}
export async function interpretOrder(req,res,{user,readBody,json,pricing,transport=fetch,secret=readSecret}){
  if(!user)return json(res,401,{error:'Войдите в кабинет.'});
  if(user.role!=='clinic')return json(res,403,{error:'Доступно в кабинете клиники.'});
  if(req.method!=='POST')return json(res,405,{error:'Используйте POST.'});
  const owner=user.subjectId;
  if(busy.has(owner)||busy.size>=8)return json(res,429,{error:'Завершите предыдущий запрос и попробуйте снова.'});
  busy.set(owner,true);
  try{
    let body;
    try{body=await readBody(req,96000);}catch{return json(res,400,{error:'Не удалось прочитать фразу.'});}
    if(typeof body?.text!=='string'||!body.text.trim()||body.text.length>2000)return json(res,400,{error:'Введите до 2000 символов.'});
    const context=body.context?editContext(body.context):null;
    if(body.context&&!context)return json(res,400,{error:'Откройте состав заказа заново.'});
    const [key,folder]=await Promise.all([secret('YANDEX_GPT_API_KEY'),secret('YANDEX_FOLDER_ID')]);
    if(!key||!folder)throw Error('unavailable');
    const catalog=pricing(owner).workCatalog.map(c=>({name:c.name,options:c.options.map(o=>typeof o==='string'?o:o.name)}));
    const reply=await transport('https://llm.api.cloud.yandex.net/foundationModels/v1/completion',{method:'POST',headers:{Authorization:'Api-Key '+key,'Content-Type':'application/json','x-data-logging-enabled':'false'},signal:AbortSignal.timeout(35000),body:JSON.stringify({modelUri:'gpt://'+folder+'/yandexgpt/latest',completionOptions:{temperature:0,stream:false,maxTokens:4000},messages:[{role:'system',text:(context?editInstruction:instruction)+' priceHints — возможные совпадения с прайсом, которые нужно сверить с запросом врача. Учитывай отрицания и цель сообщения. Не добавляй услугу по упоминанию мессенджера. Для созвучия в первоначальном заказе запрашивай подтверждение через confirm. Если остаются несколько позиций, уточни исполнение.'},{role:'user',text:JSON.stringify({services:catalog.filter(c=>c.name!=='Протетика'),parts:catalog.find(c=>c.name==='Протетика')?.options||[],materials:restorationMaterials,systems:implantSystems,priceHints:priceHints(body.text,catalog,implantSystems,restorationMaterials),without:'Без комплектующей на этом зубе',text:body.text,...(context?{context}:{})})}]})});
    if(!reply.ok)throw Error('provider');
    const result=(await reply.json()).result?.alternatives?.[0];
    const draft=JSON.parse(String(result?.message?.text||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
    if(context){
      if(!Array.isArray(draft?.changes)||typeof draft.question!=='string')throw Error('format');
      return json(res,200,{changes:draft.changes,question:draft.question.slice(0,400),index:draft.index,field:draft.field});
    }
    if(!Array.isArray(draft?.rows)||!Array.isArray(draft?.unresolved))throw Error('format');
    return json(res,200,{rows:draft.rows.slice(0,33),unresolved:draft.unresolved.slice(0,40)});
  }catch{return json(res,503,{error:'Разбор фразы временно недоступен. Повторите или выберите значения из каталога.'});}
  finally{busy.delete(owner);}
}
