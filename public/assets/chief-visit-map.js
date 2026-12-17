import {lookupKey} from './visit-house-key.js';
import {clinicBranches,clinicAddress,linkedPoint} from './visit-address.js?v=open-houses-1';
const normalized=value=>value.trim().toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[.,]/g,' ').replace(/\s+/g,' ').trim();

function branchId(link){
  try{
    const url=new URL(link);
    if(!['yandex.ru','www.yandex.ru','yandex.com','www.yandex.com'].includes(url.hostname))return '';
    return url.pathname.match(/^\/maps\/org\/(?:[^/]+\/)?(\d+)\/?$/)?.[1]||'';
  }catch{return '';}
}

export function visitPlaces(leads){
  const groups=new Map();
  for(const lead of leads.flatMap(clinicBranches)){
    const address=(lead.address||'').trim();
    // The Moscow tag belongs to the existing registry. New leads may be in other cities.
    const moscow=lead.tags?.some(tag=>normalized(tag)==='москва');
    const query=clinicAddress(lead),point=linkedPoint(lead.map);
    const org=branchId(lead.map);
    const house=lookupKey(query);
    const key=house?'house:'+house:query?'address:'+normalized(query).replace(/^(?:г )?москва | (?:г )?москва$/g,'')+'|'+(moscow||/москва/i.test(query)?'москва':''):
      point?'pin:'+point.join(','):org?'org:'+org:'unknown:'+normalized(lead.clinic)+'|'+normalized(address);
    if(!groups.has(key))groups.set(key,{query,org,point,address,clinics:new Set(),leads:[]});
    const place=groups.get(key);
    place.point||=point;
    place.clinics.add(lead.clinic);
    if(!place.leads.some(item=>item.id===lead.id))place.leads.push(lead);
  }
  return [...groups.values()].sort((a,b)=>Number(Boolean(b.query))-Number(Boolean(a.query))||a.address.localeCompare(b.address,'ru'));
}

function placeUrls(place){
  const base='https://www.openstreetmap.org/';
  const text=place.query||[...place.clinics].join(', ');
  return {
    search:base+'search?'+new URLSearchParams({query:text}),
    route:base+'directions?'+new URLSearchParams({to:place.point?place.point.join(','):text})
  };
}

export function mountVisitMap(host,leads,{safe,request,leadPath}){
  const places=visitPlaces(leads);
  if(!places.length){host.textContent='По заданным условиям лидов нет.';return;}
  const cards=places.map((place,i)=>{
    const urls=placeUrls(place);
    return `<article data-place="${i}"><button type="button" class="visit-place-select" data-show-place="${i}">${safe([...place.clinics].join(' · '))}</button>
      <span>${safe(place.address||'Адрес не указан')}</span>
      <div>${place.leads.map(lead=>`<a href="${safe(leadPath(lead.id))}" data-lead-open="${safe(lead.id)}">${safe(lead.name)}</a>`).join(' · ')}</div>
      <small data-place-status>${place.point||place.query?'':'Уточнить адрес'}</small>
      <a data-visit-route href="${safe(place.query||place.point?urls.route:urls.search)}" target="_blank" rel="noopener noreferrer">${place.query||place.point?'Маршрут':'Найти клинику'} ↗</a></article>`;
  }).join('');
  host.innerHTML=`<section class="visit-map"><p role="status" data-map-status>Загружаем карту…</p>
    <details class="visit-map-setup" hidden><summary>Подключить DaData</summary>
      <form><label>API-ключ DaData <input name="key" type="password" maxlength="128" required autocomplete="off"></label>
      <label>Секретный ключ <input name="secret" type="password" maxlength="128" required autocomplete="off"></label>
      <button type="submit" class="btn outline">Подключить</button> <a href="https://dadata.ru/profile/#info" target="_blank" rel="noopener noreferrer">Где взять ключи ↗</a>
      <span role="status"></span></form></details>
    <div class="visit-map-layout"><div class="visit-map-canvas"></div><div class="visit-map-places" aria-label="Клиники и врачи">${cards}</div></div></section>`;
  const frame=document.createElement('iframe'),status=host.querySelector('[data-map-status]'),setup=host.querySelector('.visit-map-setup');
  frame.title='Клиники на OpenStreetMap';
  frame.referrerPolicy='origin';
  const channel=new MessageChannel(),port=channel.port1;
  let active=-1,found=0;
  const card=i=>host.querySelector(`[data-place="${i}"]`);
  function select(index,scroll=false){
    if(!places[index])return;
    if(active>=0)card(active).removeAttribute('data-selected');
    active=index;
    card(index).setAttribute('data-selected','');
    if(scroll)card(index).scrollIntoView({block:'nearest'});
  }
  host.querySelector('.visit-map-places').onclick=event=>{
    const button=event.target.closest('[data-show-place]');
    if(!button)return;
    const index=Number(button.dataset.showPlace);
    select(index);
    if(places[index].point)port.postMessage({focus:index});
  };
  port.onmessage=({data})=>{
    if(!frame.isConnected){port.close();return;}
    if(Number.isInteger(data.selected))select(data.selected,true);
  };
  frame.onload=()=>frame.contentWindow?.postMessage({visitMap:true},location.origin,[channel.port2]);
  frame.src='/lead-visit-map-frame?v=open-houses-1';host.querySelector('.visit-map-canvas').append(frame);

  function pin(index,point,approximate=false){
    card(index).querySelector('[data-place-status]').textContent=approximate?'Ориентир · уточните вход или корпус':'';
    places[index].point=point;found++;
    card(index).querySelector('[data-visit-route]').href=placeUrls(places[index]).route;
    port.postMessage({index,point,approximate,label:[...places[index].clinics].join(' · ')});
  }
  for(const [i,p] of places.entries())if(p.point)pin(i,p.point);
  port.postMessage({fit:true});
  async function load(processNew=false){
    let next=0,failure='';

    const summary=()=>`Адресов на карте: ${found} из ${places.length}.`;
    try{
      const {points,branches={},approximate={}}=await request('/map-cache');
      if(!frame.isConnected)return;
      const waiting=[];
      for(const [i,place] of places.entries()){
        if(place.point||!place.query)continue;
        const saved=Object.hasOwn(branches,place.query)?branches[place.query]:place.leads.map(lead=>points[lead.id]).find(p=>p!==undefined);
        if(saved)pin(i,saved,Boolean(approximate[place.query]));
        else if(saved===null)card(i).querySelector('[data-place-status]').textContent='Уточнить адрес';
        else waiting.push(i);
      }
      port.postMessage({fit:true});
      if(!waiting.length){setup.hidden=true;status.textContent=summary();return;}
      for(const i of waiting)card(i).querySelector('[data-place-status]').textContent='Уточнить адрес';
      status.textContent=summary();
      const settings=await request('/map-settings');
      if(!frame.isConnected)return;
      setup.hidden=settings.managed;
      setup.querySelector('summary').textContent=settings.configured?'Настройки DaData':'Дополнительно: поиск через DaData';
      if(!settings.configured&&waiting.length){status.textContent=summary()+' У оставшихся филиалов уточните адрес или добавьте ссылку с меткой.';return;}
      if(waiting.length&&!processNew){
        status.textContent=summary()+' Поиск новых адресов оплачивается по тарифу DaData. ';
        const start=document.createElement('button');start.type='button';start.className='btn outline';
        start.textContent='Найти адреса ('+waiting.length+')';start.onclick=()=>{start.disabled=true;void load(true);};
        status.append(start);return;
      }
      async function locate(){
        while(frame.isConnected&&!failure&&next<waiting.length){
          const index=waiting[next++],place=places[index];
          try{
            const {point}=await request('/map-point?id='+encodeURIComponent(place.leads[0].id)+'&branch='+encodeURIComponent(place.query),'POST',{});
            if(!frame.isConnected)return;
            if(point)pin(index,point);
            else card(index).querySelector('[data-place-status]').textContent='Уточнить адрес';
            status.textContent=summary()+' Ищем адреса…';
          }catch(error){failure=error.message;}
        }
      }
      await Promise.all([locate(),locate()]);
    }catch(error){failure=error.message;}
    if(!frame.isConnected)return;
    status.textContent=summary()+(failure?' '+failure:'');
    port.postMessage({fit:true});
    if(failure){
      const retry=document.createElement('button');retry.type='button';retry.className='btn outline';retry.textContent='Повторить';
      retry.onclick=()=>{retry.remove();void load();};status.append(' ',retry);
    }
  }
  setup.querySelector('form').onsubmit=async event=>{
    event.preventDefault();event.stopPropagation();
    const form=event.currentTarget,button=form.querySelector('[type=submit]'),note=form.querySelector('[role=status]');
    if(button.disabled)return;
    button.disabled=true;note.textContent='Проверяем ключ…';
    try{
      await request('/map-settings','POST',{key:form.elements.key.value,secret:form.elements.secret.value});
      if(!frame.isConnected)return;
      form.reset();note.textContent='Подключено';setup.open=false;
      mountVisitMap(host,leads,{safe,request,leadPath});
    }catch(error){note.textContent=error.message;}
    finally{button.disabled=false;}
  };
  void load();
}
