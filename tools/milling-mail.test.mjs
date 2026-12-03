import test from 'node:test';
import assert from 'node:assert/strict';
import {millingMailPreview,confirmedMillingMail} from '../milling-mail.js';
const snapshot=(material,teeth,shade='A2')=>({orders:[{id:'ORDER',material,teeth,shade}],orderOverrides:{}});
test('milling subjects follow tooth counts, execution material and shade; wax never has a shade',()=>{
 for(const [data,expected] of [
  [snapshot('Реставрация из дисиликата лития / ZrO2 (стандарт)',[45,16,12]),'3 ед. ЦИРКОН A2'],
  [snapshot('Временная реставрация PMMA',[11,12,13,14],'А3'),'4 ед. PMMA A3'],
  [snapshot('Wax up',[24],'A2'),'1 ед. Воск'],
  [snapshot('Воск','24 36','A3'),'2 ед. Воск'],
  [snapshot('ZrO2',[24,36,24],'Не требуется'),'2 ед. ЦИРКОН']
 ])assert.equal(millingMailPreview(data,'ORDER').subject,expected);
});
test('shared milling counts unique teeth per material and shade, excludes non-milling services and uses overrides',()=>{
 const state={orders:[{id:'P',teeth:[11,12,13,14],shade:'A2'},{id:'W1',parentOrderId:'P',material:'ZrO2',teeth:[11,12]},{id:'W2',parentOrderId:'P',material:'ZrO2',teeth:[12,13]},{id:'W3',parentOrderId:'P',material:'PMMA',variants:[{workOption:'PMMA',selectedTeeth:[24,36]}]},{id:'W4',parentOrderId:'P',material:'Wax up',teeth:[14]},{id:'ADDON',parentOrderId:'P',material:'Ti',teeth:[11,12]}],orderOverrides:{W3:{shade:'А3'}}};
 assert.equal(millingMailPreview(state,'W1',o=>o.id!=='ADDON').subject,'3 ед. ЦИРКОН A2; 2 ед. PMMA A3; 1 ед. Воск');
 state.orders[0].variants=[{workOption:'Не фрезеруется',selectedTeeth:[18]}];
 assert.equal(millingMailPreview(state,'W1',o=>o.id!=='ADDON').subject,'3 ед. ЦИРКОН A2; 2 ед. PMMA A3; 1 ед. Воск');
 assert.equal(millingMailPreview(state,'W1',o=>o.id!=='ADDON').paintSubject,'3 ед. ЦИРКОН внутри красить A2; 2 ед. PMMA внутри красить A3; 1 ед. Воск');
});
test('inside painting uses the shade from the order and is unavailable for wax or a missing shade',()=>{
 const state=snapshot('ZrO2',[45,16,12],'А2'),preview=millingMailPreview(state,'ORDER');
 assert.equal(preview.paintSubject,'3 ед. ЦИРКОН внутри красить A2');assert.equal(preview.canPaint,true);
 assert.deepEqual(confirmedMillingMail(state,'ORDER',{...preview,subject:preview.paintSubject}),{subject:preview.paintSubject});
 for(const data of [snapshot('Воск',[24],'A2'),snapshot('ZrO2',[24],'Не требуется')]){const value=millingMailPreview(data,'ORDER');assert.equal(value.canPaint,false);assert.equal(value.paintSubject,value.subject);assert(!value.paintSubject.includes('внутри красить'));}
});
test('confirmation preserves the edited subject and detects changed source data without reacting to unrelated metadata',()=>{
 const state=snapshot('PMMA',[45,16,12]),preview=millingMailPreview(state,'ORDER');
 assert.deepEqual(confirmedMillingMail(state,'ORDER',{...preview,subject:'  3 ед. PMMA A3  '}),{subject:'3 ед. PMMA A3'});
 state.orderOverrides.ORDER={_revision:8,milling:{status:'sent'}};assert.equal(millingMailPreview(state,'ORDER').previewToken,preview.previewToken);
 for(const change of [{shade:'A3'},{material:'Wax up'},{teeth:[24,36]}]){
  const changed=structuredClone(state);Object.assign(changed.orderOverrides.ORDER,change);
  assert.throws(()=>confirmedMillingMail(changed,'ORDER',preview),e=>e.status===409&&e.code==='milling_preview_changed');
 }
});
test('missing tooth selections and invalid or unconfirmed mail subjects never pass validation',()=>{
 assert.throws(()=>millingMailPreview(snapshot('PMMA',[]),'ORDER'),/номера зубов/);
 const state=snapshot('PMMA',[11]),preview=millingMailPreview(state,'ORDER');
 for(const subject of ['', '  ', 'x'.repeat(501), 'Тема\r\nBcc: other@example.invalid', 'Тема\0'])assert.throws(()=>confirmedMillingMail(state,'ORDER',{...preview,subject}),e=>e.status===400);
 assert.throws(()=>confirmedMillingMail(state,'ORDER',{subject:'Тема'}),e=>e.status===400);
});

test('selected restoration materials stay distinct in the milling subject',()=>{
 const workOption='Реставрация из дисиликата лития / ZrO2 (стандарт)';
 const state=snapshot(workOption,[11,12]);
 state.orders[0].variants=[
  {workOption,restorationMaterial:'Дисиликат лития',selectedTeeth:[11]},
  {workOption,restorationMaterial:'Диоксид циркония (ZrO2)',selectedTeeth:[12]}
 ];
 assert.equal(millingMailPreview(state,'ORDER').subject,'1 ед. ДИСИЛИКАТ ЛИТИЯ A2; 1 ед. ЦИРКОН A2');
 state.orders[0].variants=[{workOption,selectedTeeth:[11,12],restorationMaterialsByTooth:{11:'Дисиликат лития',12:'Диоксид циркония (ZrO2)'}}];
 assert.equal(millingMailPreview(state,'ORDER').subject,'1 ед. ДИСИЛИКАТ ЛИТИЯ A2; 1 ед. ЦИРКОН A2');
});
