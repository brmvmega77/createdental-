import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as catalog from '../work-catalog.js';
import * as production from '../production-routes.js';

const source=fs.readFileSync(new URL('../technician.js',import.meta.url),'utf8');
const renderSource=source.slice(source.indexOf('  function orderEditModal(creating=false){'),source.indexOf('  function orderDeleteModal(){'));
const submitStart=source.lastIndexOf("  document.addEventListener('submit',async event=>{",source.indexOf("    if(!isActive()||event.target.id!=='tech-order-edit-form')return;"));
const submitSource=source.slice(submitStart,source.indexOf("  document.addEventListener('submit',async event=>{",submitStart+10));
const restoration=()=>({work:'Реставрации',workOption:'Композитная коронка CAD/CAM',selectedTeeth:[26],bridgeRanges:[],toothMode:'Одиночка'});
const cap=()=>({work:'Каппы',workOption:'Каппа ретенционная',selectedTeeth:[13],bridgeRanges:[],toothMode:'Одиночка'});

function formHarness({creating=true,variants=[cap()],shade=''}={}){
  const fields={patient:'Тестовый пациент',clinicId:'clinic',doctorId:'doctor',productionType:'digital',birth:'',orderDay:'2026-12-13',due:'2026-12-30',date:'30.12.2026',shade,comment:''};
  const draft={id:'TEST',fields,variants},events=[],writes=[];
  let submit;
  const context={...catalog,
    state:{page:creating?'new-order':'detail',editOrderId:creating?null:'TEST',editOrderVariants:variants},
    newOrderForm:()=>draft,editorVariants:()=>variants,orderById:()=>({id:'TEST',...fields,variants}),editOrderFields:fields,editOrderSaving:false,
    safe:String,icon:()=>'',dateField:()=>'',clinicOrderFields:()=>'',editUsesQuantity:()=>false,variantUsesJawSplit:()=>false,
    editToothModes:['Одиночка'],editVariantPrice:()=>1000,editUnitPrice:()=>1000,editToothPicker:()=>'',
    isActive:()=>true,toast:message=>events.push(message),editVariantFromCard:card=>structuredClone(card.variant),
    sortedEditTeeth:teeth=>[...new Set(teeth)].sort((a,b)=>a-b),editUnits:variant=>variant.selectedTeeth.length,
    createChiefOrder:async payload=>{writes.push(payload);return {saved:[payload]}},orders:[],setPage:page=>events.push(page),
    saveOrderRecord:async (id,payload,done)=>{writes.push(payload);done();return true},render:()=>events.push('render'),
    FormData:function(form){return Object.entries(form.values)},
    document:{addEventListener:(type,handler)=>{if(type==='submit')submit=handler}}
  };
  vm.createContext(context);vm.runInContext(renderSource+submitSource,context);
  return {context,fields,variants,events,writes,
    render:()=>context.orderEditModal(creating),
    submit:async()=>{
      const elements=Object.fromEntries(Object.entries(fields).map(([name,value])=>[name,{value}]));
      elements.namedItem=name=>elements[name];
      await submit({preventDefault(){},target:{id:'tech-order-edit-form',elements,values:fields,
        querySelectorAll:()=>variants.map(variant=>({variant})),querySelector:()=>({disabled:false})}});
    }
  };
}
function shadeControl(html){
  const match=html.match(/<select name="shade"([^>]*)>([\s\S]*?)<\/select>/);
  assert.ok(match,'chief order form keeps the shade control');
  return {required:/\brequired\b/.test(match[1]),options:match[2],selected:[...match[2].matchAll(/<option value="([^"]*)" selected>/g)].map(item=>item[1])};
}

test('chief creation and editing automatically use Not required without restorations',async()=>{
  for(const creating of [true,false])for(const shade of ['', 'A2', 'Не требуется']){
    const h=formHarness({creating,shade}),control=shadeControl(h.render());
    assert.equal(control.required,false);assert.deepEqual(control.selected,['Не требуется']);
    assert.equal((control.options.match(/<option /g)||[]).length,1);
    assert.equal(h.fields.shade,'Не требуется');
    await h.submit();assert.equal(h.writes.length,1);assert.equal(h.writes[0].shade,'Не требуется');
  }
});

test('adding and removing the last restoration changes shade requirements in both chief forms',()=>{
  for(const creating of [true,false]){
    const h=formHarness({creating,shade:'A2'});
    assert.equal(shadeControl(h.render()).required,false);
    h.variants.push(restoration());
    let control=shadeControl(h.render());
    assert.equal(control.required,true);assert.deepEqual(control.selected,['']);assert.doesNotMatch(control.options,/Не требуется/);
    h.fields.shade='A3';control=shadeControl(h.render());assert.deepEqual(control.selected,['A3']);
    h.variants.push(cap());assert.deepEqual(shadeControl(h.render()).selected,['A3']);
    h.variants.splice(1,1);control=shadeControl(h.render());assert.equal(control.required,false);assert.deepEqual(control.selected,['Не требуется']);
  }
});

test('chief submit rejects a missing or Not required shade in mixed orders and accepts an actual shade',async()=>{
  for(const creating of [true,false])for(const shade of ['', 'Не требуется', 'A3']){
    const h=formHarness({creating,variants:[cap(),restoration()],shade});
    await h.submit();
    if(shade==='A3'){
      assert.equal(h.writes.length,1);assert.equal(h.writes[0].shade,'A3');
    }else{
      assert.equal(h.writes.length,0);assert.match(h.events[0],/Выберите цвет/);
    }
  }
});

test('group assignment renders preproduction before CAD and keeps route eligibility',()=>{
  const start=source.indexOf('  const parentAssignmentDefinitions=['),end=source.indexOf('  function chiefOrderEventLabel(',start);
  const bindings={...production,safe:String,team:[],activeTeam:()=>[],displayOrderId:order=>order.id,
    isCadOperatorEmployee:employee=>employee.specialty==='CAD оператор',isPreprodEmployee:employee=>employee.specialty==='Препрод техник',
    isFrameEmployee:employee=>employee.specialty==='CAM оператор',isCategory1Employee:employee=>employee.specialty==='Техник первой категории',isPainterEmployee:employee=>employee.specialty==='Эстетист'};
  const render=Function(...Object.keys(bindings),source.slice(start,end)+';return parentAssignmentMarkup;')(...Object.values(bindings));
  const work={id:'W',work:'Реставрации',material:restoration().workOption,productionType:'analog',stage:'Подготовка'};
  const html=render({id:'P'},[work]);
  const roles=[...html.matchAll(/data-tech-parent-role="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(roles,['preprod','cad','frame','painter']);
  assert.match(html,/data-tech-parent-role="preprod" >/);
  assert.match(html,/data-tech-parent-role="cad" disabled/);
  const digital=render({id:'P'},[{...work,productionType:'digital'}]);
  assert.doesNotMatch(digital,/data-tech-parent-role="preprod"/);
});
