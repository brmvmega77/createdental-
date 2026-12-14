import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const start=source.indexOf('function positionDatePicker(){'),end=source.indexOf('function textInput(',start);
const position=Function('document','window',source.slice(start,end)+';positionDatePicker();');
test('calendar stays below its own date field and scrolls only when more room is needed',()=>{
  for(const [height,initial,scrolled,expectedScroll] of [[800,{top:100,bottom:144},{top:100,bottom:144},0],[800,{top:720,bottom:764},{top:300,bottom:344},1],[320,{top:260,bottom:304},{top:130,bottom:174},1]]){
    let rect=initial,scrolls=0;const classes=new Set(['above']),style={};
    const trigger={getBoundingClientRect:()=>rect,scrollIntoView:options=>{assert.equal(options.block,'center');assert.equal(options.behavior,'instant');scrolls++;rect=scrolled}};
    const pop={style,scrollHeight:280,classList:{remove:name=>classes.delete(name)},closest:selector=>{if(selector==='.urgent-work-dialog')return null;assert.equal(selector,'.date-picker');return {querySelector:selector=>{assert.equal(selector,'.date-picker-trigger');return trigger}}}};
    position({querySelector:selector=>{assert.equal(selector,'.date-picker-popover');return pop}},{innerHeight:height});
    assert(!classes.has('above'));assert.equal(scrolls,expectedScroll);
    assert.equal(parseInt(style.maxHeight),height-rect.bottom-21);assert(parseInt(style.maxHeight)>0);
  }
  position({querySelector:()=>null},{innerHeight:800});
});
test('calendar CSS anchors under the field with scrollable content and has no upward placement rule',()=>{
  const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
  assert.match(css,/\.date-picker-popover\{[^}]*top:calc\(100% \+ 9px\)/);assert.match(css,/\.date-picker-popover\{[^}]*overflow-y:auto/);assert(!css.includes('.date-picker-popover.above'));
});

test('urgent dialog calendar stays inline and is not repositioned over its dialog',()=>{position({querySelector:()=>({closest:selector=>selector==='.urgent-work-dialog'?{}:{querySelector:()=>({})}})},{innerHeight:800});});

test('birth picker expands below the field without clipping or scrolling during year, month and day selection',()=>{
  for(const [top,bar] of [[100,720],[490,643],[320,650],[160,400]]){
    const trigger={dataset:{value:'birth'},getBoundingClientRect:()=>({top,bottom:top+44}),
      closest:()=>({querySelector:()=>({getBoundingClientRect:()=>({top:bar})})}),
      scrollIntoView:()=>assert.fail('birth date must not move the page')};
    const pop={style:{},classList:{remove(){}},closest:s=>s==='.date-picker'?{querySelector:()=>trigger}:null};
    for(const height of [304,292,358]){
      pop.scrollHeight=height;
      position({querySelector:()=>pop},{innerHeight:800});
      assert.ok(!pop.style.bottom);
      assert.equal(pop.style.maxHeight,'');
    }
  }
});

test('birth calendar uses normal document flow under its trigger',()=>{
  const css=fs.readFileSync(new URL('../public/assets/clinic-light.css',import.meta.url),'utf8');
  assert.match(css,/\.date-picker-trigger\[data-value="birth"\] \+ \.date-picker-popover\{[^}]*position:relative;inset:auto;[^}]*max-height:none;overflow:visible/);
});
