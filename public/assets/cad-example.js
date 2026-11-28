// A synthetic four-cusp crown, with no patient scan or external assets.
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d');
const vertices=[],faces=[];
const segments=64,rings=44;
const cusps=[[-.45,-.45,.45],[.42,-.37,.33],[-.40,.43,.55],[.48,.42,.37]];
for(let ring=0;ring<=rings;ring++){
  const latitude=Math.PI*(ring/rings-.5),z=Math.sin(latitude);
  const radius=Math.pow(Math.max(0,Math.cos(latitude)),.64)*(.91+.14*z);
  for(let s=0;s<segments;s++){
    const angle=2*Math.PI*s/segments;
    const square=v=>Math.sign(v)*Math.pow(Math.abs(v),.72);
    const x=radius*square(Math.cos(angle)),y=radius*square(Math.sin(angle))*.94;
    const relief=cusps.reduce((sum,[cx,cy,height])=>sum+height*Math.exp(-8*((x-cx)**2+(y-cy)**2)),0);
    vertices.push([x,y,.76*z+(z>0?z*z*relief:0)]);
    if(ring){
      const a=(ring-1)*segments+s,b=(ring-1)*segments+(s+1)%segments;
      faces.push([a,b,a+segments],[b,b+segments,a+segments]);
    }
  }
}
let yaw=-.54,pitch=.74,drag=null;
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(w,h)*.35;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
  const points=vertices.map(([x,y,z])=>{
    const u=Math.cos(yaw)*x-Math.sin(yaw)*y,v=Math.sin(yaw)*x+Math.cos(yaw)*y;
    return [u,v*Math.sin(pitch)-z*Math.cos(pitch),v*Math.cos(pitch)+z*Math.sin(pitch)];
  });
  const depth=face=>face.reduce((total,i)=>total+points[i][2],0);
  for(const face of faces.map(f=>[depth(f),f]).sort((a,b)=>a[0]-b[0])){
    const [a,b,c]=face[1].map(i=>points[i]);
    const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
    const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
    if(nz<=0)continue;
    const light=Math.max(0,(-.43*nx-.55*ny+.71*nz)/Math.hypot(nx,ny,nz));
    const shade=Math.round(143+103*light);
    ctx.fillStyle=ctx.strokeStyle='rgb('+shade+','+(shade-5)+','+(shade-17)+')';
    ctx.lineWidth=.45;ctx.beginPath();
    ctx.moveTo(w/2+a[0]*scale,h/2+a[1]*scale);ctx.lineTo(w/2+b[0]*scale,h/2+b[1]*scale);ctx.lineTo(w/2+c[0]*scale,h/2+c[1]*scale);ctx.closePath();ctx.fill();ctx.stroke();
  }
}
function rotate(dx,dy){yaw+=dx;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy));draw()}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
canvas.onpointermove=e=>{if(drag){rotate((e.clientX-drag[0])*.012,(e.clientY-drag[1])*.012);drag=[e.clientX,e.clientY]}};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onkeydown=e=>{const step={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[e.key];if(step){e.preventDefault();rotate(...step)}};
document.querySelector('button').onclick=()=>{yaw=-.54;pitch=.74;draw()};
new ResizeObserver(draw).observe(canvas);
