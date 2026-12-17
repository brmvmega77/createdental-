import test from 'node:test';
import assert from 'node:assert/strict';
import {groupEarnings} from '../public/assets/chief-finance.js';

test('Chief salary totals preserve identities, kopecks and the original journal order',()=>{
  const items=[
    {employeeId:'1',employeeName:'Иван',amount:100.05,earningKind:'auto'},
    {employeeId:'2',employeeName:'Иван',amount:99,earningKind:'auto'},
    {employeeId:'1',employeeName:'Старое имя',amount:0.15,earningKind:'bonus'},
    {employeeId:'3',employeeName:'Архив',amount:120.30,earningKind:'bonus'}
  ];
  const groups=groupEarnings(items,[{id:'1',name:'Иван'},{id:'2',name:'Иван'}]);
  assert.deepEqual(groups.map(row=>[row.name,row.auto,row.bonus,row.total]),[
    ['Архив',0,12030,12030],['Иван',10005,15,10020],['Иван',9900,0,9900]
  ]);
  assert.deepEqual(groups[1].entries,[items[0],items[2]]);
  assert.deepEqual(groupEarnings([],[]),[]);
});
