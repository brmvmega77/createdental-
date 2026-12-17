'use strict';
const dialog=document.querySelector('dialog');
const reader=dialog.querySelector('.reader');
const how=document.querySelector('#how');
const route=document.querySelector('#route');
const plane=document.querySelector('#plane');
const lengthOfRoute=route.getTotalLength();
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const screenView=document.querySelector('#orders-screen');
const olderOrders=document.querySelector('#older-orders');
const newOrder=document.querySelector('#new-order');
const notice=document.querySelector('#arrival-note');
const rays=document.querySelector('#arrival-rays');
// Both paths use the same SVG units per millisecond and easing curve.
const back=document.querySelector('#back-route'),backLen=back.getTotalLength();
const returnStart=10770,returnCueSpan=3000;
const flightSpeed=.8;
const unitsPerMs=backLen/returnCueSpan*flightSpeed;
const flightDuration=lengthOfRoute/unitsPerMs;
const returnDuration=backLen/unitsPerMs;
const duration=flightDuration+returnStart+returnDuration+1130;
let frame=0,elapsed=0,last=0;
function phase(start,span){return Math.max(0,Math.min(1,(elapsed-start)/span))}
function easeOut(t){return 1-(1-t)**3}
const el=id=>document.getElementById(id);
const show=(id,v)=>{el(id).style.opacity=Math.min(1,Math.max(0,v))};
const move=(id,x,y,s=1,angle=0)=>el(id).setAttribute('transform','translate('+x+' '+y+') rotate('+angle+') scale('+s+')');
const clamp=u=>Math.max(0,Math.min(1,u));
const smooth=u=>u*u*(3-2*u);
const path=(id,d)=>el(id).setAttribute('d',d);
const {cos,sin,PI,pow}=Math;
const pointText=p=>p[0].toFixed(1)+' '+p[1].toFixed(1);
const poly=pts=>'M'+pts.map(pointText).join('L');
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function outline(points){
 const half=pts=>{
  const side=[];
  for(const p of pts){
   while(side.length>1&&cross(side.at(-2),side.at(-1),p)<=0)side.pop();
   side.push(p);
  }
  return side.slice(0,-1);
 };
 points.sort((a,b)=>a[0]-b[0]);
 return half(points).concat(half(points.reverse()));
}
// Section rings of the same crown, from cervical edge to occlusal surface.
const sections=[[.67,48],[.76,44],[.84,33],[.92,16],[.99,-5],[1,-21],[.98,-32],[.92,-40],[.79,-44],[.62,-42],[.46,-40],[.3,-37],[.15,-35],[.01,-32]];
const count=40;
const rings=sections.map(([r,y],j)=>Array.from({length:count},(_,i)=>{
 const a=i*2*PI/count, x=cos(a),z=sin(a);
 const shape=t=>Math.sign(t)*pow(Math.abs(t),.78);
 const lobe=cos(4*a+.18)*.5+.5;
 const height=y+((j<3?2:0)*cos(2*a))+(j>4?(lobe*13-6+3*sin(2*a))*Math.min(1,(j-4)/3,r*2):0);
 return [63*shape(x)*r*(1+.025*sin(3*a)-.032*lobe),height,51*shape(z)*r];
}));
// Same angular samples as the crown, with flat sides and a planar top.
const billet=sections.map(([r],j)=>Array.from({length:count},(_,i)=>{
 const a=2*PI*i/count,x=cos(a),z=sin(a);
 const scale=(j<8?1:r)/Math.max(Math.abs(x),Math.abs(z));
 return [63*x*scale,44-98*Math.min(j/7,1),55*z*scale];
}));
function renderCrown(yaw,tilt,wire,build,cut){
 const project=([x,y,z])=>{
  const X=x*cos(yaw)-z*sin(yaw),Z=z*cos(yaw)+x*sin(yaw);
  return [X,y*cos(tilt)+Z*sin(tilt),Z*cos(tilt)-y*sin(tilt)];
 };
 const mesh=rings.map(r=>r.map(project)),silhouette=outline(mesh.flat());
 const xs=silhouette.map(p=>p[0]),ys=silhouette.map(p=>p[1]);
 const left=Math.min(...xs),top=Math.min(...ys);
 const sx=120/(Math.max(...xs)-left),sy=106/(Math.max(...ys)-top);
 const dx=-60-left*sx,dy=-53-top*sy;
 const transform='matrix('+[sx,0,0,sy,dx,dy].join(' ')+')';
 el('model').setAttribute('transform',transform);
 drawSurface(mesh,silhouette,wire,build);
 if(!cut)return;
 // Project both surfaces with the same camera. The two passes remove
 // material locally, so the far end stays square until the tool reaches it.
 const machined=billet.map((ring,j)=>ring.map((vertex,i)=>{
  const start=project(vertex),end=mesh[j][i];
  const x=start[0]*sx+dx;
  const rough=smooth(clamp((cut.forward-x+20)/40));
  const finish=smooth(clamp((x-cut.back+20)/40));
  const amount=.69*rough+.31*finish;
  return start.map((v,k)=>v+(end[k]-v)*amount);
 }));
 const hull=outline(machined.flat());
 el('blank').setAttribute('transform',transform);
 drawSurface(machined,hull,0,1,cut);
 return hull.map(([x,y])=>[x*sx+dx,y*sy+dy]);
}
function drawSurface(mesh,silhouette,wire,build,cut){
 const prefix=cut?'blank-':'';
 const outer=poly(silhouette)+'Z';
 path(prefix+'ceramic',outer);
 path(prefix+'rim',outer);
 let lines='',shades=Array.from({length:14},()=>''),grooves='';
 for(let j=0;j<mesh.length-1;j++){
  for(let i=0;i<count;i++){
   const k=(i+1)%count,a=mesh[j][i],b=mesh[j][k],c=mesh[j+1][k],d=mesh[j+1][i];
   const nz=cross(a,b,d);
   if(nz<=0)continue;
   if(!cut){
    if(j%2===0||j===7)lines+=poly([a,b]);
    if(i%2===0)lines+=poly([a,d]);
   }
   if(j>=8 && i%10===0)grooves+=poly([a,d]);
   const nx=(b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]);
   const ny=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]);
   const light=(-.52*nx-.64*ny+.55*nz)/Math.hypot(nx,ny,nz);
   const bucket=Math.round(13*clamp(.24+.78*light));
   shades[bucket]+=poly([a,b,c,d])+'Z';
  }
 }
 const facets=el(prefix+'facets');
 shades.forEach((s,i)=>facets.children[i].setAttribute('d',s));
 path(prefix+'groove',grooves);
 show(prefix+'groove',.68*(cut ? cut.detail : 1));
 if(cut){
  path('blank-edges',poly(mesh[7].slice(35).concat(mesh[7].slice(0,16)))+poly(mesh.slice(0,8).map(r=>r[5])));
  show('blank-edges',.8*(1-cut.rounding));
  return;
 }
 path('mesh',lines);show('mesh',wire*.68);
 el('mesh').style.strokeDasharray=build===1?'none':(build*el('mesh').getTotalLength())+' 20000';
 show('facets',1-wire*.74);
}
for(let i=0;i<14;i++){
 const node=document.createElementNS('http://www.w3.org/2000/svg','path');
 const c=Math.round(206+49*i/13),gray='rgb('+c+','+c+','+c+')';
 node.setAttribute('fill',gray);node.setAttribute('stroke',gray);el('facets').append(node);
 el('blank-facets').append(node.cloneNode());
}
const moscowClock = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'});
function updateClock(){el('desk-time').textContent=moscowClock.format(new Date());}
function drawProduction(t,p,span,mill,art){
 show('glaze',span(8910,10420,300));
 if(t>=11150 && !el("rim").getAttribute("d")){
  renderCrown(3.63,.39,0,1);
 }
 if(t>1460&&t<11150){
  const build=p(1600,1640),work=smooth(p(4350,460))-smooth(p(7470,460));
  const yaw=-.84+2.25*smooth(p(1580,2900))+.52*smooth(p(7330,500))+1.7*smooth(p(7770,2500));
  const tilt=.39+.28*sin(PI*p(1580,2900))-.19*work;
  const rough=p(5040,1130),finish=p(6170,1010);
  const cut=mill>0?{forward:-100+200*rough,back:100-200*finish,
   rounding:smooth(p(5070,620)),detail:smooth(p(6450,500))}:null;
  const pts=renderCrown(yaw,tilt,1-smooth(p(3970,840)),build,cut);
  move('pointer',78*cos(build*4.4+1),51*sin(build*4.4+1),.83);
  if(mill>0){
   // Trace the upper edge in hull order, keeping the tip inside both shoulders.
   const x=Math.max(pts[0][0]+3,Math.min(Math.max(...pts.map(pt=>pt[0]))-3,cut.forward,cut.back));
   const i=pts.findIndex(pt=>pt[0]>=x);
   const a=pts[i-1],b=pts[i];
   const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
   const lift=8*(1-smooth(p(4820,220)))+20*smooth(p(7180,240));
   move('carriage',x,0);
   path('sleeve','M-7 -106H7V'+(y-lift-34)+'H-7Z');
   move('cutter',x,y-lift,.43);
   move('small-tool',1771+x*.205,522-lift*.44);
   const turn=t*.036;
   let stripes='';
   for(let i=0;i<6;i++){
    const a=turn+i*PI/3;
    if(cos(a)>0)stripes+='M'+(21*sin(a))+' -84l'+(3*cos(a))+' 21';
   }
   path('flutes',stripes);
   path('spin','M-4 '+(-23+sin(turn)*3)+'l8 -5M-4 '+(-15+sin(turn)*3)+'l8 -5');
   let chips='';
   for(let i=0;i<9;i++){
    const f=(t/290+i*.379)%1,dx=(i%2?1:-1)*f*(18+i*2),dy=-f*(1-f)*(43+i%3*13);
    chips+='M'+dx+' '+dy+'l.8 -.55';
   }
   path('chips',chips);show('chips',span(5040,7090,90));
  }
  if(art>0){
   const brush=p(7940,1650),stroke=brush*3;
   const f=(1-cos(PI*stroke))/2;
   const bx=-40+stroke*20+14*sin(f*PI),by=-26+51*f;
   const reach=smooth(p(7620,335))*(1-smooth(p(9590,370)));
   move('brush',97+(bx-97)*reach,63+(by-63)*reach-12*sin(PI*reach),.61,-50+(54-10*sin(f*PI))*reach);
   show('shine',span(9490,10320,230));
   move('shine',0,0,.97+.035*sin((t-9700)/145));
  }else show('shine',0);
 }
}
// The monitor, nod and headphone cable share the flight clock, including on replay.
function rockIntro(t,p){
 const change=p(815,300),puff=sin(PI*change);
 show('uniform',change>=.5?1:0);
 show('rocker',change<.5?1:0);
 show('rock-player',1-p(-200,230));
 show('change-flash',puff*puff);
 move('change-flash',444,262,.75+.25*puff);
 if(change>=.5)return;
 const beat=elapsed*2*PI*94/60000;
 const surprise=smooth(p(0,260)),nod=(1-surprise)*sin(beat*.75);
 const angle=2.5*nod+4*surprise,dy=2*nod-10*surprise;
 el('rock-head').setAttribute('transform','translate(0 '+dy+') rotate('+angle+' 423 271)');
 const a=angle*PI/180;
 const x=423+72*cos(a)+16*sin(a),y=271+dy+72*sin(a)-16*cos(a);
 const cable='M'+x+' '+y+' C'+(x+2)+' 305 557 334 549 408';
 path('ear-wire',cable);path('ear-white',cable);
 move('rock-brows',0,-7*surprise);
 show('rock-eyes',surprise);show('rock-gasp',surprise);
 show('rock-shut',1-surprise);
 show('rock-alert',surprise*(1-p(570,200)));
 show('music-notes',1-surprise);
 move('note-one',285,138+6*cos(beat),1,-12);
 move('note-two',574,205-7*sin(beat),.9,12);
 if(t>=0)return;
 let bars='';
 for(let i=0;i<5;i++){
  const h=4+10*(.5+.5*sin(beat*2+i*1.6));
  bars+='M'+(114+i*8)+' '+(32-h)+'v'+2*h;
 }
 path('rock-levels',bars);
 const seconds=102+elapsed/1000,position=14+135*seconds/255;
 el('rock-time').textContent='1:'+Math.floor(seconds-60);
 path('rock-progress','M14 126H'+position);el('rock-position').setAttribute('cx',position);
}
function story(){
 // Stretch only the return trip on the story clock. Keep all landing cues in sync.
 const sinceOrder=elapsed-flightDuration;
 const inFlight=Math.min(returnDuration,Math.max(0,sinceOrder-returnStart));
 const t=sinceOrder-inFlight*(1-flightSpeed);
 const p=(a,d)=>clamp((t-a)/d),span=(a,b,fade=230)=>p(a,fade)*(1-p(b,fade));
 rockIntro(t,p);
 // Crossfade the complete drawings without dropping the surrounding tools.
 const toMill=p(4525,300),toArt=p(7450,300);
 const cad=p(1550,230)*(1-toMill),mill=toMill*(1-toArt),art=toArt*(1-p(10420,230));
 const visible=span(1550,10450,310);
 show('arrival-note',phase(flightDuration+290,165)*(1-p(1430,250)));
 // Fade the incoming order back to the CAD drawing in the technician illustration.
 // Keep the desktop underneath until the order list has fully opened.
 show('cad-view',p(1510,250));
 show('tablet-rays',1-phase(550,340)+p(13630,160));
 show('approved',p(4070,230));
 screenView.style.opacity=p(-200,230)*(1-p(1510,250));
 const confirmation=easeOut(p(13850,230));
 show('desk-finished',confirmation);
 move('desk-finished',0,4*(1-confirmation));
 show('route',(1-.47*phase(flightDuration-210,600))*(1-p(1430,440)));
 show('workbench',visible);
 const percent=Math.floor(p(5040,2140)*100);
 show('pen-cad',1-toMill);
 show('pen-mill',mill);
 show('pen-art',toArt);
show('studio-label',cad+mill+art);
 show('studio-model',1-mill);
 show('draft',cad);show('pointer',cad);show('mill',mill);show('vice',mill);show('art',art);
 // The two displays track a single cycle, from first contact to tool lift.
 const millStatus=span(4610,7490,210);
 show('machine-lit',millStatus);
 show('cad-milling',millStatus);
 show('standby',1-millStatus);
 show('monitor-detail',(1-millStatus)*(1-confirmation));
 if(el('machine-percent').dataset.progress!==String(percent)){
  const value=String(percent);
  for(const name of ['machine','cad','caption']){
   const meter=el(name+'-percent');
   meter.dataset.progress=value;
   const shift=-(value.length*17)/2;
   for(let i=0;i<4;i++){
    const digit=meter.children[i];
    digit.setAttribute('x',shift+(i===3?value.length:i)*17);
    if(i===3)continue;
    if(i<value.length)digit.setAttribute('href','#digit-'+value[i]);
    else digit.removeAttribute('href');
   }
   if(name!=='caption')el(name+'-load').setAttribute('stroke-dasharray',percent+' 100');
  }
 }
show('mill-start-rays',1-p(5150,280));
 show('real-mill',span(5010,7430));
 drawProduction(t,p,span,mill,art);
 const travel=smooth(p(returnStart,returnCueSpan)),length=backLen*travel;
 show('back-route',p(returnStart,430)*(1-.55*p(13850,430)));
 back.style.strokeDasharray=length+' '+(backLen+2);
 show('envelope',span(returnStart,13550,210));
 const here=back.getPointAtLength(length),ahead=back.getPointAtLength(length+1);
 const roll=Math.atan2(here.y-ahead.y,here.x-ahead.x)*180/PI;
 move('envelope',here.x,here.y,.8*(.36+.64*Math.min(1,travel*7,(1-travel)*9)),28*sin(roll*PI/180));
 // React just after the doctor's reply. The same timeline resets on replay.
 el('desk-pose').setAttribute('x', t>=14240 ? -601 : 0);
 show('joy',p(13630,160));show('hearts',p(13760,270));show('reply',p(13990,250));
 move('hearts',90,48+26*(1-easeOut(p(13760,620))),.8);
 const zoom=.85+.17*easeOut(p(13990,360));move('reply',0,(1-zoom)*12,zoom);
}

function draw(){
 const progress=phase(0,flightDuration);
 const t=smooth(progress);
 const distance=t*lengthOfRoute;
 const point=route.getPointAtLength(distance);
 const next=route.getPointAtLength(distance+1);
 const angle=Math.atan2(next.y-point.y,next.x-point.x)*180/Math.PI+18;
 const scale=.8*Math.min(1,.22+t*6,.08+(1-t)*9);
 plane.setAttribute('transform','translate('+point.x+' '+point.y+') rotate('+angle+') scale('+scale+')');
 plane.style.opacity=Math.min(1,t*20,(1-t)*25);
 route.style.strokeDasharray=distance+' '+(lengthOfRoute+2);
 route.style.opacity=1-.47*phase(flightDuration-210,600);

 // Open the order list, make room for the incoming job, then announce it.
 const insert=easeOut(phase(flightDuration+20,370));
 olderOrders.setAttribute('transform','translate(0 '+24*insert+')');
 newOrder.style.opacity=phase(flightDuration+150,220);
 newOrder.setAttribute('transform','translate(0 '+(-7*(1-insert))+')');
 const pop=phase(flightDuration+290,490);
 const zoom=1+.22*(pop-1)**3+.18*(pop-1)**2*pop;
 notice.style.opacity=phase(flightDuration+290,165);
 notice.setAttribute('transform','translate(328 102) scale('+zoom+') translate(-328 -102)');
 rays.style.opacity=phase(flightDuration+180,130)*(1-phase(flightDuration+680,420));
 story();
}
function tick(now){
 elapsed=Math.min(duration,elapsed+Math.max(0,now-last));
 last=now;
 draw();
 if(elapsed<duration)frame=requestAnimationFrame(tick);
}
function resume(){
 updateClock();
 cancelAnimationFrame(frame);
 if(dialog.open||document.hidden)return;
 if(reduce.matches)elapsed=duration;
 draw();
 if(elapsed<duration){last=performance.now();frame=requestAnimationFrame(tick)}
}
function replay(){if(!reduce.matches){elapsed=0;resume()}}
document.querySelector('.flight-hit').onclick=replay;
document.querySelector('.brand').onclick=replay;
if(reduce.matches)document.querySelector('.brand').disabled=true;
reduce.addEventListener('change',()=>{document.querySelector('.brand').disabled=reduce.matches});
document.addEventListener('visibilitychange',resume);
reduce.addEventListener('change',()=>{elapsed=0;resume()});
how.onclick=()=>{
 cancelAnimationFrame(frame);
 dialog.showModal();
 tour.open();
 reader.scrollTop=0;
 reader.focus({preventScroll:true});
};
dialog.querySelector('.close').onclick=()=>dialog.close();
function outside(event){
 const rect=dialog.getBoundingClientRect();
 return event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom;
}
let startedOutside=false;
dialog.onpointerdown=event=>{startedOutside=outside(event)};
dialog.onclick=event=>{
 if(event.target===dialog&&startedOutside&&outside(event))dialog.close();
 startedOutside=false;
};
let backdropTouch=null;
dialog.addEventListener('touchstart',event=>{
 const touch=event.touches[0];
 backdropTouch=event.touches.length===1 && outside(touch)?touch:null;
},{passive:true});
dialog.addEventListener('touchend',event=>{
 const touch=event.changedTouches[0];
 if(backdropTouch && outside(touch) && Math.hypot(touch.clientX-backdropTouch.clientX,touch.clientY-backdropTouch.clientY)<10){
  event.preventDefault();
  dialog.close();
 }
 backdropTouch=null;
},{passive:false});
dialog.onclose=()=>{tour.close();how.focus({preventScroll:true});resume()};

// The tour borrows the landing page's SVG geometry while its clock is paused.
// All example data, including the sample comment, stays in this dialog.
const tour=(()=>{
 const pages=[
  ['Как мы работаем','Лаборатория, с которой всё\nпрозрачно и понятно','Мы делаем виниры, коронки, вкладки и каппы.\nНа примере одной коронки покажем, как оформить наряд, согласовать 3D‑модель и получить работу.','Попробовать','welcome'],
  ['Создание наряда','Заполните наряд','В этом примере — 1 зуб и 2 скана.','Отправить пример','intake'],
  ['Согласование модели','Проверьте модель','Рассмотрите коронку со всех сторон. Перед фрезеровкой подтвердите модель или попросите техника внести изменения.','Согласовать модель','viewer'],
  ['Фрезеровка и эстетика','Из блока в коронку','Станок вытачивает коронку по согласованной модели. Затем керамист вручную прорабатывает оттенок и детали поверхности.','К проверке качества','viewer'],
  ['Контроль качества','Всё ли по наряду?','Главный техник сверяет готовую работу с нарядом. После проверки команда упаковывает её для доставки в клинику.','Получить работу','review'],
  ['Доставка','Заказ уже в клинике','Все материалы остаются в личном кабинете.\nОткройте наряд в любой момент, чтобы посмотреть сканы, согласованную модель и переписку с лабораторией.','Как начать работу','delivered'],
  ['На связи с клиникой','Начните с 1 наряда','Зарегистрируйте клинику и создайте первый наряд. Наш ИИ-ассистент Гарри подскажет статус заказа и поможет связаться с командой.','','harry']
 ];
 const next=el('next'),prev=el('prev'),advance=el('advance'),details=el('details');
 const crown=el('crown'),inside=dialog.querySelector('.inside'),hint=el('hint');
 const arrow='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M13 4l8 8-8 8"/></svg>';
 const index=n=>String(n+1).padStart(2,'0');
 const typeset=text=>text.replace(/(^| )([вВксСиИу]|до|из|на|от|по|со|На|Мы) /gu,'$1$2\u00a0');
 let step=0,yaw=.35,tilt=.5,spin=0,drag=null,stopped=false,swipe=null;
 const stages=pages.map(([name],i)=>{
  const button=document.createElement('button');
  button.title=name;
  button.setAttribute('aria-label',index(i)+' · '+name);
  button.onclick=()=>openStep(i);
  el('segments').append(button);
  return button;
 });
 function rotate(){
  renderCrown(yaw,tilt,.12,1);
  crown.setAttribute('aria-valuenow',Math.floor(((yaw*180/Math.PI)%360+360)%360));
 }
 function production(t){
  const p=(a,d)=>clamp((t-a)/d),span=(a,b,f)=>p(a,f)*(1-p(b,f));
  const art=p(7450,300),mill=1-art;
  show('studio-model',art);
  show('mill',mill);
  show('vice',mill);
  show('art',art);
  drawProduction(t,p,span,mill,art);
  const caption=t<7540?'Фрезеровка · '+Math.floor(p(5040,2140)*100)+'%':t<9690?'Эстетика':'Коронка готова';
  if(hint.textContent!==caption)hint.textContent=caption;
 }
 function animate(){
  cancelAnimationFrame(spin);
  const start=performance.now();
  let last=start;
  function paint(now){
   if(!dialog.open)return;
   if(step===2){
    if(!stopped&&!reduce.matches)yaw+=Math.min(50,now-last)*.00044;
    rotate();
    if(stopped||reduce.matches)return;
   }else if(step===3){
    const t=reduce.matches?9970:Math.min(9970,4800+(now-start)*.88);
    production(t);
    if(t>=9970)return;
   }else return;
   last=now;
   spin=requestAnimationFrame(paint);
  }
  paint(start);
 }
 function editExample(){
  el('explain').textContent='Напишите, что нужно изменить. Это пример, комментарий останется только на этом экране.';
  details.innerHTML='<textarea aria-label="Пример комментария" id="changes" rows="2" maxlength="160">Пожалуйста, уточните форму бугра.</textarea><button id="cancelRev">Назад к модели</button>';
  el('cancelRev').onclick=()=>openStep(2);
  const changes=el('changes');
  changes.oninput=()=>{advance.disabled=!changes.value.trim()};
  changes.focus();
  advance.innerHTML='Вернуть технику'+arrow;
  advance.onclick=()=>{
   el('explain').textContent='В кабинете техник получит ваш комментарий и вернёт обновлённую модель на согласование. В примере можно продолжить с исходной моделью.';
   details.innerHTML='<button id="returnModel">Назад к модели</button>';
   el('returnModel').onclick=()=>openStep(2);
   advance.innerHTML='Продолжить пример'+arrow;
   advance.onclick=()=>openStep(3);
  };
 }
 function openStep(i){
  if(i<0||i>=pages.length)return;
  cancelAnimationFrame(spin);
  drag=null;
  step=i;
  const [tag,title,explain,label,visual]=pages[i];
  el('tagline').textContent=tag;
  el('project-dialog-title').textContent=typeset(title);
  el('explain').replaceChildren(...explain.split('\n').map(text=>{
   const paragraph=document.createElement('p');
   paragraph.textContent=typeset(text);
   return paragraph;
  }));
  el('number').innerHTML=index(i)+' <span>/ '+index(pages.length-1)+'</span>';
  stages.forEach((b,j)=>{
   b.classList.toggle('past',j<i);
   if(i===j)b.setAttribute('aria-current','step');
   else b.removeAttribute('aria-current');
  });
  const last=i===pages.length-1;
  prev.disabled=i===0;
  next.disabled=last;
  for(const item of el('artboard').children)item.hidden=item.id!==visual;
  details.replaceChildren();
  el('choice').hidden=i!==1;
  advance.hidden=!label;
  advance.disabled=false;
  advance.innerHTML=label+arrow;
  advance.onclick=()=>openStep(i+1);
  el('signup').hidden=!last;
  if(visual==='viewer'){
   const interactive=i===2;
   el('rotate').style.display=interactive?'':'none';
   el('shop').style.display=interactive?'none':'';
   crown.setAttribute('role',interactive?'slider':'img');
   crown.tabIndex=interactive?0:-1;
   crown.setAttribute('aria-label',interactive?'Повернуть коронку стрелками':'Фрезеровка и нанесение керамики');
   if(interactive){
    yaw=.35;tilt=.5;stopped=false;
    hint.textContent='Вращайте пальцем или мышью';
    const tooth=el('choice').querySelector('[name="tooth"]:checked').value;
    const material=el('choice').querySelector('[name="material"]:checked').value;
    const summary=document.createElement('b');
    summary.textContent='Зуб '+tooth+' · '+material;
    details.innerHTML='<button id="revise">Попросить правки</button>';
    details.prepend(summary);
    el('revise').onclick=editExample;
   }else if(!reduce.matches){
    details.innerHTML='<button id="again">Повторить анимацию</button>';
    el('again').onclick=animate;
   }
   animate();
  }
  if(last)details.innerHTML='Уже есть кабинет? <a href="/login">Войти</a>';
  inside.classList.remove('enter');
  void inside.offsetWidth;
  inside.classList.add('enter');
  reader.scrollTop=0;
 }
 next.onclick=()=>openStep(step+1);
 prev.onclick=()=>openStep(step-1);
 crown.onpointerdown=e=>{
  if(step!==2||!e.isPrimary||e.button!==0)return;
  e.preventDefault();
  stopped=true;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt};
  crown.setPointerCapture(e.pointerId);
 };
 crown.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  yaw=drag.yaw+(e.clientX-drag.x)*.018;
  tilt=Math.max(-.12,Math.min(1.38,drag.tilt+(e.clientY-drag.y)*.012));
  rotate();
 };
 crown.onlostpointercapture=()=>{drag=null};
 dialog.addEventListener('keydown',e=>{
  if(e.target.matches('textarea,input')||!e.key.startsWith('Arrow'))return;
  if(e.target===crown&&step===2){
   e.preventDefault();
   stopped=true;
   yaw+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*.24;
   tilt=Math.min(1.38,Math.max(-.12,tilt+(e.key==='ArrowDown' ? .14 : e.key==='ArrowUp' ? -.14 : 0)));
   rotate();
  }else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();
   openStep(step+(e.key==='ArrowRight'?1:-1));
  }
 });
 reader.addEventListener('touchstart',e=>{
  swipe=e.touches.length===1&&!e.target.closest('button,a,textarea,label,#crown[role=slider]')?e.touches[0]:null;
 },{passive:true});
 reader.addEventListener('touchend',e=>{
  if(!swipe)return;
  const x=e.changedTouches[0].clientX-swipe.clientX,y=e.changedTouches[0].clientY-swipe.clientY;
  swipe=null;
  if(Math.abs(x)>46&&Math.abs(x)>Math.abs(y)*1.6)openStep(step+(x<0?1:-1));
 },{passive:true});
 reduce.addEventListener('change',()=>{if(dialog.open)animate()});
 return {
  open(){openStep(0)},
  close(){
   cancelAnimationFrame(spin);
   details.replaceChildren();
   advance.onclick=null;
   // The final landing frame normally keeps the last milled pose.
   if(elapsed-flightDuration>=11150)renderCrown(3.63,.39,0,1);
  }
 };
})();
if(document.readyState==="complete")resume();else window.addEventListener("load",resume,{once:true});
