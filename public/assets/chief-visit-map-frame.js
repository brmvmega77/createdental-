// The frame renders local markers. Only map tile coordinates are sent to OpenStreetMap.
window.addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==location.origin||!event.data?.visitMap||!event.ports[0])return;
  const port=event.ports[0],map=L.map('map').setView([55.75,37.62],10);
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="/assets/visit-map-sources.html" target="_blank" rel="noopener">Адреса</a>'
  }).addTo(map);
  const warning=document.querySelector('[data-tile-warning]');
  tiles.on('tileerror',()=>{warning.hidden=false;});
  tiles.on('tileload',()=>{warning.hidden=true;});
  const markers=new Map(),pins=new Map();
  let interacted=false;
  map.on('dragstart',()=>{interacted=true;});
  document.getElementById('map').addEventListener('wheel',()=>{interacted=true;},{passive:true});
  document.querySelector('.leaflet-control-zoom')?.addEventListener('click',()=>{interacted=true;});
  port.onmessage=({data})=>{
    if(data.fit){
      if(!interacted&&pins.size)map.fitBounds([...pins.values()].map(m=>m.getLatLng()),{padding:[24,24],maxZoom:16,animate:false});
      return;
    }
    if(Number.isInteger(data.focus)){
      const marker=pins.get(data.focus);
      if(marker){interacted=true;map.setView(marker.getLatLng(),16);marker.openTooltip();}
      return;
    }
    if(!Number.isInteger(data.index)||!Array.isArray(data.point)||data.point.length!==2||!data.point.every(Number.isFinite))return;
    const key=data.point.join(',');
    let marker=markers.get(key);
    if(!marker){
      const label=document.createElement('span');label.textContent=data.label+(data.approximate?' · ориентир':'');
      marker=L.circleMarker(data.point,{color:'#fff',weight:2,fillColor:data.approximate?'#995e0c':'#226758',fillOpacity:1,radius:8}).addTo(map).bindTooltip(label);
      marker.on('click',()=>{port.postMessage({selected:data.index});marker.openTooltip();});
      markers.set(key,marker);
    }else{
      const label=marker.getTooltip().getContent();
      label.textContent+=' · '+data.label;
      marker.setTooltipContent(label);
    }
    pins.set(data.index,marker);
  };
},{once:true});
