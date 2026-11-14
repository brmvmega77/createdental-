const code=value=>String(value||'').trim().toUpperCase();
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function preparePromoDraft(rules=[],clinics=[]){
  return structuredClone(rules).map(rule=>({...rule,clinicIds:Array.isArray(rule.clinicIds)?rule.clinicIds:clinics.filter(clinic=>!clinic.deleted&&code(clinic.promoCode)===code(rule.code)).map(clinic=>clinic.id)}));
}

export function setPromoClinic(draft,index,clinicId,selected){
  const target=draft?.[index];
  if(!target||!clinicId)return;
  for(const rule of draft){
    if(selected||rule===target)rule.clinicIds=(rule.clinicIds||[]).filter(id=>id!==clinicId);
  }
  if(selected)target.clinicIds.push(clinicId);
}

export function promoClinicPickerMarkup(promo,index,clinics=[],draft=[]){
  const visible=clinics.filter(clinic=>!clinic.deleted),selected=new Set(promo.clinicIds||[]);
  return `<section class="tech-promo-clinics" aria-label="Клиники промокода"><div class="tech-promo-clinics-heading"><h3>Клиники</h3><span>Выбрано: ${visible.filter(clinic=>selected.has(clinic.id)).length}</span></div>${visible.length?`<label class="tech-promo-clinic-search">Найти клинику<input type="search" data-promo-clinic-search data-promo-index="${index}" placeholder="Название или почта"></label><div class="tech-promo-clinic-list">${visible.map(clinic=>{
    const other=draft.find(rule=>rule!==promo&&rule.clinicIds?.includes(clinic.id));
    return `<label class="tech-promo-clinic" data-promo-clinic-row data-search="${escape([clinic.name,clinic.email].join(' ').toLocaleLowerCase())}"><input type="checkbox" data-promo-clinic data-promo-index="${index}" value="${escape(clinic.id)}" ${selected.has(clinic.id)?'checked':''}><span><strong>${escape(clinic.name)}</strong>${clinic.email?`<small>${escape(clinic.email)}</small>`:''}${other?`<small>Сейчас: ${escape(other.code||'другой промокод')}</small>`:''}</span></label>`;
  }).join('')}</div><p class="tech-promo-clinic-empty" hidden>Клиники не найдены</p>`:'<p>Клиник пока нет</p>'}</section>`;
}
