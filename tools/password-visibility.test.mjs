import test from 'node:test';
import assert from 'node:assert/strict';
import {installPasswordVisibility} from '../public/assets/password-visibility.js';
test('password eye toggles only visibility, keeps values and form names, never submits, and covers new dynamic inputs',()=>{
 const inputs=[],buttons=[];let observed;
 const makeInput=()=>{const input={type:'password',value:'fictional-demo',name:'password',dataset:{},focus(){},replaceWith(wrapper){this.wrapper=wrapper}};inputs.push(input);return input};
 const first=makeInput(),doc={documentElement:{dataset:{}},defaultView:{MutationObserver:class{constructor(callback){observed=callback}observe(){}}},querySelectorAll:()=>inputs.filter(input=>input.type==='password'&&!input.dataset.passwordInput),createElement:tag=>{const events={},attrs={},node={append(){},classList:{toggle(){}},addEventListener:(type,callback)=>events[type]=callback,setAttribute:(name,value)=>attrs[name]=value,events,attrs};if(tag==='button')buttons.push(node);return node}};
 installPasswordVisibility(doc);assert.equal(buttons.length,1);assert.equal(buttons[0].type,'button');assert.equal(first.name,'password');assert.equal(first.value,'fictional-demo');
 const event={preventDefault(){},stopPropagation(){}};buttons[0].events.click(event);assert.equal(first.type,'text');assert.equal(buttons[0].attrs['aria-pressed'],'true');assert.equal(buttons[0].attrs['aria-label'],'Скрыть пароль');assert.equal(first.value,'fictional-demo');
 buttons[0].events.click(event);assert.equal(first.type,'password');assert.equal(buttons[0].attrs['aria-pressed'],'false');
 makeInput();observed([{addedNodes:[{nodeType:1,matches:()=>true}]}]);assert.equal(buttons.length,2);installPasswordVisibility(doc);assert.equal(buttons.length,2);
});
