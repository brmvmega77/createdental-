import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function header('),source.indexOf('const clinicLocaleOptions='));
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
test('clinic header shows the clinic name once and never substitutes the contact person',()=>{
 const render=Function('clinicRecord','escapeHtml','languageSwitcherMarkup','themeToggleMarkup','notificationCenterMarkup','icon',code+';return header;');
 for(const contact of ['', 'Иван Контактов', '<script>contact</script>']){
  const html=render(()=>({name:'Клиника «Альфа»',contact}),escapeHtml,()=>'',()=>'',()=>'<div>Уведомления</div>',()=>'')();
  assert.equal((html.match(/Клиника «Альфа»/g)||[]).length,1);assert.match(html,/<strong>Клиника «Альфа»<\/strong>/);assert.ok(!html.includes('topbar-clinic-name'));assert.ok(!html.includes(contact||'not-present'));
  assert.match(html,/data-auth-logout/);assert.match(html,/data-page="clinic"/);assert.match(html,/Уведомления/);
 }
 const html=render(()=>({contact:'Иван Контактов'}),escapeHtml,()=>'',()=>'',()=>'',()=>'')();assert.match(html,/<strong>Клиника<\/strong>/);assert.ok(!html.includes('Иван Контактов'));
 const header=render(()=>({name:'Демо'}),escapeHtml,()=>'',()=>'',()=>'',()=>'');
 assert.match(header(true),/data-action="home-assistant"/);assert.doesNotMatch(header(false),/data-action="home-assistant"/);
 const escaped=render(()=>({name:'Клиника <А>',contact:'Контакт',logo:'/logo.png'}),escapeHtml,()=>'',()=>'',()=>'',()=>'')();assert.match(escaped,/<strong>Клиника &lt;А&gt;<\/strong>/);assert.match(escaped,/src="\/logo.png"/);
});
