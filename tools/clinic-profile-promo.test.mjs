import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {clinicSections} from '../public/assets/clinic-mobile-ui.js';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
test('registration omits the promo input; optional input is available in clinic settings and mobile settings',()=>{
 let rendered='',app={innerHTML:''};const context={authMode:'register',authLocaleMeta:{ru:{country:'RU'}},authTranslations:{ru:{clinic:'Клиника',phone:'Телефон',email:'Email',city:'Город',address:'Адрес',password:'Пароль',register:'Регистрация',countries:['Россия'],registerButton:'Регистрация'}},authDraft:{country:'RU',promoCode:'LINK'},authNotice:'',portalError:'',logo:'logo',location:{pathname:'/register'},pathFor:()=>'/register',navigate:()=>{},escapeHtml,languageSwitcherMarkup:()=>'',themeToggleMarkup:()=>'',portalFooter:()=>'',localizeAuth:()=>{},$:()=>app};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function loginView(){'),source.indexOf('function render(){')),context);context.loginView();assert.doesNotMatch(app.innerHTML,/name="promoCode"/);assert.match(app.innerHTML,/name="password"[^>]*required/);
 Object.assign(context,{portalUser:{role:'clinic'},state:{clinicTab:'Настройки',clinicDrafts:{}},clinicRecord:()=>({name:'Тест',promoCode:'SAVED'}),clinicProfileSaving:false,field:(label,input)=>`<label>${label}${input}</label>`,clinicSections,clinicMobileUI:{sectionsMarkup:()=>''},shell:html=>rendered=html,assets:'/assets/',icon:()=>'',clinicDoctorsMarkup:()=>''});
 vm.runInContext(source.slice(source.indexOf('const cadRuleLabel='),source.indexOf('function clinicDoctorsMarkup(){')),context);
 vm.runInContext(source.slice(source.indexOf('function clinicPage(){'),source.indexOf('function referencePage(){')),context);context.clinicPage();const input=rendered.match(/<input name="promoCode"[^>]*>/)?.[0];assert(input);assert.match(input,/value="SAVED"/);assert.doesNotMatch(input,/required/);
 const rule=rendered.match(/<select name="cadApprovalRule">([\s\S]*?)<\/select>/)?.[1];
 assert.ok(rule);
 assert.deepEqual([...rule.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(match=>match[1]),['От 1 единицы','От 2 единиц','От 3 единиц','От 4 единиц','От 5 единиц','От 6 единиц','Только ОТК лаборатории']);
 context.state.clinicTab='Безопасность';context.clinicPage();assert.match(rendered,/data-password-change/);
 context.portalUser.chiefVisit=true;context.clinicPage();assert.doesNotMatch(rendered,/data-password-change/);
 const choose=source.match(/chooseClinicSection\(section\)\{([^\n]+)\}/)[1];Object.assign(context,{rememberClinicForm:()=>{},render:()=>{},window:{scrollTo:()=>{}}});vm.runInContext('function choose(section){'+choose+'}',context);context.choose('Рабочие настройки');assert.equal(context.state.clinicTab,'Настройки');assert.equal(context.state.clinicMobileSection,'Рабочие настройки');
});
test('profile save is explicit, targets only the current clinic, prevents duplicate submits and preserves a rejected draft',async()=>{
 const action=source.slice(source.indexOf('async function saveClinicProfile('),source.indexOf("document.addEventListener('submit',event=>{if(event.target.id!=='clinic-form')"));
 let resolve;const pending=new Promise(done=>resolve=done),writes=[],messages=[],context={clinicProfileSaving:false,state:{clinicTab:'Настройки',clinicDrafts:{}},clinicRecord:()=>({id:'own',name:'Тест',promoCode:'OLD'}),FormData:class{constructor(form){return new Map(form)}},savePortal:async(...args)=>{writes.push(args);return pending},render:()=>{},notify:message=>messages.push(message)};
 vm.createContext(context);vm.runInContext(action,context);const form=[['promoCode',' welcome '],['workHours','9–18']];const saving=context.saveClinicProfile(form);await context.saveClinicProfile(form);assert.equal(writes.length,1);assert.equal(writes[0][0],'clients');assert.equal(writes[0][1].length,1);assert.equal(writes[0][1][0].id,'own');assert.equal(writes[0][1][0].promoCode,'WELCOME');resolve();await saving;assert.equal(context.clinicProfileSaving,false);assert.equal(context.state.clinicDrafts['Настройки'],undefined);
 context.savePortal=async()=>{throw Error('Промокод не найден')};await context.saveClinicProfile([['promoCode','bad']]);assert.equal(context.state.clinicDrafts['Настройки'].promoCode,'BAD');assert.equal(context.clinicProfileSaving,false);assert.match(messages.at(-1),/Промокод не найден/);
});
