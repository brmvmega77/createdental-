const clean = value => typeof value === 'string' ? value.trim() : '';
const isSurgicalSocketOption = value => /дополнительное\s+гн[её]здо\s+под\s+имплантант(?:\s+в\s+хирургическом\s+шаблоне)?/i.test(clean(value).replace(/\s+/g, ' '));

// Display only. Preserve unfamiliar brands and branch qualifiers.
export function compactClinicName(fullName, manualName){
  const manual=clean(manualName);
  if(manual)return manual;
  const full=clean(fullName).replace(/\s+/gu,' ');
  if(full.length<=18)return full;
  const unquote=name=>name.replace(/^(?:«(.+)»|"(.+)"|“(.+)”)$/u,'$1$2$3').trim();
  const business=unquote(full.replace(/^(?:ООО|АО|ЗАО|ОАО|ИП|АНО|Общество с ограниченной ответственностью)\s+/iu,''));
  const name=unquote(business.replace(/^(?:(?:функциональная|семейная|эстетическая|современная|детская|частная|цифровая)\s+)?(?:стоматологическая клиника|стоматологический центр|стоматологический кабинет|стоматология|клиника стоматологии|центр стоматологии|медицинский центр|клиника)\s+(?:[—–-]\s+)?/iu,''));
  if(!name||/^(?:(?:на|в|у|для|и|при)\s|№|\d)/iu.test(name))return business||full;
  const person=name.match(/^([А-ЯЁ][а-яё-]+) ([А-ЯЁ])[а-яё-]+ ([А-ЯЁ])[а-яё-]+(?:вич|вна|ична)$/u);
  if(person)return `${person[1]} ${person[2]}. ${person[3]}.`;
  // Keep the genitive in names such as «Клиника доктора Иванова».
  if(/^доктора\s/iu.test(name)){
    const surname=name.slice('доктора '.length);
    return /[ая]$/iu.test(surname)?'Клиника д-ра '+surname:'Доктор '+surname;
  }
  return name;
}

export function staffClinicName(order){
  const full=String(order.clinic||order.clinicOrder?.clinic||'Клиника не указана');
  const title=escapeOrderText(full).replace(/"/g,'&quot;');
  return `<span class="staff-clinic-name" title="${title}">${escapeOrderText(order.clinicShortName||full)}</span>`;
}

const escapeOrderText = text => text.replace(/[&<>]/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'}[character]));

const laboratoryDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const laboratoryDate = (value = new Date()) => laboratoryDay.format(value);
const timelineStateLabels = {done: 'Завершён', current: 'Текущий', upcoming: 'Предстоит'};

export function timelineStageMarkup(label, state, {status = timelineStateLabels[state], content = ''} = {}) {
  return `<li class="tech-timeline-stage ${state}"${state === 'current' ? ' aria-current="step"' : ''}>
    <i class="tech-timeline-marker" aria-hidden="true"></i><div class="tech-timeline-stage-heading"><span>${escapeOrderText(label)}</span><span class="tech-timeline-stage-state">${escapeOrderText(status)}</span></div>
    ${content}
  </li>`;
}

const deadlineMonth = new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'short'});
const dayForms = new Intl.PluralRules('ru');
const dayWords = {one:'день',few:'дня',many:'дней'};
export function orderDeadline(value, empty = '—', now = new Date(), {relative=false} = {}) {
  const raw = String(value || '').trim();
  const iso = raw.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, '$3-$2-$1');
  const due = Date.parse(iso + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(due) ||
      new Date(due).toISOString().slice(0, 10) !== iso) return escapeOrderText(raw || empty);
  const today = Date.parse(laboratoryDate(now) + 'T00:00:00Z');
  const days = (due - today) / 86400000;
  const date = iso.split('-').reverse().join('.');
  if (days < 0) return `<time class="order-due-date" datetime="${iso}">${date}</time>`;
  let tone = 'later', label = 'До сдачи больше трёх дней';
  if (days === 0) { tone = 'today'; label = 'Сдача сегодня'; }
  else if (days === 1) { tone = 'tomorrow'; label = 'Сдача завтра'; }
  else if (days <= 3) { tone = 'soon'; label = 'До сдачи ' + days + ' дня'; }
  if(relative){
    const text=days===0?'Сегодня':days===1?'Завтра':`Через ${days} ${dayWords[dayForms.select(days)]}`;
    const short=deadlineMonth.format(due).replace(/\.$/,'')+(iso.slice(0,4)!==new Date(today).getUTCFullYear().toString()?' '+iso.slice(0,4):'');
    return `<time class="order-due-date due-${tone}" datetime="${iso}" title="${date}" aria-label="${date}. ${text}">${short}<small>${text}</small></time>`;
  }
  return `<time class="order-due-date due-${tone}" datetime="${iso}" title="${label}" aria-label="${date}. ${label}">${date}</time>`;
}

export function orderDoctorCommentMarkup(comment) {
  const text = clean(comment);
  if (!text) return '';
  const escaped = escapeOrderText(text);
  return `<section class="order-doctor-comment"><h3>Комментарий врача</h3><p data-user-content dir="auto">${escaped}</p></section>`;
}

// Only new parent orders use this format. Stored IDs and work suffixes are stable.
const orderSuffixLength = 4;
const newOrderPattern = new RegExp(`^CD-[A-Z0-9]+-[A-F0-9]{${orderSuffixLength}}$`);
export function createOrderId() {
  const stamp = Date.now().toString(36).toUpperCase();
  const suffix = crypto.randomUUID().slice(0, orderSuffixLength).toUpperCase();
  return `CD-${stamp}-${suffix}`;
}
export function validNewOrderId(id) {
  return typeof id === 'string' && newOrderPattern.test(id);
}

// Internal IDs keep their original form for links, storage and API calls.
// This is the compact human-facing form used in cabinets and printouts.
export function displayOrderId(value) {
  const raw = clean(typeof value === 'object' ? value?.id : value);
  return raw.replace(/^CD-/i, '').replace(/_W(\d+)$/i, '_$1');
}

// Routes use the same compact identifier that people see in the cabinets.
// Resolve it back to the stored identifier before reading or mutating an order.
export function resolveOrderId(value, orders = []) {
  const raw = clean(value);
  if (!raw) return '';
  const list = Array.isArray(orders) ? orders : [], normalized = displayOrderId(raw);
  const match = list.find(order => clean(order?.id) === raw) || list.find(order =>
    displayOrderId(order) === normalized || displayOrderId(order?.clinicOrder?.id) === normalized
  );
  return match?.id || raw;
}

function constructionLabelWithQuantity(variant, label) {
  if (!isSurgicalSocketOption(variant?.workOption)) return label;
  const units = Math.max(1, Math.trunc(Number(variant?.units) || 1));
  return `${label} (${units})`;
}

// Use stable employee IDs where available; old orders store original names.
export function orderParticipants(order, employees = [], history = []) {
  const aliases = new Map();
  for (const employee of employees) {
    for (const alias of [employee.id, employee.originalName, employee.name]) {
      if (clean(alias)) aliases.set(clean(alias), employee);
    }
  }
  for (const [id, acceptance] of Object.entries(order.workerAcceptances || {})) {
    const employee = aliases.get(id);
    if (employee && clean(acceptance?.name)) aliases.set(clean(acceptance.name), employee);
  }
  const participants = new Map();
  const add = (reference, fallbackName = '', participated = false) => {
    reference = clean(reference);
    if (!reference || reference === 'Не назначен') return;
    const employee = aliases.get(reference) || aliases.get(clean(fallbackName));
    const name = clean(employee?.name) || clean(fallbackName) || reference;
    const id = employee?.id || `name:${name}`;
    const previous = participants.get(id);
    participants.set(id, {id, name, participated: participated || !!previous?.participated});
  };
  for (const field of ['preprodTechnicianKey', 'preprodTechnician', 'preprod', 'cadOperatorKey', 'cadOperator', 'frameTechnicianKey', 'frameTechnician', 'technician', 'category1TechnicianKey', 'category1Technician', 'painterKey', 'painter', 'ceramicist', 'assigneeKey', 'assignee']) {
    add(order[field]);
  }
  for (const [id, acceptance] of Object.entries(order.workerAcceptances || {})) {
    add(id, acceptance?.name, true);
  }
  if (order.qualityRequest) {
    const request = order.qualityRequest;
    add(request.employeeId || request.requestedBy, request.requestedByName || request.requestedBy, true);
  }
  for (const event of history) {
    if (event.orderId !== order.id) continue;
    if (event.actorRole === 'worker' || (event.actorRole === 'technician' && aliases.has(clean(event.actor)))) {
      add(event.actor, '', true);
    }
  }
  return [...participants.values()];
}

export function orderWorkTypes(order) {
  const variants = Array.isArray(order.variants) ? order.variants : [];
  const works = variants.map(variant => clean(variant?.work)).filter(Boolean);
  if (!works.length && clean(order.work)) works.push(clean(order.work));
  return [...new Set(works)];
}

// The stored fields keep their business meaning: `work` is the catalogue
// section and `workOption`/`material` is the selected service.  These helpers
// expose the labels used in order cards and detail views so the UI cannot
// accidentally swap them again.
export function orderVariantExecutionLabel(variant, order = {}) {
  return clean(variant?.work) || clean(order?.work) || '—';
}

export function orderVariantConstructionLabel(variant, order = {}) {
  const label = clean(variant?.workOption) || clean(variant?.material) ||
    (!Array.isArray(order?.variants) || order.variants.length <= 1 ? clean(order?.material) : '') || '—';
  return constructionLabelWithQuantity(variant, label);
}

export function orderExecutionLabel(order) {
  const variants = Array.isArray(order?.variants) && order.variants.length
    ? order.variants
    : [{work: order?.work, workOption: order?.material}];
  const labels = [...new Set(variants.map(variant => orderVariantExecutionLabel(variant, order)).filter(label => label !== '—'))];
  return labels.join(', ') || '—';
}

export function orderConstructionLabel(order) {
  const variants = Array.isArray(order?.variants) && order.variants.length
    ? order.variants
    : [{work: order?.work, workOption: order?.material}];
  const labels = [...new Set(variants.map(variant => orderVariantConstructionLabel(variant, order)).filter(label => label !== '—'))];
  return labels.join(', ') || '—';
}

// A compact label for cards, tables and bot messages.  Orders with several
// variants keep the actual service names instead of the internal summary
// "Несколько услуг (N)".
export function orderWorkLabel(order) {
  const variants = Array.isArray(order?.variants) ? order.variants : [];
  if (variants.length > 1) {
    const services = variants.map(variant => orderVariantConstructionLabel(variant, order) === '—'
      ? clean(variant?.workOption || variant?.material || variant?.work)
      : orderVariantConstructionLabel(variant, order)).filter(Boolean);
    if (services.length) return services.join(', ');
  }
  if (variants.length === 1 && isSurgicalSocketOption(variants[0]?.workOption)) {
    const category = clean(order?.work) || clean(variants[0]?.work);
    return category ? `${category} · ${orderVariantConstructionLabel(variants[0], order)}` : orderVariantConstructionLabel(variants[0], order);
  }
  return clean(order?.work) || clean(order?.material) || '—';
}

// Older history records stored the internal multi-service summary. Render
// those records with the same concrete service label used everywhere else.
// Assignment and generic record edits are internal bookkeeping, not order progress.
// Apply at every history renderer so past and future records stay out of the UI.
export function isVisibleOrderHistoryEvent(event) {
  if(!event||['assignee_changed','order_updated'].includes(event.action))return false;
  const summary=clean(event.summary).replace(/[.!]+$/,'');
  return !['Изменены данные заказа','Данные заказа обновлены','Заказ обновлён','Изменение заказа','Назначен исполнитель','Исполнитель назначен','Исполнитель пока не назначен','assignee_changed','order_updated'].includes(summary);
}

export function orderEventSummary(order, event) {
  const summary = clean(event?.summary);
  if (!summary) return '';
  const label = orderWorkLabel(order);
  if (!label || label === clean(order?.work)) return summary;
  return summary.replace(/^Несколько услуг(?:\s*\(\d+\))?/i, label);
}

export function matchesParticipantAndWork(order, employeeId = '', workType = '') {
  return (!employeeId || order.participants.some(person => person.id === employeeId)) &&
    (!workType || order.workTypes.includes(workType));
}
