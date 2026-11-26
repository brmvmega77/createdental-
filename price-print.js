import {productionBatchRule,promoPriceForSelection} from './work-catalog.js';

// A clinic sheet uses the saved catalogue and that clinic's current special prices.
export function buildClinicPriceCatalog(data){
  return structuredClone(data.workCatalog||[]).map(category=>({...category,options:(category.options||[]).map(option=>{
    const service=typeof option==='string'?{name:option,price:null,productionDays:null}:option;
    const special=promoPriceForSelection(data.promoPrices,category.name,service.name);
    return {...service,price:special??service.price};
  })}));
}

let printInProgress=false;

const escapeValue=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const rublesValue=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?new Intl.NumberFormat('ru-RU').format(Number(value))+' ₽':'По запросу';
const dayLabel=days=>{
  if(days===null||days===undefined||days==='')return 'Срок уточняется';
  const number=Number(days),last=number%10,teens=number%100>=11&&number%100<=14;
  return `${number} ${!teens&&last===1?'рабочий день':!teens&&last>=2&&last<=4?'рабочих дня':'рабочих дней'}`;
};
const deadlineMarkup=(category,option)=>{
  const days=typeof option==='string'?null:option?.productionDays;
  const batch=productionBatchRule(category?.name,typeof option==='string'?option:option?.name);
  if(!batch)return dayLabel(days);
  return `<div class="price-print-terms"><span class="price-print-quantity">≤ ${batch.limit} ед.</span><span>${dayLabel(days)}</span><span class="price-print-quantity">${batch.limit+1}+ ед.</span><span>${dayLabel(batch.largeDays)}</span></div>`;
};

function markup(catalog,logo){
  const categories=(catalog||[]).filter(category=>String(category?.name||'').trim()&&(category.options||[]).length);
  const date=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Europe/Moscow'}).format(new Date());
  const sections=categories.map((category,index)=>`<section class="price-print-section" aria-labelledby="price-section-${index}">
    <table class="price-print-table" aria-labelledby="price-section-${index}">
      <colgroup><col class="price-print-service-col"><col class="price-print-price-col"><col></colgroup>
      <thead>
        <tr class="price-print-category"><td colspan="3"><h2 id="price-section-${index}">${escapeValue(category.name)}</h2></td></tr>
        <tr class="price-print-columns"><th scope="col">Услуга</th><th class="price-print-amount" scope="col">Цена</th><th scope="col">Срок производства</th></tr>
      </thead>
      <tbody>${category.options.map(option=>`<tr class="price-print-row">
        <td>${escapeValue(typeof option==='string'?option:option.name||'Без названия')}</td>
        <td class="price-print-amount">${rublesValue(typeof option==='string'?null:option.price)}</td>
        <td class="price-print-deadline">${deadlineMarkup(category,option)}</td>
      </tr>`).join('')}</tbody>
    </table>
  </section>`).join('');
  return `<article class="price-print-paper">
    <header class="price-print-hero">
      <div><h1>Прайс на услуги</h1><p>Версия от ${date}</p></div>
      <img class="price-print-brand" src="${escapeValue(logo)}" alt="Create Dental">
    </header>
    <main>${sections||'<p>Услуги пока не добавлены.</p>'}</main>
    <footer class="price-print-contact"><a href="mailto:orders@createdental.io">orders@createdental.io</a><a href="https://createdental.io">createdental.io</a></footer>
  </article>`;
}

// Keep the price sheet in its own document: cabinet work-order print rules
// intentionally hide every body child except .order-print-root.
const printStyles=`
:root{color-scheme:light;--ink:#333;--muted:#626262;--line:#dedede;--surface:#f4f4f4;font-family:Inter,ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
@page{
  size:A4 portrait;
  margin:14mm 14mm 13mm;
  @top-left{content:""}
  @top-center{content:""}
  @top-right{content:""}
  @bottom-left{content:"Create Dental";font:500 8pt Inter,system-ui,sans-serif;color:#626262}
  @bottom-center{content:""}
  @bottom-right{content:counter(page) " / " counter(pages);font:500 8pt Inter,system-ui,sans-serif;color:#626262}
}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:var(--ink);font-size:9pt;line-height:1.4}
.price-print-paper{width:100%;margin:0}
.price-print-hero{display:flex;align-items:center;justify-content:space-between;gap:8mm;padding-bottom:6mm;margin-bottom:6mm;border-bottom:1px solid var(--line);break-inside:avoid;break-after:avoid}
.price-print-brand{display:block;width:38mm;height:15mm;object-fit:contain}
h1{font-size:27pt;line-height:1.1;font-weight:750;letter-spacing:-.03em;margin:0 0 2mm}
.price-print-hero p{margin:0;color:var(--muted);font-size:9pt;font-variant-numeric:tabular-nums}
.price-print-section{break-inside:avoid}
.price-print-section+.price-print-section{margin-top:5mm}
h2{font-size:12pt;font-weight:700;line-height:1.25;letter-spacing:-.015em;margin:0;overflow-wrap:anywhere}
.price-print-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
.price-print-service-col{width:53%}
.price-print-price-col{width:17%}
thead{display:table-header-group;break-inside:avoid;break-after:avoid}
.price-print-category td{padding:2.6mm 3mm;background:var(--surface);border:1px solid var(--line);border-radius:2.2mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.price-print-columns th{padding:2mm 3mm 1.6mm;border-bottom:1px solid var(--line);text-align:left;color:var(--muted);font-size:8pt;font-weight:600}
.price-print-columns th.price-print-amount,.price-print-amount{text-align:right}
.price-print-row td{vertical-align:top;border-bottom:1px solid var(--line);padding:1.9mm 3mm;overflow-wrap:anywhere}
.price-print-row .price-print-amount{font-weight:650;white-space:nowrap;font-variant-numeric:tabular-nums}
.price-print-deadline{color:var(--muted);font-size:8.5pt}
.price-print-terms{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.65mm 2.4mm}
.price-print-quantity{font-weight:600;white-space:nowrap}
tr{break-inside:avoid;page-break-inside:avoid}
.price-print-contact{display:flex;justify-content:space-between;flex-wrap:wrap;gap:3mm;margin-top:5mm;padding:3mm;border:1px solid var(--line);border-radius:2.2mm;font-size:8pt;break-inside:avoid}
.price-print-contact a{color:var(--ink);text-decoration:none}
`;

export function openPricePrint({catalog,logo='/assets/create-dental-logo.png',onError=()=>{}}={}){
  if(printInProgress)return false;
  printInProgress=true;
  const frame=document.createElement('iframe');
  frame.className='price-print-frame';frame.title='Прайс на услуги Create Dental';
  // Offscreen, rather than display:none, so browsers can lay out and print it.
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;pointer-events:none';
  frame.setAttribute('aria-hidden','true');
  document.body.append(frame);
  const printWindow=frame.contentWindow;
  const finish=()=>{printWindow?.removeEventListener('afterprint',finish);frame.remove();printInProgress=false};
  const fail=error=>{finish();onError(error)};
  try{
    const doc=frame.contentDocument;
    doc.open();
    doc.write(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><base href="${escapeValue(document.baseURI)}"><title>Create Dental — Прайс и сроки</title><style>${printStyles}</style></head><body>${markup(catalog,logo)}</body></html>`);
    doc.close();
    printWindow.addEventListener('afterprint',finish,{once:true});
    const images=[...doc.images].map(image=>image.complete?Promise.resolve():new Promise(resolve=>{
      const done=()=>{clearTimeout(timer);image.removeEventListener('load',done);image.removeEventListener('error',done);resolve()};
      const timer=setTimeout(done,3000);image.addEventListener('load',done,{once:true});image.addEventListener('error',done,{once:true});
    }));
    Promise.all([...images,doc.fonts?.ready||Promise.resolve()]).then(()=>{
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        try{doc.querySelector('.price-print-paper').getBoundingClientRect();printWindow.focus();printWindow.print()}catch(error){fail(error)}
      }));
    }).catch(fail);
    return true;
  }catch(error){fail(error);return false}
}
