import {constructionRequests,bridgeEndpoints,rangeLabel} from './order-assistant-constructions.js?v=mixed1';
import {capRequest,trailingCapRequest,capMatches,jawAnswer,jawLabels,jawLine} from './order-assistant-jaws.js?v=mixed1';
import {orderShadePhrase} from './order-assistant-shades.js?v=1';
import {isWaxService} from './order-price-lexicon.js?v=1';
import {assignField,editableValues,editLabels,materialCommand,previewEdits} from './order-assistant-context.js?v=mixed1';
import {renderCorrection} from './order-assistant-feedback.js?v=3';
import {dentalTranscript} from './order-assistant-vocabulary.js?v=terms5';
import {spokenPreview,unclearLithium} from './order-assistant-preview.js?v=mixed1';
import {blankRow,buildLines,draftLines,catalogReplies,definiteCatalogReply,priceServiceRequest,materialOnlyDraft,restorationRequest,waxRequest,waxClarification,missing,needsPart,noPart,plainTeeth,proposal,requiresScheme,toothNumbers} from './order-assistant-model.js?v=mixed1';

const labels={tooth:'Зуб',service:'Услуга',material:'Материал',part:'Комплектующая',system:'Система имплантатов'};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
function button(label,fn,cls='choice'){
  const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;
}
export function openOrderAssistant(api){
  if(document.querySelector('#order-ai'))return;
  const dialog=el('dialog');dialog.id='order-ai';dialog.setAttribute('aria-label','Чат с Гарри ИИ');
  const header=el('header'),title=el('strong','','Гарри ИИ'),body=el('section'),footer=el('footer');
  const close=()=>dialog.close();
  const closeButton=button('×',close,'ai-close');
  closeButton.setAttribute('aria-label','Закрыть');
  const mark=el('span','ai-mark');
  mark.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" focusable="false"><path d="M12 3 Q13.5 10.5 21 12 Q13.5 13.5 12 21 Q10.5 13.5 3 12 Q10.5 10.5 12 3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  mark.setAttribute('aria-hidden','true');
  title.prepend(mark);
  header.append(title,closeButton);
  dialog.append(header,body,footer);document.body.append(dialog);
  const controller=new AbortController();
  // Fields belong to this dialog. The native cabinet bridge otherwise rebuilds
  // navigation and scans the underlying order on every bubbling input event.
  for(const name of ['input','change'])dialog.addEventListener(name,event=>event.stopPropagation());
  const viewport=window.visualViewport;
  let frame=0;
  function fit(){
    frame=0;
    const visible=viewport?.height||window.innerHeight;
    const editing=dialog.contains(document.activeElement)&&document.activeElement.matches('textarea,input');
    const inset=editing?0:Math.min(48,Math.round(visible*.08));
    dialog.style.top=((viewport?.offsetTop||0)+inset)+'px';
    dialog.style.bottom='auto';
    dialog.style.setProperty('--assistant-room',Math.max(1,visible-inset)+'px');
    dialog.style.height='var(--assistant-room)';
  }
  function scheduleFit(){if(!frame)frame=requestAnimationFrame(fit);}
  for(const event of ['resize','scroll'])viewport?.addEventListener(event,scheduleFit,{signal:controller.signal});
  for(const event of ['focusin','focusout'])dialog.addEventListener(event,scheduleFit);
  window.addEventListener('resize',scheduleFit,{signal:controller.signal});
  let cleanup=()=>{};
  const lifeCheck=setInterval(()=>{if(!api.alive())close();},300);
  dialog.addEventListener('close',()=>{cleanup();clearInterval(lifeCheck);cancelAnimationFrame(frame);controller.abort();dialog.remove();},{once:true});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)close();}});
  if(api.home){
    dialog.dataset.home='';fit();dialog.showModal();
    api.home({api,body,footer,dialog,close,el,button});return;
  }
  const cat=api.catalog(),saved=api.snapshot();
  const session=api.session;
  const conversation=session.messages??=[];
  let {text='',rows=[],issues=[],notes=[],resolving=false,edit=null,error='',view='speak',help='',hints={},perTooth=false,reply='',writing=false}=session.draft||(session.applied?{rows:structuredClone(session.applied.rows),view:'edit'}:{});
  let sourceTurn=session.draft?.sourceTurn??-1,feedbackForm=session.draft?.feedbackForm||null;
  let entryMode=session.draft?.entryMode||'text';
  let parsedText=session.draft?.parsedText??(rows.length?text:'');
  let caps=structuredClone(session.draft?.caps??session.applied?.caps??[]);
  let pendingWork=session.draft?.pendingWork||[];
  let capPicker=session.draft?.capPicker||null;
  let revision=session.draft?.revision||null;
  let pendingShade=session.draft?.pendingShade||null;
  let resumeComposer=null;
  let originalInput='';
  let activeQuestion=null;
  let busy=false,applied=false,scrollFrame=0;
  function remember(){
    if(!applied)session.draft={caps,pendingWork,capPicker,pendingShade,revision,entryMode,sourceTurn,feedbackForm,parsedText,text,rows,issues,notes,resolving,edit,error,view,help,hints,perTooth,reply,writing};
    if(applied)delete session.scrollTop;
  }
  body.addEventListener('scroll',()=>{if(dialog.open)session.scrollTop=body.scrollTop;},{signal:controller.signal});
  function message(role,copy){
    conversation.push({role,copy:String(copy)});
  }
  function history(){
    if(!conversation.length)return;
    const thread=el('div','ai-thread');
    thread.setAttribute('role','list');
    thread.setAttribute('aria-label','Переписка по заказу');
    for(const [i,{role,copy}] of conversation.entries()){
      const turn=el('div','ai-turn '+role);
      turn.setAttribute('role','listitem');
      turn.append(el('span','ai-speaker',role==='user'?'Вы':'Гарри ИИ'),el('p','',copy));
      if(i===sourceTurn&&role==='user'&&!busy&&!feedbackForm&&text===copy){
        turn.append(button('Гарри не так понял',()=>{
          const words=[...copy.matchAll(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)];
          const hit=words.find(m=>m[0].toLowerCase()===issues[0]?.toLowerCase())||(words.length===1?words[0]:null);
          feedbackForm={offset:hit?String(hit.index):'',kind:'word',word:'',service:'',target:'',attempt:null};
          paint();
        },'link ai-feedback-link'));
      }
      thread.append(turn);
    }
    body.append(thread);
  }
  function moveToCurrent(restored){
    cancelAnimationFrame(scrollFrame);
    scrollFrame=requestAnimationFrame(()=>{
      if(!dialog.open)return;
      const thread=body.querySelector('.ai-thread');
      body.scrollTop=restored??(thread?Math.max(0,thread.offsetHeight-44):0);
    });
  }
  let endEntry=()=>{};
  cleanup=()=>{remember();endEntry();cancelAnimationFrame(scrollFrame);};
  function note(t){body.append(el('p','muted',t));}
  function supportOption(){
    if(!api.support)return;
    note('Я пока не знаю ответа. Можете задать вопрос нашей службе поддержки.');
    body.append(button('Написать в поддержку',()=>{if(api.alive()){close();api.support();}},'link'));
  }
  function fieldOptions(field,required=false){
    return {tooth:toothNumbers,service:cat.services.map(s=>s.name),material:cat.materials,part:required?cat.parts:[...cat.parts,noPart],system:cat.systems}[field];
  }
  function applyAnswer(row,field,value){assignField(row,field,value,cat);}
  function change(indices,field,value,question,label){
    for(const i of indices)applyAnswer(rows[i],field,value);
    session.lastSelection={teeth:indices.map(i=>rows[i].tooth),field,value};
    message('assistant',help||question);message('user',label);reply='';
    perTooth=false;edit=null;error='';help='';
    if(resolving){issues.shift();resolving=false;}
    paint();
  }
  function finishShade(request,value,onSend){
    pendingShade=null;
    if(value){
      api.setShade(value);
      message('assistant','Цвет заказа · '+value);
    }
    if(!request.rest){
      reply='';help='';error='';
      if(revision)revision=null;
      if(view==='speak'){text='';writing=true;help='';}
      paint();return;
    }
    // Rebuild the underlying composer after a clarification or a reopened chat.
    if(!onSend){paint();onSend=resumeComposer;}
    originalInput=request.raw;
    try{onSend?.(request.rest);}finally{originalInput='';}
  }
  function capLines(){return caps.map(item=>jawLine(item,cat));}
  function orderLines(){return [...(rows.length||!caps.length?buildLines(rows,cat):[]),...capLines()];}
  function addCap(){
    const {name,jaw}=capPicker;
    const existing=caps.find(item=>item.name===name);
    if(existing&&(existing.jaw===jaw||existing.jaw==='both'))message('assistant','Эта капа уже добавлена · '+jawLabels[existing.jaw]);
    else {
      if(existing)existing.jaw='both';else caps.push({name,jaw});
      message('assistant',name+' · '+jawLabels[existing?.jaw||jaw]+' · добавлено в черновик');
    }
    if(edit?.field==='tooth'&&!rows[edit.index]?.tooth&&!rows[edit.index]?.service&&!rows[edit.index]?.serviceCategory&&!rows[edit.index]?.material&&!rows[edit.index]?.suggestions)rows.splice(edit.index,1);
    capPicker=null;revision=null;edit=null;reply='';help='';view='review';paint();
  }
  function setBridge(item,ends){
    const range=ends&&api.bridgeRange(...ends);
    if(!range||range.length<2){
      item.error='Укажите два разных зуба одной челюсти.';
      return false;
    }
    const occupied=range.find(tooth=>rows.some(row=>row.tooth===tooth));
    if(occupied){
      item.error='Зуб '+occupied+' уже указан в другой позиции. Уточните границы моста.';
      return false;
    }
    rows.push(...range.map(tooth=>({...blankRow(),serviceCategory:'Реставрации',tooth,bridgeRange:range})));
    return true;
  }
  function constructionSummary(){
    const ranges=new Set(rows.filter(r=>r.bridgeRange).map(r=>rangeLabel(r.bridgeRange)));
    const lines=[...(saved.structures||[]),...[...ranges].map(label=>'Мост '+label)];
    const singles=rows.filter(r=>!r.bridgeRange&&r.tooth).map(r=>r.tooth);
    if(singles.length)lines.push('Одиночки · '+singles.join(', '));
    for(const item of [...caps,...pendingWork,...(capPicker?[capPicker]:[])]){
      if(item.kind==='bridge')lines.push('Мост · уточняем границы');
      else lines.push((item.name||'Капа')+' · '+(jawLabels[item.jaw]||'уточняем челюсть'));
    }
    if(lines.length){
      const summary=el('div','ai-card');
      summary.append(el('strong','','Черновик заказа'));
      for(const line of lines)summary.append(el('div','detail',line));
      body.append(summary);
    }
  }
  function acceptConstructions(items,value){
    message('user',value);
    const placeholder=edit?.field==='tooth'&&rows[edit.index];
    if(placeholder&&!placeholder.tooth&&!placeholder.service&&!placeholder.material&&!placeholder.serviceCategory&&!placeholder.suggestions)rows.splice(edit.index,1);
    // Reserve explicitly named singles before checking bridge ranges for overlap.
    for(const item of items.filter(item=>item.kind==='single')){
      for(const tooth of item.teeth){
        if(rows.some(row=>row.tooth===tooth)){
          message('assistant','Зуб '+tooth+' уже есть в заказе. Повторную позицию не добавил.');
        }else rows.push({...blankRow(),tooth,serviceCategory:'Реставрации'});
      }
    }
    const awaitingRange=!capPicker&&pendingWork[0]?.kind==='bridge'?pendingWork[0]:null;
    let answeredRange=false;
    for(const item of items){
      if(awaitingRange&&!answeredRange&&item.kind==='bridge'&&item.ends){
        answeredRange=true;
        if(setBridge(awaitingRange,item.ends))pendingWork.shift();
        continue;
      }
      if(item.kind==='cap'){
        if(cat.caps?.length)pendingWork.push(item);
        else message('assistant','В каталоге клиники нет доступных кап.');
      }else if(item.kind==='bridge'&&(!item.ends||!setBridge(item,item.ends)))pendingWork.push(item);
    }
    revision=null;edit=null;reply='';help='';error='';view='review';paint();
  }
  function askRange(item){
    const question='С какого по какой зуб поставить мост?';
    body.append(el('h2','',question));
    if(item.error)note(item.error);
    compose('Например, с 14 по 16','',()=>{},value=>{
      if(!value)return;
      message('user',value);
      if(setBridge(item,bridgeEndpoints(value)))pendingWork.shift();
      paint();
    },'Отправить');
    body.append(button('Убрать этот мост',()=>{pendingWork.shift();paint();},'link'));
  }
  function chooseCap(){
    dialog.removeAttribute('data-entry');
    if(capPicker.confirmBoth){
      const prompt='На верхнюю и нижнюю челюсти?';
      body.append(el('h2','',prompt));
      const confirm=(jaw,label)=>{
        message('user',label);delete capPicker.confirmBoth;capPicker.jaw=jaw;
        if(jaw&&capPicker.name)addCap();else paint();
      };
      body.append(button('Да, на обе',()=>confirm('both','Да, на обе')),button('Выбрать челюсть',()=>confirm('','Выбрать челюсть')));
      compose('Ответить Гарри ИИ…','',()=>{},v=>{
        const answer=v.trim().toLowerCase().replace(/[.!]$/u,'');
        const jaw=/^(?:да|да,? на обе)$/u.test(answer)?'both':jawAnswer(v);
        if(jaw||answer==='нет')confirm(jaw,v);
        else{message('user',v);message('assistant',prompt);paint();}
      },'Отправить');
      return;
    }
    const selectingJaw=!capPicker.jaw;
    const options=selectingJaw?Object.entries(jawLabels).map(([key,label])=>({key,label})):
      cat.caps.map(({name})=>({key:name,label:name}));
    const prompt=selectingJaw?'На какую челюсть нужна капа?':'Какую капу добавить?';
    body.append(el('h2','',prompt));
    if(capPicker.jaw)note(jawLabels[capPicker.jaw]);
    if(capPicker.name)note(capPicker.name);
    const answer=key=>{
      if(selectingJaw)capPicker.jaw=key;else capPicker.name=key;
      message('user',selectingJaw?jawLabels[key]:key);
      if(capPicker.jaw&&capPicker.name)addCap();else paint();
    };
    for(const {key,label} of options){
      const price=selectingJaw?'':api.quote(jawLine({name:key,jaw:capPicker.jaw},cat)).price;
      body.append(button(label+(price?' · '+price:''),()=>answer(key)));
    }
    compose('Ответить Гарри ИИ…','',()=>{},v=>{
      const key=selectingJaw?jawAnswer(v):capMatches(v,cat.caps);
      if(selectingJaw&&key)answer(key);
      else if(!selectingJaw&&key.length===1)answer(key[0].name);
      else {message('user',v);message('assistant',prompt);paint();}
    },'Отправить');
    body.append(button('Отмена',()=>{capPicker=null;paint();},'link'));
  }
  function beginCap(request,value){
    message('user',value);
    if(!cat.caps?.length){message('assistant','В каталоге клиники нет доступных кап.');paint();return;}
    capPicker=request;
    if(request.jaw&&request.name)addCap();else paint();
  }
  function sendPhrase(value,onSend){
    const items=constructionRequests(value,cat.caps||[]);
    if(items&&(items.length>1||items[0].kind!=='cap'||!capPicker)){
      acceptConstructions(items,value);return;
    }
    if(capPicker||pendingWork.length){onSend(value);return;}
    const compound=onSend===parse&&!rows.length&&cat.caps?.length&&trailingCapRequest(value,cat.caps);
    if(compound){
      if(requiresScheme(compound.prior)||waxClarification(compound.prior,cat)){onSend(value);return;}
      Promise.resolve(parse(compound.prior)).then(()=>{
        if(!dialog.open||!api.alive())return;
        if(error||!rows.length){text=value;paint();return;}
        beginCap(compound.cap,compound.clause);
      });
      return;
    }
    const cap=capRequest(value,cat.caps||[]);
    if(cap){beginCap(cap,value);return;}
    const found=orderShadePhrase(value,api.shadeOptions||[]);
    if(!found){onSend(value);return;}
    const request={...found,raw:value};
    if(!conversation.length)message('assistant','Привет! Я Гарри ИИ. Продиктуйте заказ своими словами. Если чего-то не хватит, я уточню.');
    message('user',value);
    if(found.clarify){pendingShade=request;paint();return;}
    finishShade(request,found.values[0],onSend);
  }
  function compose(placeholder,value,onInput,onSend,caption,parent=footer){
    const form=el('form');form.id='order-ai-input';
    const wrap=el('div','composer'),input=el('textarea');
    input.setAttribute('aria-label',placeholder);input.placeholder=placeholder;input.value=value;input.maxLength=2000;input.rows=2;
    const send=button(caption,()=>{},'primary');send.type='submit';
    input.oninput=()=>onInput(input.value);
    resumeComposer=onSend;
    form.onsubmit=e=>{e.preventDefault();if(!busy&&wrap.querySelector('.dictate-button')?.getAttribute('aria-pressed')!=='true')sendPhrase(input.value.trim(),onSend);};
    wrap.append(input,send);form.append(wrap);parent.append(form);
    document.dispatchEvent(new Event('clinic-assistant-composer'));
    return {wrap,input,send};
  }
  async function parse(value,confirmedWax=false){
    if(!value||busy)return;
    text=originalInput||value;
    if(!conversation.length)message('assistant','Привет! Я Гарри ИИ. Продиктуйте заказ своими словами. Если чего-то не хватит, я уточню.');
    if(!originalInput&&!confirmedWax&&(conversation.at(-1)?.role!=='user'||conversation.at(-1).copy!==value))message('user',value);
    if(!confirmedWax){
      sourceTurn=conversation.findLastIndex(turn=>turn.role==='user'&&turn.copy===text);
      conversation[sourceTurn].inputMode=entryMode;
    }
    const instruction=confirmedWax?(orderShadePhrase(text,api.shadeOptions||[])?.rest??text):value;
    if(requiresScheme(instruction)){view='scheme';paint();return;}
    const wax=waxClarification(instruction,cat);
    if(wax&&!confirmedWax){view='wax';paint();return;}
    busy=true;error='';paint();
    try{
      const interpretation=dentalTranscript(confirmedWax&&wax?wax.corrected:instruction);
      const parsed=materialOnlyDraft(interpretation,cat)||restorationRequest(interpretation,cat)||waxRequest(interpretation,cat)||priceServiceRequest(interpretation,cat)||proposal(interpretation,await api.interpret(interpretation,controller.signal),cat);
      if(!dialog.open)return;
      parsedText=text;reply='';perTooth=false;rows=parsed.rows;issues=parsed.issues;hints=parsed.hints;notes=[];resolving=false;view='review';edit=null;
    }catch{if(dialog.open)error='Не удалось разобрать фразу. Текст сохранён. Попробуйте ещё раз.';}
    finally{busy=false;if(dialog.open)paint();}
  }
  function start(){
    if(busy){note('Разбираю услуги и зубы…');return;}
    if(error){note(error);supportOption();}
    const status=el('div','ai-live-status','Готов к диктовке');
    status.setAttribute('role','status');
    body.append(status);
    const draft=el('div','ai-draft'),items=el('div','ai-draft-items');
    const material=cat.materials.find(value=>value==='Дисиликат лития');
    let heard='';
    const fix=button('',()=>{
      const fragment=unclearLithium(input.value);
      if(!material||!fragment||fragment!==heard)return;
      input.value=input.value.replace(fragment,()=>material.toLowerCase());
      input.dispatchEvent(new Event('input',{bubbles:true}));
    },'ai-correction');
    fix.hidden=true;
    const heading=el('h2','','Черновик услуги');
    draft.append(heading,items);
    let lastPreview='',pendingPreview=0;
    function provisional(value){
      text=value;
      if(pendingPreview)return;
      pendingPreview=requestAnimationFrame(()=>{
        pendingPreview=0;
        const value=text,fragment=material?unclearLithium(value):'';
        if(fragment!==heard){
          heard=fragment;
          if(heard)fix.textContent='«'+heard+'» → '+material;
          fix.hidden=!heard;
        }
        const cards=spokenPreview(value),key=JSON.stringify(cards);
        if(key===lastPreview)return;
        lastPreview=key;
        const content=document.createDocumentFragment();
        for(const [teeth,name,material] of cards){
          const row=el('div','ai-draft-row'),detail=el('div');
          detail.append(el('strong','',name));
          if(material)detail.append(el('div','muted',material));
          row.append(el('span','ai-teeth',teeth),detail);content.append(row);
        }
        items.replaceChildren(content);
        draft.hidden=!cards.length;
      });
    }
    const {wrap,input,send}=compose('Например, дисиликат лития на 17 и 18',text,provisional,parse,'Разобрать фразу',body);
    const label=el('label','ai-word-label','Ваши слова');
    input.addEventListener('clinic-transcript',e=>{entryMode=e.detail.mixed?'mixed':'dictation';});
    input.addEventListener('input',e=>{if(e.isTrusted)entryMode=entryMode==='text'||!input.value?'text':'mixed';});
    input.id='ai-spoken-words';label.htmlFor=input.id;wrap.prepend(label);
    const greeting=el('div','ai-greeting');
    function openComposer(focus){
      writing=true;greeting.hidden=true;
      input.form.hidden=false;
      status.hidden=false;
      if(focus)input.focus();
    }
    // Lay out every word up front. Only its visible part changes while typing.
    const msPerCharacter=24;
    let revealAt=240;
    function greetingLine(tag,cls,copy){
      const line=el(tag,cls),visual=el('span');
      visual.setAttribute('aria-hidden','true');
      for(const word of copy.split(' ')){
        if(visual.childNodes.length)visual.append(' ');
        const part=el('span','ai-typed-word',word);
        if(word==='Гарри'||word==='ИИ.')part.classList.add('ai-name');
        part.style.setProperty('--letters',word.length);
        part.style.setProperty('--duration',word.length*msPerCharacter+'ms');
        part.style.setProperty('--start',revealAt+'ms');
        revealAt+=(word.length+1)*msPerCharacter;
        visual.append(part);
      }
      line.append(el('span','ai-readable',copy),visual);
      return line;
    }
    greeting.append(
      greetingLine('strong','ai-hello','Привет! Я Гарри ИИ.'),
      greetingLine('span','ai-intro','AI-ассистент Create Dental'),
      greetingLine('p','ai-prompt','Продиктуйте заказ своими словами. Если чего-то не хватит, я уточню.'),
      button('Написать',()=>openComposer(true),'ai-write')
    );
    input.form.before(greeting);
    greeting.hidden=Boolean(text)||writing||conversation.length>0;
    input.form.hidden=status.hidden=!greeting.hidden;
    draft.hidden=true;body.append(fix,draft);provisional(text);
    const rail=el('div','ai-rail'),wave=el('span','ai-wave'),clock=el('span','ai-time','00:00');
    wave.setAttribute('aria-hidden','true');
    const levels=Array(11).fill(0);
    const bars=levels.map(()=>el('i'));
    wave.append(...bars);
    input.addEventListener('clinic-mic-level',event=>{
      levels.shift();levels.push(event.detail);
      bars.forEach((bar,i)=>bar.style.height=Math.round(3+17*levels[i])+'px');
    });
    const toggle=button('Начать диктовку',()=>{
      if(!greeting.hidden)openComposer(false);
      wrap.querySelector('.dictate-button')?.click();
    },'ai-record');
    const action=button('Разобрать фразу',()=>send.click(),'primary ai-analyse');
    rail.append(wave,clock,toggle);footer.append(rail,action);
    let started=0,timer=0;
    const tick=()=>{const seconds=Math.floor((performance.now()-started)/1000);clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');};
    function syncRecording(){
      const mic=wrap.querySelector('.dictate-button'),message=wrap.querySelector('.dictate-status')?.textContent;
      const active=mic?.getAttribute('aria-pressed')==='true';
      toggle.disabled=!mic;
      const icon=mic?.querySelector('svg');
      if(icon && toggle.dataset.icon!==mic.dataset.icon){
        toggle.dataset.icon=mic.dataset.icon;
        toggle.replaceChildren(active?'Завершить':'Начать диктовку',icon.cloneNode(true));
      }
      rail.toggleAttribute('data-active',active);
      fix.disabled=active;
      status.textContent=message||(input.value?'Проверьте текст':'Готов к диктовке');
      action.hidden=active||!input.value.trim();
      if(message==='Идёт диктовка'&&!timer){started=performance.now();tick();timer=setInterval(tick,1000);}
      if(!active&&timer){clearInterval(timer);timer=0;}
    }
    input.addEventListener('input',()=>{
      const hide=rail.hasAttribute('data-active')||!input.value.trim();
      if(action.hidden!==hide)action.hidden=hide;
    });
    const observer=new MutationObserver(syncRecording);
    observer.observe(wrap,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-pressed']});
    syncRecording();
    endEntry=()=>{clearInterval(timer);cancelAnimationFrame(pendingPreview);observer.disconnect();};
  }
  function openRevision(){
    revision={active:activeQuestion,input:'',last:'',prompt:'Что изменить в заказе?'};
    paint();
  }
  function finishRevision(changes){
    const {result,differences}=previewEdits(rows,changes,cat);
    rows=result;
    if(differences.length){
      const last=differences.at(-1);
      session.lastSelection={teeth:differences.filter(d=>d.field===last.field&&d.after===last.after).map(d=>d.tooth),field:last.field,value:last.after};
    }
    message('assistant',differences.length?differences.map(d=>'Зуб '+d.tooth+' · '+editLabels[d.field]+' · '+(d.after||'снято')).join('\n'):'Так уже указано в заказе.');
    revision=null;reply='';help='';error='';edit=null;perTooth=false;view='review';paint();
  }
  async function revise(value){
    if(!value||busy)return;
    const state=revision;
    if(!originalInput&&(conversation.at(-1)?.role!=='user'||conversation.at(-1).copy!==value))message('user',value);
    state.input=value;state.error='';
    busy=true;paint();
    try{
      const local=materialCommand(value,rows,cat);
      const answer=local||await api.interpret(value,controller.signal,{rows,active:state.active,last:state.last,previous:session.lastSelection});
      if(!dialog.open||!api.alive()||revision!==state)return;
      state.input='';
      if(answer.question){
        state.direct=Boolean(local);state.prompt=answer.question;
        state.last=[state.last,value,answer.question].filter(Boolean).join('\n').slice(-2000);
        const row=rows[answer.index];
        const options=Number.isInteger(answer.index)&&row?editableValues(row,answer.field,cat):[];
        state.active={indices:options.length?[answer.index]:[],field:options.length?answer.field:'',question:answer.question,options};
        message('assistant',answer.question);
      }else if(local){
        finishRevision(local.changes);
      }else{
        const {differences}=previewEdits(rows,answer.changes,cat);
        if(!differences.length)finishRevision(answer.changes);
        else{state.changes=answer.changes;state.prompt='Применить изменения?';}
      }
    }catch{if(dialog.open){state.input=value;state.error='Не удалось разобрать правку. Проверьте фразу и попробуйте ещё раз.';}}
    finally{busy=false;if(dialog.open&&api.alive())paint();}
  }
  function revisionForm(){
    const state=revision;
    if(conversation.at(-1)?.copy!==state.prompt)body.append(el('h2','',state.prompt));
    if(state.error)note(state.error);
    if(busy){note('Разбираю правку…');return;}
    if(state.changes){
      const {differences}=previewEdits(rows,state.changes,cat);
      for(const d of differences){
        body.append(el('p','', 'Зуб '+d.tooth+' · '+editLabels[d.field]+' · '+(d.before||'не указано')+' → '+(d.after||'снять')));
      }
      footer.append(button('Применить',()=>finishRevision(state.changes),'primary'));
    }else{
      const active=state.active;
      if(state.last&&active?.indices.length===1){
        const index=active.indices[0],field=active.field;
        for(const value of active.options)body.append(button(value,()=>{
          if(state.direct){message('user',value);finishRevision([{index,field,value}]);return;}
          void revise(value);
        }));
      }
      compose('Продиктуйте или напишите правку',state.input,v=>state.input=v,v=>{
        const current=state.active;
        const values=current?.options||[];
        const value=current?.field==='material'?materialAnswer(v,values):undefined;
        if(state.direct&&value){
          message('user',v);finishRevision([{index:current.indices[0],field:'material',value}]);
        }else void revise(v);
      },'Отправить');
    }
    footer.append(button('Отмена',()=>{revision=null;paint();},'link'));
  }
  function materialAnswer(value,options){
    if(!/^(?:цирконий|диоксид циркония(?: \(zro2\))?|zro2|дисиликат(?: лития)?)[.!]?$/iu.test(dentalTranscript(value).trim()))return;
    return definiteCatalogReply('material',value,catalogReplies('material',value,options));
  }
  function choice(q){
    const {index,field}=q,row=rows[index];
    const restoration=row.serviceCategory==='Реставрации';
    const choosingRestoration=field==='service'&&(row.bridgeRange||!row.service&&(restoration||row.material));
    const choosingWax=field==='service'&&!row.service&&row.serviceFamily==='Wax up';
    const values=choosingWax?cat.services.filter(s=>isWaxService(s.name)).map(s=>s.name):choosingRestoration?cat.services.filter(s=>(!restoration||s.category===row.serviceCategory)&&(!row.material||s.material)).map(s=>s.name):fieldOptions(field,q.required);
    const headings={tooth:restoration?'Для какого зуба нужна реставрация?':'Для какого зуба эта услуга?',service:'Какую услугу добавить',material:'Какой материал выбрать',part:'Какая комплектующая нужна',system:'Какая система имплантатов'};
    const compactService=choosingRestoration;
    const suggestion=row.suggestions?.[field];
    const sameBridge=(r)=>row.bridgeRange&&String(r.bridgeRange)===String(row.bridgeRange);
    const candidates=field==='service'&&row.bridgeRange?rows.flatMap((r,i)=>sameBridge(r)?[i]:[]):[index];
    if(field==='service'&&!row.bridgeRange&&!suggestion&&!edit&&!resolving&&!row.service&&row.material){
      rows.forEach((other,i)=>{
        if(i!==index&&!other.bridgeRange&&other.serviceCategory===row.serviceCategory&&!other.service&&!other.suggestions?.service&&other.material===row.material&&toothNumbers.includes(other.tooth)&&
          !candidates.some(n=>rows[n].tooth===other.tooth)&&hints[i+':service']===hints[index+':service'])candidates.push(i);
      });
    }
    const indices=perTooth&&!row.bridgeRange?[index]:candidates;
    const teeth=indices.map(i=>rows[i].tooth);
    const target=row.bridgeRange&&field==='service'?'для моста '+rangeLabel(row.bridgeRange):(teeth.length>1?'для зубов ':'для зуба ')+teeth.join(', ');
    const question=(choosingWax?'Какой вариант Wax up выбираем':compactService?'Какую реставрацию выбираем':headings[field])+(field==='tooth'?'':' '+target+'?');
    dialog.dataset.question=field;
    body.append(el('span','ai-author','✧  Гарри ИИ'),el('h2','',question));
    if(compactService&&row.material)note('Материал · '+row.material);
    if(!compactService&&hints[index+':'+field])note('Вы сказали «'+hints[index+':'+field]+'». Выберите вариант.');
    if(q.required)note('Для этой реставрации нужна хотя бы одна комплектующая.');
    if(candidates.length>1&&!row.bridgeRange)body.append(button(perTooth?'Выбрать для всех указанных зубов':'Выбирать по одному зубу',()=>{reply='';perTooth=!perTooth;paint();},'link'));
    if(field==='service'||field==='part'){
      const units=field==='service'?('За '+(teeth.length===1?'зуб '+teeth[0]:'зубы '+teeth.join(', '))):'Комплектующая для зуба '+row.tooth;
      body.append(el('p','ai-tariff',units+(api.promoCode?' · Промокод '+api.promoCode:'')));
    }
    if(field==='system'&&row.part)body.append(el('p','ai-subtotal','Выбрано работ и комплектующих · '+api.price([...draftLines(rows,cat),...capLines()],true)));
    const list=el('div',field==='tooth'?'teeth':'options ai-options');
    const suggest=!!suggestion&&values.includes(suggestion.value);
    if(suggest)note('Вы сказали «'+suggestion.quote+'». Подходит вариант «'+suggestion.value+'»?');
    const ordered=suggest?[suggestion.value,...values.filter(v=>v!==suggestion.value)]:values;
    activeQuestion={field,indices,question,options:ordered};
    const choices=ordered.map(value=>{
      const match=compactService && value.match(/^Реставрация из дисиликата? лития\s*\/\s*ZrO2\s+(?:\((стандарт|мастер)\)(?:\s*[-–—]\s*(.+))?|(по Славичеку))$/iu);
      const short=match&&(match[1]||match[3]);
      const label=short?short[0].toUpperCase()+short.slice(1):String(value);
      let receipt=label;
      const select=()=>change(indices,field,value,question,receipt);
      const node=button('',select),caption=el('span','ai-answer-label',label);
      node.append(caption);
      if(short)node.title=value;
      if(field==='service'||field==='part'){
        const service=field==='service'?cat.services.find(s=>s.name===value):null;
        const quote=value===noPart?null:api.quote({work:service?.category||'Протетика',workOption:value,selectedTeeth:teeth,toothMode:field==='service'&&row.bridgeRange?'Мост':'Одиночка',bridgeRanges:field==='service'&&row.bridgeRange?[row.bridgeRange]:[]});
        if(quote){
          receipt=label+' · '+quote.price;
          const price=el('span','ai-rate',quote.price);
          if(quote.previous){price.classList.add('ai-discount');price.append(el('del','',quote.previous));}
          node.append(price);
        }
        if(field==='part'){
          const projected=rows.map((r,i)=>i===index?{...r,part:value,system:r.part===value?r.system:''}:r);
          node.append(el('small','ai-projected','С выбранными работами · '+api.price([...draftLines(projected,cat),...capLines()],true)));
        }
      }
      return {value,node,select};
    });
    const empty=el('p','muted','Совпадений нет. Измените запрос или очистите поле.');
    list.append(...choices.map(c=>c.node),empty);
    const filter=v=>{
      const matches=v.trim()?catalogReplies(field,v,values):values;
      const visible=new Set(matches);
      for(const {node,value} of choices)if(node.hidden===visible.has(value))node.hidden=!node.hidden;
      if(empty.hidden!==(matches.length>0))empty.hidden=matches.length>0;
      return matches;
    };
    filter(reply);
    if(!values.length){note('В каталоге нет подходящих вариантов.');supportOption();}
    if(help)note(help);
    body.append(list);
    if(compactService&&values.every(v=>needsPart(cat.services.find(s=>s.name===v))))note('Комплектующая оплачивается отдельно.');
    const {input,send}=compose('Ответить Гарри ИИ…',reply,v=>{reply=v;filter(v);send.hidden=!v.trim();},value=>{
      const clean=value.replace(/[.!?]+$/,'').trim();if(!clean)return;
      if(suggest&&/^(?:да|верно|подходит|вс[её] верно|подтверждаю)$/iu.test(clean)){
        choices.find(c=>c.value===suggestion.value).select();return;
      }
      if(suggest&&/^(?:нет|не подходит)$/iu.test(clean)){
        message('assistant','Подходит вариант «'+suggestion.value+'»?');message('user',clean);
        delete row.suggestions[field];reply='';help='';edit={index,field};paint();return;
      }
      const explicitTargets=plainTeeth(clean);
      const mentionsChange=/(?:^|\s)(?:и|или|но|кроме|кроме того|хотя|без)(?=\s)|поменя|замен|измени|оставь|вместо|только на|перв(?:ый|ой|ая)|втор(?:ой|ая)|на перв|на втор|на обо|на оба|на обе|обоим|обеим|систем[ауы]/iu.test(clean);
      if(!values.includes(clean)&&(mentionsChange||field!=='tooth'&&explicitTargets.length||clean.split(/\s+/u).length>4)){
        revision={active:activeQuestion,last:'',input:'',prompt:'Что изменить в заказе?'};
        void revise(clean);return;
      }
      const matches=filter(clean);
      if(!matches.length&&rows.some(r=>r.tooth)&&clean.includes(' ')){
        revision={active:activeQuestion,last:'',input:'',prompt:'Что изменить в заказе?'};
        void revise(clean);return;
      }
      const exact=definiteCatalogReply(field,clean,matches);
      if(exact!==undefined)choices.find(c=>c.value===exact).select();
      else {
        message('assistant',help||question);message('user',clean);
        help=matches.length?'Выберите подходящий вариант.':'Уточните ответ или выберите вариант из списка.';
        reply=matches.length?clean:'';
        paint();
      }
    },'Отправить',footer);
    input.rows=1;send.hidden=!reply.trim();
    if(text)body.append(button('Поправить исходную фразу',()=>{reply='';view='speak';paint();},'link'));
    body.append(button('Посмотреть весь состав',()=>{reply='';edit=null;view='edit';paint();},'link'));

  }
  function cards(){
    rows.forEach((row,index)=>{
      const card=el('div','ai-card'),top=el('div','ai-row');
      top.append(el('strong','',row.tooth?'Зуб '+row.tooth:'Зуб не указан'),button('Изменить',()=>{
        view='fields';edit={index};paint();
      },'link'));card.append(top);
      for(const [key,val] of Object.entries(row))if(key!=='tooth'&&key!=='bridgeRange'&&key!=='suggestions'&&key!=='serviceCategory'&&key!=='serviceFamily'&&val)card.append(el('div',key==='service'?'service':'detail',key==='system'?'Система · '+val:val));
      body.append(card);
    });
    for(const [index,item] of caps.entries()){
      const card=el('div','ai-card'),top=el('div','ai-row');
      top.append(el('strong','',jawLabels[item.jaw]),button('Убрать',()=>{caps.splice(index,1);if(!caps.length&&!rows.length)view='speak';paint();},'link'));
      card.append(top,el('div','service',item.name),el('div','detail',api.quote(jawLine(item,cat)).price));
      body.append(card);
    }
    body.append(button('+ Добавить позицию',()=>{rows.push(blankRow());view='review';edit={index:rows.length-1,field:'tooth'};paint();},'link'));
  }
  function fields(){
    const row=rows[edit.index],svc=cat.services.find(s=>s.name===row.service);
    body.append(el('h2','',row.tooth?'Изменить · зуб '+row.tooth:'Изменить позицию'));
    const keys=[...(row.bridgeRange?[]:['tooth']),'service',...(svc?.material?['material']:[]),...(needsPart(svc)?['part']:[]),...(row.part&&row.part!==noPart&&needsPart(svc)?['system']:[])];
    for(const field of keys)body.append(button(labels[field]+' · '+(row[field]||'Выбрать'),()=>{view='review';edit={index:edit.index,field};paint();}));
    body.append(button(row.bridgeRange?'Удалить мост '+rangeLabel(row.bridgeRange):'Удалить эту позицию',()=>{
      message('user',row.bridgeRange?'Удалить мост '+rangeLabel(row.bridgeRange):'Удалить позицию · '+(row.tooth?'зуб '+row.tooth:'без номера зуба'));
      if(row.bridgeRange)rows=rows.filter(r=>String(r.bridgeRange)!==String(row.bridgeRange));else rows.splice(edit.index,1);if(!rows.length&&!caps.length)rows.push(blankRow());edit=null;view='edit';paint();},'link'));
    footer.append(button('К составу',()=>{reply='';edit=null;view='edit';paint();},'primary'));
  }
  function correction(){
    const state=feedbackForm,source=conversation[sourceTurn]?.copy;
    if(!source){feedbackForm=null;paint();return;}
    const teeth=plainTeeth(source);
    const targets=parsedText===source&&rows.length?rows:(teeth.length?teeth:[0]).map(tooth=>({...blankRow(),tooth}));
    renderCorrection({body,footer,state,source,catalog:cat,targets,cancel:()=>{feedbackForm=null;paint();},save:async()=>{
      const offset=Number(state.offset);
      const heard=source.slice(offset).match(/^[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/u)?.[0];
      if(!heard)throw Error('Выберите слово в расшифровке.');
      const corrected=state[state.kind].trim(),key=JSON.stringify([state.kind,heard,corrected]);
      if(state.attempt?.key!==key)state.attempt={id:crypto.randomUUID(),key};
      await api.feedback({id:state.attempt.id,kind:state.kind,heard,corrected,inputMode:conversation[sourceTurn]?.inputMode||'unknown'},controller.signal);
      if(!dialog.open||!api.alive())return;
      message('user','Исправление: «'+heard+'» → «'+corrected+'»');
      feedbackForm=null;error='';reply='';help='';edit=null;resolving=false;perTooth=false;
      if(state.kind==='word'){
        text=source.slice(0,offset)+corrected+source.slice(offset+heard.length);
        message('assistant','Исправление сохранено. Проверьте фразу и нажмите «Разобрать фразу».');
        entryMode=entryMode==='text'?'text':'mixed';writing=true;view='speak';
      }else if(requiresScheme(source)){
        message('assistant','Исправление сохранено. Для этой конструкции подтвердите зубы на схеме.');
        view='scheme';
      }else{
        const index=Number(state.target||0);
        if(parsedText!==source){
          // A failed interpretation can contain other instructions. Keep them
          // visible for review when binding the corrected service to a tooth.
          issues=view==='wax'?[]:[source];hints={};
        }
        rows=targets;parsedText=source;
        const row=rows[index];
        applyAnswer(row,'service',corrected);delete row.serviceCategory;delete row.serviceFamily;
        issues=issues.filter(issue=>issue.trim().toLowerCase()!==heard.toLowerCase());
        message('assistant','Исправление сохранено. Услуга в черновике обновлена.');
        view='review';
      }
      paint();
    }});
  }
  function paint(restored){
    endEntry();
    delete dialog.dataset.question;
    dialog.toggleAttribute('data-entry',view==='speak'&&!feedbackForm);
    body.replaceChildren();footer.replaceChildren();
    if(feedbackForm){body.scrollTop=0;correction();return;}
    history();moveToCurrent(restored);
    resumeComposer=null;
    if(!capPicker&&pendingWork[0]?.kind==='cap')capPicker=pendingWork.shift();
    if(capPicker||pendingWork.length||rows.some(row=>row.bridgeRange))constructionSummary();
    if(capPicker){
      if(capPicker.jaw&&capPicker.name){addCap();return;}
      chooseCap();return;
    }
    if(pendingWork.length){askRange(pendingWork[0]);return;}
    if(view==='review'&&!rows.length&&!caps.length&&!issues.length)view='speak';
    if(pendingShade){
      dialog.removeAttribute('data-entry');
      body.append(el('h2','','Какой цвет указать для всего заказа?'));
      for(const value of pendingShade.values)body.append(button(value,()=>finishShade(pendingShade,value)));
      body.append(button('Выбрать цвет позже',()=>finishShade(pendingShade,''),'link'));
      return;
    }
    if(revision){dialog.removeAttribute('data-entry');revisionForm();return;}
    activeQuestion=null;
    if((rows.some(row=>row.tooth)||caps.length)&&!busy){
      body.append(button('Поправить заказ голосом или текстом',openRevision,'link'));
    }
    if(view==='speak'){start();return;}
    if(view==='wax'){
      const wax=waxClarification(orderShadePhrase(text,api.shadeOptions||[])?.rest??text,cat);
      if(!wax){view='speak';start();return;}
      const question='Вы имели в виду услугу Wax up?';
      body.append(el('h2','',question));note('В расшифровке — «'+wax.heard+'».');
      const actions=el('div','ai-action-pair');
      actions.append(button('Исправить фразу',()=>{writing=true;view='speak';paint();},'ai-secondary'),
        button('Да, Wax up',()=>{message('assistant',question);message('user','Да, Wax up');void parse(text,true);},'primary'));
      body.append(actions);return;
    }
    if(view==='scheme'){body.append(el('h2','','Укажите конструкцию на схеме'));note('Для моста или целой челюсти откройте услугу в обычной форме и отметьте конструкцию на схеме зубов.');body.append(button('Исправить фразу',()=>{view='speak';paint();},'link'));footer.append(button('К ручному выбору услуги',close,'primary'));return;}
    if(view==='fields'){fields();return;}
    if(issues.length&&!resolving){
      dialog.dataset.question='fragment';
      body.append(el('h2','','Уточните часть фразы'),el('p','quote',issues[0]));
      body.append(button('Исправить фразу',()=>{view='speak';paint();},'primary'),button('Указать по каталогу',()=>{resolving=true;view='edit';edit=null;paint();}),button('Сохранить как комментарий к заказу',()=>{const issue=issues.shift();notes.push(issue);message('assistant','Уточните часть фразы «'+issue+'»');message('user','Сохранить как комментарий к заказу');paint();}),button('Вернуться в ручную форму',close,'link'));
      supportOption();

      return;
    }
    if(resolving&&view==='edit'){body.append(el('h2','','К какой позиции относится уточнение?'),el('p','quote',issues[0]));cards();return;}
    const q=edit||missing(rows,cat);
    if(view!=='edit'&&q){choice(q);return;}
    body.append(el('h2','',caps.length?'Состав заказа':'Состав по каждому зубу'));cards();
    if(api.getShade?.())note('Цвет заказа · '+api.getShade());
    if(text)body.append(button('Поправить исходную фразу',()=>{reply='';view='speak';paint();},'link'));
    if(notes.length){body.append(el('strong','','В комментарий к заказу'));for(const noteText of notes)note(noteText);}
    if(saved.describe.length){const prior=el('details','source');prior.append(el('summary','','Ранее добавленные позиции · '+saved.describe.length));for(const name of saved.describe)prior.append(el('p','',name));body.append(prior);}
    if(error)body.append(el('p','issue',error));
    if(q){footer.append(button('Уточнить · '+labels[q.field],()=>{view='review';paint();},'primary'));return;}
    try{
      const lines=orderLines();
      api.validate(lines,saved);
      const total=api.price(lines);
      footer.append(el('div','total','Сумма добавляемых работ · '+total));
      footer.append(button('Применить и перейти к сроку',()=>{try{api.apply(orderLines(),saved,notes,rows,caps);
        const summary=rows.map(row=>['Зуб '+row.tooth,row.service,row.material,row.part,row.system].filter(Boolean).join(' · '));
        for(const item of caps)summary.push(item.name+' · '+jawLabels[item.jaw]);
        message('assistant','Состав заказа обновлён · '+total+'\n'+summary.join('\n'));
        applied=true;delete session.draft;close();}catch(e){error=e.message;paint();}},'primary'));
    }catch(e){body.append(el('p','issue',e.message));}
  }
  fit();dialog.showModal();paint(session.scrollTop);
  if(session.autoParse){
    const initial=session.autoParse;delete session.autoParse;
    sendPhrase(initial,parse);
  }
}
