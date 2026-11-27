// Shared, dependency-free production status labels. Keeping this module small
// lets the clinic cabinet render timelines without loading the technician UI.
export const productionStages = [
  {label:'Ожидает подтверждения',matches:['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения']},
  {label:'Приём / Доставка',matches:['Подготовка']},
  {label:'Моделирование',matches:['Моделирование']},
  {label:'CAD на согласовании у врача',matches:['Согласование CAD']},
  {label:'Аналоговая подготовка',matches:['Препрод']},
  {label:'Изготовление',matches:['Изготовление']},
  {label:'Техник первой категории',matches:['Техник первой категории']},
  {label:'Доработка и эстетика',matches:['На доработке']},
  {label:'Контроль качества',matches:['Контроль качества']},
  {label:'Доставка в клинику',matches:['В доставке']},
  {label:'Принято врачом',matches:['Работа принята','Принято доктором','Готово к выдаче']}
];

export const productionStageIndex = stage => {
  const index=productionStages.findIndex(item=>item.matches.includes(stage));
  return index<0?0:index;
};

export const compactStageLabel = stage => ({
  'Черновик из Telegram':'Новый',
  'Ожидает распределения':'Новый',
  'Ожидает подтверждения':'Новый',
  'Подготовка':'Прием заказа',
  'Приём / Доставка':'Прием заказа',
  'Препрод':'Препрод',
  'Аналоговая подготовка':'Препрод',
  'Моделирование':'CAD',
  'Согласование CAD':'Согласование врача',
  'На согласовании':'Согласование врача',
  'CAD на согласовании у врача':'Согласование врача',
  'В работе у Каркасиста':'CAM',
  'Изготовление':'CAM',
  'В работе у Красильщика':'Эстетика',
  'Доработка и эстетика':'Эстетика',
  'Техник первой категории':'Техник I категории',
  'На доработке':'Доработка',
  'Контроль качества':'ОТК',
  'В доставке':'Доставка',
  'В пути к вам':'Доставка',
  'Доставка в клинику':'Доставка',
  'Работа принята':'Финал ОТК',
  'Принято доктором':'Готово',
  'Принято врачом':'Готово',
  'Готово к выдаче':'Готово'
}[stage] || stage);

export const productionStageLabel = stage => compactStageLabel(productionStages[productionStageIndex(stage)]?.label || stage);

// The list shows a particular stage, while each tab groups the stages of one workflow phase.
const clinicPhases = [
  ['Новые', 'Новые', [
    ['Новый', 'Черновик из Telegram', 'Ожидает распределения', 'Ожидает подтверждения']
  ]],
  ['В работе', 'В работе', [
    ['В работе'], ['Подготовка'], ['Препрод'], ['Моделирование'], ['Изготовление'],
    ['Техник первой категории'], ['Контроль качества'], ['В работе у Каркасиста'], ['В работе у Красильщика']
  ]],
  ['На согласовании', 'CAD на согласовании у врача', [
    ['На согласовании', 'Согласование CAD', 'Согласование', 'Согласование врача', 'CAD на согласовании у врача']
  ]],
  ['Приняты', 'Приняты', [['Работа принята', 'Готово к выдаче']]],
  ['В пути к вам', 'Доставка в клинику', [['В пути к вам', 'В доставке', 'Доставка в клинику', 'Доставка']]],
  ['На доработке', 'На доработке', [['На доработке']]],
  ['Принято', 'Принято врачом', [['Принято', 'Принято доктором', 'Принято врачом', 'Завершен', 'Завершён', 'Готово']]],
  ['Отменён', 'Отменённые', [['Отменён', 'Отменен', 'Удалён', 'Удален']]]
];
const clinicStagesByName = new Map();
for (const [phase, , stages] of clinicPhases) {
  for (const [status, ...aliases] of stages) {
    for (const name of [status, ...aliases]) clinicStagesByName.set(name, {phase, status});
  }
}

export function clinicOrderStatus(order, detail = {}) {
  if (clinicStatusPhase(order.status) === 'Отменён') return 'Отменён';
  const stage = detail.stage || order.stage || order.status || 'Новый';
  // A grouped order in production may have children at different stages.
  if (stage === 'Изготовление' && order.labWorkIds?.length) return 'В работе';
  return clinicStagesByName.get(stage)?.status || stage;
}

export function clinicStatusPhase(status) {
  return clinicStagesByName.get(status)?.phase || '';
}

export function clinicStatusTabs(orders) {
  const counts = new Map();
  for (const order of orders) {
    const key = clinicStatusPhase(order.status);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [['Все', orders.length, 'Все'], ...clinicPhases
    .filter(([key]) => key !== 'Отменён' || counts.has(key))
    .map(([key, label]) => [label, counts.get(key) || 0, key])];
}
