// Look up only the clinic-visible rows supplied by the signed-in cabinet.
const words=text=>String(text||'').toLocaleLowerCase('ru').replace(/ё/g,'е').match(/[\p{L}\p{N}]+/gu)||[];
const filler=new Set(words('Гарри ИИ привет здравствуйте подскажи подскажите скажи скажите пожалуйста узнать узнай покажи проверить проверь какой каком как там дела что с со у по для на в и сейчас текущий находится мой моего наш нашего заказ заказа заказу заказы заказом заказе работе работа работы этап этапе стадии стадия статус статуса у пациента пациент пациентка пациентки пациенту пациентке пациентом пациенткой фамилия фамилии ФИО номер под номером зуботехнический где готов ли уже'));
const statusIntent=/статус|этап|стади[ия]|где\s+(?:мой\s+)?заказ|готов\s+ли|что\s+с\s+заказ/iu;
const unsupported=/сколько|цен[ауы]|стоимост|оплат|почему|зачем|когда|почем|доставят|позвон|телефон|адрес|рассчита|посчита|поддержк/iu;
const surnameForms=[
 [/ова$|ову$|овым$|овой$/u,'ов'],[/ева$|еву$|евым$|евой$/u,'ев'],
 [/ина$|ину$|иным$|иной$/u,'ин'],[/ского$|скому$|ская$|скую$/u,'ский'],
 [/ича$|ичу$|ичем$/u,'ич'],[/овне$|овну$|овны$/u,'овна'],[/евне$|евну$|евны$/u,'евна']
];
function nameForms(word){
  const forms=new Set([word]);
  for(const [ending,replacement] of surnameForms)if(ending.test(word))forms.add(word.replace(ending,replacement));
  if(word.length>=4&&/[ау]$/u.test(word))forms.add(word.slice(0,-1));
  if(word.length>=4&&/[ыеу]$/u.test(word))forms.add(word.slice(0,-1)+'а');
  if(word.length>=4&&/[яю]$/u.test(word))forms.add(word.slice(0,-1)+'й');
  return forms;
}
function matchesName(terms,patient){
  const available=words(patient).map(nameForms);
  return terms.every(term=>{
    const candidates=nameForms(term);
    const index=available.findIndex(group=>[...candidates].some(value=>group.has(value)));
    if(index<0)return false;
    available.splice(index,1);return true;
  });
}
export function lookupStatus(text,orders,selectedId=''){
  if(unsupported.test(text))return {kind:'unknown'};
  const terms=words(text).filter(w=>!filler.has(w));
  if(!terms.length){
    const order=statusIntent.test(text)&&orders.find(o=>o.id===selectedId);
    return order?{kind:'order',order}:{kind:'ask'};
  }
  const query=terms.join('');
  const matches=orders.filter(order=>{
    const id=words(order.id).join('');
    return id===query||id.replace(/^cd/u,'')===query||matchesName(terms,order.patient);
  });
  if(matches.length===1)return {kind:'order',order:matches[0]};
  if(matches.length)return {kind:'choose',orders:matches};
  return {kind:statusIntent.test(text)||terms.length<=3?'missing':'unknown'};
}

export function homeConversation({body,footer,dialog,el,button,close,api}){
  let mode='welcome',selectedId='',busy=false;
  const alive=()=>dialog.open&&api.alive();
  function turn(text,role='assistant'){
    const turn=el('div','ai-turn '+role);
    turn.append(el('span','ai-speaker',role==='user'?'Вы':'Гарри ИИ'),el('p','',text));
    body.append(turn);turn.scrollIntoView({block:'nearest'});
  }
  function actions(items){
    const group=el('div','ai-home-actions');
    for(const [label,run] of items)group.append(button(label,run,'choice'));
    body.append(group);group.scrollIntoView({block:'nearest'});
  }
  function support(message){
    turn(message+' Можете задать вопрос нашей службе поддержки.');
    actions([['Написать в поддержку',()=>{if(alive()){close();api.support();}}]]);
  }
  function answer(order){
    selectedId=order.id;
    if(!order.status){support('В карточке заказа '+order.id+' пока не указан этап.');return;}
    turn([order.patient+' · '+order.id,'Статус заказа — «'+order.status+'».',...(order.stages||[])].join('\n'));
    actions([['Открыть заказ',()=>{if(alive()){close();api.detail(order.id);}}]]);
  }
  async function search(text){
    if(unsupported.test(text)){
      support('Я пока не знаю ответа на этот вопрос.');return;
    }
    busy=true;
    const loading=el('p','ai-context','Проверяю заказы клиники…');loading.setAttribute('role','status');body.append(loading);
    try{
      const orders=await api.orders();
      if(!alive())return;
      const result=lookupStatus(text,orders,selectedId);
      if(result.kind==='order'){answer(result.order);return;}
      if(result.kind==='ask'){turn('Назовите ФИО пациента или номер заказа.');return;}
      if(result.kind==='choose'){
        selectedId='';
        turn('Подходят несколько заказов. Какой проверить?');
        actions(result.orders.map(o=>[[o.patient,o.id,o.date].filter(Boolean).join(' · '),()=>{
          if(busy||!alive())return;
          turn(o.id,'user');void search(o.id);
        }]));
        return;
      }
      selectedId='';
      support(result.kind==='unknown'||mode==='write'?'Я пока не знаю ответа на этот вопрос.':'Не нашёл такой заказ в вашей клинике. Проверьте ФИО или номер заказа.');
    }catch{if(alive())support('Не удалось загрузить актуальный статус. Попробуйте ещё раз.');}
    finally{loading.remove();busy=false;}
  }
  function select(kind){
    mode=kind;body.replaceChildren();footer.replaceChildren();
    turn(kind==='create'?'Создать заказ':kind==='status'?'Узнать статус заказа':'Написать','user');
    turn(kind==='create'?'Продиктуйте услуги, зубы и материалы. После заполнения данных пациента продолжим с этой фразы.':kind==='status'?'Назовите ФИО пациента или номер заказа.':'Чем могу помочь?');
    const form=el('form'),wrap=el('div','composer'),input=el('textarea');
    if(kind!=='write')form.id='order-ai-input';
    input.rows=2;input.maxLength=2000;
    input.placeholder=kind==='create'?'Опишите заказ':kind==='status'?'ФИО или номер заказа':'Ваш вопрос';
    input.setAttribute('aria-label',input.placeholder);
    const send=button(kind==='create'?'К данным пациента':'Отправить',()=>{},'primary');send.type='submit';
    form.onsubmit=e=>{
      e.preventDefault();const text=input.value.trim();
      if(busy||!alive()||wrap.querySelector('[aria-pressed=true]'))return;
      if(mode==='create'){close();api.create(text);return;}
      if(!text)return;
      input.value='';
      if(mode==='write'&&/^(?:хочу\s+)?(?:создать|сделать|оформить)\s+(?:новый\s+)?заказ[.!]?$/iu.test(text)){select('create');return;}
      if(mode==='write'&&statusIntent.test(text)){select('status');}
      turn(text,'user');void search(text);
    };
    wrap.append(input,send);form.append(wrap);footer.append(form);
    footer.append(button('К выбору действия',welcome,'link'));
    document.dispatchEvent(new Event('clinic-assistant-composer'));
  }
  function welcome(){
    if(busy)return;
    mode='welcome';selectedId='';body.replaceChildren();footer.replaceChildren();
    const card=el('div','ai-greeting'),hello=el('strong','ai-hello','Привет! Я ');
    hello.append(el('span','ai-name','Гарри ИИ.'));
    card.append(hello,el('span','ai-intro','AI-ассистент Create Dental'),el('p','','Чем могу помочь?'),button('Написать',()=>select('write'),'ai-write'));
    body.append(card);
    actions([['Создать заказ',()=>select('create')],['Узнать статус заказа',()=>select('status')]]);
    body.scrollTop=0;
  }
  welcome();
}
