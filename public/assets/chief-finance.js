const endpoint='/api/chief-finance';
const money=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2});
const months=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
const dateLabel=date=>date.split('-').reverse().join('.');
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const option=(value,label,selected)=>`<option value="${safe(value)}"${value===selected?' selected':''}>${safe(label)}</option>`;
const newTab=()=>({draft:null,submitted:null,month:null,error:null,notice:null});

export function createChiefFinance({root,portalToken,isActive}){
  let token, data, pending, loadError;
  let tabs={expense:newTab(),payout:newTab()};
  let kind='expense';

  function syncSession(){
    const current=portalToken();
    if(token===current)return;
    token=current;
    data=pending=loadError=null;
    tabs={expense:newTab(),payout:newTab()};
    kind='expense';
  }

  async function request(session,body){
    const response=await fetch(endpoint,{
      method:body?'POST':'GET',cache:'no-store',
      headers:{'X-Portal-Token':session,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    const result=await response.json();
    if(!response.ok)throw Object.assign(new Error(result.error||'Не удалось выполнить запрос'),{status:response.status});
    return result;
  }

  function editor(){
    const {draft}=tabs[kind];
    const payout=kind==='payout',disabled=pending?' disabled':'';
    const choices=payout?data.employees.map(employee=>option(employee.id,
      employee.status==='active'?employee.name:`${employee.name} (неактивен)`,draft.employeeId)):
      data.categories.map(category=>option(category,category,draft.category));
    return `<form class="tech-client-form finance-editor" data-finance-form="${kind}">
      <h3>${payout?'Новая выплата':'Новый расход'}</h3>
      <fieldset${disabled}>
        <label>${payout?'Сотрудник':'Категория'}<select data-native-select name="${payout?'employeeId':'category'}" required>
          <option value="">${payout?'Выберите сотрудника':'Выберите категорию'}</option>${choices.join('')}
        </select></label>
        <label>Сумма, ₽<input name="amount" type="text" inputmode="decimal" maxlength="18" placeholder="0,00" value="${safe(draft.amount)}" required></label>
        <label>${payout?'Дата выплаты':'Дата расхода'}<input name="date" type="date" value="${safe(draft.date)}" max="${data.today}" required></label>
        ${payout?`<label>За какую дату<input name="workDate" type="date" value="${safe(draft.workDate)}" max="${safe(draft.date||data.today)}" required></label>`:''}
        <label class="finance-note">${payout?'За что выплата':'Назначение расхода'}<textarea name="note" rows="2" maxlength="300" placeholder="${payout?'Например, подготовка моделей':'Например, покупка красок'}" required>${safe(draft.note)}</textarea></label>
        <div class="tech-client-form-actions"><button type="button" class="btn outline" data-finance-action="cancel">Отмена</button>
          <button type="submit" class="btn primary">${pending===kind?'Сохраняем…':payout?'Записать выплату':'Сохранить расход'}</button></div>
      </fieldset>
    </form>`;
  }

  function journal(){
    const payout=kind==='payout';
    const month=tabs[kind].month??data.today.slice(0,7);
    const entries=payout?data.payouts:data.expenses;
    const monthKeys=[...new Set([data.today.slice(0,7),month,...entries.map(entry=>entry.date.slice(0,7))])].filter(Boolean).sort().reverse();
    const rows=entries.filter(entry=>!month||entry.date.startsWith(month))
      .sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
    const total=rows.reduce((sum,entry)=>sum+Math.round(entry.amount*100),0)/100;
    const dateOptions=monthKeys.map(key=>option(key,months.format(new Date(key+'-01T00:00:00Z')),month));
    return `<div class="finance-journal-head">
      <div><h3>Журнал</h3><p>${payout?'Выплачено':'Всего расходов'} <strong>${money.format(total)}</strong></p></div>
      <label class="finance-period">Период<select data-native-select data-finance-month>
        ${option('','За всё время',month)}${dateOptions.join('')}
      </select></label>
    </div>${rows.length?`<ul class="finance-journal" aria-label="${payout?'Выплаты сотрудникам':'Расходы лаборатории'}">
      ${rows.map(entry=>`<li>
        <time datetime="${safe(entry.date)}">${dateLabel(entry.date)}</time>
        <div class="finance-entry"><strong>${safe(payout?entry.employeeName:entry.note||entry.category)}</strong>
          ${payout?`<span>${safe(entry.note)} · за ${dateLabel(entry.workDate)}</span>`:entry.note?`<span>${safe(entry.category)}</span>`:''}
        </div><span class="finance-amount">${money.format(entry.amount)}</span>
      </li>`).join('')}
    </ul>`:`<p class="finance-empty">За выбранный период ${payout?'выплат':'расходов'} пока нет.</p>`}`;
  }

  function content(){
    return `<div class="tech-heading finance-heading"><h1>Финансы</h1>
      <button type="button" class="btn outline" data-finance-action="reload">Обновить</button>
    </div>
    <section class="tech-panel finance-panel" aria-label="Финансовые записи">
      <div class="finance-toolbar">
        <div class="tech-segment finance-switch" role="group" aria-label="Вид записей">
          ${[['expense','Расходы'],['payout','Выплаты сотрудникам']].map(([key,label])=>
            `<button type="button" class="${kind===key?'active':''}" data-finance-kind="${key}" aria-pressed="${kind===key}">${label}</button>`).join('')}
        </div>
        <button type="button" class="btn primary" data-finance-action="add" hidden></button>
      </div>
      <div data-finance-body>${body()}</div>
    </section>`;
  }

  function body(){
    const {draft,error,notice}=tabs[kind];
    return `<p class="finance-feedback" role="status">${safe(notice||(!data&&!loadError?'Загружаем журнал…':''))}</p>
      <p class="finance-feedback finance-error" role="alert">${safe(error||loadError||'')}</p>
      ${data?`${draft?editor():''}${journal()}`:''}`;
  }

  function updateControls(surface){
    for(const button of surface.querySelectorAll('[data-finance-kind]')){
      const active=button.dataset.financeKind===kind;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    }
    surface.querySelector('[data-finance-action="reload"]').disabled=Boolean(pending);
    const add=surface.querySelector('[data-finance-action="add"]');
    add.hidden=!data||Boolean(tabs[kind].draft);
    add.disabled=Boolean(pending);
    add.textContent=kind==='payout'?'Добавить выплату':'Добавить расход';
  }

  function render(focus){
    const surface=isActive()&&root().querySelector('[data-chief-finance]');
    if(!surface)return;
    updateControls(surface);
    surface.querySelector('[data-finance-body]').innerHTML=body();
    if(focus)surface.querySelector(focus)?.focus({preventScroll:true});
  }

  async function load(force=false){
    syncSession();
    if(!isActive())return;
    if(pending||(!force&&(data||loadError))){
      const surface=root().querySelector('[data-chief-finance]');
      if(surface)updateControls(surface);
      return;
    }
    const session=token;
    pending='load';
    loadError=null;
    render();
    try{
      const next=await request(session);
      if(session!==portalToken())return;
      data=next;
    }catch(failure){
      if(session===portalToken())loadError=failure.status?failure.message:'Не удалось загрузить журнал. Нажмите «Обновить».';
    }finally{
      if(session===portalToken()){pending=null;render();}
    }
  }

  async function save(form){
    const savedKind=kind;
    const tab=tabs[savedKind];
    if(pending||!data||!tab.draft)return;
    const values=Object.fromEntries(new FormData(form));
    const session=token;
    const amount=Number(values.amount.trim().replace(',','.'));
    if(!/^\d+(?:[.,]\d{1,2})?$/.test(values.amount.trim())||amount<=0||amount>1e9){
      tab.error='Укажите сумму от 0,01 до 1 000 000 000 ₽ с точностью до копеек.';
      render('[name="amount"]');
      return;
    }
    const fields={...values,type:savedKind,amount,note:values.note.trim()};
    const signature=JSON.stringify(fields);
    if(tab.submitted?.signature!==signature)tab.submitted={signature,id:crypto.randomUUID()};
    pending=savedKind;
    tab.notice=tab.error=loadError=null;
    render();
    let accepted=false;
    try{
      await request(session,{...fields,version:data.version,entryId:tab.submitted.id});
      if(session!==portalToken())return;
      accepted=true;
      tab.notice=savedKind==='payout'?'Выплата записана.':'Расход сохранён.';
      if(tab.month!=='')tab.month=fields.date.slice(0,7);
      tab.draft=tab.submitted=null;
      const refreshed=await request(session);
      if(session===portalToken())data=refreshed;
    }catch(failure){
      if(session!==portalToken())return;
      if(accepted)loadError='Не удалось обновить журнал. Нажмите «Обновить».';
      else tab.error=failure.status?failure.message:'Не удалось сохранить запись. Проверьте подключение и повторите.';
      if(failure.status===409&&!accepted){
        try{
          const fresh=await request(session);
          if(session!==portalToken())return;
          data=fresh;
          tab.error='Журнал обновился. Проверьте введённые данные и повторите сохранение.';
        }catch{/* Keep the draft and the original error. */}
      }
    }finally{
      if(session===portalToken()){
        pending=null;
        render(kind===savedKind?(accepted?'[data-finance-action="add"]':'[data-finance-form] button[type="submit"]'):null);
      }
    }
  }

  document.addEventListener('click',event=>{
    const control=event.target.closest?.('[data-chief-finance] button');
    if(!isActive()||!control)return;
    if(control.dataset.financeKind){
      if(kind!==control.dataset.financeKind){
        kind=control.dataset.financeKind;
        render();
      }
      return;
    }
    if(pending)return;
    const tab=tabs[kind];
    if(control.dataset.financeAction==='reload')void load(true);
    if(control.dataset.financeAction==='add'){
      tab.draft={date:data.today,workDate:data.today,note:'',amount:''};
      tab.error=tab.notice=null;
      render(kind==='payout'?'[name="employeeId"]':'[name="category"]');
    }
    if(control.dataset.financeAction==='cancel'){
      tab.draft=tab.submitted=tab.error=null;
      render('[data-finance-action="add"]');
    }
  });

  function updateDraft(event){
    const field=event.target;
    const {draft}=tabs[kind];
    if(!isActive()||!draft||!field.closest?.('[data-finance-form]')||!field.name)return;
    if(field.name==='date'&&kind==='payout'){
      const workDate=field.form.elements.workDate;
      workDate.max=field.value||data.today;
      if(draft.workDate===draft.date)draft.workDate=workDate.value=field.value;
    }
    draft[field.name]=field.value;
  }
  document.addEventListener('input',updateDraft);
  document.addEventListener('change',event=>{
    updateDraft(event);
    if(isActive()&&event.target.matches('[data-finance-month]')){
      tabs[kind].month=event.target.value;
      render('[data-finance-month]');
    }
  });
  document.addEventListener('submit',event=>{
    if(!isActive()||!event.target.matches('[data-finance-form]'))return;
    event.preventDefault();
    void save(event.target);
  });

  return {load,markup:()=>{
    syncSession();
    return `<div class="chief-finance" data-chief-finance>${content()}</div>`;
  }};
}
