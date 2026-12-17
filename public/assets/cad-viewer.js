export const clinicCadArtwork='/assets/anar-cad.png';

// Rounded molar walls and four cusps, projected into the lens at a changing angle.
export function createCrownRenderer(canvas){
  const ctx=canvas.getContext('2d');
  const rings=[];
  for(let i=0;i<=15;i++){
    const ring=[];
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16, x=Math.cos(a), y=Math.sin(a);
      const r=(i<9?[.66,.77,.84,.89,.94,.98,1,1,.97][i]:(15-i)/7)/Math.pow(x**4+y**4,.25);
      const z=i<8?[-.82,-.76,-.62,-.43,-.22,0,.2,.4][i]:
        .42+.21*Math.sin(2*a)**2*Math.sin((15-i)*Math.PI/10)+.1*r;
      ring.push([x*r,y*r*.92,z]);
    }
    rings.push(ring);
  }
  ctx.setTransform(2,0,0,2,170,170);
  ctx.lineJoin='round';
  ctx.strokeStyle='#191919';
  ctx.fillStyle='white';
  const start=performance.now();
  let last=-Infinity;
  return function draw(now){
    if(now-last<32)return;
    last=now;
    ctx.clearRect(-85,-85,170,170);
    const angle=.45+.55*Math.sin((now-start)*Math.PI/2000), c=Math.cos(angle),s=Math.sin(angle);
    const points=rings.map(ring=>ring.map(([x,y,z])=>[49*(c*x-s*y),49*(.48*(s*x+c*y)-.88*z)]));
    // Paint each band from the base upwards so the near surface hides the back.
    for(let i=1;i<points.length;i++){
      const row=points[i],prev=points[i-1];
      ctx.beginPath();
      for(const [x,y] of row)ctx.lineTo(x,y);
      ctx.closePath();ctx.fill();ctx.stroke();
      for(let j=0;j<32;j++){
        const k=(j+1)%32;
        ctx.beginPath();
        ctx.moveTo(...prev[j]);ctx.lineTo(...prev[k]);ctx.lineTo(...row[k]);ctx.lineTo(...row[j]);ctx.closePath();
        ctx.fill();ctx.stroke();
      }
    }
  }
}

export function runCrownAnimation(canvas,paint){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function tick(now){
    if(!canvas.isConnected)return;
    paint(now);
    if(!motion.matches)requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function startCrown(canvas){
  runCrownAnimation(canvas,createCrownRenderer(canvas));
}
export function mountCadArtwork(loading,animateCadCrown=startCrown){
  if(loading.querySelector('.anar-cad'))return;
  const art=document.createElement('div');
  art.className='anar-cad';
  art.setAttribute('aria-hidden','true');
  art.innerHTML=`<img alt="" draggable="false">
    <svg viewBox="0 0 1254 1254">
      <g fill="white"><circle cx="506" cy="417" r="11"/><circle cx="583" cy="393" r="11"/></g>
      <g class="anar-eyes" fill="#111"><circle cx="506" cy="417" r="8"/><circle cx="583" cy="393" r="8"/></g>
      <path class="anar-lids" d="M491 420q13 -16 29 -7M568 396q13 -16 29 -7" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round"/>
      <circle cx="310" cy="803" r="164" fill="white"/>
    </svg>
    <canvas width="340" height="340"></canvas>`;
  const image=art.querySelector('img');
  image.onload=()=>{
    loading.classList.add('with-art');
    animateCadCrown(art.querySelector('canvas'));
  };
  image.onerror=()=>art.remove();
  loading.prepend(art);
  image.src=clinicCadArtwork;
}

export const cadStageMarkup='<div class="cad-stage"><div class="cad-loading" role="status"><span>Загрузка 3D-модели…</span><output aria-live="off"></output></div></div>';

if(typeof window!=='undefined')window.addEventListener('message',event=>{
  if(event.data?.type!=='clinic-cad-progress')return;
  const frame=Array.from(document.querySelectorAll('.cad-stage iframe')).find(el=>el.contentWindow===event.source);
  if(!frame)return;
  const loading=frame.parentElement.querySelector('.cad-loading');
  if(!loading)return;
  const value=event.data.value;
  if(value==='ready'){
    loading.remove();
    frame.removeAttribute('inert');
  }else if(Number.isInteger(value)&&value>=0&&value<=100){
    loading.dataset.progress=String(value);
    loading.querySelector('output').textContent=value+'%';
  }
});

export function showCadFrame(stage,source,id,sandbox='allow-scripts allow-pointer-lock'){
  const loading=stage?.querySelector('.cad-loading');
  if(!loading)return;
  mountCadArtwork(loading);
  if(!source||stage.querySelector('iframe'))return;
  const frame=document.createElement('iframe');
  frame.id=id;
  frame.title='Предпросмотр CAD';
  frame.setAttribute('sandbox',sandbox);
  frame.referrerPolicy='no-referrer';
  const url=new URL(source,location.href);
  if(url.origin===location.origin&&url.pathname.startsWith('/api/cad-preview/'))url.searchParams.set('clinicProgress','1');
  frame.setAttribute('inert','');
  frame.addEventListener('load',()=>{
    // Legacy exports and non-HTML error responses may not report progress.
    setTimeout(()=>{
      if(frame.isConnected&&loading.isConnected&&!loading.hasAttribute('data-progress')){
        loading.remove();
        frame.removeAttribute('inert');
      }
    },1800);
  },{once:true});
  frame.src=url.href;
  stage.append(frame);
  return frame;
}
