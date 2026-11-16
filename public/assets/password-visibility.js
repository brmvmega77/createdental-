const eye='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="password-eye-slash" d="m3 3 18 18"/></svg>';
export function installPasswordVisibility(doc){
 if(doc.documentElement.dataset.passwordVisibility==='ready')return;
 doc.documentElement.dataset.passwordVisibility='ready';
 const scan=()=>doc.querySelectorAll('input[type="password"]:not([data-password-input])').forEach(input=>{
  input.dataset.passwordInput='true';
  const wrapper=doc.createElement('span');wrapper.className='password-control';input.replaceWith(wrapper);wrapper.append(input);
  const button=doc.createElement('button');button.type='button';button.className='password-visibility-toggle';button.innerHTML=eye;button.setAttribute('aria-label','Показать пароль');button.setAttribute('aria-pressed','false');
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();const visible=input.type==='password';input.type=visible?'text':'password';button.setAttribute('aria-pressed',String(visible));button.setAttribute('aria-label',visible?'Скрыть пароль':'Показать пароль');button.classList.toggle('is-visible',visible);input.focus({preventScroll:true});});
  wrapper.append(button);
 });
 const observer=new doc.defaultView.MutationObserver(records=>{if(records.some(record=>[...record.addedNodes].some(node=>node.nodeType===1&&(node.matches('input[type="password"]')||node.querySelector('input[type="password"]:not([data-password-input])')))))scan()});
 observer.observe(doc.documentElement,{subtree:true,childList:true});scan();
}
if(typeof document!=='undefined')installPasswordVisibility(document);
