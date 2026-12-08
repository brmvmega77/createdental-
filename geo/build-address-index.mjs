import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {houseKey,streetKey} from '../public/assets/visit-house-key.js';

// Input rows: [city, street, house, latitude, longitude]. See visit-map-sources.html.
const [osm, registry, output]=process.argv.slice(2);
const groups=new Map(), families=new Map();
function add(map,key,point){
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(point);
}
for(const file of [osm,registry]){
  for(const line of fs.readFileSync(file,'utf8').trimEnd().split('\n')){
    const [city,street,house,lat,lon]=JSON.parse(line);
    if(!['москва','город москва','г. москва'].includes(city.trim().toLowerCase()))continue;
    const number=houseKey(house);
    if(!number||!street)continue;
    const name=streetKey(street)+'|';
    const point=[Math.round(lat*1e5),Math.round(lon*1e5)];
    add(groups,name+number,point);
    add(families,name+number.match(/^\d+/)[0],point);
  }
}
function representative(points,approximate){
  const axes=[0,1].map(i=>points.map(p=>p[i]).sort((a,b)=>a-b));
  const span=Math.hypot((axes[0].at(-1)-axes[0][0])*1.113,(axes[1].at(-1)-axes[1][0])*.63);
  if(span>500)return null;
  const middle=axes.map(a=>a[Math.floor(a.length/2)]);
  const distance=p=>Math.hypot((p[0]-middle[0])*1.113,(p[1]-middle[1])*.63);
  const point=points.reduce((best,p)=>distance(p)<distance(best)?p:best);
  return approximate||span>110?[...point,1]:point;
}
const entries=Object.create(null);
for(const [key,points] of groups)entries[key]=representative(points,false);
for(const [key,points] of families){
  const point=representative(points,true);
  if(point)entries['~'+key]=point;
}
// This municipal street also occurs in other Moscow settlements. Preserve its locality.
entries['кокошкино:улица советская|1б']=[5559990,3717276];
fs.writeFileSync(output,gzipSync(JSON.stringify(entries),{level:9}));
