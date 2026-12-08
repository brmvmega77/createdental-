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
  for(const lead of leads){
    const address=(lead.address||'').trim();
    // The Moscow tag belongs to the existing registry. New leads may be in other cities.
    const moscow=lead.tags?.some(tag=>normalized(tag)==='москва');
    const exactAddress=address&&!/уточн|не указан|неизвест|несколько филиалов/i.test(address)&&/\d/.test(address);
    const query=exactAddress?(moscow&&!/москв/i.test(address)?'Москва, '+address:address):'';
    const org=branchId(lead.map);
    const key=query?'address:'+normalized(query).replace(/^(?:г )?москва | (?:г )?москва$/g,'')+'|'+(moscow||/москва/i.test(query)?'москва':''):
      org?'org:'+org:'unknown:'+normalized(lead.clinic)+'|'+normalized(address);
    if(!groups.has(key))groups.set(key,{query,org,address,clinics:new Set(),leads:[]});
    const place=groups.get(key);
    place.org||=org;
    place.clinics.add(lead.clinic);
    place.leads.push(lead);
  }
  return [...groups.values()].sort((a,b)=>Number(Boolean(b.query))-Number(Boolean(a.query))||a.address.localeCompare(b.address,'ru'));
}

function placeUrls(place){
  const text=place.query||[...place.clinics].join(', ');
  const search=new URLSearchParams({text,mode:'search'});
  return {
    maps:place.org?'https://yandex.ru/maps/org/'+place.org+'/':'https://yandex.ru/maps/?'+search,
    widget:'https://yandex.ru/map-widget/v1/?'+(place.org?new URLSearchParams({mode:'search',oid:place.org,ol:'bizm'}):search),
    route:'https://yandex.ru/maps/?'+new URLSearchParams({rtext:'~'+place.query,rtt:'auto'})
  };
}

export function mountVisitMap(host,leads,{safe,key,leadPath,cache}){
  const places=visitPlaces(leads);
  if(!places.length){host.textContent='По заданным условиям лидов нет.';return;}
  const rows=places.map((place,i)=>{
    const urls=placeUrls(place);
    return `<article data-place="${i}"><button type="button" class="visit-place-select" data-show-place="${i}">${safe([...place.clinics].join(' · '))}</button>
      <span>${safe(place.address||'Адрес не указан')}</span>
      <div>${place.leads.map(lead=>`<a href="${safe(leadPath(lead.id))}" data-lead-open="${safe(lead.id)}">${safe(lead.name)}</a>`).join(' · ')}</div>
      <small data-place-status>${place.query?'':'Уточнить адрес'}</small>
      <a href="${safe(place.query?urls.route:urls.maps)}" target="_blank" rel="noopener noreferrer">${place.query?'Маршрут':'Найти клинику'} ↗</a></article>`;
  }).join('');
  host.innerHTML=`<section class="visit-map"><p role="status" data-map-status></p><div class="visit-map-layout"><div class="visit-map-canvas"></div><div class="visit-map-places" aria-label="Клиники и врачи">${rows}</div></div></section>`;
  const canvas=host.querySelector('.visit-map-canvas'),status=host.querySelector('[data-map-status]');
  const frame=document.createElement('iframe');
  frame.title='Клиники на Яндекс Картах';
  frame.referrerPolicy='origin';
  let port=null,allMode=Boolean(key),active=-1;
  function select(index,scroll=false){
    if(!places[index])return;
    if(active>=0)host.querySelector(`[data-place="${active}"]`).removeAttribute('data-selected');
    active=index;
    const card=host.querySelector(`[data-place="${index}"]`);
    card.setAttribute('data-selected','');
    if(scroll)card.scrollIntoView({block:'nearest'});
  }
  function showSingle(index){
    const place=places[index];
    if(!place)return;
    const urls=placeUrls(place);
    canvas.replaceChildren();
    if(place.query||place.org){
      const widget=document.createElement('iframe');
      widget.title='Яндекс Карты · '+[...place.clinics].join(', ');
      widget.referrerPolicy='origin';widget.src=urls.widget;canvas.append(widget);
    }else{
      const info=document.createElement('p');
      info.textContent='Уточните адрес филиала в карточке лида.';canvas.append(info);
    }
    select(index);
  }
  host.querySelector('.visit-map-places').onclick=event=>{
    const button=event.target.closest('[data-show-place]');
    if(!button)return;
    const index=Number(button.dataset.showPlace);
    if(allMode){
      select(index);
      port?.postMessage({focus:index});
    }else showSingle(index);
  };
  function individual(message){
    allMode=false;
    port?.close();
    status.textContent=message;
    const first=places.findIndex(p=>p.query||p.org);
    showSingle(first<0?0:first);
  }
  if(!key){individual('Для общей карты нужен ключ Яндекс Карт. Пока можно выбрать клинику из списка и открыть её на карте.');return;}
  status.textContent='Находим адреса клиник…';
  frame.setAttribute('sandbox','allow-scripts');
  frame.onload=()=>{
    if(!frame.isConnected)return;
    const channel=new MessageChannel();
    port=channel.port1;
    port.onmessage=({data})=>{
      if(!frame.isConnected){port.close();return;}
      if(data.error){individual('Общая карта недоступна. Можно посмотреть клиники по отдельности.');return;}
      if(Number.isInteger(data.located)&&places[data.located]?.query&&Array.isArray(data.point)&&data.point.length===2&&data.point.every(Number.isFinite)){
        cache.set(places[data.located].query,data.point);return;
      }
      if(Number.isInteger(data.selected)){select(data.selected,true);return;}
      if(Number.isInteger(data.missing)){
        const note=host.querySelector(`[data-place="${data.missing}"] small`);
        if(note)note.textContent='Уточнить адрес';
      }
      if(Number.isInteger(data.found))status.textContent=`Адресов на карте: ${data.found} из ${places.length}${data.done?'':' · Находим адреса…'}`;
    };
    frame.contentWindow.postMessage({key,addresses:places.map(p=>p.query),known:places.map(p=>cache.get(p.query)||null)},'*',[channel.port2]);
  };
  frame.src='/lead-visit-map-frame';canvas.append(frame);
}
