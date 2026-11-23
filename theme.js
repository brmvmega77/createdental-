const themeKey='create-dental-theme';
const systemTheme=()=>window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
function preference(){
  try{return localStorage.getItem(themeKey)}catch{return null}
}
function applyTheme(theme){
  const dark=theme==='dark';
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#181b1e':'#fbfbfb');
  for(const button of document.querySelectorAll('[data-theme-toggle]')){
    button.setAttribute('aria-pressed',String(dark));
    button.title=dark?'Включить светлую тему':'Включить ночную тему';
  }
  return theme;
}
function applyLightTheme(){return applyTheme('light')}
export function initializeTheme(){
  const theme=preference();
  return (theme==='light'||theme==='dark'?theme:systemTheme())==='dark'?applyTheme('dark'):applyLightTheme();
}
export function toggleTheme(){
  const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  try{localStorage.setItem(themeKey,theme)}catch{}
  return applyTheme(theme);
}
export function themeToggleMarkup(){
  const dark=document.documentElement.dataset.theme==='dark';
  return `<button type="button" class="theme-toggle" data-theme-toggle aria-label="Ночная тема" aria-pressed="${dark}" title="${dark?'Включить светлую тему':'Включить ночную тему'}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="night-moon" d="M20.5 14A8.6 8.6 0 0 1 10 3.5 8.7 8.7 0 1 0 20.5 14Z"/><g class="night-sun"><circle cx="12" cy="12" r="3.7"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g></svg></button>`;
}

const localeKey='create-dental-locale';
export const languageSwitcherMarkup=()=>'';
function applyLocale(){
  try{localStorage.removeItem(localeKey)}catch{}
  document.documentElement.lang='ru';
  document.documentElement.dir='ltr';
  document.documentElement.dataset.locale='ru';
  return 'ru';
}


if(typeof document!=='undefined'){
  initializeTheme();
  applyLocale();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(!preference())initializeTheme()});
  window.addEventListener('storage',event=>{if(event.key===themeKey||event.key===null)initializeTheme()});
  document.addEventListener('click',event=>{
    if(event.target.closest?.('[data-theme-toggle]')){toggleTheme();return}
    const option=event.target.closest?.('[data-language-option]');
    if(option){applyLocale(option.dataset.languageOption);return}
    const trigger=event.target.closest?.('[data-language-trigger]');
    if(trigger){const menu=trigger.parentElement.querySelector('[data-language-menu]');const open=trigger.getAttribute('aria-expanded')==='true';menu.hidden=open;trigger.setAttribute('aria-expanded',String(!open));if(!open)menu.querySelector('[aria-selected="true"]')?.focus();return}
    if(!event.target.closest?.('.portal-language'))document.querySelectorAll('[data-language-menu]').forEach(menu=>{menu.hidden=true});document.querySelectorAll('[data-language-trigger]').forEach(button=>button.setAttribute('aria-expanded','false'));
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelectorAll('[data-language-menu]').forEach(menu=>{menu.hidden=true;menu.parentElement.querySelector('[data-language-trigger]')?.setAttribute('aria-expanded','false')})});
}
