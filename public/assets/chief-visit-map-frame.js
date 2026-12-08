// Runs in an isolated frame; the map receives only clinic addresses and row indices.
window.addEventListener('message',async event=>{
  if(event.source!==parent||!event.ports[0]||!Array.isArray(event.data?.addresses))return;
  const {key,addresses,known}=event.data,port=event.ports[0];
  const api=document.createElement('script');
  api.src='https://enterprise.api-maps.yandex.ru/2.1/?lang=ru_RU&csp=true&apikey='+encodeURIComponent(key);
  let map;
  try{
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Timeout')),18000);
      api.onload=()=>window.ymaps?.ready(()=>{clearTimeout(timer);resolve();});
      api.onerror=()=>{clearTimeout(timer);reject(new Error('API unavailable'));};
      document.head.append(api);
    });
    const maps=window.ymaps;
    map=new maps.Map('map',{center:[55.75,37.62],zoom:10,controls:['zoomControl']});
    const clusters=new maps.Clusterer({groupByCoordinates:false});
    map.geoObjects.add(clusters);
    const pins=new Map();
    let focused=false;
    port.onmessage=({data})=>{
      const pin=pins.get(data.focus);
      if(pin){focused=true;map.setCenter(pin.geometry.getCoordinates(),16);}
    };
    let next=0;
    async function locate(){
      while(next<addresses.length){
        const index=next++,address=addresses[index];
        if(!address)continue;
        let point=known[index];
        if(!point){
          try{
            const result=await maps.geocode(address,{results:2,kind:'house'});
            const matches=[];
            result.geoObjects.each(obj=>{
              const meta=obj.properties.get('metaDataProperty.GeocoderMetaData');
              if(meta?.kind==='house'&&meta.precision==='exact')matches.push(obj);
            });
            if(matches.length===1){
              point=matches[0].geometry.getCoordinates();
              port.postMessage({located:index,point});
            }
          }catch{/* An unresolved address stays accessible in the clinic list. */}
        }
        if(point){
          const pin=new maps.Placemark(point,{}, {preset:'islands#darkBlueDotIcon'});
          pins.set(index,pin);clusters.add(pin);
          pin.events.add('click',()=>port.postMessage({selected:index}));
        }else port.postMessage({missing:index});
        port.postMessage({found:pins.size});
      }
    }
    await Promise.all([locate(),locate()]);
    if(pins.size&&!focused){
      if(pins.size===1)map.setCenter(pins.values().next().value.geometry.getCoordinates(),15);
      else await map.setBounds(clusters.getBounds(),{checkZoomRange:true,zoomMargin:35});
    }
    port.postMessage({found:pins.size,done:true});
  }catch{port.postMessage({error:true});}
},{once:true});
