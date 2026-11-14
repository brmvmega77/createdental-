import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {preparePromoDraft,setPromoClinic,promoClinicPickerMarkup} from '../promo-clinic-ui.js';
import {applyPromoAssignments} from '../promo-codes.js';
const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
const clinics=[{id:'a',name:'Клиника Альфа',email:'alpha@example.test',promoCode:'FRIENDS'},{id:'b',name:'Клиника Бета',promoCode:''},{id:'deleted',name:'Удалена',promoCode:'FRIENDS',deleted:true}];
const rules=[{code:'FRIENDS',prices:{'Реставрации|||Стандарт':9000}},{code:'NEW',prices:{}}];
test('promo editor restores existing assignments, supports selecting and clearing a clinic, and keeps one code per clinic',()=>{
  const draft=preparePromoDraft(rules,clinics);
  assert.deepEqual(draft[0].clinicIds,['a']);assert.deepEqual(draft[1].clinicIds,[]);
  setPromoClinic(draft,1,'a',true);setPromoClinic(draft,1,'b',true);
  assert.deepEqual(draft[0].clinicIds,[]);assert.deepEqual(draft[1].clinicIds,['a','b']);
  const updated=applyPromoAssignments(clinics,rules,draft);
  assert.equal(updated[0].promoCode,'NEW');assert.equal(updated[1].promoCode,'NEW');
  setPromoClinic(draft,1,'a',false);
  assert.equal(applyPromoAssignments(updated,draft,draft)[0].promoCode,'');
  assert.equal(clinics[0].promoCode,'FRIENDS');assert(!Object.hasOwn(rules[0],'clinicIds'));
});
test('clinic picker shows saved selection, clinic names and search controls without deleted clinics or unsafe HTML',()=>{
  const draft=preparePromoDraft(rules,clinics),html=promoClinicPickerMarkup(draft[0],0,[...clinics,{id:'<id>',name:'<script>'}],draft);
  assert.match(html,/data-promo-clinic-search/);assert.match(html,/value="a" checked/);assert.match(html,/Клиника Бета/);assert.match(html,/Выбрано: 1/);
  assert(!html.includes('Удалена'));assert(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);
  assert.match(promoClinicPickerMarkup(draft[0],0,[],draft),/Клиник пока нет/);
});
test('actual save handler submits clinic selections and preserves disabled special prices through assignment and rename',async()=>{
  const start=source.indexOf("    if(pricingAction&&pricingAction.dataset.techPricingAction==='save-promos'){"),end=source.indexOf("    if(pricingAction&&pricingAction.dataset.techPricingAction==='add-category'){",start);
  assert(start>0&&end>start);
  const draft=preparePromoDraft(rules,clinics);setPromoClinic(draft,1,'a',true);draft[1].code='RENAMED';
  const state={promoCodesDraft:draft,promoCodesSaving:false};let payload,saved,notice;
  const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
  const run=AsyncFunction('pricingAction','state','savePortal','onPromoCodesUpdate','render','toast',source.slice(start,end));
  await run({dataset:{techPricingAction:'save-promos'}},state,async(collection,value)=>{assert.equal(collection,'promoCodes');payload=value},value=>saved=value,()=>{},value=>notice=value);
  assert.equal(saved,payload);assert.deepEqual(payload[0].clinicIds,[]);assert.deepEqual(payload[1].clinicIds,['a']);
  assert.deepEqual(payload[0].prices,rules[0].prices);assert.equal(applyPromoAssignments(clinics,rules,payload)[0].promoCode,'RENAMED');
  assert.equal(state.promoCodesDraft,null);assert.equal(state.promoCodesSaving,false);assert.match(notice,/сохранены/);
  assert.match(source,/setPromoClinic\(state\.promoCodesDraft,Number\(event\.target\.dataset\.promoIndex\),event\.target\.value,event\.target\.checked\)/);
});
