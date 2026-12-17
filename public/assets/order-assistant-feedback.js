// The complete message stays in the order draft. Submit only the fragment
// explicitly selected by the clinician and its confirmed replacement.
export function renderCorrection({body,footer,state,source,catalog,targets,save,cancel}){
  const node=(tag,text)=>{const n=document.createElement(tag);if(tag==='select')n.dataset.nativeSelect='';if(text)n.textContent=text;return n;};
  const action=(parent,text,fn,style)=>{
    const b=node('button',text);b.type='button';b.className=style;b.onclick=fn;parent.append(b);return b;
  };
  const form=node('div');form.className='ai-feedback';
  body.append(node('h2','Что Гарри понял неверно?'),form);
  const field=(title,control)=>{
    const label=node('label');label.append(node('span',title),control);form.append(label);
  };
  const tokens=[...source.matchAll(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)];
  const heard=node('select');
  heard.append(new Option('Выберите слово',''));
  const counts=new Map();
  for(const [word] of tokens)counts.set(word,(counts.get(word)||0)+1);
  tokens.forEach((token,i)=>{
    const label=counts.get(token[0])>1?'… '+tokens.slice(Math.max(0,i-1),i+2).map(t=>t===token?'«'+t[0]+'»':t[0]).join(' ')+' …':token[0];
    heard.append(new Option(label,String(token.index)));
  });
  heard.value=state.offset;field('Слово в вашей фразе',heard);
  const modes=node('div');modes.className='ai-feedback-modes';form.append(modes);
  const redraw=()=>{form.remove();body.replaceChildren();footer.replaceChildren();renderCorrection({body,footer,state,source,catalog,targets,save,cancel});};
  for(const [kind,label] of [['word','Исправить слово'],['service','Выбрать услугу']]){
    const b=action(modes,label,()=>{state.kind=kind;redraw();},'choice');
    b.setAttribute('aria-pressed',String(state.kind===kind));
  }
  let input;
  if(state.kind==='service'){
    input=node('select');input.append(new Option('Выберите услугу',''));
    const groups=new Map();
    for(const s of catalog.services){
      if(!groups.has(s.category)){const g=node('optgroup');g.label=s.category;groups.set(s.category,g);input.append(g);}
      groups.get(s.category).append(new Option(s.name,s.name));
    }
    input.value=state.service;field('Услуга из каталога клиники',input);
    if(targets.length>1){
      const target=node('select');target.append(new Option('Выберите позицию',''));
      targets.forEach((r,i)=>target.append(new Option([r.tooth?'Зуб '+r.tooth:'Без номера зуба',r.service].filter(Boolean).join(' · '),String(i))));
      target.value=state.target;field('Позиция заказа',target);target.onchange=()=>{state.target=target.value;sync();};
    }
  }else{
    input=node('input');input.type='text';input.maxLength=80;input.placeholder='Например, воксап';input.value=state.word;field('Как правильно',input);
  }
  const note=node('p','Я ещё учусь понимать вас. Сохраню вашу поправку — она поможет мне точнее распознавать такие слова.');note.className='muted';form.append(note);
  const error=node('p');error.setAttribute('role','alert');form.append(error);
  const actions=node('div');actions.className='ai-action-pair ai-form-actions';footer.append(actions);
  const back=action(actions,'Отмена',cancel,'ai-secondary');
  const send=action(actions,'Сохранить исправление',async()=>{
    send.disabled=true;form.inert=true;back.disabled=true;error.textContent='';
    try{await save();}
    catch(e){error.textContent=e.message||'Не удалось сохранить. Попробуйте ещё раз.';form.inert=false;back.disabled=false;sync();}
  },'primary');
  function sync(){
    const token=tokens.find(t=>String(t.index)===heard.value);
    const value=input.value.trim();
    const valid=state.kind==='service'?targets.length<=1||state.target!=='':value.split(/\s+/u).length<=6&&token?.[0].toLowerCase()!==value.toLowerCase();
    send.disabled=!token||!value||!valid;
  }
  heard.onchange=()=>{state.offset=heard.value;sync();};
  input.oninput=input.onchange=()=>{state[state.kind]=input.value;sync();};
  sync();
}
