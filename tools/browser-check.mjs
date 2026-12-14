import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {existsSync} from 'node:fs';
import {buildOwnerReport,reportingPeriod} from '../owner-metrics.js';

// Loopback host and synthetic records. No requests reach the production API.

const clinic={id:'demo',name:'Тестовая клиника',city:'Москва',country:'RU',email:'clinic@example.invalid',doctors:[{id:'d',name:'Андрей Левин',specialty:'Ортопед'}]};
const orders=['Анна Волкова','Марк Белов'].map((patient,i)=>({
  id:'CD-'+(2486-i),clinicId:'demo',clinic:clinic.name,patient,doctor:'Андрей Левин',work:i?'Виниры':'Коронки',
  material:'E.max',teeth:[16+i],date:'18.12.2026',createdAt:'2026-12-10T12:00:00Z',sum:'6 900 ₽',price:6900,status:'Изготовление'
}));
const snapshot={ok:true,orders,clients:[clinic],employees:[{id:'demo',name:'Андрей Левин',status:'active',specialty:'CAD'}],
  orderOverrides:{'CD-2486':{stage:'Изготовление',cadReview:{status:'pending',fileId:'demo',revision:1}}},
  files:[],messages:[],orderHistory:[]};
const report=buildOwnerReport(snapshot,{version:0,costs:{},expenses:[],targets:{},audit:[]},reportingPeriod('2026-12-01','2026-12-31',new Date('2027-01-01T12:00Z')));
const full=process.argv.includes('--full');
const browsers={chromium,firefox,webkit,chrome:chromium,msedge:chromium};
const engines=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const routes=['/clinic/orders','/clinic/new','/clinic/clinic','/clinic/orders/2486','/technician/overview','/worker/overview','/owner/overview','/support.html'];
if(full)routes.push('/clinic/home','/clinic/messages','/technician/orders','/technician/production','/worker/orders','/worker/tasks','/owner/finance');
async function visit(browser,name,route){
  const role=route.split('/')[1],errors=new Set();
  const page=await browser.newPage({viewport:{width:1440,height:840},locale:'ru-RU',serviceWorkers:'block',hasTouch:route==='/clinic/clinic'||route==='/clinic/orders'});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.add(e.stack?.slice(0,320)||e.message));
  await page.addInitScript(()=>{
    if(window===window.top){
      localStorage.setItem('create-dental-portal-token','demo');
      sessionStorage.setItem('create-dental-owner-token','demo');
      sessionStorage.setItem('create-dental-support-token','demo');
    }
  });
  let upload='',decision;
  // WebKit can omit File bytes in intercepted requests. Check the actual PUT on loopback.
  const sink=createServer((req,res)=>{
    if(req.url!=='/api/disk'||req.method!=='PUT'){res.writeHead(404).end();return}
    req.on('data',chunk=>{upload+=chunk});
    req.on('end',()=>res.writeHead(201).end());
  });
  await new Promise(resolve=>sink.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+sink.address().port;
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),n=url.pathname;
    if(url.origin!==origin)return r.abort();
    if(n==='/api/support/conversations')return r.fulfill({json:{conversations:[{id:'demo',lastMessage:'Проверка'}]}});
    if(n==='/api/owner/report')return r.fulfill({json:report});
    if(n.endsWith('/cad-preview-link'))return r.fulfill({json:{url:origin+'/cad-preview.html?token=sample'}});
    if(n==='/api/cad-preview/sample')return r.fulfill({path:'public/assets/cad-example.html'});
    if(n==='/api/uploads/init')return r.fulfill({json:{mode:'direct',href:origin+'/api/disk',uploadId:'draft'}});
    if(n==='/api/disk')return r.continue();
    if(n.endsWith('/cad-review'))decision=r.request().postDataJSON();
    if(n==='/api/uploads/draft/complete')return r.fulfill({json:{id:'draft'}});
    if(n.startsWith('/api/'))return r.fulfill({json:{...snapshot,user:{role,subjectId:'demo',displayName:clinic.name}}});
    const file=n===route?(role==='owner'?'owner.html':role==='support.html'?'support.html':'index.html'):n==='/favicon.ico'?'public/assets/favicon.ico':n.startsWith('/assets/')?'public'+n:n.slice(1);
    if(!file.includes('..')&&/^(public\/assets\/|[\w.-]+\.(js|css|html)$)/.test(file)&&existsSync(file))return r.fulfill({path:file});
    if(/\.(css|js)$/.test(n))errors.add('Missing '+n);
    return r.fulfill({status:404});
  });
  const locate=s=>page.locator(s).first();
  const check=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Animation frames stalled')),4000);
      requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()})));
    }));
    const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    if(extra>1)errors.add(width+'px overflow +'+extra);
    if(route==='/clinic/orders'&&width>900){
      const geometry=await locate('clinic-order-tabs').evaluate(t=>{
        const bar=t.parentElement.querySelector('.toolbar');
        return t.scrollWidth<=t.clientWidth+1&&t.getBoundingClientRect().right<=bar.getBoundingClientRect().left+1;
      });
      if(!geometry)errors.add(width+'px status tabs overlap');
    }
  };
  try{
    await page.bringToFront();
    await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:30000});
    if(role==='support.html'){
      await locate('.thread').click();
      await locate('#reply').fill('Проверка');
    }else{
      await locate('h1:visible').waitFor();
      if(role!=='clinic')await locate(role==='technician'?'#tech-sidebar':'#'+role+'-sidebar').waitFor({state:'attached'});
    }
    assert.equal(new URL(page.url()).pathname,route);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    if(route==='/clinic/home'){
      const mascot=locate('.help-artem svg');
      await mascot.hover();
      assert(await mascot.evaluate(el=>el.getAnimations({subtree:true}).length>0),'No mascot animation');
      assert.match(await locate('h1:visible').evaluate(h=>getComputedStyle(h).fontFamily),/Raleway/);
      assert(await page.evaluate(()=>document.fonts.check('600 18px Raleway','Клиника')));
    }
    if(route==='/clinic/orders'){
      const count=await page.locator('clinic-order-tabs [data-action=filter]').count();
      assert(count>1);
      await locate('#order-search').fill('Волкова');
      await locate('.orders-table').getByText('Анна Волкова').first().waitFor();
      await locate('.orders-table').getByText('Марк Белов').first().waitFor({state:'hidden'});
      await locate('#order-search').fill('');
      await locate('.orders-table').getByText('Марк Белов').first().waitFor();
      await locate('[data-action=filters]').click();
      await locate('.clinic-order-filter .down-select-trigger').click();
      await locate('.down-select-menu [role=option]').click();
      await locate('[data-action=filter-close]').click();
      await check(1024,740);
      await locate('clinic-order-tabs [popovertarget]').click();
      await locate('#clinic-more-statuses button').click();
      await locate('clinic-order-tabs > button.active').waitFor();
      if(full){
        for(const zoom of [80,90,100,110,125,150]){
          for(const w of [1280,1440,1920])await check(Math.round(w*100/zoom),Math.round(85000/zoom));
        }
      }
      await check(390,844);
      await locate('.clinic-mobile-status-trigger').tap();
      await locate('.clinic-sheet-option').waitFor();
      await page.touchscreen.tap(4,4);
      await locate('.clinic-sheet-option').waitFor({state:'hidden'});
      await check(1024,740);
      await check(320,640);
      await check(1440,840);
      await page.addInitScript(()=>{delete HTMLElement.prototype.hidePopover});
      await page.reload({waitUntil:'domcontentloaded'});
      await locate('clinic-order-tabs.wrapped-statuses').waitFor();
      await check(1024,740);
      const wrapped=page.locator('.wrapped-statuses > [data-action=filter]:visible');
      assert.equal(await wrapped.count(),count);
      await wrapped.last().click();
      assert(await wrapped.last().evaluate(button=>button.classList.contains('active')));
    }
    if(route==='/clinic/clinic'){
      await locate('[data-modify]').click();
      await locate('.profile-editor .down-select-trigger').click();
      await locate('.profile-editor [role=option]').waitFor();
      await page.mouse.click(3,3);
      await locate('.profile-editor [role=option]').waitFor({state:'hidden'});
      assert(await locate('.profile-editor').isVisible());
      await page.touchscreen.tap(3,3);
      await locate('.profile-editor').waitFor({state:'hidden'});
    }
    if(route==='/clinic/new'){
      await locate('[data-action=date-open][data-value=birth]').click();
      await locate('.date-picker-year').click();
      await locate('[data-action=date-month-select]').click();
      await locate('[data-action=date-select]:enabled').click();
      const id=await page.evaluate(async()=>{
        const {uploadClinicDraftFile}=await import('/portal-client.js');
        const result=await uploadClinicDraftFile(new File(['test'],'Коронка.stl'),{signal:new AbortController().signal,onProgress:()=>{}});
        return result.id;
      });
      assert.equal(id,'draft');assert.equal(upload,'test');
    }
    if(route.endsWith('/2486')){
      await locate('[data-action=cad-open-page]').click();
      const canvas=page.frameLocator('#cad-preview-frame').locator('canvas');
      await canvas.waitFor();
      await locate('.cad-loading').waitFor({state:'hidden'});
      const pixels=()=>canvas.evaluate(c=>c.toDataURL());
      const before=await pixels();
      await canvas.press('ArrowRight');
      await page.waitForTimeout(150);
      assert.ok(await pixels()!==before,'CAD did not rotate');
      await locate('[data-action=cad-close]').click();
      await Promise.all([
        page.waitForResponse(r=>r.url().endsWith('/cad-review')),
        locate('[data-action=cad-approve]').click()
      ]);
      assert.equal(decision?.action,'approve');
    }
    for(const width of full?[2560,1920,1440,1280,1024,901,900,768,430,390,360,320]:[1440,1024,390,320])await check(width,800);
    assert.deepEqual([...errors],[]);
    console.log('OK',name,route);
  }catch(e){
    console.error(name,route,e.message.slice(0,320),[...errors],(await page.locator('body').innerText()).slice(0,100));
    process.exitCode=1;
  }finally{sink.close();await page.close()}
}
async function run(name){
  const options=name==='msedge'&&process.env.EDGE_PATH?{executablePath:process.env.EDGE_PATH,headless:false,args:['--no-first-run','--disable-features=msEdgeFirstRunExperience,msEdgeSignInOnRunOnce']}:['chrome','msedge'].includes(name)?{channel:name}:{};
  const browser=await browsers[name].launch(options);
  console.log(name,browser.version());
  try{for(const route of routes)await visit(browser,name,route)}
  finally{await browser.close()}
}
await Promise.all((engines.length?engines:['chromium','firefox','webkit']).map(run));
