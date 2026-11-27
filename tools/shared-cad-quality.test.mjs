import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {displayOrderId} from '../order-list-utils.js';
const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
const start=source.indexOf('  function qualityPage(){'),end=source.indexOf('  function profilePage(){',start);
const approveStart=source.indexOf('  function qualityApproveButton('),approveEnd=source.indexOf('  function parentMillingBlockReason(',approveStart);
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const parent='CD-PARENT';
const cad={id:parent+'_W1',parentOrderId:parent,clinic:'Клиника',patient:'Тестовый пациент',date:'30.11.2026',stage:'Контроль качества',qualityRequest:{kind:'cad',next:'CAD на согласование у врача'},work:'Планирование',workTypes:['Планирование']};
const restoration={...cad,id:parent+'_W2',stage:'Моделирование',qualityRequest:null,work:'Реставрации',workTypes:['Реставрации']};
const cam={...cad,id:parent+'_W3',qualityRequest:{kind:'cam'},work:'Протетика',workTypes:['Протетика']};
function render(overrides={},orders=[cad,restoration,cam]){
 const state={page:'quality',qualityFilter:'all',qualitySearch:'',qualitySearchFilters:{},...overrides};
 return Function('state','allOrders','qualitySubmitter','orderMonthKey','orderDoctorMatches','matchesParticipantAndWork','orderFilterPanel','safe','displayOrderId','orderWorkLabel',source.slice(approveStart,approveEnd)+source.slice(start,end)+';return qualityPage();')(state,()=>orders,()=>({id:'cad',name:'CAD оператор'}),()=> '2026-11',()=>true,()=>true,()=>'',safe,displayOrderId,order=>order.work);
}
test('shared CAD QC identifies the parent order and opens it while actions still address the exact submitted CAD',()=>{
 const html=render(),cards=html.split('<article class="tech-panel tech-quality-item">').slice(1);
 assert.equal(cards.length,2);assert.match(cards[0],/<h2>PARENT · CAD всего заказа<\/h2>/);
 assert.match(cards[0],/data-tech-order="CD-PARENT">Подробнее/);assert.match(cards[0],/data-tech-action="approve" data-quality-kind="cad" data-id="CD-PARENT_W1"/);assert.match(cards[0],/data-tech-action="rework" data-id="CD-PARENT_W1"/);
 assert.match(cards[1],/<h2>PARENT_3 · Протетика<\/h2>/);assert.match(cards[1],/data-tech-order="CD-PARENT_W3"/);
 assert.equal(cad.qualityParentId,undefined,'UI projection must not mutate the stored work');
});
test('shared CAD can be found under any service in the parent without merging independent QC stages',()=>{
 const html=render({qualityFilter:'cad',qualitySearchFilters:{orderWorkFilter:'Реставрации'}});
 assert.match(html,/CAD всего заказа/);assert(!html.includes('В этой категории нет работ'));
 const separate=render({},[{...cad,id:'SINGLE',parentOrderId:undefined}]);assert.match(separate,/<h2>SINGLE · Планирование<\/h2>/);assert(!separate.includes('CAD всего заказа'));
});
test('returning the shared CAD displays the parent order in the reason dialog',()=>{
 const start=source.indexOf('  function qualityReworkDialog(){'),end=source.indexOf('  function arrangeProductionTimeline(){',start);
 const html=Function('state','orderById','safe','displayOrderId','qualityDraft','icon',source.slice(start,end)+';return qualityReworkDialog();')({qualityReworkOrderId:cad.id},()=>cad,safe,displayOrderId,{reason:'',files:[],category:''},()=>'<svg></svg>');
 assert.match(html,/<h2 id="pulse-rework-title">Возврат на доработку<\/h2>/);assert.match(html,/<p id="qc-order-label">CAD заказа PARENT<\/p>/);assert(!html.includes('PARENT_W1'));
});

test('a shared CAD reference does not prevent resubmitting its source, while a separate physical CAD remains blocked',()=>{
 const server=fs.readFileSync(new URL('../server.js',import.meta.url),'utf8'),start=server.indexOf('function cadProductionSiblings('),end=server.indexOf('function isPreprodEmployee(',start);
 const source={id:'GROUP_W1',parentOrderId:'GROUP'},sibling={id:'GROUP_W2',parentOrderId:'GROUP'},unrelated={id:'OTHER_W1',parentOrderId:'OTHER'};
 const snapshot={orders:[source,sibling,unrelated],orderOverrides:{GROUP_W2:{cadReview:{fileId:'same-file',sharedFrom:source.id}},OTHER_W1:{cadReview:{fileId:'unrelated'}}}};
 const context={supportsCadReview:()=>true,orderFiles:{},portalSnapshot:()=>snapshot};vm.createContext(context);vm.runInContext(server.slice(start,end),context);
 assert.equal(context.hasSiblingCad(source,snapshot),false);
 context.orderFiles[sibling.id]=[{purpose:'cad-review'}];assert.equal(context.hasSiblingCad(source,snapshot),true);
 context.orderFiles={};delete snapshot.orderOverrides[sibling.id].cadReview.sharedFrom;assert.equal(context.hasSiblingCad(source,snapshot),true);
});
