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
  files:[],messages:[],orderHistory:orders.flatMap(order=>['Подготовка','Подготовка','Изготовление'].map((to,i)=>({
    id:order.id+'-'+i,orderId:order.id,action:'stage_changed',actorRole:'technician',at:'2026-12-12T11:52:02Z',from:'Новый',to
  })))};

const report=buildOwnerReport(snapshot,{version:0,costs:{},expenses:[],targets:{},audit:[]},reportingPeriod('2026-12-01','2026-12-31',new Date('2027-01-01T12:00Z')));
const full=process.argv.includes('--full');
const browsers={chromium,firefox,webkit,chrome:chromium,msedge:chromium};
const engines=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const routes=['/clinic/orders','/clinic/new','/clinic/clinic','/clinic/orders/2486','/technician/overview',
  '/technician/production','/technician/leads','/technician/orders','/technician/analytics','/technician/tasks','/technician/team','/worker/overview','/owner/overview','/support.html'];
if(full)routes.push('/clinic/home','/clinic/messages','/technician/pulse','/worker/orders','/worker/tasks','/owner/finance');
const clinicMenus=new WeakMap();
async function visit(browser,name,route){
  const role=route.split('/')[1],errors=new Set();
  const page=await browser.newPage({viewport:{width:1440,height:840},locale:'ru-RU',serviceWorkers:'block',colorScheme:'dark',hasTouch:route==='/clinic/clinic'||route==='/clinic/orders'||role==='worker'||role==='technician'});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.add(e.stack?.slice(0,320)||e.message));
  await page.addInitScript(()=>{
    if(window===window.top){
      localStorage.setItem('create-dental-theme','dark');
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
    if(n.endsWith('/files')&&n.startsWith('/api/orders/')&&role==='clinic')return r.fulfill({json:{
      folderUrl:'https://example.invalid/order',files:[{id:'test',name:'Скан верхней челюсти.stl',size:245760}]
    }});
    if(role==='technician'&&n==='/api/chief/conversations'){
      return r.fulfill({json:{conversations:Array.from({length:35},(_,i)=>({id:'demo'+i,
        name:i?'Клиника '+i:'Стоматологическая клиника доктора Сергея Константиновича',lastMessage:'Здравствуйте!'}))}});
    }
    if(role==='technician'&&n.startsWith('/api/chief/conversations/')){
      return r.fulfill({json:{messages:Array.from({length:60},(_,i)=>({text:'Сообщение '+i,time:'2026-12-15T12:00:00Z',from:'client'}))}});
    }
    if(n==='/api/support/conversations')return r.fulfill({json:{conversations:[{id:'demo',lastMessage:'Проверка'}]}});
    if(n==='/api/owner/report')return r.fulfill({json:report});
    if(n.endsWith('/cad-preview-link'))return r.fulfill({json:{url:origin+'/cad-preview.html?token=sample'}});
    if(n==='/api/cad-preview/sample')return r.fulfill({path:'public/assets/cad-example.html'});
    if(n==='/api/uploads/init')return r.fulfill({json:{mode:'direct',href:origin+'/api/disk',uploadId:'draft'}});
    if(n==='/api/disk')return r.continue();
    if(n.endsWith('/cad-review'))decision=r.request().postDataJSON();
    if(n==='/api/uploads/draft/complete')return r.fulfill({json:{id:'draft'}});
    if(role==='worker'&&n==='/api/payroll')return r.fulfill({json:{employee:{role:'cam',rank:1},rates:[],accruals:[]}});
    if(role==='worker'&&n.startsWith('/api/')){
      const employee={...snapshot.employees[0],originalName:'Андрей Левин',specialty:'Зубной техник'};
      const orderOverrides={'CD-2486':{assignee:employee.name,frameTechnician:employee.name,stage:'Моделирование'}};
      const today=new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'});
      return r.fulfill({json:{...snapshot,orders:[{...orders[0],date:today}],employees:[employee],orderOverrides,user:{role,subjectId:employee.id,displayName:employee.name}}});
    }
    if(role==='technician'&&n==='/api/chief/leads')return r.fulfill({json:{leads:[{
      id:'demo',name:'Николай Александрович Примеров',clinic:'Стоматологическая клиника',address:'Москва, улица Экспериментальная, 23',
      phone:'+7 (999) 000-00-00 / +7 (999) 000-00-01; +7 (999) 000-00-02',website:'https://example.invalid',map:'https://example.invalid',
      tags:[],history:[],status:'unprocessed',communications:[]
    }]}});
    if(role==='technician'&&n.startsWith('/api/'))return r.fulfill({json:{
      ...snapshot,
      orders:route==='/technician/orders'?[0,1,3,5].map(days=>({
        ...orders[1],id:'CD-'+(7000+days),date:new Date(Date.now()+days*86400000).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})
      })):orders,
      clients:[{...clinic,approved:true,telegramCode:'CD-CL-00000000',contact:'Пётр Александрович Примеров',phone:'+79990000000'}],
      employees:[{...snapshot.employees[0],phone:'+79990000000',email:'demo@example.invalid'}],
      tasks:[{id:'t',canDelete:true,assigneeName:'Андрей Александрович Левин',assigneeId:'demo',title:'Проверить прилегание коронки',
        description:'Сверить границы с фото',status:'backlog',priority:'high',createdAt:'2026-12-16',dueDate:'2026-12-18',orderId:orders[0].id}],
      user:{role,subjectId:'chief',displayName:clinic.name}
    }});
    if(n.startsWith('/api/'))return r.fulfill({json:{...snapshot,user:{role,subjectId:'demo',displayName:clinic.name}}});
    const file=n===route||n==='/technician/leads/demo'?(role==='owner'?'owner.html':role==='support.html'?'support.html':'index.html'):n==='/favicon.ico'?'public/assets/favicon.ico':n.startsWith('/assets/')?'public'+n:n.slice(1);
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
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
    assert.equal(await page.locator('[data-theme-toggle]').count(),0);
    if(role==='technician'){
      const unchanged=['/technician/orders','/technician/pulse'].includes(route);
      assert.equal(await page.locator('.tech-shell[data-chief-workspace]').count(),unchanged?0:1);
    }
    if(route==='/technician/production'){
      const columns=page.locator('.production-column');
      assert.equal(await columns.count(),4);
      const cards=()=>page.locator('.production-card').evaluateAll(items=>items.map(i=>i.dataset.techOrder).sort());
      const ids=await cards();
      assert(ids.length);
      await locate('[data-chief-lanes]').click();
      assert.equal(await columns.count(),12);
      assert(await columns.evaluateAll(lanes=>lanes.every(lane=>{
        const label=lane.querySelector('header span').textContent;
        return [...lane.querySelectorAll('.production-card-status')].every(el=>el.textContent===label);
      })),'Production card stage differs from its lane');
      assert.deepEqual(await cards(),ids);
      await locate('[data-chief-lanes]').click();
      assert.equal(await columns.count(),4);
    }
    if(route==='/technician/tasks'){
      await locate('.task-searchbar .down-select:has([data-task-employee-filter]) .down-select-trigger').waitFor();
      await locate('[data-task-edit]').click();
      assert.equal(await locate('#tech-task-form [name=linkedOrder]').inputValue(),orders[0].id.replace(/^CD-/, ''));
      await locate('.task-create-backdrop').click({position:{x:4,y:4}});
      await locate('#tech-task-form').waitFor({state:'detached'});
      await locate('.task-card .task-initials').waitFor();
      await locate('[data-chief-task-view=list]').click();
      await locate('.task-board.is-list .task-card').waitFor();
      await locate('[data-chief-task-view=board]').click();
      await locate('.task-board:not(.is-list) .task-card').waitFor();
    }
    if(route==='/technician/analytics'){
      const active=locate('#tech-sidebar [data-tech-page="analytics"][aria-current="page"]');
      const colors=()=>active.evaluate(el=>[getComputedStyle(el).backgroundColor,
        getComputedStyle(el.querySelector('span')).color,getComputedStyle(el.querySelector('svg')).color]);
      const selected=['rgb(23, 23, 23)','rgb(255, 255, 255)','rgb(255, 255, 255)'];
      await active.waitFor();
      assert.deepEqual(await colors(),selected);
      await active.hover();
      assert.ok(await active.evaluate(el=>el.matches(':hover')));
      assert.deepEqual(await colors(),selected,'Hover must preserve active menu contrast');
      await page.mouse.move(450,8);
      assert.deepEqual(await colors(),selected);
    }
    if(route==='/clinic/orders'||route==='/technician/orders'){
      const sidebar=locate(role==='clinic'?'#sidebar':'#tech-sidebar');
      const menu=await sidebar.evaluate(el=>{
        const active=el.querySelector('.nav-link.active'),style=getComputedStyle(active);
        const box=node=>{
          const {x,width,height}=node.getBoundingClientRect();
          return [x,width,height];
        };
        return [el.offsetWidth,box(el.querySelector('.portal-logo')),el.querySelector('nav').offsetTop,
          box(active),box(active.querySelector('svg')),style.fontSize,style.fontWeight,
          style.color,style.backgroundColor,style.borderRadius,style.gap];
      });
      if(role==='clinic')clinicMenus.set(browser,menu);
      else {
        assert.equal(clinicMenus.get(browser)[0],203,'Keep the existing clinic sidebar');
        assert.equal(menu[0],256);
        assert.deepEqual(menu[1].slice(1),[132,58]);
        assert.deepEqual(menu[3],[13,229,41]);
        assert.deepEqual(menu[4].slice(1),[18,18]);
        assert.equal(menu[5],'14px');
        assert.deepEqual(menu.slice(7),['rgb(255, 255, 255)','rgb(23, 23, 23)','10px','12px']);
        assert.deepEqual(await sidebar.locator('nav > .nav-link').evaluateAll(list=>list.map(a=>a.dataset.techPage)),['overview','orders','tasks','staff-messages']);
        await sidebar.locator('.chief-find-trigger').click();
        await locate('.chief-finder input').fill('клиентская');
        assert.equal(await page.locator('.chief-finder a:visible').count(),1);
        await page.mouse.click(5,5);
        await locate('.chief-finder').waitFor({state:'hidden'});
        await page.keyboard.press('Control+k');
        await locate('.chief-finder[open]').waitFor();
        await page.touchscreen.tap(5,5);
        await locate('.chief-finder').waitFor({state:'hidden'});
        await sidebar.locator('.sidebar-collapse-toggle').click();
        await sidebar.locator('summary[data-sidebar-label="CRM"]').click();
        await sidebar.locator('.nav-link.active').waitFor();
        await page.mouse.click(400,6);
        await sidebar.locator('.nav-link.active').waitFor({state:'hidden'});
        await sidebar.locator('.sidebar-collapse-toggle').click();
        await sidebar.locator('.nav-link.active').waitFor();
      }
    }
    if(route==='/technician/orders'){
      const colors={today:'rgb(48, 52, 56)',tomorrow:'rgb(252, 235, 234)',soon:'rgb(255, 244, 215)',later:'rgb(237, 246, 239)'};
      for(const mode of ['grouped','list']){
        await locate('[data-tech-order-view='+mode+']').click();
        for(const [tone,color] of Object.entries(colors)){
          const date=locate('.tech-orders-table-'+mode+' .order-due-date.due-'+tone);
          await date.waitFor();
          const actual=await date.evaluate(d=>getComputedStyle(d.closest('.tech-order-group-summary')||d.closest('td')).backgroundColor);
          assert.equal(actual,color,mode+' row lost deadline color for '+tone);
        }
        if(mode==='grouped'){
          await locate('.tech-order-group-summary:has(.due-today) .tech-order-group-chevron').click();
          const child=locate('.tech-order-child-row .due-today');
          assert.equal(await child.evaluate(d=>getComputedStyle(d.closest('td')).backgroundColor),colors.today);
        }
        for(const width of [1024,1440]){
          await check(width,800);
          assert(await locate('.tech-orders-table tbody').evaluate(body=>{
            const rows=[...body.rows];
            return rows.length>=4&&rows.every((row,index)=>{
              const child=row.classList.contains('tech-order-child-row');
              const expanded=row.querySelector('.tech-order-group-chevron[aria-expanded=true]');
              const radius=getComputedStyle(row);
              const prev=rows[index-1]?.getBoundingClientRect(),rect=row.getBoundingClientRect();
              return (!prev||Math.abs(rect.top-prev.bottom-(child?0:8))<1)&&
                radius.borderTopLeftRadius===(child?'0px':'12px')&&
                radius.borderBottomRightRadius===(expanded||child&&!row.classList.contains('tech-order-child-last')?'0px':'12px');
            });
          }),mode+' order spacing or shared corners at '+width+'px');
        }
      }
    }
    if(route==='/technician/overview'){
      await check(320,660);
      await locate('.mobile-bottom-nav [data-tech-action=menu]').tap();
      await locate('#chief-mobile-menu[open]').waitFor();
      await page.touchscreen.tap(3,3);
      await locate('#chief-mobile-menu').waitFor({state:'hidden'});
      await locate('.mobile-bottom-nav [data-tech-page=orders]').tap();
      await locate('.chief-order-card').waitFor();
      await locate('#tech-search').fill('Волкова');
      await page.locator('.clinic-mobile-status-trigger b').filter({hasText:/^1$/}).waitFor();
      await locate('.clinic-mobile-filter-trigger').tap();
      await locate('[data-sheet-field=clinic]').tap();
      await page.mouse.click(3,3);
      await locate('.clinic-sheet-fields').waitFor();
      await page.touchscreen.tap(3,3);
      await locate('dialog.cp-sheet').waitFor({state:'hidden'});
      await locate('[data-chief-order-actions]').tap();
      await locate('#chief-order-actions-sheet[open]').waitFor();
      await page.mouse.click(3,3);
      await locate('#chief-order-actions-sheet').waitFor({state:'hidden'});
      await locate('.chief-order-card-link').tap();
      await locate('.chief-chart summary').tap();
      for(const button of await page.locator('.order-detail-header-actions button,.parent-card-actions button').all()){
        assert(await button.evaluate(el=>el.offsetWidth>=125&&el.scrollWidth<=el.clientWidth+1),'Order action label has insufficient space');
      }
      await check(320,660);
      assert(await locate('.chief-chart[open] .tooth-chart').evaluate(el=>el.getBoundingClientRect().width>=200));
      await check(1200,840);
      await locate('.tech-order-service-body > .tech-order-service-chart').waitFor();
      await check(1024,768);
      assert(await locate('.tech-heading h1').evaluate(h=>h.clientWidth>=260&&h.scrollWidth<=h.clientWidth+1),'Order title squeezed by toolbar');
      await locate('#tech-sidebar [data-tech-page=orders]').click();
      await locate('.tech-orders-table-wrap').waitFor();
      await locate('.chief-column-nav button:last-child').click();
      await page.waitForFunction(()=>document.querySelector('.tech-orders-table-wrap')?.scrollLeft>0);
      await locate('.chief-column-nav button:first-child').click();
      await page.waitForFunction(()=>document.querySelector('.tech-orders-table-wrap')?.scrollLeft===0);
      const stage=locate('.tech-order-group-summary .tech-stage');
      assert(await stage.evaluate(el=>{
        el.textContent='Прием заказа · Производство завершено';
        const word=document.createRange();
        const offset=el.textContent.indexOf('Производство');
        word.setStart(el.firstChild,offset);
        word.setEnd(el.firstChild,offset+'Производство'.length);
        return word.getClientRects().length===1&&el.scrollWidth<=el.clientWidth+1;
      }),'Order stage breaks inside a word');
      await locate('[data-tech-order-view=list]').click();
      assert(await locate('.tech-orders-table-wrap').evaluate(el=>getComputedStyle(el).overflowX==='auto'&&
        [...el.querySelectorAll('th,td:nth-child(3),td:nth-child(7)')].every(cell=>cell.scrollWidth<=cell.clientWidth+1)),
        'Order list headers or dates are clipped');
      await locate('[data-tech-order-view=grouped]').click();
      await check(1440,900);
      await locate('.chief-column-nav').waitFor({state:'hidden'});
      await locate('#tech-sidebar summary[data-sidebar-label=CRM]').click();
      await locate('#tech-sidebar [data-tech-page=clients]').click();
      await locate('.tech-client-table td').waitFor();
      for(const width of [1470,1366,1280,912,901,1024]){
        await check(width,768);
        assert(await locate('.tech-client-table').evaluate(table=>
          table.scrollWidth<=table.clientWidth+1&&[...table.querySelectorAll('th,td:nth-child(2) small')].every(el=>{
            const range=document.createRange();range.selectNodeContents(el);
            return range.getClientRects().length===1&&el.scrollWidth<=el.clientWidth+1;
          })),'Clinic table overflows or column headers or phone wrap');
        assert(await locate('.tech-client-layout .tech-table-wrap').evaluate(view=>
          view.scrollWidth<=view.clientWidth+1&&[...view.querySelectorAll('.tech-client-actions button')].every(b=>
            b.offsetWidth>0&&b.getBoundingClientRect().right<=view.getBoundingClientRect().right+1)),
          width+'px clinic actions must fit without scrolling');
      }
      await locate('.desk-table button[data-directory-id]').click();
      await locate('.desk-pair').waitFor();
      await locate('button[data-directory-id=""]').click();
      await locate('[data-desk-tab=doctors]').click();
      await locate('[data-desk-tab=clinics]').click();
      // Also exercise the scroll controls when the table is embedded below its minimum width.
      await locate('.tech-client-layout .tech-table-wrap').evaluate(view=>{view.style.maxWidth='500px'});
      await locate('.chief-column-nav button:last-child').click();
      await page.waitForFunction(()=>document.querySelector('.tech-client-layout .tech-table-wrap')?.scrollLeft>0);
      await locate('#tech-sidebar [data-tech-page=messages]').click();
      await locate('#chief-chat-form input[name=text]').waitFor();
      assert(await locate('[data-tech-conversation=demo0] strong').evaluate(el=>
        el.clientWidth>=el.scrollWidth-1&&el.clientHeight>=el.scrollHeight-1),'Clinic name clipped in chat list');
      await locate('[data-chief-dialog-search]').fill('Клиника 31');
      assert.equal(await page.locator('[data-tech-conversation]:visible').count(),1);
      await locate('[data-chief-dialog-search]').fill('');
      await locate('[data-tech-conversation=demo31]').click();
      await locate('#chief-chat-bubbles[data-conversation-id=demo31] .bubble').waitFor();
      assert(await locate('.chief-messages').evaluate(panel=>{
        const list=panel.querySelector('.contacts'),history=panel.querySelector('#chief-chat-bubbles');
        const form=panel.querySelector('#chief-chat-form').getBoundingClientRect();
        return list.scrollTop>0&&list.scrollHeight>list.clientHeight&&history.scrollHeight>history.clientHeight&&
          form.bottom<=Math.min(innerHeight,panel.getBoundingClientRect().bottom)&&form.top>=history.getBoundingClientRect().bottom-1;
      }),'Long clinic list hides reply form or loses scroll position');
      await locate('#tech-sidebar [data-tech-page=overview]').click();
      await check(1440,900);
      await locate('.tech-revenue-kpis').waitFor();
      for(const metric of ['potential','revenue']){
        await locate('[data-tech-metric="'+metric+'"]').click();
        const values=await page.locator('.tech-month-value').allTextContents();
        const empty=values.every(text=>!/[1-9]/.test(text));
        assert.equal(await locate('.chief-empty-chart').isVisible(),empty);
        assert.equal(await locate('.tech-bar-track').isVisible(),!empty);
        assert.equal(await page.locator('.chief-trend circle').count(),empty?0:12);
      }
    }
    if(['/technician/leads','/technician/tasks','/technician/team'].includes(route)){
      for(const width of [901,1024,1280,1470]){
        await check(width,768);
        if(route==='/technician/leads'){
          const phones=page.locator('.chief-lead-table tbody .chief-lead-phone a');
          await phones.first().waitFor();
          assert.deepEqual(await phones.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
            ['tel:+79990000000','tel:+79990000001','tel:+79990000002'],'Lead phone numbers must have separate dial links');
          assert(await locate('.chief-lead-table').evaluate(table=>
            table.scrollWidth<=table.clientWidth+1&&[...table.querySelectorAll('tbody .chief-lead-contact-action span')]
              .every(el=>el.offsetHeight<=24&&el.scrollWidth<=el.clientWidth+1)),width+'px lead actions wrap or overflow');
        }else if(route==='/technician/tasks'){
          assert(await locate('.task-card').evaluate(card=>
            card.getBoundingClientRect().right<=card.closest('.task-column').getBoundingClientRect().right+1&&
            card.scrollWidth<=card.clientWidth+1),width+'px task card exceeds its column');
        }else{
          assert(await locate('.tech-employee-table tbody td').evaluate(cell=>{
            const table=cell.closest('table');
            const view=table.closest('.tech-table-wrap');
            return cell.clientWidth>=110&&table.scrollWidth<=table.clientWidth+1&&view.scrollWidth<=view.clientWidth+1;
          }),width+'px employee name squeezed or actions overflow');
        }
      }
    }
    if(route==='/technician/leads'){
      assert.deepEqual(await page.locator('.lead-directory thead th').allTextContents(),['Клиника','Контакт','Статус','Следующее действие']);
      await locate('.chief-lead-name').click();
      await locate('.chief-lead-contacts .chief-lead-phone a').waitFor();
      for(const width of [951,1024,1280,1470]){
        await check(width,768);
        assert(await page.locator('.chief-lead-contacts .chief-lead-phone a span').evaluateAll(phones=>
          phones.length===3&&phones.every(el=>el.offsetHeight<=24&&el.scrollWidth<=el.clientWidth+1)),
          width+'px phone number wraps in lead details');
      }
      const cardPath='/technician/leads/demo';
      const verifyLead=async()=>{
        await locate('.chief-lead-contacts').waitFor();
        assert.equal(new URL(page.url()).pathname,cardPath);
        assert.equal(await locate('main h1').innerText(),'Стоматологическая клиника');
        assert.equal(await locate('.lead-contact-person strong').innerText(),'Николай Александрович Примеров');
        await locate('[data-next-contact] input').waitFor();
        await locate('[data-new-log]').click();
        await locate('[data-lead-communication] textarea').waitFor();
      };
      await page.reload();
      await verifyLead();
      await page.goto(origin+cardPath+'?role=technician&page=orders');
      await verifyLead();
      await locate('.chief-lead-back').click();
      await locate('.chief-lead-name').waitFor();
      await page.goBack();
      await verifyLead();
      await page.goForward();
      await locate('.chief-lead-name').waitFor();
    }
    if(route==='/worker/overview'){
      await check(320,660);
      await locate('.mobile-bottom-nav [data-worker-page=orders]').tap();
      const card=locate('.worker-mobile-order-card:has(.due-today)');
      await card.waitFor();
      assert.equal(await card.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
      await locate('.clinic-mobile-filter-trigger').tap();
      await locate('[data-sheet-field=clinic]').tap();
      await page.touchscreen.tap(3,3);
      await locate('.clinic-sheet-fields').waitFor();
      await page.mouse.click(3,3);
      await locate('dialog.cp-sheet').waitFor({state:'hidden'});
      await locate('#tech-search').fill('нет такого номера');
      await locate('[data-worker-clear]').tap();
      await card.tap();
      await locate('.wp-chart summary').tap();
      await check(320,660);
      assert(await locate('.wp-chart[open] .tooth-chart').evaluate(chart=>{
        const text=chart.closest('.tech-order-service-body').querySelector('dl').getBoundingClientRect();
        return chart.getBoundingClientRect().top>=text.bottom;
      }),'Worker tooth chart overlaps service text');
      await check(1200,840);
      await locate('.tech-order-service-body > .tech-order-service-chart').waitFor();
      await locate('#worker-sidebar [data-worker-page=overview]').click();
      await locate('.worker-stats').waitFor();
    }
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
      assert.equal(await locate('.clinic-sheet-option.selected').evaluate(b=>getComputedStyle(b).backgroundColor),'rgba(0, 0, 0, 0)');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'clinic-sheet-title');
      await page.touchscreen.tap(4,4);
      await locate('.clinic-sheet-option').waitFor({state:'hidden'});
      await locate('[data-mobile-ui=filters]').tap();
      await locate('[data-sheet-field=status]').tap();
      await locate('.clinic-sheet-options').waitFor();
      await page.touchscreen.tap(4,4);
      await locate('.clinic-sheet-fields').waitFor();
      await page.mouse.click(4,4);
      await locate('.cp-sheet').waitFor({state:'hidden'});
      await locate('.clinic-mobile-status-trigger').tap();
      await locate('[data-sheet-value="Все"]').tap();
      await locate('.cp-order').tap();
      await locate('.cp-detail').waitFor();
      assert.match(await locate('.cp-overview-head').innerText(),/10\.12\.2026/);
      await locate('.cp-work summary').tap();
      await locate('.cp-work[open] ol').waitFor();
      await locate('[data-mobile-ui=order-actions]').tap();
      await locate('.cp-menu [data-action=request-edit]').tap();
      await locate('.client-request-dialog textarea').tap();
      await page.touchscreen.tap(4,4);
      await locate('.client-request-dialog').waitFor({state:'hidden'});
      await locate('.cp-teeth summary').tap();
      await locate('.cp-teeth[open] .tooth-chart svg').waitFor();
      assert(await locate('.cp-teeth .tooth-chart').evaluate(el=>el.getBoundingClientRect().width>=200));
      await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
      await check(390,844);
      assert(await locate('.cp-order-nav').evaluate(el=>el.getBoundingClientRect().top>=-1));
      await locate('[data-action=detail-tab][data-value="История"]').tap();
      assert.equal(await page.locator('.cp-event-meta').count(),1);
      assert.equal(await page.locator('.cp-change').count(),2);
      assert.equal(await locate('.cp-change small').innerText(),'×2');
      await locate('[data-action=detail-tab][data-value="Файлы"]').tap();
      await locate('[data-cp-download=test]').waitFor();
      assert(await locate('.cp-file-actions').evaluate(el=>Math.abs(el.firstElementChild.offsetWidth-el.lastElementChild.offsetWidth)<2));
      await locate('.cp-order-nav .back-link').tap();
      await page.locator('.cp-order').nth(1).tap();
      await locate('.cp-overview').waitFor();
      await locate('.cp-order-nav .back-link').tap();
      await locate('.mobile-bottom-nav [data-action=menu]').tap();
      await locate('.cp-menu [data-page=clinic]').waitFor();
      await page.touchscreen.tap(4,4);
      await locate('.cp-sheet').waitFor({state:'hidden'});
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
      await check(320,660);
      await locate('[data-cp=staff]').tap();
      await locate('.cp-find input').fill('ортопед левин');
      await locate('.people [data-cp=doctor]').waitFor();
      await locate('.cp-find input').fill('фамилия отсутствует');
      await locate('[data-cp=clear]').tap();
      await locate('.people [data-cp=doctor]').waitFor();
      await locate('[data-cp=back]').tap();
      await check(1440,840);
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
