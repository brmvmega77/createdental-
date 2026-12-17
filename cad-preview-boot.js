import {cadStageMarkup,showCadFrame} from './assets/cad-viewer.js?v=1';
const token=new URLSearchParams(location.search).get('token');
const viewer=document.getElementById('viewer'),external=document.getElementById('external');
if(!token){
  const state=document.getElementById('state');
  state.textContent='Ссылка на CAD не найдена';
  state.classList.add('error');
}else{
  const raw=`/api/cad-preview/${encodeURIComponent(token)}`;
  external.href=raw;
  external.style.display='inline-block';
  viewer.innerHTML=cadStageMarkup;
  const stage=viewer.firstElementChild;
  stage.style.height='100%';
  const frame=showCadFrame(stage,raw,'model');
  frame.addEventListener('error',()=>{
    stage.textContent='Не удалось загрузить модель. Откройте её во внешнем браузере.';
    stage.style.background='#202428';
    stage.classList.add('error');
  });
}
