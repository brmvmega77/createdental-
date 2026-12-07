import {spokenPreview,unclearLithium} from './order-assistant-preview.js?v=live2';
import {blankRow,buildLines,catalogReplies,materialOnlyDraft,missing,needsPart,noPart,plainTeeth,proposal,requiresScheme,toothNumbers} from './order-assistant-model.js?v=69-input2';

const labels={tooth:'Зуб',service:'Услуга',material:'Материал',part:'Комплектующая',system:'Система имплантатов'};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
function button(label,fn,cls='choice'){
  const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;
}
export function openOrderAssistant(api){
  if(document.querySelector('#order-ai'))return;
  const dialog=el('dialog');dialog.id='order-ai';dialog.setAttribute('aria-label','AI-ассистент заказа');
  const header=el('header'),title=el('strong','','AI-ассистент'),body=el('section'),footer=el('footer');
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
  let frame=0,baseHeight=window.innerHeight;
  function fit(){
    frame=0;
    const visible=viewport?.height||window.innerHeight;
    if(!dialog.contains(document.activeElement)||!document.activeElement.matches('textarea,input'))baseHeight=window.innerHeight;
    const inset=Math.min(48,Math.round(baseHeight*.08));
    dialog.style.top=((viewport?.offsetTop||0)+inset)+'px';
    dialog.style.bottom='auto';
    dialog.style.setProperty('--assistant-room',Math.max(1,visible-inset)+'px');
    dialog.style.height='var(--assistant-room)';
  }
  function scheduleFit(){if(!frame)frame=requestAnimationFrame(fit);}
  for(const event of ['resize','scroll'])viewport?.addEventListener(event,scheduleFit,{signal:controller.signal});
  window.addEventListener('resize',scheduleFit,{signal:controller.signal});
  const cat=api.catalog(),saved=api.snapshot();
  let text='',rows=[],issues=[],notes=[],resolving=false,edit=null,error='',busy=false,view='speak',help='',hints={};
  let endEntry=()=>{};
  const lifeCheck=setInterval(()=>{if(!api.alive())close();},300);
  dialog.addEventListener('close',()=>{endEntry();clearInterval(lifeCheck);cancelAnimationFrame(frame);controller.abort();dialog.remove();},{once:true});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)close();}});
  function note(t){body.append(el('p','muted',t));}
  function fieldOptions(field,required=false){
    return {tooth:toothNumbers,service:cat.services.map(s=>s.name),material:cat.materials,part:required?cat.parts:[...cat.parts,noPart],system:cat.systems}[field];
  }
  function change(index,field,value){
    const row=rows[index];
    if(field==='service'&&row.service!==value){
      const chosen=cat.services.find(s=>s.name===value);
      if(!chosen?.material)row.material='';
      if(!needsPart(chosen)){row.part='';row.system='';}
    }
    if(field==='part'&&row.part!==value)row.system='';
    row[field]=value;edit=null;error='';help='';
    if(resolving){issues.shift();resolving=false;}
    paint();
  }
  function compose(placeholder,value,onInput,onSend,caption,parent=footer){
    const form=el('form');form.id='order-ai-input';
    const wrap=el('div','composer'),input=el('textarea');
    input.setAttribute('aria-label',placeholder);input.placeholder=placeholder;input.value=value;input.maxLength=2000;input.rows=2;
    const send=button(caption,()=>{},'primary');send.type='submit';
    input.oninput=()=>onInput(input.value);
    form.onsubmit=e=>{e.preventDefault();if(!busy&&wrap.querySelector('.dictate-button')?.getAttribute('aria-pressed')!=='true')onSend(input.value.trim());};
    wrap.append(input,send);form.append(wrap);parent.append(form);
    document.dispatchEvent(new Event('clinic-assistant-composer'));
    return {wrap,input,send};
  }
  async function parse(value){
    if(!value||busy)return;
    text=value;
    if(requiresScheme(text)){view='scheme';paint();return;}
    busy=true;error='';paint();
    try{
      const parsed=materialOnlyDraft(text,cat)||proposal(text,await api.interpret(text,controller.signal),cat);
      if(!dialog.open)return;
      rows=parsed.rows;issues=parsed.issues;hints=parsed.hints;notes=[];resolving=false;view='review';edit=null;
    }catch{if(dialog.open)error='Не удалось разобрать фразу. Текст сохранён. Попробуйте ещё раз.';}
    finally{busy=false;if(dialog.open)paint();}
  }
  function start(){
    if(busy){note('Разбираю услуги и зубы…');return;}
    if(error)note(error);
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
    input.id='ai-spoken-words';label.htmlFor=input.id;wrap.prepend(label);
    const greeting=el('div','ai-greeting');
    function openComposer(focus){
      greeting.hidden=true;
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
        if(word==='Гарри.')part.classList.add('ai-name');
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
      greetingLine('strong','ai-hello','Привет! Я Гарри.'),
      greetingLine('span','ai-intro','AI-ассистент Create Dental'),
      greetingLine('p','ai-prompt','Продиктуйте заказ своими словами. Если чего-то не хватит, я уточню.'),
      button('Написать',()=>openComposer(true),'ai-write')
    );
    input.form.before(greeting);
    greeting.hidden=Boolean(text);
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
      toggle.disabled=!mic;toggle.textContent=active?'Завершить':'Начать диктовку';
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
  function choice(q){
    const {index,field}=q,row=rows[index];
    const values=field==='service'&&row.material&&!row.service?cat.services.filter(s=>s.material).map(s=>s.name):fieldOptions(field,q.required);
    const headings={tooth:'Для какого зуба эта услуга?',service:'Какую услугу добавить',material:'Какой материал выбрать',part:'Какая комплектующая нужна',system:'Какая система имплантатов'};
    body.append(el('h2','',headings[field]+(field==='tooth'?'':' для зуба '+row.tooth+'?')));
    if(field==='service'&&row.material)note('Материал · '+row.material);
    if(row.service&&field!=='service')note(row.service);
    if(hints[index+':'+field])note('Во фразе прозвучало «'+hints[index+':'+field]+'». Уточните вариант из каталога.');
    if(q.required)note('Для этой реставрации нужна хотя бы одна комплектующая. Выберите её для этого зуба или измените состав.');
    const list=el('div',field==='tooth'?'teeth':'options');
    const choices=values.map(value=>({value,node:button(String(value),()=>change(index,field,value))}));
    const empty=el('p','muted','Совпадений нет. Измените запрос или очистите поле.');
    list.append(...choices.map(c=>c.node),empty);
    const filter=v=>{
      const matches=v.trim()?catalogReplies(field,v,values):values;
      const visible=new Set(matches);
      for(const {node,value} of choices)if(node.hidden===visible.has(value))node.hidden=!node.hidden;
      if(empty.hidden!==(matches.length>0))empty.hidden=matches.length>0;
      return matches;
    };
    filter('');
    if(!values.length)note('В каталоге нет подходящих вариантов. Вернитесь к ручному оформлению.');
    if(help)note(help);
    compose('Ответьте или выберите из списка','',value=>filter(value),value=>{
      const clean=value.replace(/[.!?]+$/,'').trim();if(!clean)return;
      const results=filter(clean);
      const exact=results.find(v=>String(v).toLocaleLowerCase('ru')===clean.toLocaleLowerCase('ru'))??(field==='material'&&results.length===1?results[0]:undefined);
      if(exact!==undefined)change(index,field,exact);
      else {let hint=body.querySelector('.reply-hint');if(!hint){hint=el('p','muted reply-hint');body.insertBefore(hint,list);}hint.textContent=results.length?'Нажмите подходящий вариант.':'Ответ не распознан однозначно. Выберите из списка.';if(!results.length)filter('');}
    },'Ответить',body);
    body.append(list);
    footer.append(button('Посмотреть весь состав',()=>{edit=null;view='edit';paint();},'link'));
  }
  function cards(){
    rows.forEach((row,index)=>{
      const card=el('div','ai-card'),top=el('div','ai-row');
      top.append(el('strong','',row.tooth?'Зуб '+row.tooth:'Зуб не указан'),button('Изменить',()=>{
        view='fields';edit={index};paint();
      },'link'));card.append(top);
      for(const [key,val] of Object.entries(row))if(key!=='tooth'&&val)card.append(el('div',key==='service'?'service':'detail',key==='system'?'Система · '+val:val));
      body.append(card);
    });
    body.append(button('+ Добавить позицию',()=>{rows.push(blankRow());view='review';edit={index:rows.length-1,field:'tooth'};paint();},'link'));
  }
  function fields(){
    const row=rows[edit.index],svc=cat.services.find(s=>s.name===row.service);
    body.append(el('h2','',row.tooth?'Изменить · зуб '+row.tooth:'Изменить позицию'));
    const keys=['tooth','service',...(svc?.material?['material']:[]),...(needsPart(svc)?['part']:[]),...(row.part&&row.part!==noPart&&needsPart(svc)?['system']:[])];
    for(const field of keys)body.append(button(labels[field]+' · '+(row[field]||'Выбрать'),()=>{view='review';edit={index:edit.index,field};paint();}));
    body.append(button('Удалить эту позицию',()=>{rows.splice(edit.index,1);if(!rows.length)rows.push(blankRow());edit=null;view='edit';paint();},'link'));
    footer.append(button('К составу',()=>{edit=null;view='edit';paint();},'primary'));
  }
  function paint(){
    endEntry();
    dialog.toggleAttribute('data-entry',view==='speak');
    body.replaceChildren();footer.replaceChildren();body.scrollTop=0;
    if(view==='speak'){start();return;}
    if(view==='scheme'){body.append(el('h2','','Укажите конструкцию на схеме'));note('Для моста или целой челюсти откройте услугу в обычной форме и отметьте конструкцию на схеме зубов.');body.append(button('Исправить фразу',()=>{view='speak';paint();},'link'));footer.append(button('К ручному выбору услуги',close,'primary'));return;}
    if(text){
      const quote=el('details','source'),summary=el('summary','','Исходная фраза');
      quote.open=view==='edit'||(view==='review'&&!edit&&!issues.length&&!missing(rows,cat));
      quote.append(summary,el('p','',text),button('Поправить и разобрать заново',()=>{view='speak';error='';paint();},'link'));body.append(quote);
    }
    if(view==='fields'){fields();return;}
    if(issues.length&&!resolving){
      body.append(el('h2','','Что вы имели в виду?'),el('p','quote',issues[0]));
      note('Эта часть фразы требует уточнения. Исправьте фразу или укажите параметры вручную.');
      body.append(button('Уточнить фразу',()=>{view='speak';paint();}),button('Указать по каталогу',()=>{resolving=true;view='edit';edit=null;paint();}),button('Сохранить как комментарий к заказу',()=>{notes.push(issues.shift());paint();}),button('Вернуться в ручную форму',close,'link'));
      return;
    }
    if(resolving&&view==='edit'){body.append(el('h2','','К какой позиции относится уточнение?'),el('p','quote',issues[0]));cards();return;}
    const q=edit||missing(rows,cat);
    if(view!=='edit'&&q){choice(q);return;}
    body.append(el('h2','','Состав по каждому зубу'));cards();
    if(notes.length){body.append(el('strong','','В комментарий к заказу'));for(const noteText of notes)note(noteText);}
    if(saved.describe.length){const prior=el('details','source');prior.append(el('summary','','Ранее добавленные позиции · '+saved.describe.length));for(const name of saved.describe)prior.append(el('p','',name));body.append(prior);}
    if(error)body.append(el('p','issue',error));
    if(q){footer.append(button('Уточнить · '+labels[q.field],()=>{view='review';paint();},'primary'));return;}
    try{
      const lines=buildLines(rows,cat);
      api.validate(lines,saved);
      const total=api.price(lines);
      footer.append(el('div','total','Сумма добавляемых работ · '+total));
      footer.append(button('Применить и перейти к сроку',()=>{try{api.apply(buildLines(rows,cat),saved,notes);close();}catch(e){error=e.message;paint();}},'primary'));
    }catch(e){body.append(el('p','issue',e.message));}
  }
  fit();dialog.showModal();paint();
}
