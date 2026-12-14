import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../public/assets/artem-loader.js', import.meta.url), 'utf8');
function page(localStorage, reduced=false) {
  let Loader;
  vm.runInNewContext(source, {
    localStorage, matchMedia:()=>({matches:reduced}), Image:class {},
    HTMLElement:class { append(image){ this.firstChild=image; } },
    customElements:{define:(_,element)=>Loader=element}
  });
  return action=>{
    const loader=new Loader();
    loader.dataset={action};
    loader.connectedCallback();
    const image=loader.firstChild;
    loader.connectedCallback();
    assert.equal(loader.firstChild,image);
    return image?.src;
  };
}
test('instruments alternate independently across reloads and repeated orders',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const show=page(storage);
  assert.match(show('cabinet'),/guitar/);
  assert.match(show('order'),/drums/);
  assert.match(show('order'),/guitar/);
  assert.match(page(storage)('cabinet'),/drums/);
  assert.match(page(storage)('order'),/drums/);
});
test('reduced motion skips animation and blocked storage still allows alternation',()=>{
  assert.equal(page(null,true)('order'),undefined);
  const show=page(null);
  assert.notEqual(show('order'),show('order'));
});

test('first visible cabinet visit per local day overlaps loading and skips repeat, slow and reduced-motion waits',async()=>{
  let Loader,now=new Date(2026,11,13,12).getTime(),reduced=false;
  const store=new Map(),waits=[];
  const context={
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    document:{visibilityState:'visible'},matchMedia:()=>({matches:reduced}),
    Date:class extends Date {constructor(){super(now)} static now(){return now}},
    setTimeout:(resolve,ms)=>{waits.push(ms);resolve()},
    Image:class {},HTMLElement:class {append(image){this.firstChild=image}},
    customElements:{define:(_,element)=>Loader=element}
  };
  vm.runInNewContext(source,context);
  async function visit(duration,id='clinic',action='cabinet'){
    const loader=new Loader();
    loader.dataset={action};
    loader.connectedCallback();
    now+=duration;
    await loader.finishFirstVisit(id);
  }
  await visit(400);
  await visit(100);
  await visit(1500,'slow');
  await visit(100,'slow');
  await visit(100,'order','order');
  assert.deepEqual(waits,[800]);
  now+=86400000;
  reduced=true;await visit(100);reduced=false;
  context.document.visibilityState='hidden';await visit(100);
  context.document.visibilityState='visible';await visit(200);
  context.localStorage=null;await visit(200,'blocked');
  assert.deepEqual(waits,[800,1000]);
});
