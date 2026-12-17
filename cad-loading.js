// Runs inside the opaque-origin viewer. Only numeric progress and readiness leave it.
function observeCadLoading(){
  if(window.parent===window)return;
  const report=value=>parent.postMessage({type:'clinic-cad-progress',value},'*');
  let loaded=false,previous=-1,quietSince=0;
  const visible=element=>{
    if(!element.getClientRects().length)return false;
    const style=getComputedStyle(element);
    return style.visibility!=='hidden'&&style.opacity!=='0';
  };
  function progress(){
    for(const bar of document.querySelectorAll('progress,[role="progressbar"]')){
      if(!visible(bar))continue;
      if(bar.tagName==='PROGRESS')return bar.position<0?null:bar.position*100;
      if(bar.hasAttribute('aria-valuenow'))return Number(bar.getAttribute('aria-valuenow'))*100/(Number(bar.getAttribute('aria-valuemax'))||100);
    }
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    for(let node; (node=walker.nextNode()); ){
      if(node.length>64||!node.parentElement)continue;
      const match=node.data.match(/(?:^|\s)(100|\d{1,2})(?:[.,](\d+))?\s*%/);
      if(match&&visible(node.parentElement))return Number(match[1]+'.'+(match[2]||0));
    }
    return null;
  }
  function check(){
    const value=progress();
    if(value!==null&&Number.isFinite(value)&&value>=0&&value<=100){
      quietSince=0;
      const percent=Math.floor(value);
      if(percent!==previous)report(percent);
      previous=percent;
      if(percent<100||!loaded)return;
    }else{
      if(!loaded)return;
      // Some exports remove the progress element instead of drawing a final 100%.
      if(!quietSince)quietSince=performance.now();
      if(performance.now()-quietSince<(previous<0?650:180))return;
    }
    clearInterval(timer);
    requestAnimationFrame(()=>requestAnimationFrame(()=>report('ready')));
  }
  const timer=setInterval(check,90);
  window.addEventListener('load',()=>{loaded=true;check()},{once:true});
  check();
}

export function withCadLoading(html){
  return html+'\n<script>('+observeCadLoading.toString()+')();</script>';
}
