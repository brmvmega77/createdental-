import test from 'node:test';
import assert from 'node:assert/strict';
import {localHouse} from '../geo/visit-index.js';
import {savedVisitPoints} from '../chief-lead-geocoding.js';
import {visitPlaces} from '../public/assets/chief-visit-map.js';

test('free map splits branches and groups doctors sharing a building',async()=>{
  const leads=[
    {id:'one',name:'А',clinic:'А',tags:['Москва'],address:'Тверской бул., 17, стр. 1 / Фестивальная ул., 4'},
    {id:'two',name:'Б',clinic:'Б',tags:['Москва'],address:'улица Фестивальная, 4, Москва'},
    {id:'three',name:'В',clinic:'В',tags:['Москва'],address:'Филиал уточняется'}
  ];
  const places=visitPlaces(leads);
  assert.equal(places.length,3);
  assert.equal(places.find(p=>p.leads.length===2).clinics.size,2);
  const {points,branches}=await savedVisitPoints(leads);
  for(const place of places.filter(p=>p.query))assert.equal(branches[place.query].length,2);
  assert.ok(points.two);
  assert.equal(points.one,undefined);
  assert.equal(points.three,undefined);
});
test('scopes addresses by city, distinguishes settlement and labels approximate locations',async()=>{
  assert.equal(await localHouse('Казань, Фестивальная улица, 4'),null);
  assert.equal(await localHouse('Москва, Советская улица, 1Б'),null);
  const settlement=await localHouse('Москва, Советская ул., 1Б, дачный посёлок Кокошкино');
  assert.equal(settlement.approximate,false);
  assert.ok(Math.abs(settlement.point[1]-37.173)<.003);
  const result=await savedVisitPoints([{id:'one',address:'Москва, Ломоносовский проспект, 29'}]);
  assert.equal(result.approximate['Москва, Ломоносовский проспект, 29'],true);
});
