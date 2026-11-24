import {createExpenseInterpreter,transcribeExpenseAudio} from './finance-assistant.js';
import {createHash,randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {dateKey,shiftDay} from './owner-metrics.js';
import {activeExpenseCategories} from './owner-store.js';

const minute=60000;
const profileLink={text:'Профиль на сайте',url:'https://createdental.io/technician/profile'};
const hash=value=>createHash('sha256').update(value).digest('hex');
const stamp=expense=>expense.updatedAt||expense.createdAt;
const rubles=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2});
const monthLabel=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
const displayDate=value=>value.split('-').reverse().join('.');
const format=expense=>`${displayDate(expense.date)} · ${rubles.format(expense.amount)}\n${expense.category}${expense.note?'\n'+expense.note:''}${expense.quantity>1?'\n'+expense.quantity+' шт. × '+rubles.format(expense.unitPrice):''}`;
function telegramCreator(from){
  const name=[from.first_name,from.last_name].filter(Boolean).join(' ').trim().slice(0,150);
  const username=/^[a-zA-Z0-9_]{1,32}$/.test(from.username??'')?from.username:'';
  return {source:'telegram',name,username,telegramId:String(from.id)};
}
function expenseDetail(expense){
  const creator=expense.createdBy;
  let author='Автор не указан';
  if(creator?.source==='web')author=`Добавил: ${creator.name} · Сайт`;
  if(creator?.source==='telegram'){
    const account=creator.username?`@${creator.username}`:`ID ${creator.telegramId}`;
    author=`Добавил: ${creator.name?`${creator.name} (${account})`:account} · Telegram`;
  }
  return `${format(expense)}\n\n${author}`;
}
const key=(text,action)=>({text,callback_data:'fx:'+action});
const menu=[[
  key('Добавить расход','add')
]];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});

function parseDate(text,today){
  const dotted=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
  const value=dotted?`${dotted[3]}-${dotted[2]}-${dotted[1]}`:text;
  return /^\d{4}-\d{2}-\d{2}$/.test(value)&&dateKey(value)===value&&value<=today?value:null;
}

export function createFinanceTelegram({state,save,send,answer,username,ledger,accountExists,clock=()=>Date.now(),interpret=null,transcribe=null}){
  const now=()=>new Date(clock());
  const today=()=>dateKey(now().toISOString());
  const notify=(chatId,text,rows=menu)=>send(chatId,text,{reply_markup:{inline_keyboard:rows}},false);
  const stateFor=()=>state();
  const privateChat=(chat,from)=>chat?.type==='private'&&from?.id&&String(chat.id)===String(from.id)&&!from.is_bot;
  function subjectFor(chat,from){
    if(!privateChat(chat,from))return null;
    return Object.entries(stateFor().bindings).find(([subject,binding])=>binding.bot===username()&&binding.chatId===String(chat.id)&&accountExists(subject))?.[0]||null;
  }
  function status(subject){
    const bot=username(),data=stateFor(),binding=data.bindings[subject],pair=data.pairings[subject];
    return {available:Boolean(bot),connected:Boolean(bot&&binding?.bot===bot),pending:Boolean(pair?.bot===bot&&pair?.expires>clock()),url:bot?`https://t.me/${bot}`:''};
  }
  async function manage(subject,body){
    if(!accountExists(subject))throw fail('Доступ запрещён',403);
    if(!body)return status(subject);
    const data=stateFor(),bot=username();
    if(body.action==='disconnect'){
      delete data.bindings[subject];
      delete data.pairings[subject];
      delete data.drafts[subject];
      await save();
      return status(subject);
    }
    if(!bot)throw fail('Telegram-бот пока недоступен');
    if(body.action==='start'){
      if(data.bindings[subject]?.bot===bot)throw fail('Telegram уже подключён. Сначала отключите текущий аккаунт.');
      const secret=randomBytes(24).toString('base64url');
      data.pairings[subject]={bot,digest:hash(secret),expires:clock()+10*minute,attempts:0};
      await save();
      return {...status(subject),link:`https://t.me/${bot}?start=finance_${secret}`};
    }
    if(body.action!=='confirm')throw fail('Неизвестное действие');
    const pair=data.pairings[subject];
    if(!pair||pair.bot!==bot||pair.expires<=clock()||!pair.chatId||!pair.codeHash)throw fail('Сначала откройте бота по ссылке и нажмите «Запустить».');
    if(!/^\d{6}$/.test(String(body.code||'')))throw fail('Введите шесть цифр из сообщения бота.');
    if(!timingSafeEqual(Buffer.from(pair.codeHash,'hex'),Buffer.from(hash(pair.digest+body.code),'hex'))){
      if(++pair.attempts>=5)delete data.pairings[subject];
      await save();
      throw fail(pair.attempts>=5?'Подключение истекло. Создайте новую ссылку.':'Код не совпал. Проверьте сообщение бота.');
    }
    if(Object.entries(data.bindings).some(([id,binding])=>id!==subject&&binding.bot===bot&&binding.chatId===pair.chatId&&accountExists(id))){
      throw fail('Этот аккаунт Telegram уже подключён к другому кабинету.');
    }
    data.bindings[subject]={bot,chatId:pair.chatId};
    delete data.pairings[subject];
    delete data.drafts[subject];
    await save();
    return status(subject);
  }

  async function claim(message,secret){
    if(!privateChat(message.chat,message.from))return;
    const bot=username(),digest=hash(secret);
    const match=Object.entries(stateFor().pairings).find(([subject,pair])=>pair.bot===bot&&pair.digest===digest&&pair.expires>clock()&&accountExists(subject));
    const chatId=message.chat.id;
    if(!match)return notify(chatId,'Ссылка истекла. Создайте новую в блоке «Расходы в Telegram» в профиле.',[[profileLink]]);
    const [,pair]=match;
    if(pair.chatId&&pair.chatId!==String(chatId))return notify(chatId,'Ссылка уже открыта в другом аккаунте. Создайте новую в профиле.',[[profileLink]]);
    const code=String(randomInt(100000,1000000));
    pair.chatId=String(chatId);
    pair.codeHash=hash(pair.digest+code);
    await save();
    return notify(chatId,`Код подключения «Финансов»: ${code}\nВведите его в блоке «Расходы в Telegram» в профиле. Код действует до истечения ссылки.`,[[profileLink]]);
  }

  function currentDraft(subject){
    const draft=stateFor().drafts[subject];
    return draft?.expires>clock()?draft:null;
  }
  async function stage(subject,chatId,draft){
    draft.expires=clock()+60*minute;
    if(draft.step==='category')draft.categoryChoices=activeExpenseCategories(await ledger.read());
    stateFor().drafts[subject]=draft;
    await save();
    const button=(text,action)=>key(text,`${action}:${draft.nonce}`);
    const footer=[[button('Отмена','cancel')]];
    const keep=draft.type==='edit-expense'&&draft.step!=='review'?[[button('Оставить «'+String(draft.fields[draft.step]).slice(0,35)+'»','keep')]]:[];
    if(draft.step==='clarify')return notify(chatId,[draft.transcript?'Распознал: «'+draft.transcript.slice(0,1000)+'»':'',draft.question||'Напишите, что изменить в расходе.'].filter(Boolean).join('\n\n'),footer);
    if(draft.step==='date')return notify(chatId,'Введите дату расхода в формате ДД.ММ.ГГГГ.',[[button('Сегодня','today'),button('Вчера','yesterday')],...keep,...footer]);
    if(draft.step==='category')return notify(chatId,draft.categoryChoices.length?'Выберите категорию расхода.':'Категорий пока нет. Добавьте категорию в форме расхода на сайте.',[
      ...draft.categoryChoices.map((category,index)=>[button(category,'cat'+index)]),...keep,...footer
    ]);
    if(draft.step==='amount')return notify(chatId,'Введите сумму в рублях, например 1750,50.',[...keep,...footer]);
    if(draft.step==='note')return notify(chatId,'Напишите назначение расхода, например «Покупка красок».',[...keep,...footer]);
    const deleting=draft.type==='delete-expense';
    return notify(chatId,`${draft.transcript?'Распознал: «'+draft.transcript.slice(0,1000)+'»\n\n':''}${deleting?'Удалить расход?':'Проверьте расход перед сохранением.'}\n\n${format(draft.fields)}`,[
      [button(deleting?'Да, удалить':'Сохранить','commit'),...(!deleting&&draft.quick?[button('Изменить','correct')]:[])],
      ...(!deleting&&draft.quick?[[button('Категория','choosecategory'),button('Отмена','cancel')]]:footer)
    ]);
  }
  async function begin(subject,chatId,type,expense){
    const fields=expense?{date:expense.date,amount:expense.amount,note:expense.note,category:expense.category,...(expense.quantity>1?{quantity:expense.quantity,unitPrice:expense.unitPrice}:{})}:{};
    return stage(subject,chatId,{
      type,fields,step:type==='delete-expense'?'review':'date',
      id:expense?.id||randomUUID(),expectedUpdatedAt:expense?stamp(expense):null,nonce:randomBytes(6).toString('hex')
    });
  }
  async function next(subject,chatId,draft,value){
    const steps=['date','category','amount','note','review'];
    return stage(subject,chatId,{...draft,fields:{...draft.fields,[draft.step]:value},
      nonce:randomBytes(6).toString('hex'),step:steps[steps.indexOf(draft.step)+1]});
  }
  async function journal(chatId,requestedMonth,requestedPage){
    const {expenses}=await ledger.read();
    const currentMonth=today().slice(0,7);
    const month=/^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(requestedMonth||'')&&requestedMonth<=currentMonth?requestedMonth:currentMonth;
    const rows=expenses.filter(expense=>expense.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
    const page=Math.max(0,Math.min(Number(requestedPage)||0,Math.ceil(rows.length/6)-1));
    const total=rows.reduce((sum,expense)=>sum+Math.round(expense.amount*100),0)/100;
    const from=new Date(month+'-01T00:00:00Z');
    const neighbor=offset=>{const date=new Date(from);date.setUTCMonth(date.getUTCMonth()+offset);return date.toISOString().slice(0,7);};
    const pager=[];
    if(page>0)pager.push(key('‹ Записи',`list:${month}:${page-1}`));
    if((page+1)*6<rows.length)pager.push(key('Записи ›',`list:${month}:${page+1}`));
    const months=month>'0001-01'?[key('‹ Месяц',`list:${neighbor(-1)}`)]:[];
    if(month<currentMonth)months.push(key('Месяц ›',`list:${neighbor(1)}`));
    return notify(chatId,`Расходы за ${monthLabel.format(from)}\nВсего: ${rubles.format(total)}${rows.length?'':'\nЗа этот месяц записей нет.'}`,[
      ...rows.slice(page*6,page*6+6).map(expense=>[key(`${displayDate(expense.date)} · ${rubles.format(expense.amount)} · ${(expense.note||expense.category).slice(0,36)}`,`open:${expense.id}`)]),
      ...(pager.length?[pager]:[]),months,[key('Добавить расход','add'),key('Главное меню','menu')]
    ]);
  }
  async function commit(subject,chatId,draft,from){
    const type=draft.type;
    const actor=type==='expense'?{id:subject,creator:telegramCreator(from)}:subject;
    const mutation={type,...draft.fields,...(type==='expense'?{entryId:draft.id}:{id:draft.id,expectedUpdatedAt:draft.expectedUpdatedAt})};
    try{
      for(let attempt=0;attempt<3;attempt++){
        const {version,expenses}=await ledger.read();
        if(!accountExists(subject)||stateFor().bindings[subject]?.chatId!==String(chatId)||stateFor().bindings[subject]?.bot!==username())return;
        const expense=expenses.find(item=>item.id===draft.id);
        if(type!=='expense'&&(!expense||stamp(expense)!==draft.expectedUpdatedAt))throw fail('Расход уже изменился или удалён. Откройте актуальный журнал.',409);
        try{await ledger.change({...mutation,version},actor,new Set());break;}
        catch(error){if(error.status!==409||attempt===2)throw error;}
      }
    }catch(error){
      if(error.status===400&&type!=='delete-expense'&&!activeExpenseCategories(await ledger.read()).includes(draft.fields.category)){
        return stage(subject,chatId,{...draft,step:'category',nonce:randomBytes(6).toString('hex')});
      }
      if(error.status===404||error.status===409){
        delete stateFor().drafts[subject];
        await save();
        return notify(chatId,'Не удалось применить изменение. Проверьте актуальную запись в журнале.');
      }
      const retry=[[key('Повторить',`commit:${draft.nonce}`),key('Отмена',`cancel:${draft.nonce}`)]];
      return notify(chatId,error.status===400?error.message:'Не удалось сохранить изменение. Попробуйте ещё раз.',retry);
    }
    delete stateFor().drafts[subject];
    await save();
    return notify(chatId,type==='delete-expense'?'Расход удалён из журнала.':`Расход сохранён в «Финансах».\n\n${format(draft.fields)}`);
  }
  async function quickExpense(subject,chatId,text,transcript=''){
    const previous=currentDraft(subject);
    try{
      const categories=activeExpenseCategories(await ledger.read());
      const result=await interpret(text,{today:today(),categories,previous:previous?.quick?{fields:previous.fields,question:previous.question||''}:null});
      // Access can be revoked while the external recognizer is running.
      if(!accountExists(subject)||stateFor().bindings[subject]?.chatId!==String(chatId))return;
      return stage(subject,chatId,{type:'expense',id:previous?.quick?previous.id:randomUUID(),quick:true,
        fields:result.fields,question:result.question,transcript,
        step:result.question?'clarify':!result.fields.category?'category':'review',nonce:randomBytes(6).toString('hex')});
    }catch{
      return notify(chatId,'Не удалось разобрать расход. Попробуйте ещё раз или нажмите «Добавить расход» для пошагового ввода.');
    }
  }
  async function message(message){
    let text=String(message.text||'').trim();
    const command=text.split(/\s+/,1)[0].toLowerCase().split('@')[0];
    const secret=/^\/start(?:@\w+)?\s+finance_([A-Za-z0-9_-]{32})$/.exec(text);
    if(secret){await claim(message,secret[1]);return true;}
    const subject=subjectFor(message.chat,message.from);
    if(!subject){
      if(['/start','/expenses','/help','/menu'].includes(command)&&privateChat(message.chat,message.from)){
        await notify(message.chat.id,'Подключите Telegram в блоке «Расходы в Telegram» в профиле.',[[profileLink]]);
        return true;
      }
      return false;
    }
    const chatId=message.chat.id;
    if(['/start','/expenses','/menu','/cancel','/help'].includes(command)){
      delete stateFor().drafts[subject];await save();
      await notify(chatId,'Привет, я Артур.\n\nЧто сегодня записываем в расходы? Напиши или расскажи голосом — подготовлю всё для проверки.');
      return true;
    }
    const draft=currentDraft(subject);
    let transcript='';
    if(message.voice||message.audio){
      if(!transcribe){await notify(chatId,'Голос пока недоступен. Напишите расход текстом.');return true;}
      try{
        await notify(chatId,'Распознаю голосовое сообщение…',[]);
        transcript=await transcribe(message);text=transcript;
      }catch(error){await notify(chatId,error.message||'Не удалось распознать речь. Напишите расход текстом.');return true;}
    }
    if((!draft||draft.quick)&&interpret&&text){await quickExpense(subject,chatId,text,transcript);return true;}
    if(!draft){await notify(chatId,'Напишите расход текстом или отправьте голосовое сообщение. Можно также нажать «Добавить расход».');return true;}

    const cancel=[[key('Отмена',`cancel:${draft.nonce}`)]];
    if(draft.step==='date'){
      const value=parseDate(text,today());
      if(value)await next(subject,chatId,draft,value);
      else await notify(chatId,'Укажите дату в формате ДД.ММ.ГГГГ, не позднее сегодняшней.',cancel);
    }else if(draft.step==='amount'){
      const value=text.replace(/\s/g,'').replace(',','.');
      const amount=Number(value);
      if(/^\d+(?:\.\d{1,2})?$/.test(value)&&amount>0&&amount<=1e9){
        if(draft.fields.quantity>1){
          if(Math.round(amount*100)%draft.fields.quantity!==0){await notify(chatId,'Сумма должна соответствовать количеству '+draft.fields.quantity+' шт. Уточните общую сумму с точностью до копейки.',cancel);return true;}
          draft.fields.unitPrice=Math.round(amount*100)/draft.fields.quantity/100;
        }
        await next(subject,chatId,draft,amount);
      }
      else await notify(chatId,'Укажите сумму от 0,01 до 1 млрд ₽ с точностью до копеек.',cancel);
    }else if(draft.step==='note'){
      if(text&&text.length<=300)await next(subject,chatId,draft,text);
      else await notify(chatId,'Введите назначение расхода (до 300 символов).',cancel);
    }else await stage(subject,chatId,draft);
    return true;
  }
  async function callback(query){
    if(!String(query.data||'').startsWith('fx:'))return false;
    const chat=query.message?.chat,subject=subjectFor(chat,query.from);
    if(!subject){await answer(query.id,'Доступ к расходам закрыт');return true;}
    await answer(query.id).catch(()=>{});
    const chatId=chat.id,[,action,id,page]=query.data.split(':');
    const draft=currentDraft(subject);
    if(action==='menu'||action==='list'||action==='open'||action==='add'){
      if(draft&&!(action==='add'&&draft.quick)){await stage(subject,chatId,draft);return true;}
      if(action==='add'&&draft?.quick){delete stateFor().drafts[subject];await save();}
      if(action==='menu')await notify(chatId,'Привет, я Артур.\n\nЧто сегодня записываем в расходы? Напиши или расскажи голосом — подготовлю всё для проверки.');
      if(action==='list')await journal(chatId,id,page);
      if(action==='add')await begin(subject,chatId,'expense');
      if(action==='open'){
        const expense=(await ledger.read()).expenses.find(item=>item.id===id);
        if(!expense)await notify(chatId,'Расход уже удалён.');
        else await notify(chatId,expenseDetail(expense),[
          [key('Изменить',`edit:${id}`),key('Удалить',`delete:${id}`)],[key('К журналу',`list:${expense.date.slice(0,7)}`)]
        ]);
      }
      return true;
    }
    if((action==='edit'||action==='delete')&&!draft){
      const expense=(await ledger.read()).expenses.find(item=>item.id===id);
      if(expense)await begin(subject,chatId,action==='edit'?'edit-expense':'delete-expense',expense);
      else await notify(chatId,'Расход уже удалён.');
      return true;
    }
    if(!draft||id!==draft.nonce){await notify(chatId,'Эта кнопка устарела. Используйте /expenses.');return true;}
    if(action==='correct'&&draft.quick){await stage(subject,chatId,{...draft,step:'clarify',question:'Напишите или скажите, что изменить. Например: «Не три, а четыре упаковки» или «Общая сумма 2400 рублей».',transcript:'',nonce:randomBytes(6).toString('hex')});}
    else if(action==='choosecategory'&&draft.quick){await stage(subject,chatId,{...draft,step:'category',nonce:randomBytes(6).toString('hex')});}
    else if(action==='cancel'){delete stateFor().drafts[subject];await save();await notify(chatId,'Действие отменено.');}
    else if(action==='commit'&&draft.step==='review')await commit(subject,chatId,draft,query.from);
    else if(action==='keep'&&draft.type==='edit-expense'&&draft.step!=='review')await next(subject,chatId,draft,draft.fields[draft.step]);
    else if(draft.step==='date'&&['today','yesterday'].includes(action))await next(subject,chatId,draft,shiftDay(today(),action==='today'?0:-1));
    else if(draft.step==='category'&&/^cat[0-9]+$/.test(action)&&draft.categoryChoices?.[Number(action.slice(3))]){
      const category=draft.categoryChoices[Number(action.slice(3))];
      if(!activeExpenseCategories(await ledger.read()).includes(category))return stage(subject,chatId,{...draft,step:'category',nonce:randomBytes(6).toString('hex')});
      if(draft.quick)await stage(subject,chatId,{...draft,fields:{...draft.fields,category},step:'review',nonce:randomBytes(6).toString('hex')});
      else await next(subject,chatId,draft,category);
    }
    return true;
  }
  return {manage,message,callback};
}

export function createFinanceTelegramBridge({file,ledger,accountExists,otherBotIds,transport=fetch}){
  let data={token:'',identity:null,offset:0,bindings:{},pairings:{},drafts:{}};
  let loaded,queue=Promise.resolve(),stopped=false,generation=0,health='';
  let polling=null,proxy;
  const serialize=work=>{
    const next=queue.catch(()=>{}).then(work);
    queue=next;
    return next;
  };
  const load=()=>loaded??=fs.readFile(file,'utf8')
    .then(value=>{data={...data,...JSON.parse(value)};})
    .catch(error=>{if(error.code!=='ENOENT')throw error;});
  async function save(){
    await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
    const temporary=file+'.tmp';
    await fs.writeFile(temporary,JSON.stringify(data),{mode:0o600});
    await fs.rename(temporary,file);
  }
  async function api(token,method,body={},signal){
    try{
      if(process.env.TELEGRAM_HTTP_PROXY_URL&&!proxy){
        const {ProxyAgent}=createRequire(import.meta.url)('undici');
        proxy=new ProxyAgent(process.env.TELEGRAM_HTTP_PROXY_URL);
      }
      const response=await transport(`https://api.telegram.org/bot${token}/${method}`,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
        signal:signal||AbortSignal.timeout(8000),...(proxy?{dispatcher:proxy}:{})
      });
      const payload=await response.json();
      if(!response.ok||!payload.ok)throw fail(
        response.status===401?'Telegram отклонил токен':response.status===409?'Бот уже подключён к другому сервису':'Запрос к Telegram не выполнен',
        response.status
      );
      return payload.result;
    }catch(error){
      if([401,409].includes(error.status))throw error;
      if(signal?.aborted)throw signal.reason;
      throw fail('Не удалось связаться с Telegram. Повторите попытку.',502);
    }
  }
  async function transcribe(message){
    const voice=message.voice||message.audio;
    if(Number(voice?.duration)>300||Number(voice?.file_size)>10*1024*1024)throw new Error('Отправьте аудио до 5 минут и до 10 МБ.');
    try{
      const file=await api(data.token,'getFile',{file_id:voice.file_id});
      if(Number(file.file_size)>10*1024*1024||!file.file_path)throw new Error('size');
      const response=await transport(`https://api.telegram.org/file/bot${data.token}/${file.file_path}`,{signal:AbortSignal.timeout(20000),...(proxy?{dispatcher:proxy}:{})});
      if(!response.ok)throw new Error('download');
      const chunks=[];let bytes=0;
      for await(const chunk of response.body){bytes+=chunk.length;if(bytes>10*1024*1024)throw new Error('size');chunks.push(chunk);}
      return await transcribeExpenseAudio(Buffer.concat(chunks),{transport});
    }catch{throw new Error('Не удалось распознать аудио. Отправьте голосовое сообщение до 5 минут и до 10 МБ или напишите расход текстом.');}
  }
  const finance=createFinanceTelegram({
    state:()=>data,save,username:()=>data.identity?.username||'',ledger,accountExists,
    interpret:createExpenseInterpreter({transport}),transcribe,
    send:(chatId,text,extra)=>api(data.token,'sendMessage',{chat_id:chatId,text,...extra}),
    answer:(id,text)=>api(data.token,'answerCallbackQuery',{callback_query_id:id,text})
  });
  function startPolling(){
    polling?.abort();
    polling=new AbortController();
    const current=++generation;
    const signal=AbortSignal.any([polling.signal,AbortSignal.timeout(40000)]);
    if(data.token&&!stopped)void poll(current,signal);
  }
  async function poll(current,firstSignal){
    const stopSignal=polling.signal;
    let signal=firstSignal;
    while(!stopped&&current===generation&&!stopSignal.aborted){
      try{
        const updates=await api(data.token,'getUpdates',{offset:data.offset,timeout:25,allowed_updates:['message','callback_query']},signal);
        if(current!==generation||stopSignal.aborted)return;
        health='';
        for(const update of updates)await serialize(async()=>{
          if(current!==generation||stopSignal.aborted||update.update_id<data.offset)return;
          data.offset=update.update_id+1;
          try{
            if(update.callback_query)await finance.callback(update.callback_query);
            else if(update.message)await finance.message(update.message);
          }catch{
            console.error('Finance Telegram could not process an update');
          }
          await save();
        });
      }catch(error){
        if(current!==generation||stopSignal.aborted)return;
        health=error.status===401?'Токен бота больше не действует.':error.status===409
          ?'Telegram сообщает, что бот подключён к другому сервису.'
          :'Связь с Telegram временно недоступна.';
        await new Promise(resolve=>{const timer=setTimeout(resolve,5000);timer.unref?.();});
      }
      signal=AbortSignal.any([stopSignal,AbortSignal.timeout(40000)]);
    }
  }
  async function configure(token){
    if(typeof token!=='string'||!/^\d{6,15}:[A-Za-z0-9_-]{20,100}$/.test(token))throw fail('Проверьте токен нового бота от BotFather.');
    if(otherBotIds().includes(token.split(':')[0]))throw fail('Этот токен уже используется другим ботом Create Dental.');
    const identity=await api(token,'getMe');
    if(!identity?.is_bot||!/^[A-Za-z0-9_]{5,32}$/.test(identity.username||''))throw fail('Telegram не подтвердил аккаунт бота.');
    const webhook=await api(token,'getWebhookInfo');
    if(webhook?.url)throw fail('Бот уже подключён к другому сервису. Используйте нового бота.');
    if(data.identity?.id!==identity.id){
      data.offset=0;
      data.bindings={};
      data.pairings={};
      data.drafts={};
    }
    data.token=token;
    data.identity={id:identity.id,username:identity.username};
    await save();
    health='';
    startPolling();
    void syncCommands();
  }
  async function syncCommands(){
    if(!data.token)return;
    await api(data.token,'setMyCommands',{commands:[
      {command:'expenses',description:'Добавление расходов'},
      {command:'cancel',description:'Отменить текущее действие'}
    ]}).catch(()=>{});
  }
  return {
    async start(){await load();if(data.token&&!polling)startPolling();await syncCommands();},
    stop(){stopped=true;polling?.abort();},
    isConfiguredBotToken:token=>Boolean(data.token)&&token.split(':')[0]===data.token.split(':')[0],
    async manage(subject,body){
      await load();
      return serialize(async()=>{
        if(!accountExists(subject))throw fail('Доступ запрещён',403);
        if(body?.action==='configure'){
          await configure(typeof body.token==='string'?body.token.trim():'');
          body=null;
        }
        return {...await finance.manage(subject,body),health};
      });
    }
  };
}
