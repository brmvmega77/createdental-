import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chiefOrderInTab,qualityApprovalChange} from '../technician.js';

const tabs=['Все','Новые','Приём заказа','В работе','На проверке','Приняты','В доставке','Готово','Принято доктором','Врач не принял 2 дня'];
const membership=(order,when)=>tabs.filter(tab=>chiefOrderInTab(order,tab,when));
const dispatch='2026-12-02T20:55:00Z';

test('от подтверждения через назначение и ОТК до передачи следующему исполнителю',()=>{
  let work={parentOrderId:'group',work:'Реставрации',productionType:'analog',stage:'Ожидает подтверждения'};
  assert.deepEqual(membership(work),['Все','Новые']);
  work={...work,stage:'Подготовка',confirmedAt:dispatch};
  assert.deepEqual(membership(work),['Все','Приём заказа']);
  work.preprodTechnicianKey='Препрод';
  assert.deepEqual(membership(work),['Все','В работе']);
  Object.assign(work,{stage:'Контроль качества',qualityRequest:{kind:'preprod'}});
  assert.deepEqual(membership(work),['Все','В работе','На проверке']);
  Object.assign(work,qualityApprovalChange(work,'preprod',dispatch));
  assert.deepEqual(membership(work),['Все','В работе','Приняты']);
  work.cadOperatorKey='CAD';
  assert.deepEqual(membership(work),['Все','В работе']);
  work.stage='Согласование CAD';
  assert.deepEqual(membership(work),['Все','В работе']);
});

test('принятую услугу ждёт специалист её текущего этапа, либо общая доставка',()=>{
  const base={stage:'Изготовление',manufacturingStatus:'В работе у Каркасиста',cadQualityApprovedAt:dispatch,cadOperatorKey:'CAD',assigneeKey:'CAD'};
  for(const [stage,status,field] of [['Изготовление','В работе у Каркасиста','frameTechnicianKey'],['Изготовление','В работе у Красильщика','painterKey'],['Техник первой категории','','category1TechnicianKey']]){
    const work={...base,stage,manufacturingStatus:status};
    assert.deepEqual(membership(work),['Все','В работе','Приняты']);
    assert.deepEqual(membership({...work,[field]:'Следующий сотрудник'}),['Все','В работе']);
  }
  assert.deepEqual(membership({...base,stage:'Работа принята'}),['Все','В работе','Приняты']);
});

test('переход в готовые в полночь Москвы, повторная отправка и приёмка врачом',()=>{
  const work={stage:'В доставке',parentOrderId:'group',createdAt:'2026-11-01T10:00:00Z',clinicOrder:{groupDeliveryAt:dispatch}};
  assert.deepEqual(membership(work,Date.parse('2026-12-02T20:59:59Z')),['Все','В доставке']);
  assert.deepEqual(membership(work,Date.parse('2026-12-02T21:00:00Z')),['Все','Готово']);
  assert.deepEqual(membership(work,Date.parse(dispatch)+48*3600000),['Все','Готово','Врач не принял 2 дня']);
  assert.deepEqual(membership({...work,stage:'Принято доктором'}),['Все','Принято доктором']);
  assert.deepEqual(membership({...work,stage:'На доработке'}),['Все','В работе']);
  assert.deepEqual(membership({...work,deliveryEventAt:dispatch,clinicOrder:{groupDeliveryAt:'2026-12-08T10:00:00Z'}},Date.parse('2026-12-08T11:00:00Z')),['Все','В доставке']);
});

test('учитывает прежние записи об отправке и исключает дату создания из расчёта доставки',()=>{
  const work={stage:'В доставке',createdAt:'2026-11-01T10:00:00Z'};
  const now=Date.parse('2026-12-03T08:00:00Z');
  assert.deepEqual(membership(work,now),['Все','В доставке']);
  assert.deepEqual(membership({...work,deliveryEventAt:dispatch},now),['Все','Готово']);
  assert.deepEqual(membership({...work,finalQualityApprovedAt:dispatch},now),['Все','Готово']);
  assert.deepEqual(membership({...work,parentOrderId:'group',finalQualityApprovedAt:dispatch},now),['Все','В доставке']);
  assert.deepEqual(membership({stage:'Отменён'}),['Все']);
});
