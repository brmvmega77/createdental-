const cities=['Москва','Санкт-Петербург','Новосибирск','Екатеринбург','Казань','Нижний Новгород','Красноярск','Челябинск','Самара','Уфа','Ростов-на-Дону','Краснодар','Омск','Воронеж','Пермь','Волгоград','Саратов','Тюмень','Тольятти','Барнаул','Ижевск','Махачкала','Хабаровск','Ульяновск','Иркутск','Владивосток','Ярославль','Кемерово','Томск','Набережные Челны','Ставрополь','Оренбург','Новокузнецк','Рязань','Астрахань','Пенза','Липецк','Киров','Чебоксары','Тула','Калининград','Курск','Сочи','Улан-Удэ','Тверь','Магнитогорск','Брянск','Иваново','Белгород','Сургут','Владимир','Архангельск','Мурманск','Петрозаводск','Псков','Великий Новгород','Смоленск','Кострома','Вологда','Севастополь','Симферополь'];
const emailDomains=['mail.ru','yandex.ru','bk.ru','list.ru','inbox.ru','rambler.ru'];
const escapeHtml=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const timers=new WeakMap();
const controllers=new WeakMap();

function formatPhone(value){
  let digits=String(value||'').replace(/\D/g,'');
  if(digits.startsWith('7')||digits.startsWith('8'))digits=digits.slice(1);
  digits=digits.slice(0,10);
  if(!digits)return '';
  let result='+7 ('+digits.slice(0,3);
  if(digits.length>=3)result+=')';
  if(digits.length>3)result+=' '+digits.slice(3,6);
  if(digits.length>6)result+='-'+digits.slice(6,8);
  if(digits.length>8)result+='-'+digits.slice(8,10);
  return result;
}

function enhancePhoneInput(input){
  if(!input?.matches('input[type="tel"]'))return;
  input.inputMode='tel';
  const country=input.form?.elements.namedItem('country')?.value||'RU';
  const examples={RU:'+7 (999) 123-45-67',BY:'+375 29 123-45-67',AM:'+374 10 123456',KZ:'+7 701 123-45-67',UZ:'+998 90 123-45-67',AE:'+971 50 123 4567'};
  input.placeholder=examples[country]||examples.RU;
  if(country==='RU'){
    input.maxLength=18;
    input.pattern='\\+7 \\(\\d{3}\\) \\d{3}-\\d{2}-\\d{2}';
    if(input.value)input.value=formatPhone(input.value);
  }else{
    input.maxLength=25;
    input.removeAttribute('pattern');
  }
}

window.createDentalFormatPhone=formatPhone;
window.createDentalEnhancePhoneInput=enhancePhoneInput;

const registrationLocation='form[data-mode="register"] input[aria-autocomplete="list"]';
function closeOptions(list){
  if(!list)return;
  const input=list.parentElement?.querySelector(registrationLocation);
  if(input){
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-controls');
    input.removeAttribute('aria-activedescendant');
  }
  list.remove();
}

function suggestions(input,items){
  const previous=input.parentElement.querySelector('.location-options');
  const current=previous?.querySelector('[aria-selected="true"]')?.dataset.locationChoice;
  closeOptions(previous);
  const isLocation=input.matches(registrationLocation);
  if(!items.length||(isLocation&&input!==document.activeElement))return;
  const list=document.createElement('div');
  list.className='location-options';
  list.setAttribute('role','listbox');
  list.innerHTML=items.map(item=>`<button type="button" role="option" data-location-choice="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join('');
  input.parentElement.append(list);
  if(!isLocation)return;
  list.id='register-options-'+input.name;
  list.setAttribute('aria-label',input.parentElement.firstChild.textContent);
  input.setAttribute('aria-expanded','true');
  input.setAttribute('aria-controls',list.id);
  const query=input.value.trim().toLocaleLowerCase('ru');
  for(const [index,option] of [...list.children].entries()){
    const item=option.dataset.locationChoice;
    option.tabIndex=-1;
    option.id=list.id+'-'+index;
    option.setAttribute('aria-selected',String(item===current));
    if(item===current)input.setAttribute('aria-activedescendant',option.id);
    // Keep the full value for selection. Only the displayed address has two lines.
    const split=input.name==='address'?item.lastIndexOf(', '):-1;
    const main=split>0?item.slice(0,split):item;
    const start=main.toLocaleLowerCase('ru').indexOf(query);
    if(query&&start>=0){
      const match=document.createElement('strong');
      match.textContent=main.slice(start,start+query.length);
      option.replaceChildren(main.slice(0,start),match,main.slice(start+query.length));
    }else option.textContent=main;
    if(split>0){
      const city=document.createElement('small');
      city.textContent=item.slice(split+2);
      option.append(city);
    }
  }
  const rect=input.getBoundingClientRect();
  const viewport=window.visualViewport;
  const top=rect.top-(viewport?.offsetTop||0);
  const below=(viewport?.height||innerHeight)-top-rect.height;
  list.classList.toggle('above',below<list.offsetHeight+12&&top>below);
  if(current)list.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'});
}

document.addEventListener('keydown',event=>{
  const input=event.target;
  if(event.isComposing||!input.matches(registrationLocation))return;
  const list=input.parentElement.querySelector('.location-options');
  if(event.key==='Escape'||event.key==='Tab'){
    clearTimeout(timers.get(input));
    controllers.get(input)?.abort();
    closeOptions(list);
    return;
  }
  if(!list)return;
  const active=list.querySelector('[aria-selected="true"]');
  if(event.key==='Enter'&&active){
    event.preventDefault();
    active.click();
    return;
  }
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  event.preventDefault();
  const next=event.key==='ArrowDown'?(active?.nextElementSibling||list.firstElementChild):(active?.previousElementSibling||list.lastElementChild);
  active?.setAttribute('aria-selected','false');
  next.setAttribute('aria-selected','true');
  input.setAttribute('aria-activedescendant',next.id);
  next.scrollIntoView({block:'nearest'});
});

document.addEventListener('input',event=>{
  const input=event.target;
  if(input.matches('input[type="tel"]')){enhancePhoneInput(input);input.setCustomValidity('');return}
  if(input.matches('input[type="email"]')){
    const value=input.value.trim().toLowerCase(),at=value.indexOf('@');
    suggestions(input,at>0?emailDomains.map(domain=>value.slice(0,at+1)+domain).filter(candidate=>candidate.startsWith(value)&&candidate!==value).slice(0,5):[]);
    return;
  }
  if(!input.matches('input[name="city"],input[name="address"]'))return;
  clearTimeout(timers.get(input));controllers.get(input)?.abort();
  const country=input.form?.elements.namedItem('country')?.value||'RU';
  if(country!=='RU'){
    suggestions(input,[]);
    return;
  }
  const kind=input.name,query=input.value.trim();
  if(!query&&input.matches(registrationLocation)){suggestions(input,[]);return}
  if(kind==='city')suggestions(input,cities.filter(city=>city.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).slice(0,7));
  else suggestions(input,[]);
  if(query.length<2)return;
  const controller=new AbortController();controllers.set(input,controller);
  timers.set(input,setTimeout(async()=>{
    try{
      const city=input.form?.elements.namedItem('city')?.value?.trim()||'';
      const params=new URLSearchParams({kind,q:query,city});
      const response=await fetch('/api/locations?'+params,{signal:controller.signal});
      if(!response.ok)throw new Error('Адреса недоступны');
      const {items=[]}=await response.json();
      if(!controller.signal.aborted&&document.contains(input)&&input.value.trim()===query)suggestions(input,[...new Set(kind==='city'?[...cities.filter(value=>value.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).slice(0,3),...items]:items)].slice(0,7));
    }catch{/* Manual entry remains available. */}
  },300));
});

document.addEventListener('focusin',event=>enhancePhoneInput(event.target));
document.addEventListener('change',event=>{
  if(event.target.matches('select[name="country"]')){
    const form=event.target.form;
    const previous=event.target.dataset.locationCountry||'RU';
    const country=event.target.value||'RU';
    if(previous!==country){
      form?.elements.namedItem('city')&&(form.elements.namedItem('city').value='');
      form?.elements.namedItem('address')&&(form.elements.namedItem('address').value='');
    }
    event.target.dataset.locationCountry=country;
    document.querySelectorAll('.location-options').forEach(closeOptions);
    const phone=event.target.form?.querySelector('input[type="tel"]');
    if(phone){phone.setCustomValidity('');enhancePhoneInput(phone)}
    return;
  }
  enhancePhoneInput(event.target);
});
const enhanceAllPhoneInputs=()=>document.querySelectorAll('input[type="tel"]').forEach(enhancePhoneInput);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',enhanceAllPhoneInputs,{once:true});
else enhanceAllPhoneInputs();
new MutationObserver(enhanceAllPhoneInputs).observe(document.documentElement,{childList:true,subtree:true});

document.addEventListener('click',event=>{
  const choice=event.target.closest('[data-location-choice]');
  if(choice){
    const input=choice.parentElement.parentElement.querySelector('input');
    clearTimeout(timers.get(input));
    controllers.get(input)?.abort();
    input.value=choice.dataset.locationChoice;
    closeOptions(choice.parentElement);
    input.dispatchEvent(new Event('change',{bubbles:true}));
    input.focus();
    return;
  }
  if(!event.target.closest('.location-options'))document.querySelectorAll('.location-options').forEach(closeOptions);
});
document.addEventListener('blur',event=>{
  const input=event.target;
  // Firefox also blurs the document when focus moves into the CAD iframe.
  if(!(input instanceof HTMLInputElement))return;
  if(input.matches('input[type="email"]'))input.value=input.value.trim().toLowerCase();
  if(input.matches('input[type="tel"]')&&input.value&&!/^\+[1-9]\d{7,14}$/.test(input.value.replace(/[\s()-]/g,'')))input.setCustomValidity('Введите номер в международном формате, например +374 10 123456');
  else if(input.matches('input[type="tel"]'))input.setCustomValidity('');
},true);
