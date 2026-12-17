const {cadStageMarkup,showCadFrame}=await import(import.meta.url.startsWith('file:')?'./public/assets/cad-viewer.js':'./assets/cad-viewer.js?v=1');
const {pastedPhotos,readClipboardPhotos,addQualityFiles,uploadQualityPhotos}=await import(import.meta.url.startsWith('file:')?'./public/assets/quality-photos.js':'/assets/quality-photos.js?v=1');
const {isPreviewImage,photoAttributes,qualityPhotosMarkup}=await import(import.meta.url.startsWith('file:')?'./public/assets/photo-preview.js':'/assets/photo-preview.js?v=2');
const {hasCabinetEditor}=await import(import.meta.url.startsWith('file:')?'./public/assets/cabinet-editing.js':'/assets/cabinet-editing.js?v=1');
const {createChiefLeadsUI}=await import(import.meta.url.startsWith('file:')?'./public/assets/chief-leads.js':'/assets/chief-leads.js?v=chief-rail-1217');
import {orderVariants} from './order-revision.js?v=order-production-20261213-1';
import {orderServicePricing,orderServicePriceMarkup} from './order-price-display.js?v=agreed-prices-20261117-1';
const {chatReadingPosition,restoreChatPosition}=await import(import.meta.url.startsWith('file:')?'./public/assets/chat-scroll.js':'/assets/chat-scroll.js?v=chat-latest-1');
const {createStaffChat}=await import(import.meta.url.startsWith('file:')?'./public/assets/staff-chat-ui.js':'/assets/staff-chat-ui.js?v=chief-rail-1217');
const {appendUploadQueue,removeUploadQueueItem,uploadSummary,uploadedFileLabel,bindOrderFileDrop,drainOrderUploads}=await import(import.meta.url.startsWith('file:')?'./public/assets/order-upload-queue.js':'/assets/order-upload-queue.js?v=order-file-sha-1');
import {preparePromoDraft,setPromoClinic,promoClinicPickerMarkup} from './promo-clinic-ui.js';
const {orderMessageReference}=await import(import.meta.url.startsWith('file:')?'./public/assets/chat-ui.js?v=shared-design-1':'/assets/chat-ui.js?v=shared-design-1');
const {promoAccordionMarkup}=await import(import.meta.url.startsWith('file:')?'./public/assets/interface-controls.js?v=select-label-1':'/assets/interface-controls.js?v=select-label-1');
import {chiefWorkbenches,cadReadyForProduction,requiresDoctorCadApproval,routeForOrder,productionAssignmentAllowed,stageSkipReason,productionStageDefinitions,productionStageById,productionFlowContexts,productionContextForService,requiredProductionStageIds,normalizeServiceProductionFlow,productionFinishingRole,defaultProductionFlowForService} from './production-routes.js?v=order-production-20261213-1';
const chiefEditIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m14 5 5 5"/></svg>';
import {createPayrollUI} from './payroll-ui.js?v=payroll-order-context-1';
const {createChiefFinance,createCabinetDatePicker,dateField}=await import(import.meta.url.startsWith('file:')?'./public/assets/chief-finance.js':'/assets/chief-finance.js?v=chief-rail-1217');
const {createClinicMobileUI}=await import(import.meta.url.startsWith('file:')?'./public/assets/clinic-mobile-ui.js':'/assets/clinic-mobile-ui.js?v=sheet-1217');
import {employeeRank} from './payroll.js?v=specialty-label-20261119-1';
import {camWorkflowStagesForOrder,camWorkflowStatus,camWorkflowProgress,camAfterMilling} from './cam-workflow.js?v=cam-operator-milling-20261118-1';
import {compactClinicName,staffClinicName,createOrderId,laboratoryDate,timelineStageMarkup,orderDeadline,orderDoctorCommentMarkup,orderParticipants,orderWorkTypes,matchesParticipantAndWork,orderWorkLabel,orderEventSummary,isVisibleOrderHistoryEvent,displayOrderId,resolveOrderId} from './order-list-utils.js?v=short-clinic-2';
import {availableClinicDoctors} from './clinic-doctors.js';
import {createChiefOrder,loadPortal,savePortal,assignOrderEmployee,authRequest,portalToken,loadOrderFiles,loadCadPreviewLink,loadCadPreviewSource,loadCadReviewHtml,deleteOrder,uploadOrderFile,uploadClinicMessageFile,downloadClinicMessageFile,sendOrderToMilling,loadChiefConversations,loadChiefConversation,replyToClinic} from './portal-client.js?v=task-notices-1';
import {routeFromPath,pathFor,navigate,chiefFinancePages} from './routes.js?v=chief-lead-route-1';
import {toggleNoticeHistory,openTaskNotice,notificationCenterMarkup,toggleNotificationCenter,closeNotificationCenter} from './notification-center.js?v=task-notices-1';
import {implantSystems,isProstheticVariant,restorationShadeGroups,restorationMaterials,requiresRestorationMaterial,requiresRestorationShade,normalizeOrderShade,restorationShadeError,workCatalog,rubles,estimateWork,priceUnitsForSelection,isoDateLocal,camMethodForOrder,camMethodLabel,reorderCatalogService,reorderCatalogCategory,productionBatchRule,promoPricingEnabled,promoPriceForSelection,restorationMaterialLabel} from './work-catalog.js';
import {languageSwitcherMarkup} from './theme.js?v=light-1217';
import {openPricePrint} from './price-print.js?v=price-20261213-3';
import {openOrderPrint} from './order-print.js?v=tooth-material-1';
const surgicalTemplateUtilities = await import(import.meta.url.startsWith('file:')
  ? './public/assets/surgical-template-utils.js'
  : '/assets/surgical-template-utils.js?v=surgical-sockets-4');
const {isSurgicalSocket,isSurgicalTemplate,surgicalVariantUnits}=surgicalTemplateUtilities;
import {calculateCompanyPulse} from './company-pulse.js?v=current-works-1';
import {commercialOrdersForLab,isAwaitingConfirmation,productionStep,afterProductionStep,productionReadyForDelivery} from './lab-orders.js';
import {mountTaskFiles,taskFileCount,openTaskPicker,taskStatuses,taskPriorities,taskStatusLabel,taskPriorityLabel,taskDateLabel,taskIsOverdue} from './tasks.js?v=9412e8d948bbfe53';
import {productionStages,productionStageIndex,compactStageLabel,productionStageLabel} from './production-stages.js?v=order-intake-20261117-1';
import {qualityReturnChange} from './flow-rules.js?v=order-production-20261213-1';
export {productionStages,productionStageIndex,compactStageLabel,productionStageLabel};

const navigationIcons={
  edit:'<path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m14 5 5 5"/>',
  sliders:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/>',
  crm:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M7 3v4M17 3v4M14 11h4M14 15h4"/><circle cx="8" cy="12" r="2"/><path d="M5 17c0-3 6-3 6 0"/>',
  management:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/>',
  factory:'<path d="M3 21V10l6 3V9l6 4V4h6v17H3Z"/><path d="M7 17h1M12 17h1M17 17h1"/>',
  users:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 4v2"/>',
  tag:'<path d="M3 4h9l9 9-8 8L3 11V4Z"/><circle cx="8" cy="9" r="1"/>',
  shieldCheck:'<path d="m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/>'
};

export const seedEmployees = [];
export function loadEmployees(){
  try {
    const saved=JSON.parse(localStorage.getItem('create-dental-employees')||'null');
    if(Array.isArray(saved))return saved.filter(item=>item&&typeof item.id==='string'&&typeof item.name==='string');
  } catch { /* Use demo team when local data is invalid. */ }
  return seedEmployees.map(item=>({...item}));
}
export const seedClients = [];
export const stages = ['Черновик из Telegram','Ожидает распределения', 'Подготовка', 'Моделирование', 'Согласование CAD', 'Препрод', 'Изготовление', 'Контроль качества', 'Работа принята', 'В доставке', 'На доработке', 'Принято доктором'];
export const manufacturingStatuses = ['В работе у Каркасиста','В работе у Красильщика'];
const dayMs=24*60*60*1000;

function journalStage(order){
  const groupStage=order?.groupSummary?.stage;
  return order?.parentOrderId&&['В доставке','Принято доктором'].includes(groupStage)?groupStage:order?.stage;
}
export function doctorAcceptanceInfo(order,now=Date.now()){
  if(journalStage(order)!=='В доставке'||order.doctorAcceptedAt)return null;
  const sent=order.clinicOrder?.groupDeliveryAt||order.groupDeliveryAt||order.deliveryEventAt||
    (!order.parentOrderId&&(order.finalQualityApprovedAt||order.completedAt));
  const deliveredAt=Date.parse(sent);
  if(!Number.isFinite(deliveredAt))return null;
  const dueAt=deliveredAt+2*dayMs;
  return {deliveredAt,dueAt,ready:laboratoryDate(now)>laboratoryDate(deliveredAt),
    overdue:now>=dueAt,daysLate:Math.max(1,Math.ceil((now-dueAt)/dayMs))};
}

const journalRoleFields={
  preprod:'preprodTechnicianKey',cad:'cadOperatorKey',cam:'frameTechnicianKey',
  category1:'category1TechnicianKey',esthetic:'painterKey'
};
export function chiefOrderInTab(order,tab,now=Date.now()){
  if(tab==='Все')return true;
  if(['Отменён','Отменен','Удалён'].includes(order.stage))return false;
  if(journalStage(order)!==order.stage)order={...order,stage:journalStage(order)};
  if(isAwaitingConfirmation(order))return tab==='Новые';
  if(order.stage==='Принято доктором'||order.stage==='Принято')return tab==='Принято доктором';
  if(order.stage==='В доставке'){
    if(order.doctorAcceptedAt)return tab==='Принято доктором';
    const delivery=doctorAcceptanceInfo(order,now);
    if(tab==='Врач не принял 2 дня')return Boolean(delivery?.overdue);
    return tab===(delivery?.ready?'Готово':'В доставке');
  }
  if(order.stage==='Контроль качества')return tab==='На проверке'||tab==='В работе';
  if(['Работа принята','Готово к выдаче'].includes(order.stage))return tab==='Приняты'||tab==='В работе';
  if(['Согласование CAD','На доработке'].includes(order.stage))return tab==='В работе';
  const preprodDone=Boolean(order.preprodQualityApprovedAt)||['Работа сдана','Передал дальше'].includes(order.preprodTechnicianStatus);
  const reviewed=Boolean(preprodDone||order.qualityApprovedAt||order.cadQualityApprovedAt||
    order.camQualityApprovedAt||order.category1QualityApprovedAt||order.estheticQualityApprovedAt||
    order.cadReview?.status==='approved'||order.qualityDecision?.result==='approved');
  const step=productionStep(order,order);
  if(!reviewed&&!order.assigneeKey&&!Object.values(journalRoleFields).some(field=>order[field])&&
    !['Препрод','Моделирование'].includes(order.stage))return tab==='Приём заказа';
  if(tab==='В работе')return true;
  if(tab!=='Приняты'||!reviewed)return false;
  // Preparation is used both at intake and when preproduction hands a job to CAD.
  const role=step==='intake'?routeForOrder(order).roles.find(role=>
    !order.skippedProductionStages?.[role]&&!(role==='preprod'&&preprodDone)&&!order[role+'QualityApprovedAt']):step;
  return Boolean(journalRoleFields[role]&&!order[journalRoleFields[role]]);
}
function nextQualityStage(order,role,at){
  const next=afterProductionStep(order,role,at);
  return next.qualityRequest?.kind==='final'?{...next,qualityRequest:{...next.qualityRequest,next:'Финальная ОТК'},technicianStatus:'Финальная ОТК',finalQualityRequestedAt:at}:next;
}
export function qualityApprovalChange(order,expectedKind,qualityApprovedAt){
  const request=order.qualityRequest,final=request?.kind==='final';
  if(order.stage!=='Контроль качества'||!['cad','preprod','cam','category1','esthetic','final'].includes(request?.kind)||(request?.kind||'')!==expectedKind)return null;
  if(request?.kind==='cad')return requiresDoctorCadApproval(order)
    ? {stage:'Согласование CAD',qualityRequest:null,cadOperatorStatus:'Согласование с врачом',cadQualityApprovedAt:qualityApprovedAt}
    : {...nextQualityStage(order,'cad',qualityApprovedAt),cadOperatorStatus:'Передал дальше',cadQualityApprovedAt:qualityApprovedAt,...(order.doctorCadApproval===false&&order.cadReview?.fileId?{cadReview:{...order.cadReview,status:'approved',reviewedByRole:'technician',reviewedBy:'Главный техник',reviewedAt:qualityApprovedAt}}:{})};
  else if(final)return {stage:order.parentOrderId?'Работа принята':'В доставке',qualityRequest:null,technicianStatus:'Работа сдана',completedAt:qualityApprovedAt,qualityApprovedAt,finalQualityApprovedAt:qualityApprovedAt};
  const kind=request.kind,statusField={preprod:'preprodTechnicianStatus',cam:'frameTechnicianStatus',category1:'category1TechnicianStatus',esthetic:'painterStatus'}[kind];
  return {...nextQualityStage(order,kind,qualityApprovedAt),[statusField]:'Работа сдана',...(kind==='esthetic'?{ceramicistStatus:'Работа сдана'}:{}),qualityApprovedAt,[`${kind}QualityApprovedAt`]:qualityApprovedAt};
}
export function qualityReworkChange(order,category,reason,at){
  return qualityReturnChange(order,category,reason,at);
}
const manufacturingStatusLabel = status => status===manufacturingStatuses[0]?'В работе у CAM-оператора':status===manufacturingStatuses[1]?'В работе у Эстетиста':status||'—';
export const chiefStages = stages.flatMap(stage=>stage==='Изготовление'?manufacturingStatuses:[stage]);
const monthLabels = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const analyticsYear = new Date().getFullYear();
export const seedDetails = {};

const money = amount => new Intl.NumberFormat('ru-RU').format(amount) + ' ₽';
const safe = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const displayTechnicianOrderId = value => String(value ?? '').replace(/^CD-/i,'');
const formatPhone = value => {
  let digits=String(value||'').replace(/\D/g,'');
  if(digits.startsWith('7')||digits.startsWith('8'))digits=digits.slice(1);
  digits=digits.slice(0,10);
  if(!digits)return '';
  let result='+7 ('+digits.slice(0,3);
  if(digits.length>=3)result+=')';
  if(digits.length>3)result+=' '+digits.slice(3,6);
  if(digits.length>6)result+='-'+digits.slice(6,8);
  if(digits.length>8)result+='-'+digits.slice(8,10);
  return result;
};
const phoneDisplay = value => formatPhone(value)||String(value||'—');
const formattedMessageText = value => safe(value).replace(/\s+(?=(?:Клиника|Заказ|Пациент|Работа|Исполнение|Зубы|Режим|Челюсть|Срок|Цвет|Причина|Содержание|Запросил|Выполнить это действие в CRM)\s*:)/g,'\n');
const parseDate = value => {const [day,month,year]=value.split('.').map(Number);return new Date(year,month-1,day)};
const stageTone = stage => ['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(stage)?'new':['Согласование CAD','Контроль качества'].includes(stage)?'review':['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(stage)?'ready':'work';
const isCadOperatorEmployee = employee => /cad\s*\/?\s*cam|cadcam|cad\s*оператор|моделировщик/i.test(String(employee?.specialty||''));
const normalizeEmployeeSpecialty = value => {const text=String(value||'').trim();if(/cad\s*\/?\s*cam|cadcam|cad\s*оператор|моделировщик/i.test(text))return 'CAD/CAM оператор';if(/гипсов|препрод|pre\s*prod|предпрод/i.test(text))return 'Препрод техник';if(/зубной\s+техник|каркасист|cam\s*оператор/i.test(text))return 'Каркасист';if(/красильщик|керамист|эстетист/i.test(text))return 'Красильщик';return text||'Каркасист'};
const employeeSpecialtyLabel = value => normalizeEmployeeSpecialty(value);
const employeeSpecialtyDisplayLabel = value => ({'Каркасист':'CAM оператор','Красильщик':'Эстетист','CAD/CAM оператор':'CAD оператор','Препрод техник':'Препрод техник','Техник первой категории':'Техник I категории'}[normalizeEmployeeSpecialty(value)]||normalizeEmployeeSpecialty(value));
const isPreprodEmployee = employee => employeeSpecialtyLabel(employee?.specialty)==='Препрод техник';
const isCategory1Employee = employee => /техник\s+первой\s+категории/i.test(String(employee?.specialty||''));
const isFrameEmployee = employee => employeeSpecialtyLabel(employee?.specialty)==='Каркасист';
const isPainterEmployee = employee => employeeSpecialtyLabel(employee?.specialty)==='Красильщик';
const initials = value => String(value||'ГТ').trim().split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase()||'ГТ';
const shortDate = value => value ? new Date(value).toLocaleDateString('ru-RU') : '—';
const displayActor = event => event?.actor || (event?.actorRole === 'clinic' ? 'Клиент' : 'Create Dental Team');

export function createTechnicianCabinet({root,orders,assets,logo,icon,toothChart,jaws,bridgeRange,variantUsesJawSplit,variantNeedsNoTeeth,isActive,currentUser,orderHistory=()=>[],clientRequests=()=>[],tasks=()=>[],deliverySettings=()=>({freeThreshold:4000,fee:500}),onDeliverySettingsUpdate=()=>{},promoCodes=()=>[],onPromoCodesUpdate=()=>{},onUserUpdate=()=>{}}) {
  const navIcon=(name,size=20)=>navigationIcons[name]?`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${navigationIcons[name]}</svg>`:icon(name,size);
  const pendingConfirmation=order=>['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(order.stage);
  let confirmingOrderId='';
  let editOrderFields=null,editOrderSaving=false;
  const orderEditCalendar=createCabinetDatePicker({root:()=>root().querySelector('.tech-order-edit-modal')||root()});
  document.addEventListener('focusin',event=>orderEditCalendar.dismissCalendarOutside(event.target));
  let overrides={};
  try { overrides=JSON.parse(localStorage.getItem('create-dental-tech-orders') || '{}') || {}; } catch { overrides={}; }
  let team=loadEmployees();
  let clients=seedClients.map(client=>({...client}));
  try {
    const saved=JSON.parse(localStorage.getItem('create-dental-tech-clients') || 'null');
    if(Array.isArray(saved))clients=saved.filter(client=>client&&typeof client.id==='string'&&typeof client.name==='string');
  } catch { /* Keep the demo directory if local data is damaged. */ }
  if(!document.querySelector('link[data-chief-restore]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/assets/chief-restore.css?v=delivery-rates-1';link.dataset.chiefRestore='1';document.head.append(link)}
  if(!document.querySelector('link[data-chief-mobile]')){
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href='/assets/chief-mobile.css?v=chief-1217';
    link.dataset.chiefMobile='1';
    document.head.append(link);
  }
  if(!document.querySelector('link[data-chief-desktop]')){
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href='/assets/chief-desktop.css?v=chief-rail-1217';
    link.dataset.chiefDesktop='1';
    document.head.append(link);
  }
  const mobileLayout=matchMedia('(max-width:900px), ((pointer:coarse) and (hover:none) and (orientation:landscape) and (max-height:560px))');
  let updateOrderResults,journalDay;
  let lastJournalRefresh=0;
  mobileLayout.addEventListener('change',()=>{
    root().querySelector('.chief-finder[open]')?.close();
    if(!mobileLayout.matches)root().querySelectorAll('.chief-mobile-menu[open],.chief-order-actions-sheet[open]').forEach(dialog=>dialog.close());
    if(isActive()&&((['overview','analytics','production','clients','team','requests','intake','quality','salary','pricing','cam-settings','profile'].includes(state.page)||Object.hasOwn(chiefFinancePages,state.page))&&!root().querySelector('form:focus-within,.finance-editor,.tech-dialog-backdrop')&&!root().querySelector('.tech-client-editor,dialog[open]')||(state.page==='tasks'&&!state.taskCreateOpen)||(state.page==='leads'&&!root().querySelector('dialog[open],.chief-lead-detail')))){render();return}
    if(isActive()){updateOrderResults?.();adaptChiefCharts()}
  });
  const initialRoute=routeFromPath(location.pathname);
  const state={page:initialRoute.role==='technician'?initialRoute.page:'overview',filter:'Все',search:'',orderDueFilter:'',orderId:initialRoute.orderId||'',month:new Date().getMonth(),technician:'Все техники',metric:'revenue',sort:'revenue',orderSortKey:'createdAt',orderSortDirection:'desc',orderFilterOpen:false,orderClinicFilter:'',orderMonthFilter:'',orderDoctorFilter:'',orderEmployeeFilter:'',orderWorkFilter:'',taskSearch:'',taskFilterOpen:false,taskEmployeeFilter:'',taskStatusFilter:'',taskPriorityFilter:'',taskCreateOpen:false,taskEditId:null,clientSearch:'',requestFilter:'all',requestSearch:'',requestSearchFilters:{orderFilterOpen:false,orderClinicFilter:'',orderMonthFilter:'',orderDoctorFilter:'',orderEmployeeFilter:'',orderWorkFilter:''},qualityFilter:'all',qualitySearch:'',qualitySearchFilters:{orderFilterOpen:false,orderClinicFilter:'',orderMonthFilter:'',orderDoctorFilter:'',orderEmployeeFilter:'',orderWorkFilter:''},editClientId:null,confirmDeleteId:null,employeeSearch:'',employeeFilter:'all',editEmployeeId:null,confirmFireId:null,confirmEmployeeDeleteId:null,qualityReworkOrderId:null,conversations:[],activeConversation:null,conversationMessages:[],messageAttachment:null,messageOrderId:'',messagesError:'',deadlineMonth:new Date(new Date().getFullYear(),new Date().getMonth(),1),deadlineDay:new Date().getDate(),profile:null,integration:null,integrationLoading:false,editOrderId:null,editOrderVariants:null,confirmOrderDeleteId:null,orderUpload:null,cadPreview:null,millingSendingOrderId:'',pricingDraft:null,pricingSaving:false,deliverySettingsDraft:null,deliverySettingsSaving:false,promoCodesDraft:null,promoCodesSaving:false,pricingAddingCategory:null,toast:''};
  const staffChat=createStaffChat({root,desk:()=>!mobileLayout.matches,specialtyLabel:person=>person.role==='worker'&&person.specialty?employeeSpecialtyDisplayLabel(person.specialty):person.specialty,role:'technician',isActive,isPage:()=>state.page==='staff-messages',onNavigate:()=>setPage('staff-messages'),onOpenOrder:id=>{state.orderId=id;setPage('detail')}});
  Object.assign(state,{promoOpenIndex:-1,camMethodDraft:null,camMethodSaving:false,productionRouteDraft:null,productionRouteContext:'digital',productionRouteSelectedKey:'',productionRouteSearch:'',productionRouteCategory:'all',productionRouteSaving:false});
  if(!document.querySelector('link[data-production-settings]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/assets/production-settings.css?v=night-surfaces-3';link.dataset.productionSettings='1';document.head.append(link)}
  state.orderDisplayMode='grouped';
  try { if(localStorage.getItem('create-dental-order-display-mode')==='list')state.orderDisplayMode='list'; } catch {}
  state.expandedOrderGroups={};
  state.sidebarGroup='';
  state.pricingEditingRows={};state.pricingEditingCategories={};state.pricingOrderChanged=false;
  state.productionSearch='';
  state.productionScope='all';
  state.productionMobileStage='';
  state.mobileConversationOpen=false;
  state.productionFilters={orderFilterOpen:false,orderClinicFilter:'',orderMonthFilter:'',orderDoctorFilter:'',orderEmployeeFilter:'',orderWorkFilter:''};
  state.detailReturnPage='orders';
  const sidebarCollapsed = () => { try { return localStorage.getItem('create-dental-sidebar-collapsed') === '1'; } catch { return false; } };
  const sidebarCollapseMarkup = () => `<button class="sidebar-collapse-toggle" data-tech-sidebar-toggle aria-label="${sidebarCollapsed()?'Развернуть':'Свернуть'} боковое меню" title="${sidebarCollapsed()?'Развернуть':'Свернуть'} боковое меню">${icon('chevron',16)}</button>`;
  const sidebarMark = '<span class="sidebar-mark" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9c3-3.2 7.4-3.5 12-1 4.6-2.5 9-2.2 12 1 2.6 2.8 1.6 8.2.6 12.9-.9 4.5-2 10.6-4.6 15-.9 1.5-3.1 1.4-4-.2l-3.9-8.1c-.8-1.6-3.3-1.6-4.1 0l-3.9 8.1c-.9 1.6-3.1 1.7-4 .2-2.6-4.4-3.7-10.5-4.6-15C10.4 17.2 9.4 11.8 12 9Z"/><path d="M18 10.5c.3 3.1.5 5.6 1.6 7.2M30 10.5c-.3 3.1-.5 5.6-1.6 7.2"/></svg></span>';
  const leadsUI=createChiefLeadsUI({portalToken,safe,navigate,mobileLayout,leadPath:id=>pathFor('technician','leads',id)});
  const payrollUI=createPayrollUI({root,isActive:()=>isActive()&&state.page==='salary'});
  const finance=createChiefFinance({desktop:()=>!mobileLayout.matches,exportRows,
    root,portalToken,
    isActive:()=>isActive()&&Object.hasOwn(chiefFinancePages,state.page),
    isProfileActive:()=>isActive()&&state.page==='profile'
  });
  let payrollReport=null,reportIdentity,reportLoading=false,reportError=false;
  function payrollMonth(){return state.payMonth||payrollReport?.today?.slice(0,7)||''}
  function payRows(){
    const people=new Map();
    for(const [list,key] of [['autoAccruals','auto'],['bonuses','bonus'],['payouts','paid']]){
      for(const entry of payrollReport?.[list]||[]){
        if(!entry.date.startsWith(payrollMonth()))continue;
        const employee=team.find(e=>entry.employeeId?e.id===entry.employeeId:e.name===entry.employeeName);
        const id=employee?.id||entry.employeeId||entry.employeeName;
        if(!people.has(id))people.set(id,{id,name:employee?.name||entry.employeeName||'Без имени',auto:0,bonus:0,paid:0});
        people.get(id)[key]+=Math.round(entry.amount*100);
      }
    }
    return [...people.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  }
  const payAmount=value=>(value/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
  function payrollSummary(){
    if(!payrollReport)return `<p role="status">${reportError?'Не удалось загрузить начисления':'Загружаем начисления…'}</p>`;
    const rows=payRows(),sum=key=>rows.reduce((n,r)=>n+r[key],0);
    return `<div class="chief-summary">${[['Автоначисления',sum('auto')],['Ручные начисления',sum('bonus')],['Выплачено',sum('paid')],['Разница за месяц',sum('auto')+sum('bonus')-sum('paid')]].map(([label,n])=>`<div>${label}<strong>${payAmount(n)}</strong></div>`).join('')}</div>
      <section class="tech-panel"><h2>Расчёт за месяц</h2><p class="payroll-help">Начисления минус выдачи за выбранный месяц. Остатки с учётом прошлых выплат доступны в денежном журнале.</p>
      ${deskTable(['Сотрудник','Автоматически','Вручную','Начислено','Выплачено','Разница за месяц'],rows.map(r=>`<tr><td><strong>${safe(r.name)}</strong></td><td>${payAmount(r.auto)}</td><td>${payAmount(r.bonus)}</td><td>${payAmount(r.auto+r.bonus)}</td><td>${payAmount(r.paid)}</td><td><strong>${payAmount(r.auto+r.bonus-r.paid)}</strong></td></tr>`))}</section>`;
  }
  async function readPayReport(){
    if(reportLoading)return;
    const token=portalToken();
    reportLoading=true;
    try{
      const response=await fetch('/api/chief-finance',{cache:'no-store',headers:{'X-Portal-Token':token}});
      if(!response.ok)throw Error();
      const next=await response.json();
      if(token!==portalToken())return;
      payrollReport=next;reportIdentity=token;reportError=false;
    }catch{payrollReport=null;reportError=true}finally{reportLoading=false}
    if(!isActive()||token!==portalToken())return;
    const target=root().querySelector('[data-pay-summary]');
    if(target){
      target.innerHTML=payrollSummary();
      const period=root().querySelector('[data-pay-month]');
      if(period&&!period.value)period.value=payrollMonth();
    }
    const amounts=new Map(payRows().map(r=>[r.id,r.auto+r.bonus]));
    for(const cell of root().querySelectorAll('[data-team-pay]'))cell.textContent=payrollReport?payAmount(amounts.get(cell.dataset.teamPay)||0):'—';
  }
  function salaryPage(){
    if(mobileLayout.matches)return payrollUI.markup();
    if(state.payEditor)return desktopHeading('Зарплаты','<button class="btn outline" data-pay-view>К расчёту</button>')+payrollUI.markup();
    return desktopHeading('Зарплаты',`<input type="month" aria-label="Месяц расчёта" data-pay-month value="${safe(payrollMonth())}">${exportButton}<button class="btn outline" data-pay-view>Ставки и начисления</button>`)+
      `<div data-pay-summary>${payrollSummary()}</div>`;
  }
  let cadPreviewRequest=0;
  let taskSaving=false;
  let taskDragId='';
  let productionDrag=null;
  let productionPointerDrag=null;
  const clearProductionDrag=()=>{
    root().querySelectorAll('.production-route-stage.is-dragging,.production-route-stage.is-drop-target').forEach(item=>item.classList.remove('is-dragging','is-drop-target'));
    productionDrag=null;
    productionPointerDrag=null;
  };
  const moveProductionStage=(source,target,clientX=0,clientY=0)=>{
    if(!source||!target||source.category!==target.category||source.option!==target.option||source.stage===target.stage)return clearProductionDrag();
    const category=state.productionRouteDraft?.[source.category],option=category?.options?.[source.option];
    if(!option||requiredProductionStageIds.includes(source.stage)||source.stage==='quality')return clearProductionDrag();
    const context=state.productionRouteContext||'digital';
    const fallback=defaultProductionFlowForService(category.name,option.name,context.toLowerCase().endsWith('analog')?'analog':'digital',{work:category.name,material:option.name,productionType:context.toLowerCase().endsWith('analog')?'analog':'digital'});
    const flow=normalizeServiceProductionFlow(option.productionFlows?.[context],category.name,fallback);
    const from=flow.indexOf(source.stage),targetIndex=flow.indexOf(target.stage);
    if(from<0||targetIndex<0)return clearProductionDrag();
    flow.splice(from,1);
    const nextIndex=flow.indexOf(target.stage),element=target.element;
    const rect=element?.getBoundingClientRect?.();
    const after=rect&&((clientX&&clientX>rect.left+rect.width/2)||(clientY&&clientY>rect.top+rect.height/2));
    flow.splice(nextIndex+(after?1:0),0,source.stage);
    option.productionFlows=option.productionFlows||{};
    option.productionFlows[context]=normalizeServiceProductionFlow(flow,category.name,fallback);
    state.productionRouteSelectedKey=`${source.category}:${source.option}`;
    clearProductionDrag();
    render();
  };
  let messagesRequest=0,messageSending=false,messageDraft='',messageSendError='';
  let productionRefreshInFlight=false;
  const chiefAvatarKey='create-dental-chief-avatar';
  let pricingDrag=null,pricingPointerDrag=null,pricingCategoryDrag=null,pricingCategoryPointerDrag=null;
  function clearPricingDrag(){
    root().querySelectorAll('.tech-catalog-row.is-dragging,.tech-catalog-row.is-drop-before,.tech-catalog-row.is-drop-after,.tech-pricing-category.is-dragging,.tech-pricing-category.is-drop-before,.tech-pricing-category.is-drop-after').forEach(row=>row.classList.remove('is-dragging','is-drop-before','is-drop-after'));
    pricingPointerDrag?.preview?.remove();pricingCategoryPointerDrag?.preview?.remove();pricingDrag=null;pricingPointerDrag=null;pricingCategoryDrag=null;pricingCategoryPointerDrag=null;
  }
  function movePricingService(category,from,to){
    if(state.pricingSaving)return false;
    const previous=state.pricingDraft,next=reorderCatalogService(previous,category,from,to);if(next===previous)return false;
    const prefix=category+':',editing=new Set(Object.entries(state.pricingEditingRows).filter(([key,value])=>key.startsWith(prefix)&&value).map(([key])=>previous[category].options[Number(key.slice(prefix.length))]));
    for(const key of Object.keys(state.pricingEditingRows))if(key.startsWith(prefix))delete state.pricingEditingRows[key];
    next[category].options.forEach((option,index)=>{if(editing.has(option))state.pricingEditingRows[prefix+index]=true});
    state.pricingDraft=next;state.pricingOrderChanged=true;render();
    queueMicrotask(()=>root().querySelector(`[data-pricing-row][data-category="${category}"][data-option="${to}"] [data-pricing-drag]`)?.focus({preventScroll:true}));
    return true;
  }
  function movePricingCategory(from,to){
    if(state.pricingSaving)return false;
    const previous=state.pricingDraft,next=reorderCatalogCategory(previous,from,to);
    if(next===previous)return false;
    const newIndexByCategory=new Map(next.map((category,index)=>[category,index]));
    const editingCategories={};
    Object.entries(state.pricingEditingCategories).forEach(([oldIndex,value])=>{if(!value)return;const nextIndex=newIndexByCategory.get(previous[Number(oldIndex)]);if(nextIndex!==undefined)editingCategories[nextIndex]=true});
    const editingRows={};
    Object.entries(state.pricingEditingRows).forEach(([key,value])=>{if(!value)return;const [oldCategoryIndex,oldOptionIndex]=key.split(':').map(Number),category=previous[oldCategoryIndex],nextCategoryIndex=newIndexByCategory.get(category),option=category?.options?.[oldOptionIndex],nextOptionIndex=option&&next[nextCategoryIndex]?.options?.indexOf(option);if(nextCategoryIndex!==undefined&&nextOptionIndex>=0)editingRows[`${nextCategoryIndex}:${nextOptionIndex}`]=true});
    state.pricingDraft=next;state.pricingEditingCategories=editingCategories;state.pricingEditingRows=editingRows;state.pricingAddingCategory=state.pricingAddingCategory===null?null:newIndexByCategory.get(previous[state.pricingAddingCategory])??null;state.pricingOrderChanged=true;render();
    queueMicrotask(()=>root().querySelector(`[data-pricing-category-row][data-category="${to}"] [data-pricing-category-drag]`)?.focus({preventScroll:true}));
    return true;
  }
  function pricingDropTarget(x,y){
    const row=document.elementFromPoint(x,y)?.closest?.('[data-pricing-row]');
    return row&&Number(row.dataset.category)===pricingDrag?.category?row:null;
  }
  function pricingCategoryDropTarget(x,y){return document.elementFromPoint(x,y)?.closest?.('[data-pricing-category-row]')||null}
  function markPricingDrop(row,y){
    root().querySelectorAll('.tech-catalog-row.is-drop-before,.tech-catalog-row.is-drop-after').forEach(item=>item.classList.remove('is-drop-before','is-drop-after'));
    if(!row||Number(row.dataset.option)===pricingDrag?.from)return;
    const rect=row.getBoundingClientRect();row.classList.add(y>rect.top+rect.height/2?'is-drop-after':'is-drop-before');
  }
  function finishPricingDrop(row,y){
    const drag=pricingDrag;if(!drag||!row||Number(row.dataset.category)!==drag.category){clearPricingDrag();return}
    const rect=row.getBoundingClientRect(),insert=Number(row.dataset.option)+(y>rect.top+rect.height/2?1:0),to=insert-(drag.from<insert?1:0);
    clearPricingDrag();movePricingService(drag.category,drag.from,to);
  }
  function finishPricingCategoryDrop(row,y){
    const drag=pricingCategoryDrag;if(!drag||!row){clearPricingDrag();return}
    const rect=row.getBoundingClientRect(),insert=Number(row.dataset.category)+(y>rect.top+rect.height/2?1:0),to=insert-(drag.from<insert?1:0);
    clearPricingDrag();movePricingCategory(drag.from,to);
  }
  function storedChiefAvatar(){try{return localStorage.getItem(chiefAvatarKey)||''}catch{return ''}}
  function storeChiefAvatar(avatar){try{avatar?localStorage.setItem(chiefAvatarKey,avatar):localStorage.removeItem(chiefAvatarKey)}catch{/* Local storage can be full or unavailable. */}}
  function chiefProfile(){const profile={...(currentUser()||{}),...(state.profile||{})};if(!profile.avatar)profile.avatar=storedChiefAvatar();return profile}
  function avatarMarkup(profile,sizeClass=''){
    return profile.avatar?`<span class="tech-person-avatar ${sizeClass}"><img src="${safe(profile.avatar)}" alt=""></span>`:`<span class="tech-person-avatar ${sizeClass}">${safe(initials(profile.displayName||'Главный техник'))}</span>`;
  }
  function avatarFromFile(file){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onerror=()=>reject(new Error('Не удалось прочитать файл'));
      reader.onload=()=>{
        const image=new Image();
        image.onerror=()=>reject(new Error('Загрузите изображение PNG, JPG или WebP'));
        image.onload=()=>{
          const size=Math.min(image.width,image.height),sx=(image.width-size)/2,sy=(image.height-size)/2;
          const makeAvatar=(side,quality)=>{
            const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
            canvas.width=side;canvas.height=side;
            ctx.drawImage(image,sx,sy,size,size,0,0,side,side);
            return canvas.toDataURL('image/jpeg',quality);
          };
          let avatar=makeAvatar(180,0.7);
          for(const [side,quality] of [[150,0.66],[120,0.58],[96,0.52]]){
            if(avatar.length<180000)break;
            avatar=makeAvatar(side,quality);
          }
          if(avatar.length>450000)return reject(new Error('Фото слишком большое. Попробуйте другое изображение.'));
          resolve(avatar);
        };
        image.src=reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  function setPage(page){
    const changed=page!==state.page;
    root().querySelector('.chief-mobile-menu[open]')?.close();
    if(changed){state.directoryId='';state.reviewing=false}
    state.page=page;
    state.sidebarGroup='';
    navigate(pathFor('technician',page,page==='detail'?state.orderId:null));
    render();
    if(changed&&mobileLayout.matches)window.scrollTo(0,0);
    if(page==='requests')queueMicrotask(refreshClientRequests);
  }
  async function saveClients(next=clients){
    try{await savePortal('clients',next);clients=next;localStorage.setItem('create-dental-tech-clients',JSON.stringify(clients));render();return true}
    catch(error){toast('Не удалось сохранить клинику: '+error.message);return false}
  }
  function nextTelegramCode(){
    const used=new Set(clients.map(client=>client.telegramCode));
    let code='';
    do {const values=new Uint32Array(1);crypto.getRandomValues(values);code=`CD-CL-${String(values[0]%100000000).padStart(8,'0')}`} while(used.has(code));
    return code;
  }
  async function copyText(value){
    try {await navigator.clipboard.writeText(value)}
    catch {
      const input=document.createElement('textarea');input.value=value;input.setAttribute('readonly','');input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();document.execCommand('copy');input.remove();
    }
  }
  function clientName(original,clinicId,short=false){
    const client=clinicId?clients.find(client=>client.id===clinicId):clients.find(client=>client.originalName===original||client.name===original);
    const full=client?.name||original;
    return short?compactClinicName(full,client?.shortName):full;
  }
  function saveTeam(){localStorage.setItem('create-dental-employees',JSON.stringify(team));return savePortal('employees',team).catch(error=>{toast('Не удалось сохранить команду на сервере: '+error.message);throw error})}
  function employeeName(original){return team.find(employee=>employee.originalName===original)?.name||original}
  function activeTeam(){return team.filter(employee=>employee.status==='active'&&!employee.deleted)}
  async function saveChiefProfile(change,successMessage){
    const profile={...chiefProfile(),...change};
    if(Object.prototype.hasOwnProperty.call(change,'avatar')){
      storeChiefAvatar(profile.avatar||'');
      state.profile=profile;
      onUserUpdate(profile);
      render();
    }
    try{
      const data=await authRequest('chief-profile',{displayName:profile.displayName||'Главный техник',email:profile.email||'',avatar:profile.avatar||''});
      state.profile=data.user;
      if(data.user.avatar)storeChiefAvatar(data.user.avatar);
      onUserUpdate(data.user);
      render();
      if(successMessage)toast(successMessage);
      return data.user;
    }catch(error){
      if(Object.prototype.hasOwnProperty.call(change,'avatar')){
        toast(profile.avatar?'Аватар сохранён локально. После перезапуска сервера сохранится и там.':'Аватар удалён локально');
        return profile;
      }
      throw error;
    }
  }

  function allOrders(){
    const historyByOrder=new Map();
    for(const event of orderHistory()){if(!historyByOrder.has(event.orderId))historyByOrder.set(event.orderId,[]);historyByOrder.get(event.orderId).push(event)}
    return orders.map(order => {
      const details={stage:'Ожидает распределения',assignee:'',cadOperator:'',preprodTechnician:'',technician:'',frameTechnician:'',category1Technician:'',painter:'',ceramicist:'',manufacturingStatus:'',productionType:order.productionType||'digital',priority:'Обычный',teeth:order.teeth||[],clinic:order.clinic||'Dental Clinic',...seedDetails[order.id],...overrides[order.id]};
      if(details.stage==='Черновик из Telegram'&&order.telegramDraft===false)details.stage='Ожидает распределения';
      if(details.stage==='Изготовление'&&!manufacturingStatuses.includes(details.manufacturingStatus))details.manufacturingStatus=manufacturingStatuses[0];
      const legacy=team.find(employee=>employee.originalName===details.assignee),preprodTechnicianKey=details.preprodTechnician||details.preprod||'',cadOperatorKey=details.cadOperator||(legacy&&isCadOperatorEmployee(legacy)?details.assignee:''),frameTechnicianKey=details.frameTechnician||details.technician||(legacy&&isFrameEmployee(legacy)?details.assignee:''),category1TechnicianKey=details.category1Technician||'',painterKey=details.painter||details.ceramicist||(legacy&&isPainterEmployee(legacy)?details.assignee:'');
      const assigneeKey=details.assignee||frameTechnicianKey||painterKey||cadOperatorKey||preprodTechnicianKey;
      const frameTechnicianName=employeeName(frameTechnicianKey),painterName=employeeName(painterKey),assignmentLabel=[frameTechnicianName,painterName].filter(Boolean).join(' · ')||employeeName(assigneeKey);
      const history=historyByOrder.get(order.id)||[];
      const participants=orderParticipants({...order,...details},team,history);
      const deliveryEventAt=details.stage==='В доставке'?history.filter(event=>event.action==='stage_changed'&&event.to==='В доставке').reduce((latest,event)=>event.at>latest?event.at:latest,''):'';
      return {...order,...details,deliveryEventAt,participants,participantLabel:participants.map(person=>person.name).join(' · '),workTypes:orderWorkTypes(order),clinic:clientName(details.clinic,order.clinicId),clinicShortName:clientName(details.clinic,order.clinicId,true),assigneeKey,cadOperatorKey,frameTechnicianKey,category1TechnicianKey,category1TechnicianName:employeeName(category1TechnicianKey),painterKey,ceramicistKey:painterKey,technicianKey:frameTechnicianKey,assignee:employeeName(assigneeKey),assignmentLabel,preprodTechnicianKey,preprodTechnicianName:employeeName(preprodTechnicianKey),frameTechnicianName,painterName,ceramicistName:painterName,cadOperatorName:employeeName(cadOperatorKey),technicianName:frameTechnicianName};
    });
  }
  function orderById(id){
    const all=allOrders();
    const parentRecord=orders.find(order=>order.clinicOrder&&(order.clinicOrder.id===id||displayOrderId(order.clinicOrder)===id));
    const resolved=parentRecord?parentRecord.clinicOrder.id:resolveOrderId(id,all);
    const direct=all.find(order=>order.id===resolved);
    if(direct&&!parentRecord)return direct;
    const parent=parentRecord?.clinicOrder;
    if(!parent)return direct;
    const children=all.filter(order=>order.parentOrderId===resolved);
    const variants=children.flatMap(child=>Array.isArray(child.variants)&&child.variants.length?child.variants:[{toothMode:child.toothMode||'Одиночка',selectedTeeth:child.teeth||[],work:child.work,workOption:child.material}]);
    return {...parent,clinic:children[0]?.clinic||parent.clinic,labWorkIds:children.map(child=>child.id),serviceWorks:children,variants:variants.length?variants:parent.variants,stage:children[0]?.groupSummary?.stage||parent.stage||children[0]?.stage};
  }
  function chiefStageLabel(order){return order?.stage==='Изготовление'&&manufacturingStatuses.includes(order.manufacturingStatus)?order.manufacturingStatus:order?.stage||''}
  const qualityStageTitle=kind=>({cad:'ОТК CAD',preprod:'ОТК препрода',cam:'ОТК CAM',esthetic:'ОТК эстетики',final:'Финал ОТК'}[kind]||'ОТК');
  const displayChiefStage=(stage,order)=>stage==='Контроль качества'&&order?.qualityRequest?.kind?qualityStageTitle(order.qualityRequest.kind):compactStageLabel(stage);
  function chiefDisplayStageLabel(order){if(doctorAcceptanceInfo(order)?.ready)return 'Готово';if(journalStage(order)!==order.stage)return compactStageLabel(journalStage(order));if(order?.stage==='Подготовка'&&order.skippedProductionStages?.preprod&&productionAssignmentAllowed(order,'cad'))return 'CAD';if(order?.stage==='Работа принята')return order.finalQualityApprovedAt?'Финал ОТК':'Производство завершено';const label=chiefStageLabel(order);return displayChiefStage(label,order)}
  const displayChiefTimelineStage=(stage,order)=>displayChiefStage(stage,order);
  function chiefTimelineIndex(order){const label=chiefStageLabel(order);return Math.max(0,chiefStages.indexOf(label))}
  function doctorAcceptanceOverdueOrders(){
    const overdue=new Map();
    for(const order of allOrders()){
      const id=order.parentOrderId||order.id;
      if(!overdue.has(id)&&doctorAcceptanceInfo(order)?.overdue)overdue.set(id,{...order,id});
    }
    return [...overdue.values()].sort((a,b)=>doctorAcceptanceInfo(a).dueAt-doctorAcceptanceInfo(b).dueAt);
  }
  function saveOrder(id,change){
    const current=orderById(id);
    if(!current)return;
    overrides[id]={...(overrides[id]||{}),...change};
    localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
    savePortal('orderOverrides',overrides).catch(error=>toast('Не удалось сохранить этап на сервере: '+error.message));
    render();
  }

  function productionSignature(){
    return allOrders().map(order=>[
      order.id,order.date,order.stage,order.manufacturingStatus,order.category1TechnicianKey,order.doctorAcceptedAt,order.clinicOrder?.groupDeliveryAt,order.deliveryEventAt,order.qualityApprovedAt,order.finalQualityApprovedAt,order.preprodQualityApprovedAt,order.cadQualityApprovedAt,order.qualityRequest?.kind||'',
      order.cadOperatorKey,order.preprodTechnicianKey,order.frameTechnicianKey,order.painterKey,order.cadOperatorStatus,order.preprodTechnicianStatus,order.frameTechnicianStatus,order.painterStatus,order.category1TechnicianStatus,JSON.stringify(order.milling||null),JSON.stringify(order.clinicOrder?.sharedMilling||null)
    ].join('~')).sort().join('|');
  }
  async function refreshProduction(){
    if(!isActive())return;
    if(state.page==='orders'){
      const today=laboratoryDate();
      if(today!==journalDay){journalDay=today;updateOrderResults?.()}
      if(Date.now()-lastJournalRefresh<30000)return;
    }
    if(!(state.page==='orders'||state.page==='production'||state.page==='detail'&&orderById(state.orderId)?.serviceWorks?.length)||productionRefreshInFlight||state.editOrderId||state.orderUpload||state.cadPreview)return;
    if(hasCabinetEditor(root()))return;
    const page=state.page,orderId=state.orderId;
    if(page==='orders')lastJournalRefresh=Date.now();
    productionRefreshInFlight=true;
    try{
      const before=productionSignature(),data=await loadPortal('compact');
      if(!isActive()||state.page!==page||state.orderId!==orderId||hasCabinetEditor(root()))return;
      if(Array.isArray(data.orders))orders.splice(0,orders.length,...data.orders);
      if(data.orderOverrides&&typeof data.orderOverrides==='object'){
        overrides=data.orderOverrides;
        localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
      }
      if(Array.isArray(data.employees)){
        team=data.employees.filter(item=>item&&typeof item.id==='string'&&typeof item.name==='string');
        localStorage.setItem('create-dental-employees',JSON.stringify(team));
      }
      if(Array.isArray(data.orderHistory)){
        const history=orderHistory(),known=new Set(history.map(event=>event.id));
        history.push(...data.orderHistory.filter(event=>!known.has(event.id)));
      }
      const board=root().querySelector('.production-board[data-lab-day]');
      if(before!==productionSignature()||board&&board.dataset.labDay!==laboratoryDate())render();
    }catch{/* Keep the last visible board if a background refresh fails. */}
    finally{productionRefreshInFlight=false}
  }

  async function saveOrderRecord(id,change,onSaved){
    const index=orders.findIndex(order=>order.id===id),record=index>=0?orders[index]:orders.find(order=>order.clinicOrder?.id===id)?.clinicOrder;
    if(!record)return toast('Заказ не найден');
    const updated={...record,...change,id:record.id,clinicId:record.clinicId,createdAt:record.createdAt};
    const previous=[...orders],next=[...orders];if(index>=0)next[index]=updated;else next.push(updated);
    orders.splice(0,orders.length,...next);
    try{await savePortal('orders',next);orders.splice(0,orders.length,...next);onSaved?.();toast('Заказ сохранён');return true}catch(error){orders.splice(0,orders.length,...previous);render();toast('Не удалось сохранить заказ: '+error.message);return false}
  }
  async function deleteOrderRecord(id){
    const next=orders.filter(order=>order.id!==id&&order.parentOrderId!==id);
    if(next.length===orders.length)return toast('Заказ не найден');
    const nextOverrides={...overrides};for(const order of orders)if(order.id===id||order.parentOrderId===id)delete nextOverrides[order.id];
    try{
      await deleteOrder(id);
      orders.splice(0,orders.length,...next);
      overrides=nextOverrides;
      localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
      state.page='orders';state.orderId='';toast('Заказ и папка на Яндекс Диске удалены');render();
    }catch(error){toast('Не удалось удалить заказ: '+error.message)}
  }
  function orderGroupKey(order){
    const parent=String(order?.parentOrderId||'').trim();
    if(parent)return parent;
    const id=String(order?.id||'');
    return id.replace(/_W\d+$/i,'');
  }
  function orderAmountValue(order){
    const raw=String(order?.sum??'').replace(/[\s\u00a0₽]/g,'').replace(',','.').replace(/[^0-9.-]/g,'');
    if(!raw)return null;
    const amount=Number(raw);
    return Number.isFinite(amount)?amount:null;
  }
  function orderAmountLabel(order){
    const amount=orderAmountValue(order);
    return amount===null?'—':rubles(amount);
  }
  function groupAmountValue(group){
    const root=group.items.find(order=>!order.parentOrderId);
    const rootAmount=orderAmountValue(root);
    if(rootAmount!==null)return rootAmount;
    const amounts=group.items.map(orderAmountValue).filter(amount=>amount!==null);
    return amounts.length?amounts.reduce((total,amount)=>total+amount,0):null;
  }
  function uniqueGroupOrders(list){
    const groups=new Map();
    for(const order of list){
      const key=orderGroupKey(order),existing=groups.get(key);
      if(!existing||(!order.parentOrderId&&existing.parentOrderId))groups.set(key,order);
    }
    return [...groups.values()];
  }
  function toast(message){
    state.toast=message;
    render();
    clearTimeout(toast.timer);
    toast.timer=setTimeout(()=>{state.toast='';root().querySelector('.toast')?.classList.remove('visible')},3200);
  }
  function analyticsRecords(){
    const groups=new Map();
    for(const order of allOrders()){
      const key=orderGroupKey(order),group=groups.get(key)||{root:null,accepted:null,children:[]};
      if(order.parentOrderId)group.children.push(order);else group.root=order;
      if(order.stage==='Принято доктором'&&order.doctorAcceptedAt){
        const acceptedAt=Date.parse(order.doctorAcceptedAt),currentAt=Date.parse(group.accepted?.doctorAcceptedAt||'');
        if(!group.accepted||acceptedAt>currentAt)group.accepted=order;
      }
      groups.set(key,group);
    }
    return [...groups.values()].filter(group=>group.accepted).map(group=>{
      const order=group.accepted,date=new Date(order.doctorAcceptedAt);
      const amount=orderAmountValue(group.root)??group.children.reduce((sum,item)=>sum+(orderAmountValue(item)??0),0);
      return {year:date.getFullYear(),month:date.getMonth(),clinic:order.clinic,technician:order.assignee,amount,order};
    }).filter(record=>!Number.isNaN(record.year));
  }
  function filteredRecords(month=state.month){
    return analyticsRecords().filter(record=>record.year===analyticsYear&&record.month===month&&(state.technician==='Все техники'||record.technician===state.technician));
  }
  function groupRows(records,key){
    const grouped=new Map();
    for(const record of records){
      const row=grouped.get(record[key])||{name:record[key],orders:0,revenue:0};
      row.orders++;
      row.revenue+=record.amount;
      grouped.set(record[key],row);
    }
    return [...grouped.values()].sort((a,b)=>b[state.sort]-a[state.sort]);
  }
  function monthName(month){const name=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(analyticsYear,month,1));return name.charAt(0).toUpperCase()+name.slice(1)}
  function filters(includeTechnician=true){
    return `<div class="tech-filters"><label>Месяц<select data-tech-month-select>${monthLabels.map((label,index)=>`<option value="${index}" ${state.month===index?'selected':''}>${monthName(index)} ${analyticsYear}</option>`).join('')}</select></label>${includeTechnician?`<label>Исполнитель<select data-tech-technician><option>Все техники</option>${team.map(employee=>`<option ${state.technician===employee.name?'selected':''}>${safe(employee.name)}</option>`).join('')}</select></label>`:''}<span class="tech-demo-note">По сохранённым заказам · выручка после статуса «Принято врачом»</span></div>`;
  }
  function potentialRevenue(orders,month=state.month){
    const groups=new Map();
    const excluded=new Set(['Черновик из Telegram','Отменён','Отменен','Удалён','Удален']);
    const accepted=new Set(['Принято доктором','Принято врачом','Принято']);
    for(const order of orders){
      const key=orderGroupKey(order);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(order);
    }
    let cents=0;
    for(const items of groups.values()){
      const root=items.find(order=>!order.parentOrderId)||items[0].clinicOrder;
      const date=new Date((root||items[0]).createdAt);
      if(date.getFullYear()!==analyticsYear||date.getMonth()!==month)continue;
      const inactive=order=>order.isTelegramDraft||order.telegramDraft||excluded.has(order.stage)||excluded.has(order.status);
      const received=order=>order.doctorAcceptedAt||accepted.has(order.stage)||accepted.has(order.status);
      if(root&&(inactive(root)||received(root)))continue;
      const active=items.filter(order=>!inactive(order));
      if(!active.length||active.some(received))continue;
      if(state.technician!=='Все техники'&&!active.some(order=>order.assignee===state.technician))continue;
      const amount=orderAmountValue(root)??groupAmountValue({items:active});
      if(amount!==null)cents+=Math.round(amount*100);
    }
    return cents/100;
  }
  function kpis(){
    const current=filteredRecords();
    const previous=state.month>0?filteredRecords(state.month-1):[];
    const revenue=current.reduce((sum,row)=>sum+row.amount,0);
    const previousRevenue=previous.reduce((sum,row)=>sum+row.amount,0);
    const change=previousRevenue?Math.round((revenue/previousRevenue-1)*100):null;
    const created=uniqueGroupOrders(allOrders().filter(order=>{const date=new Date(order.createdAt);return !Number.isNaN(date.getTime())&&date.getFullYear()===analyticsYear&&date.getMonth()===state.month&&(state.technician==='Все техники'||order.assignee===state.technician)})).length;
    const paid=uniqueGroupOrders(allOrders().filter(order=>order.paidAt&&(()=>{const date=new Date(order.paidAt);return !Number.isNaN(date.getTime())&&date.getFullYear()===analyticsYear&&date.getMonth()===state.month&&(state.technician==='Все техники'||order.assignee===state.technician)})())).reduce((sum,order)=>sum+(orderAmountValue(order)??0),0);
    if(!mobileLayout.matches)return `<div class="tech-kpis tech-revenue-kpis">${[
      ['Создано заказов',created,'По дате создания'],['Принято врачом',current.length,'По дате приёмки'],['Объём заказов',money(potentialRevenue(allOrders())),'Потенциальная выручка'],['Выручка',money(revenue),change===null?'После приёмки':change+'% к прошлому месяцу'],['Оплачено',money(paid),'По дате оплаты']
    ].map(([name,value,note])=>`<article title="${safe(note)}"><span>${name}</span><strong>${value}</strong></article>`).join('')}</div>`;
    return `<div class="tech-kpis tech-revenue-kpis">
      <article><span>Потенциальная выручка</span><strong>${money(potentialRevenue(allOrders()))}</strong><small>Заказы месяца до приёмки врачом</small></article>
      <article><span>Выручка после приёмки</span><strong>${money(revenue)}</strong><small class="${change===null?'':change>=0?'positive':'negative'}">${change===null?'Первый месяц':(change>=0?'+':'')+change+'% к прошлому месяцу'}</small></article>
      <article><span>Создано заказов</span><strong>${created}</strong><small>По дате создания</small></article>
      <article><span>Принято врачом</span><strong>${current.length}</strong><small>По дате приёмки</small></article>
      <article><span>Оплачено</span><strong>${money(paid)}</strong><small>По принятым заказам с оплатой</small></article>
    </div>`;
  }
  function trendLine(months,maximum){
    const ceiling=state.metric==='orders'?Math.ceil(maximum/4)*4:Math.ceil(maximum/4000)*4000;
    const axis=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:1});
    const x=index=>80+(index+.5)*50;
    const y=value=>190-value*160/ceiling;
    const points=months.map(({value,index})=>[x(index),y(value)]);
    const line=points.map(([cx,cy],i)=>i?`C${cx-25} ${points[i-1][1]} ${cx-25} ${cy} ${cx} ${cy}`:`M${cx} ${cy}`).join(' ');
    return `<svg class="chief-trend" viewBox="0 0 680 204" aria-hidden="true">
      <defs><linearGradient id="chief-area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#171717" stop-opacity=".1"/><stop offset="1" stop-color="#171717" stop-opacity="0"/></linearGradient></defs>
      ${[0,1,2,3,4].map(i=>`<path d="M80 ${190-i*40}H680" stroke="#dedede" stroke-dasharray="4 4"/><text x="70" y="${194-i*40}" text-anchor="end">${axis.format(ceiling*i/4)}</text>`).join('')}
      <path d="${line} L655 190 H105Z" fill="url(#chief-area)"/>
      <path d="${line}" fill="none" stroke="#191919" stroke-width="2.5"/>
      ${points.map(([cx,cy],i)=>`<circle cx="${cx}" cy="${cy}" r="${i===state.month?5:3.5}" stroke="#181818" stroke-width="2" fill="${i===state.month?'#181818':'white'}"/>`).join('')}
      <text class="chief-trend-total" x="${x(state.month)}" y="${y(months[state.month].value)-13}" text-anchor="${state.month>8?'end':state.month<3?'start':'middle'}">${state.metric==='orders'?months[state.month].value:money(months[state.month].value)}</text>
    </svg>`;
  }
  function chart(){
    const currentMonth=new Date().getMonth();
    const metrics={revenue:'Выручка',orders:'Заказы',potential:mobileLayout.matches?'Потенциальная выручка':'Объём'};
    const orders=state.metric==='potential'?allOrders():[];
    const records=state.metric==='potential'?[]:analyticsRecords().filter(row=>row.year===analyticsYear&&(state.technician==='Все техники'||row.technician===state.technician));
    const months=monthLabels.map((label,index)=>{
      if(state.metric==='potential')return {label,index,value:potentialRevenue(orders,index)};
      const rows=records.filter(row=>row.month===index);
      return {label,index,value:state.metric==='revenue'?rows.reduce((sum,row)=>sum+row.amount,0):rows.length};
    });
    const controls=Object.entries(metrics).map(([key,label])=>`<button data-tech-metric="${key}" aria-pressed="${state.metric===key}" class="${state.metric===key?'active':''}">${label}</button>`).join('');
    const maximum=Math.max(1,...months.map(month=>month.value));
    return `<section class="tech-panel tech-chart"><div class="tech-panel-heading"><div><h2>${mobileLayout.matches?'Динамика по месяцам':'Динамика за '+analyticsYear+' год'}</h2><p>${state.metric==='orders'?'Принято врачом':metrics[state.metric]} · ${analyticsYear} год</p></div><div class="tech-segment" role="group" aria-label="Показатель графика">${controls}</div></div>${months.some(month=>month.value)?'':'<p class="chief-empty-chart">За выбранный год все значения равны нулю</p>'}<div class="tech-bars${!mobileLayout.matches&&months.some(m=>m.value)?' chief-plot':''}">${!mobileLayout.matches&&months.some(m=>m.value)?trendLine(months,maximum):''}${months.map(month=>`<button class="tech-bar ${state.month===month.index?'active':''} ${month.index===currentMonth?'current':''}" data-tech-month="${month.index}" title="${month.label}: ${state.metric==='orders'?month.value+' заказов':money(month.value)}"><span class="tech-bar-track"><i style="--month-delay:${month.index*32}ms;--bar-offset:${100-100*month.value/maximum}%"></i></span><small>${month.label}</small><small class="tech-month-value">${state.metric==='orders'?month.value:money(month.value)}</small></button>`).join('')}</div></section>`;
  }
  const pluralRules=new Intl.PluralRules('ru');
  const orderCountLabel=count=>count+' '+({one:'заказ',few:'заказа',many:'заказов'}[pluralRules.select(count)]||'заказа');
  const lateDaysLabel=count=>count+' '+({one:'день',few:'дня',many:'дней'}[pluralRules.select(count)]||'дня');
  function breakdown(type,limit=0){
    const rows=groupRows(filteredRecords(),type);
    const visible=limit?rows.slice(0,limit):rows;
    const title=type==='clinic'?'Клиенты по выручке':'Результат техников';
    return `<section class="tech-panel"><div class="tech-panel-heading"><div><h2>${title}</h2><p>${monthName(state.month)} ${analyticsYear}</p></div>${type==='clinic'?`<div class="tech-segment"><button data-tech-sort="revenue" class="${state.sort==='revenue'?'active':''}">По выручке</button><button data-tech-sort="orders" class="${state.sort==='orders'?'active':''}">По заказам</button></div>`:''}</div><div class="tech-breakdown">${visible.map((row,index)=>`<div class="tech-breakdown-row"><span class="tech-rank">${index+1}</span><span class="tech-breakdown-name">${safe(row.name)}<small>${orderCountLabel(row.orders)}</small></span><strong>${money(row.revenue)}</strong></div>`).join('')||'<div class="tech-empty">За этот период данных нет</div>'}</div></section>`;
  }
  function attentionOrders(){
    const list=allOrders().filter(order=>order.stage==='Черновик из Telegram'||order.stage==='Ожидает распределения'||order.stage==='Контроль качества').slice(0,4);
    return `<section class="tech-panel"><div class="tech-panel-heading"><div><h2>Распределение и контроль качества</h2></div><button class="tech-link" data-tech-page="orders">Все заказы →</button></div><div class="tech-attention">${list.map(order=>`<button data-tech-order="${order.id}"><span class="tech-order-icon">${icon('orders',20)}</span><span><strong>${order.id} · ${safe(orderWorkLabel(order))}</strong><small>${staffClinicName(order)} · срок ${order.date}</small></span><em class="tech-stage ${stageTone(order.stage)}">${order.stage}</em></button>`).join('')||'<p class="tech-empty">Все заказы распределены и проверены</p>'}</div></section>`;
  }
  function doctorAcceptancePanel(){
    const overdue=doctorAcceptanceOverdueOrders();
    if(!overdue.length)return '';
    return `<section class="tech-panel tech-doctor-overdue"><div class="tech-panel-heading"><div><h2>Врачи не приняли работу за 2 дня</h2><p>Свяжитесь с клиникой и уточните приёмку заказа.</p></div><span class="tech-stage overdue">${orderCountLabel(overdue.length)}</span></div><div class="tech-doctor-overdue-list">${overdue.map(order=>{const info=doctorAcceptanceInfo(order);return `<button data-tech-order="${safe(order.id)}"><span class="tech-order-icon">${icon('orders',20)}</span><span><strong>${staffClinicName(order)}</strong><small>${safe(order.id)} · ${safe(orderWorkLabel(order))} · передано ${shortDate(info.deliveredAt)}</small></span><em>Просрочено ${lateDaysLabel(info.daysLate)}</em></button>`}).join('')}</div></section>`;
  }
  let teamPhotos;
  async function showTeamPhotos(){
    const session=portalToken();
    if(!session)return;
    if(teamPhotos?.session!==session||Date.now()-teamPhotos.at>30000){
      const photos=fetch('/api/staff-chat/people',{headers:{'X-Portal-Token':session},cache:'no-store'})
        .then(async response=>{
          if(!response.ok)return new Map();
          const {people}=await response.json();
          return new Map(people.filter(person=>person.role==='worker'&&/^data:image\/(?:png|jpeg|webp);base64,/.test(person.avatar)).map(person=>[person.subjectId,person.avatar]));
        }).catch(()=>new Map());
      teamPhotos={session,at:Date.now(),photos};
    }
    const photos=await teamPhotos.photos;
    if(session!==portalToken()||!isActive()||state.page!=='overview')return;
    for(const slot of root().querySelectorAll('[data-team-photo]')){
      const src=photos.get(slot.dataset.teamPhoto);
      if(!src)continue;
      const image=document.createElement('img');image.alt='';image.src=src;
      slot.replaceChildren(image);
    }
  }
  function teamSnapshot(){
    const open=allOrders().filter(order=>!['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(order.stage));
    return `<section class="tech-panel"><div class="tech-panel-heading"><div><h2>Загрузка команды</h2><p>Текущие работы</p></div><button class="tech-link" data-tech-page="team">Команда →</button></div><div class="tech-team-snapshot">${activeTeam().map(employee=>`<div><span class="tech-mini-avatar" data-team-photo="${safe(employee.id)}">${safe(employee.name.split(' ').map(part=>part[0]).join(''))}</span><span>${safe(employee.name)}</span><strong>${open.filter(order=>[order.assigneeKey,order.cadOperatorKey,order.frameTechnicianKey,order.painterKey].includes(employee.originalName)).length}</strong></div>`).join('')||'<p class="tech-empty">Активных техников пока нет</p>'}</div></section>`;
  }
  function chiefOrderDate(order){const [day,month,year]=String(order.date||'').split('.').map(Number);return new Date(year,month-1,day)}
  function chiefDeadlineTone(stage){return ['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(stage)?'green':['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(stage)?'orange':'blue'}
  let fullCalendar=false;
  function chiefDeadlineCalendar(){
    const month=state.deadlineMonth,year=month.getFullYear(),monthNumber=month.getMonth(),daysInMonth=new Date(year,monthNumber+1,0).getDate(),leading=(new Date(year,monthNumber,1).getDay()+6)%7;
    const monthName=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(month),label=monthName.charAt(0).toUpperCase()+monthName.slice(1)+' '+year;
    const due=allOrders().filter(order=>{const date=chiefOrderDate(order);return date.getFullYear()===year&&date.getMonth()===monthNumber});
    const cells=Array.from({length:leading},()=>'<span class="calendar-blank"></span>');
    for(let day=1;day<=daysInMonth;day++){
      const statuses=due.filter(order=>chiefOrderDate(order).getDate()===day).map(order=>chiefDeadlineTone(order.stage));
      const dayLabel=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date(year,monthNumber,day));
      cells.push(`<button class="calendar-day ${state.deadlineDay===day?'selected':''}" data-tech-calendar-action="day" data-value="${day}" aria-label="${dayLabel}, заказов: ${statuses.length}"><span>${day}</span><i class="calendar-markers">${statuses.length?'<b></b>':''}</i></button>`);
    }
    const weekly=!mobileLayout.matches&&!fullCalendar&&Number.isInteger(state.deadlineDay);
    const weekStart=Math.floor((leading+state.deadlineDay-1)/7)*7;
    const selected=Number.isInteger(state.deadlineDay)?due.filter(order=>chiefOrderDate(order).getDate()===state.deadlineDay):[];
    const selectedDate=Number.isInteger(state.deadlineDay)?`${String(state.deadlineDay).padStart(2,'0')}.${String(monthNumber+1).padStart(2,'0')}.${year}`:'';
    const selectedTitle=Number.isInteger(state.deadlineDay)?`Сдачи на ${new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date(year,monthNumber,state.deadlineDay))}`:'Выберите дату';
    return `<section class="tech-panel deadline-card"><h2>${mobileLayout.matches?'Календарь сроков':'Сроки сдачи'}</h2>${mobileLayout.matches?'':`<button class="chief-calendar-mode" data-tech-calendar-action="mode">${icon('calendar',16)} ${weekly?'Весь месяц':'Неделя'}</button>`}<div class="calendar-head"><strong>${label}</strong><div><button data-tech-calendar-action="prev" aria-label="Предыдущий месяц">‹</button><button data-tech-calendar-action="next" aria-label="Следующий месяц">›</button></div></div><div class="calendar-grid">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>`<span class="calendar-weekday">${day}</span>`).join('')}${(weekly?cells.slice(weekStart,weekStart+7):cells).join('')}</div><div class="dashboard-card-heading"><h3>${selectedTitle}</h3>${selected.length?`<button data-tech-calendar-action="all" data-value="${selectedDate}">Все (${selected.length}) →</button>`:''}</div><div class="upcoming-list">${selected.length?selected.slice(0,4).map(order=>`<button class="upcoming-order" data-tech-order="${safe(order.id)}"><i class="deadline-status ${chiefDeadlineTone(order.stage)}"></i><span><strong>${safe(mobileLayout.matches?order.id:order.patient||order.id)}</strong>${mobileLayout.matches?'':`<small>${safe(displayOrderId(order))} · ${safe(orderWorkLabel(order))}</small>`}</span></button>`).join(''):'<p class="dashboard-empty">В этот день нет сдачи</p>'}</div></section>`;
  }
  function upcomingTable(list){
    const today=Date.parse(laboratoryDate()+'T00:00:00Z');
    const due=list.filter(order=>{
      const deadline=chiefOrderDate(order);
      return Date.UTC(deadline.getFullYear(),deadline.getMonth(),deadline.getDate())>=today&&
        !['Готово к выдаче','Принято доктором','Принято врачом','Черновик из Telegram','Отменён','Удалён'].includes(order.stage);
    }).sort((a,b)=>chiefOrderDate(a)-chiefOrderDate(b)).slice(0,5);
    return `<section class="tech-panel chief-upcoming"><div class="tech-panel-heading"><h2>Ближайшие сдачи</h2><button class="tech-link" data-tech-page="orders">Все заказы →</button></div>
      ${due.length?`<table class="tech-table"><thead><tr><th>Пациент</th><th>Клиника</th><th>Этап</th><th>Срок</th></tr></thead><tbody>
      ${due.map(order=>`<tr data-tech-order="${safe(order.id)}" tabindex="0"><td><strong>${safe(order.patient||'Без имени')}</strong><small>${safe(displayOrderId(order))}</small></td><td>${staffClinicName(order)}</td><td>${safe(chiefDisplayStageLabel(order))}</td><td>${orderDeadline(order.date)}</td></tr>`).join('')}
      </tbody></table>`:'<p class="tech-empty">Ближайших сдач нет</p>'}</section>`;
  }
  function overview(){
    const list=allOrders();
    const newCount=list.filter(order=>['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(order.stage)).length;
    const qaCount=list.filter(order=>order.stage==='Контроль качества').length;
    const doctorOverdueCount=doctorAcceptanceOverdueOrders().length;
    const requestCount=clientRequests().filter(request=>request.status==='pending').length;
    const registrationCount=clients.filter(client=>client.approved===false).length;
    const alerts=[
      requestCount?`<button class="tech-event-alert requests" data-tech-page="requests"><strong>${requestCount}</strong><span>Новые правки от клиентов</span><b>Проверить →</b></button>`:'',
      newCount?`<button class="tech-event-alert orders" data-tech-page="orders"><strong>${newCount}</strong><span>Новые заказы</span><b>Открыть →</b></button>`:'',
      qaCount?`<button class="tech-event-alert intake" data-tech-page="intake"><strong>${qaCount}</strong><span>Работы ждут приёмки</span><b>Принять →</b></button>`:'',
      doctorOverdueCount?`<button class="tech-event-alert overdue" data-tech-page="orders" data-tech-overdue="true"><strong>${doctorOverdueCount}</strong><span>Врачи не приняли работу за 2 дня</span><b>Связаться →</b></button>`:'',
      registrationCount?`<button class="tech-event-alert clients" data-tech-page="clients"><strong>${registrationCount}</strong><span>Новые заказчики</span><b>Проверить →</b></button>`:''
    ].filter(Boolean).join('');
    if(!mobileLayout.matches){
      const pending=tasks().filter(task=>task.status!=='done').length;
      const items=alerts+(pending?`<button class="tech-event-alert" data-tech-page="tasks"><strong>${pending}</strong><span>Открытые задачи</span><b>Открыть →</b></button>`:'');
      return `<div class="tech-heading"><h1>Обзор лаборатории</h1>${filters(false)}<button class="btn primary" data-tech-page="new-order">${icon('plus',16)} Новый заказ</button></div>
        ${kpis()}<div class="dashboard-grid tech-dashboard-grid">
        <div class="dashboard-main tech-dashboard-main">${chart()}${upcomingTable(list)}${doctorAcceptancePanel()}${attentionOrders()}${teamSnapshot()}</div>
        <aside class="dashboard-aside tech-dashboard-aside"><section class="tech-panel chief-attention"><h2>Требуют внимания</h2>${items||'<p class="tech-empty">Всё проверено</p>'}</section>
        ${chiefDeadlineCalendar()}${breakdown('clinic',4)}</aside></div>`;
    }
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ЛАБОРАТОРИЯ · ГЛАВНЫЙ ТЕХНИК</span><h1>Обзор лаборатории</h1></div><div class="tech-task-count"><strong>${newCount+qaCount+doctorOverdueCount+requestCount+registrationCount}</strong><span>на рассмотрении</span></div></div>${alerts?`<div class="tech-notification-stack">${alerts}</div>`:''}${filters(false)}${kpis()}${doctorAcceptancePanel()}<div class="dashboard-grid tech-dashboard-grid"><div class="dashboard-main tech-dashboard-main">${chart()}${attentionOrders()}${teamSnapshot()}</div><aside class="dashboard-aside tech-dashboard-aside">${chiefDeadlineCalendar()}${breakdown('clinic',4)}</aside></div>`;
  }
  function orderSortHeading(key,label){
    const active=state.orderSortKey===key,arrow=active?(state.orderSortDirection==='asc'?'↑':'↓'):'↕';
    return `<th aria-sort="${active?(state.orderSortDirection==='asc'?'ascending':'descending'):'none'}"><button class="order-sort" data-tech-order-sort="${key}">${label}<span aria-hidden="true">${arrow}</span></button></th>`;
  }
  function sortedOrderRows(list){
    const key=state.orderSortKey,sign=state.orderSortDirection==='asc'?1:-1;
    if(!key)return list;
    return [...list].sort((a,b)=>{
      let x=a[key]??'',y=b[key]??'';
      if(key==='date'){x=String(x).split('.').reverse().join('-');y=String(y).split('.').reverse().join('-')}
      if(key==='createdAt'){x=Date.parse(x)||0;y=Date.parse(y)||0;return (x-y)*sign}
      if(key==='productionType'){x=a.productionType==='analog'?0:1;y=b.productionType==='analog'?0:1;return (x-y)*sign}
      if(key==='clinic'){x=a.clinicShortName||a.clinic||'';y=b.clinicShortName||b.clinic||''}
      if(key==='work'){x=`${a.work} ${a.patient}`;y=`${b.work} ${b.patient}`}
      if(key==='assignee'){x=a.participantLabel||'Не назначены';y=b.participantLabel||'Не назначены'}
      return String(x).localeCompare(String(y),'ru',{numeric:true})*sign;
    });
  }
  function orderActionButtons(id,{includeDisk=false,parent=false,showLabels=false}={}){
    const target=safe(id),label=safe(displayOrderId(id)),scope=parent?'весь заказ':'заказ';
    return `${includeDisk?`<button type="button" class="tech-icon-btn disk" data-tech-order-action="disk" data-id="${target}" aria-label="Открыть папку пациента для заказа ${label}" title="Папка пациента на Яндекс Диске">${icon('disk',16)}${showLabels?'<span>Папка пациента</span>':''}</button>`:''}<button type="button" class="tech-icon-btn" data-tech-order-action="edit" data-id="${target}" aria-label="Редактировать ${scope} ${label}" title="Редактировать ${scope}">${chiefEditIcon}${showLabels?`<span>Редактировать ${scope}</span>`:''}</button><button type="button" class="tech-icon-btn danger" data-tech-order-action="delete" data-id="${target}" aria-label="Удалить ${scope} ${label}" title="Удалить ${scope}">${icon('x',16)}${showLabels?`<span>Удалить ${scope}</span>`:''}</button>`;
  }
  function orderRow(order,{child=false}={}){
    const acceptance=doctorAcceptanceInfo(order),typeLabel=order.productionType==='analog'?'Аналоговый':'Цифровой',typeTone=order.productionType==='analog'?'analog':'digital',stageLabel=acceptance?.overdue?'Врач не принял 2 дня':chiefDisplayStageLabel(order);
    return `<tr data-tech-order="${safe(order.id)}" tabindex="0" class="tech-order-row${child?' tech-order-child-row':''}"><td>${child?'<span class="tech-order-child-mark" aria-hidden="true">↳</span>':''}${safe(displayOrderId(order))}</td><td>${staffClinicName(order)}</td><td>${shortDate(order.createdAt)}</td><td class="tech-order-type-cell"><span class="tech-order-type-label ${typeTone}">${typeLabel}</span></td><td class="tech-order-work-cell">${safe(orderWorkLabel(order))}</td><td class="tech-order-patient-cell">${safe(order.patient)}</td><td>${orderDeadline(order.date)}</td><td><span class="tech-stage">${safe(stageLabel)}</span></td><td>${order.participants.length?`<ul class="tech-order-participants">${order.participants.map(person=>`<li title="${person.participated?'Участвовал в работе над заказом':'Назначен на заказ'}">${safe(person.name)}</li>`).join('')}</ul>`:'Не назначены'}</td><td class="tech-order-actions-cell"><div class="tech-order-actions">${orderActionButtons(order.id,{includeDisk:!child&&!order.parentOrderId})}</div></td></tr>`;
  }
  function groupedOrderRow(order,{child=false,first=false,last=false,single=false}={}){
    const acceptance=doctorAcceptanceInfo(order),typeLabel=order.productionType==='analog'?'Аналоговый':'Цифровой',typeTone=order.productionType==='analog'?'analog':'digital',stageLabel=acceptance?.overdue?'Врач не принял 2 дня':chiefDisplayStageLabel(order);
    const rowClass=`tech-order-row${child?' tech-order-child-row':''}${single?' tech-order-single-row':''}${first?' tech-order-child-first':''}${last?' tech-order-child-last':''}`;
    const identity=`<strong>${staffClinicName(order)}</strong>${child?'':`<small>${safe(order.patient||'Пациент не указан')}</small>`}`;
    const count=child?orderAmountLabel(order):'1 подзаказ';
    const type=child?'<span class="tech-order-child-placeholder">—</span>':`<span class="tech-order-type-label ${typeTone}">${typeLabel}</span>`;
    const work=child?`<strong class="tech-order-child-service">${safe(orderWorkLabel(order))}</strong>`:safe(orderWorkLabel(order));
    return `<tr data-tech-order="${safe(order.id)}" tabindex="0" class="${rowClass}"><td>${child?'<span class="tech-order-child-mark" aria-hidden="true">↳</span>':''}</td><td>${safe(displayOrderId(order))}</td><td>${count}</td><td>${type}</td><td class="tech-order-work-cell">${work}</td><td>${identity}</td><td>${orderDeadline(order.date)}</td><td><span class="tech-stage">${safe(stageLabel)}</span></td><td>${order.participants.length?`<ul class="tech-order-participants">${order.participants.map(person=>`<li title="${person.participated?'Участвовал в работе над заказом':'Назначен на заказ'}">${safe(person.name)}</li>`).join('')}</ul>`:'Не назначены'}</td><td class="tech-order-actions-cell"><div class="tech-order-actions">${orderActionButtons(order.id,{includeDisk:!child&&!order.parentOrderId})}</div></td></tr>`;
  }
  function orderStageSummary(entries){
    const labels=entries.map(order=>doctorAcceptanceInfo(order)?.overdue?'Врач не принял 2 дня':chiefDisplayStageLabel(order));
    return [...new Set(labels)].join(' · ');
  }
  function orderGroupSummary(group){
    const first=group.items[0],parent=first.clinicOrder||{},groupId=first.parentOrderId||first.id,expanded=Boolean(state.expandedOrderGroups[groupId]);
    const amount=groupAmountValue(group),amountLabel=amount===null?'—':rubles(amount),allCount=amountLabel,works=[...new Set(group.items.flatMap(order=>order.workTypes?.length?order.workTypes:[orderWorkLabel(order)]))],workLabel=works.length>2?`${works.slice(0,2).join(' · ')} +${works.length-2}`:works.join(' · '),stageLabel=orderStageSummary(group.items),people=[...new Map(group.items.flatMap(order=>order.participants||[]).map(person=>[person.id||person.name,person])).values()],typeLabels=[...new Set(group.items.map(order=>order.productionType==='analog'?'Аналоговый':'Цифровой'))];
    const countWord='';
    return `<tr class="tech-order-group-row"><td colspan="10"><div class="tech-order-group-summary" data-tech-order-parent="${safe(groupId)}" tabindex="0" role="link" aria-label="Открыть весь заказ ${safe(displayOrderId(groupId))}"><button type="button" class="tech-order-group-chevron" data-tech-order-group-toggle="${safe(groupId)}" aria-expanded="${expanded?'true':'false'}" aria-label="${expanded?'Свернуть':'Раскрыть'} подзаказы ${safe(displayOrderId(groupId))}">${icon('chevron',15)}</button><span class="tech-order-group-primary"><strong>${safe(displayOrderId(groupId))}</strong><small>${safe(first.patient||'Пациент не указан')}</small></span><span class="tech-order-group-stat tech-order-group-count">${allCount} ${countWord}</span><span class="tech-order-group-stat tech-order-group-type">${safe(typeLabels.join(' · '))}</span><span class="tech-order-group-stat tech-order-group-work">${safe(workLabel||'Несколько услуг')}</span><span class="tech-order-group-stat tech-order-group-customer">${staffClinicName(first)}</span><span class="tech-order-group-stat tech-order-group-deadline">${orderDeadline(first.date)}</span><span class="tech-stage">${safe(stageLabel)}</span><span class="tech-order-group-stat tech-order-group-people">${people.length?`${people.length} ${people.length===1?'сотрудник':'сотрудника'}`:'Не назначены'}</span><div class="tech-order-group-action tech-order-actions">${orderActionButtons(groupId,{includeDisk:true,parent:true})}</div></div></td></tr>${expanded?group.items.map((order,index)=>groupedOrderRow(order,{child:true,first:index===0,last:index===group.items.length-1})).join(''):''}`;
  }
  function orderRows(list){
    const sorted=sortedOrderRows(list);
    if(state.orderDisplayMode==='list')return sorted.map(order=>orderRow(order)).join('')||'<tr><td colspan="10" class="tech-empty">Заказов не найдено</td></tr>';
    return orderGroups(sorted).map(orderGroupSummary).join('')||'<tr><td colspan="10" class="tech-empty">Заказов не найдено</td></tr>';
  }
  function orderGroups(sorted){
    const groups=new Map();
    for(const order of sorted){const key=order.parentOrderId||`single:${order.id}`;if(!groups.has(key))groups.set(key,{key,items:[]});groups.get(key).items.push(order)}
    return [...groups.values()];
  }
  function mobileOrderCard(order,{group,child=false}={}){
    const entries=group?.items||[order],id=group?(order.parentOrderId||order.id):order.id;
    const orderNumber=safe(displayOrderId(id)),expanded=Boolean(state.expandedOrderGroups[id]);
    const stage=orderStageSummary(entries);
    const services=[...new Set(entries.flatMap(item=>{
      const label=orderWorkLabel(item);
      return label==='—'?(item.variants||[]).map(variant=>variant.workOption||variant.work).filter(Boolean):[label];
    }))];
    const service=group&&services.length>2?`${services.slice(0,2).join(' · ')} +${services.length-2}`:services.join(' · ');
    const patient=order.patient||'Пациент не указан',title=child?(service||'Подзаказ'):patient;
    const context=[order.clinicShortName||order.clinic||order.clinicOrder?.clinic,child?'':service].filter(Boolean).join(' · ');
    const people=[...new Set(entries.flatMap(item=>item.participants.map(person=>person.name)))].join(', ');
    const type=[...new Set(entries.map(item=>item.productionType==='analog'?'Аналоговый':'Цифровой'))].join(' / ');
    const created=order.createdAt?shortDate(order.createdAt):'';
    const secondary=group?groupAmountValue(group):null;
    const footnote=[type,created?'от '+created:''].filter(Boolean).join(' · ');
    const toggleId='chief-order-children-'+id;
    const toggle=group?`<button type="button" class="chief-order-card-suborders" data-tech-order-group-toggle="${safe(id)}" aria-expanded="${expanded}" aria-controls="${safe(toggleId)}">${icon('chevron',14)}<span>Подзаказы</span><b>${entries.length}</b></button>`:'';
    return `<article class="chief-order-card${child?' chief-order-card-child':''}">
      <a class="chief-order-card-link" href="${safe(pathFor('technician','detail',id))}" ${group?'data-tech-order-parent':'data-tech-order'}="${safe(id)}" aria-label="Открыть заказ ${orderNumber}, ${safe(title)}">
        <div class="chief-order-card-top"><span class="chief-order-card-number">${orderNumber}</span><span class="chief-order-card-stage">${safe(stage)}</span></div>
        <h2>${safe(title)}</h2>
        ${context?`<p class="chief-order-card-context" title="${safe(order.clinic||'')}">${safe(context)}</p>`:''}
        <dl class="chief-order-card-facts">
          <div><dt>Срок</dt><dd>${orderDeadline(order.date,'Не указан')}</dd></div>
          <div><dt>${group?'Сумма заказа':'Исполнитель'}</dt><dd>${safe(group?(secondary===null?'—':rubles(secondary)):(people||'Не назначен'))}</dd></div>
        </dl>
      </a>
      <footer class="chief-order-card-footer">
        <div class="chief-order-card-meta">${toggle}<span>${safe(group?`${type} · ${people||'Сотрудники не назначены'}`:footnote)}</span></div>
        <button type="button" class="chief-order-card-more" data-chief-order-actions="${safe(id)}" ${group?'data-parent':''} ${group||!child&&!order.parentOrderId?'data-disk':''} aria-label="Действия с заказом ${orderNumber}" aria-haspopup="dialog" aria-controls="chief-order-actions-sheet">${icon('more',21)}</button>
      </footer>
    </article>${group?`<ol id="${safe(toggleId)}" class="chief-order-card-children" ${expanded?'':'hidden'}>${expanded?entries.map(item=>`<li>${mobileOrderCard(item,{child:true})}</li>`).join(''):''}</ol>`:''}`;
  }
  function mobileOrderResults(list,grouped){
    if(!list.length)return '<p class="tech-empty chief-order-empty">Заказов не найдено</p>';
    const sorted=sortedOrderRows(list);
    const cards=grouped?orderGroups(sorted).map(group=>mobileOrderCard(group.items[0],{group})):sorted.map(order=>mobileOrderCard(order));
    return `<ol class="chief-order-cards" aria-label="Заказы">${cards.map(card=>`<li>${card}</li>`).join('')}</ol>`;
  }
  function openMobileOrderActions(trigger){
    const sheet=root().querySelector('#chief-order-actions-sheet');
    const id=trigger.dataset.chiefOrderActions;
    if(!sheet||sheet.open||!orderById(id))return;
    sheet.querySelector('h2').textContent='Заказ '+displayOrderId(id);
    sheet.querySelector('.chief-order-actions-list').innerHTML=orderActionButtons(id,{
      includeDisk:trigger.hasAttribute('data-disk'),parent:trigger.hasAttribute('data-parent'),showLabels:true
    });
    sheet.showModal();
  }

  function orderCreatedDate(order){
    const created=Date.parse(order.createdAt);
    if(created)return new Date(created);
    return parseDate(order.date);
  }
  function orderMonthKey(order){
    const date=orderCreatedDate(order);
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
  }
  function orderMonthLabel(key){
    const [year,month]=key.split('-').map(Number);
    const name=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(year,month-1,1));
    return `${name.charAt(0).toUpperCase()+name.slice(1)} ${year}`;
  }
  const noDoctorFilter='__none__';
  const orderDoctorLabel=order=>String(order?.doctor||order?.doctorName||'').trim()||'Не указан';
  const orderDoctorMatches=(order,filter)=>!filter||(filter===noDoctorFilter?!String(order?.doctor||order?.doctorName||'').trim():orderDoctorLabel(order)===filter);
  const activeOrderFilters=()=>state.page==='requests'?state.requestSearchFilters:state.page==='production'?state.productionFilters:['intake','quality'].includes(state.page)?state.qualitySearchFilters:state;
  const orderStatuses=[['Все','Все'],['Новые','Новые'],['Приём заказа','Приём заказа'],['В работе','В работе'],['Контроль качества','На проверке'],['Приняты','Приняты'],['Доставка в клинику','В доставке'],['Готово','Готово'],['Приняты врачом','Принято доктором'],['Врач не принял 2 дня','Врач не принял 2 дня']];
  const mobileOrderStatuses=orderStatuses.map(([label,value])=>({value,label:value==='Все'?'Все статусы':label}));
  const mobileFilterKeys={clinic:'orderClinicFilter',doctor:'orderDoctorFilter',month:'orderMonthFilter',employee:'orderEmployeeFilter',work:'orderWorkFilter'};
  const mobileOrderFilters=()=>{
    const filters=Object.fromEntries(Object.entries(mobileFilterKeys).map(([key,field])=>[key,state[field]]));
    const sort=state.orderSortKey+':'+state.orderSortDirection;
    return {...filters,status:state.filter,sort:sort==='createdAt:desc'?'':sort};
  };
  const mobileSortOptions=[
    {value:'',label:'Сначала новые'},{value:'createdAt:asc',label:'Сначала старые'},
    {value:'date:asc',label:'Срок: ближайшие сверху'},{value:'date:desc',label:'Срок: дальние сверху'},
    ...[['clinic','Клиника'],['patient','Пациент'],['work','Услуга'],['assignee','Сотрудники'],['stage','Этап'],['productionType','Тип заказа']].flatMap(([key,label])=>[
      {value:key+':asc',label:label+' по возрастанию'},{value:key+':desc',label:label+' по убыванию'}
    ])
  ];
  function visibleOrders(all,filters){
    return all.filter(order=>{
      if(!chiefOrderInTab(order,filters.status))return false;
      if(!matchesParticipantAndWork(order,filters.employee,filters.work))return false;
      if(filters.clinic&&filters.clinic!==order.clinic)return false;
      if(filters.month&&orderMonthKey(order)!==filters.month)return false;
      if(!orderDoctorMatches(order,filters.doctor))return false;
      if(state.orderDueFilter&&order.date!==state.orderDueFilter)return false;
      return !state.search||[order.id,order.work,order.patient,order.clinic,order.clinicShortName,order.doctor,orderDoctorLabel(order),order.assignee,order.participantLabel,...order.workTypes,order.date].some(value=>String(value).toLowerCase().includes(state.search.toLowerCase()));
    });
  }
  function mobileCount(rows){return state.orderDisplayMode==='grouped'?orderGroups(rows).length:rows.length}
  const mobileOrders=createClinicMobileUI({
    phoneSheet:true,
    enabled:()=>isActive()&&state.page==='orders',
    filterFields:[...Object.keys(mobileFilterKeys),'sort'],
    fieldTitles:{employee:'Сотрудник',doctor:'Врач',sort:'Порядок заказов'},
    getSnapshot(draft){
      const all=allOrders(),filters=mobileOrderFilters();
      const option=(value,label=value)=>({value,label});
      const list=(heading,values)=>[option('',heading),...[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')).map(value=>option(value))];
      const employees=[...new Map(all.flatMap(order=>order.participants).map(person=>[person.id,person])).values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
      return {
        filters,total:mobileCount(visibleOrders(all,{...filters,...draft})),
        statuses:mobileOrderStatuses,
        options:{
          clinic:list('Все клиники',all.map(order=>order.clinic)),
          doctor:[...list('Все врачи',all.map(order=>String(order.doctor||order.doctorName||'').trim())),option(noDoctorFilter,'Врач не указан')],
          month:[option('','Все месяцы'),...[...new Set(all.map(orderMonthKey))].sort().reverse().map(month=>option(month,orderMonthLabel(month)))],
          employee:[option('','Все сотрудники'),...employees.map(person=>option(person.id,person.name))],
          work:list('Все типы работ',all.flatMap(order=>order.workTypes)),
          sort:mobileSortOptions
        }
      };
    },
    chooseStatus(value){state.filter=value;render()},
    applyFilters(filters){
      for(const [key,field] of Object.entries(mobileFilterKeys))state[field]=filters[key];
      [state.orderSortKey,state.orderSortDirection]=(filters.sort||'createdAt:desc').split(':');
      render();
    }
  });
  function qualitySubmitter(order){
    const request=order?.qualityRequest;
    if(!request)return null;
    const reference=String(request.employeeId||request.requestedBy||'').trim();
    const name=String(request.requestedByName||request.requestedBy||'').trim();
    return order.participants.find(person=>person.id===reference||person.name===name||person.name===reference)||
      (reference||name?{id:reference||`name:${name}`,name:name||reference}:null);
  }
  function orderFilterPanel(all){
    const filterState=activeOrderFilters();
    const requestsPage=state.page==='requests';
    const clinics=[...new Set(all.map(order=>order.clinic).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    const months=[...new Set(all.map(orderMonthKey))].sort().reverse();
    const employeeSource=requestsPage?[]:['intake','quality'].includes(state.page)
      ? all.map(qualitySubmitter).filter(person=>person&&(
        person.name==='Главный техник'||
        team.some(employee=>employee.id===person.id||employee.name===person.name||employee.originalName===person.name)
      ))
      : all.flatMap(order=>order.participants);
    const employees=[...new Map(employeeSource.map(person=>[person.id,person])).values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    const workTypes=requestsPage?[]:[...new Set(all.flatMap(order=>order.workTypes))].sort((a,b)=>a.localeCompare(b,'ru'));
    const activeCount=(requestsPage
      ? [filterState.orderClinicFilter,filterState.orderMonthFilter,filterState.orderDoctorFilter]
      : [filterState.orderClinicFilter,filterState.orderMonthFilter,filterState.orderDoctorFilter,filterState.orderEmployeeFilter,filterState.orderWorkFilter]
    ).filter(Boolean).length;
    const button=`<button type="button" class="btn outline tech-filter-button ${activeCount?'active':''}" data-tech-filter-panel="toggle">Фильтр${activeCount?` · ${activeCount}`:''}</button>`;
    if(!filterState.orderFilterOpen)return button;
    const doctors=[...new Set(all.map(order=>String(order?.doctor||order?.doctorName||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    return `${button}<div class="tech-order-filter-panel"><div><strong>Клиника</strong><select aria-label="Клиника" data-tech-order-clinic-filter><option value="">Все клиники</option>${clinics.map(clinic=>`<option value="${safe(clinic)}" ${filterState.orderClinicFilter===clinic?'selected':''}>${safe(clinic)}</option>`).join('')}</select></div><div><strong>Врач</strong><select aria-label="Врач" data-tech-order-doctor-filter><option value="">Все врачи</option><option value="${noDoctorFilter}" ${filterState.orderDoctorFilter===noDoctorFilter?'selected':''}>Врач не указан</option>${doctors.map(doctor=>`<option value="${safe(doctor)}" ${filterState.orderDoctorFilter===doctor?'selected':''}>${safe(doctor)}</option>`).join('')}</select></div><div><strong>Месяц заказа</strong><select aria-label="Месяц заказа" data-tech-order-month-filter><option value="">Все месяцы</option>${months.map(month=>`<option value="${month}" ${filterState.orderMonthFilter===month?'selected':''}>${orderMonthLabel(month)}</option>`).join('')}</select></div>${requestsPage?'':`<div><strong>Сотрудник</strong><select aria-label="Сотрудник" data-tech-order-employee-filter><option value="">Все сотрудники</option>${employees.map(person=>`<option value="${safe(person.id)}" ${filterState.orderEmployeeFilter===person.id?'selected':''}>${safe(person.name)}</option>`).join('')}</select></div><div><strong>Тип работы</strong><select aria-label="Тип работы" data-tech-order-work-filter><option value="">Все типы работ</option>${workTypes.map(work=>`<option value="${safe(work)}" ${filterState.orderWorkFilter===work?'selected':''}>${safe(work)}</option>`).join('')}</select></div>`}<div class="tech-order-filter-actions"><button type="button" class="btn outline" data-tech-filter-panel="reset">Сбросить</button><button type="button" class="btn primary" data-tech-filter-panel="close">Готово</button></div></div>`;
  }

  const editToothModes=['Одиночка','Мост','Челюсть'];
  const editUsesQuantity=variant=>variantNeedsNoTeeth(variant)&&!variant.editLinkedQuantity;
  const editUnits=variant=>surgicalVariantUnits(variant)??variant.units;
  const sortedEditTeeth=teeth=>[...new Set(teeth)].sort((a,b)=>a-b);
  function editUnitPrice(variant){
    if(variant.editPriceText!==undefined)return variant.editPriceText===''?null:Number(variant.editPriceText);
    if(Number.isFinite(variant.unitPrice))return variant.unitPrice;
    const promoCode=state.page==='new-order'?clients.find(clinic=>clinic.id===newOrderForm().fields.clinicId)?.promoCode:orderById(state.editOrderId)?.promoCode;
    const rule=promoCodes()?.find(item=>item.active!==false&&item.code===promoCode);
    const prices=state.page==='new-order'&&rule?.orderLimit!=null&&rule.usedOrders>=rule.orderLimit?null:rule?.prices;
    return promoPriceForSelection(prices,variant.work,variant.workOption)??estimateWork({work:variant.work,option:variant.workOption}).price;
  }
  function editVariantPrice(variant){
    const price=editUnitPrice(variant);
    const units=priceUnitsForSelection(variant.work,variant.selectedTeeth,editUnits(variant),variant.pricingUnit,variant.workOption);
    return Number.isFinite(price)?Math.round(price*units*100)/100:null;
  }
  function editVariantFromCard(card){
    const {editBridgeStart,editLinkedQuantity,editPriceText,...variant}=editorVariants()[Number(card.dataset.editVariant)];
    if(card.querySelector('[data-edit-material]')){
      const pairs=[...card.querySelectorAll('[data-edit-material]')].map(field=>[field.dataset.editMaterial,field.value]);
      delete variant.restorationMaterial;
      delete variant.restorationMaterialsByTooth;
      if(pairs.every(([,value])=>value===pairs[0][1]))variant.restorationMaterial=pairs[0][1];
      else variant.restorationMaterialsByTooth=Object.fromEntries(pairs);
    }
    if(editPriceText!==undefined)variant.unitPrice=editPriceText===''?null:Number(editPriceText);
    if(variant.toothMode!=='Челюсть')variant.toothMode=variant.bridgeRanges.length?'Мост':'Одиночка';
    return variant;
  }
  function refreshEditPrices(form){
    form.querySelectorAll('[data-edit-variant]').forEach(card=>{
      const amount=editVariantPrice(editorVariants()[Number(card.dataset.editVariant)]);
      card.querySelector('[data-edit-amount]').textContent=amount===null?'Стоимость уточняется':rubles(amount);
    });
  }
  function createEditVariant(variant,sourcePosition){
    const rawTeeth=variant.selectedTeeth||variant.teeth||[];
    const selectedTeeth=(Array.isArray(rawTeeth)?rawTeeth:String(rawTeeth).split(/[,\s]+/)).map(Number).filter(tooth=>Object.values(jaws).some(arch=>arch.includes(tooth)));
    return {...structuredClone(variant),...(sourcePosition===undefined?{}:{sourcePosition}),selectedTeeth,
      toothMode:variantUsesJawSplit(variant)?'Челюсть':editToothModes.includes(variant.toothMode)?variant.toothMode:'Одиночка',
      bridgeRanges:structuredClone(variant.bridgeRanges?.length?variant.bridgeRanges:variant.toothMode==='Мост'&&selectedTeeth.length>1?[selectedTeeth]:[]),
      editLinkedQuantity:variantNeedsNoTeeth(variant)&&selectedTeeth.length>0,editBridgeStart:null};
  }
  function editMaterials(variant){
    if(state.page==='new-order'||!requiresRestorationMaterial(variant)||!variant.selectedTeeth.length)return '';
    return `<fieldset class="tech-edit-grid"><legend>Материал реставрации</legend>${variant.selectedTeeth.map(tooth=>{
      const selected=variant.restorationMaterialsByTooth?.[tooth]||variant.restorationMaterial||'';
      return `<label>Зуб ${safe(tooth)}<select required data-edit-material="${safe(tooth)}"><option value="">Выберите материал</option>${restorationMaterials.map(name=>`<option ${name===selected?'selected':''}>${safe(name)}</option>`).join('')}</select></label>`;
    }).join('')}</fieldset>`;
  }
  function editToothPicker(variant){
    if(editUsesQuantity(variant))return `<label class="tech-edit-quantity">Количество<input type="number" data-edit-units min="1" max="99" step="1" required value="${safe(variant.units??1)}"></label>`;
    const {selectedTeeth,bridgeRanges,toothMode,editBridgeStart}=variant;
    const jawMode=toothMode==='Челюсть';
    const toothSelection=editBridgeStart?[...selectedTeeth,editBridgeStart]:selectedTeeth;
    const selectedJaws=Object.entries(jaws).filter(([,arch])=>arch.every(tooth=>selectedTeeth.includes(tooth))).map(([jaw])=>jaw);
    const summary=jawMode?selectedJaws.map(jaw=>jaw==='upper'?'Верхняя':'Нижняя'):
      bridgeRanges.length?[...bridgeRanges.map(range=>'Мост '+range[0]+'–'+range.at(-1)),...selectedTeeth.filter(tooth=>!bridgeRanges.some(range=>range.includes(tooth))).map(tooth=>'Одиночка '+tooth)]:selectedTeeth;
    const hint=jawMode?'Нажмите на любой зуб нужной челюсти':toothMode==='Мост'?
      editBridgeStart?`Начало моста — ${editBridgeStart}. Выберите последний зуб на этой челюсти.`:
        'Укажите первый и последний зуб моста. Чтобы снять мост, нажмите на один из его зубов.':
      'Нажмите на зуб, чтобы выбрать или снять его.';
    const ranges=bridgeRanges;
    const orderedRanges=ranges.flatMap(range=>Object.values(jaws).map(arch=>arch.filter(number=>range.includes(number))).filter(arch=>arch.length>1));
    const chart=toothChart(true,toothSelection,orderedRanges).replace('role="img"','role="group"').replaceAll('data-tooth=','data-edit-tooth=');
    return `<fieldset class="tech-edit-teeth-field">
      <legend class="tech-edit-sr">${jawMode?'Выбор челюсти':'Выбор зубов'}</legend>
      <div class="tech-edit-jaw-layout">
        <div class="tech-edit-jaw-controls">
          <div class="tech-edit-jaw-heading"><h4>${jawMode?'Челюсть':'Схема зубов'}</h4>
            ${toothSelection.length?'<button type="button" class="tech-edit-jaw-clear" data-edit-clear-teeth>Очистить</button>':''}</div>
          <p class="tech-edit-jaw-hint" role="status">${hint}</p>
          ${jawMode?`<div class="jaw-choice">${Object.keys(jaws).map(jaw=>`<button type="button" class="${selectedJaws.includes(jaw)?'selected':''}" data-edit-jaw-toggle="${jaw}" aria-pressed="${selectedJaws.includes(jaw)}">${jaw==='upper'?'Верхняя':'Нижняя'}</button>`).join('')}</div>`:''}
          <div class="tech-edit-jaw-selection"><span>Выбрано</span>
            ${summary.length?`<ul>${summary.map(item=>`<li>${safe(item)}</li>`).join('')}</ul>`:'<p>Пока ничего не выбрано</p>'}
          </div>
        </div>
        <figure class="tech-edit-jaw-chart">
          <span>Верхняя челюсть</span>${chart}<span>Нижняя челюсть</span>
        </figure>
      </div>
    </fieldset>${editMaterials(variant)}`;
  }
  function refreshEditPicker(card,control){
    const variant=editorVariants()[Number(card.dataset.editVariant)];
    const shouldFocus=control===document.activeElement;
    card.querySelector('[data-edit-picker]').innerHTML=editToothPicker(variant);
    refreshEditPrices(card.closest('form'));
    if(shouldFocus){
      const replacement=control.dataset.editTooth?card.querySelector(`[data-edit-tooth="${control.dataset.editTooth}"]`):
        control.dataset.editJawToggle?card.querySelector(`[data-edit-jaw-toggle="${control.dataset.editJawToggle}"]`):card.querySelector('[data-edit-tooth]');
      replacement?.focus({preventScroll:true});
    }
  }
  function changeEditTeeth(control){
    const card=control.closest('[data-edit-variant]');
    const variant=editorVariants()[Number(card.dataset.editVariant)];
    if(control.hasAttribute('data-edit-clear-teeth')){
      variant.selectedTeeth=[];variant.bridgeRanges=[];variant.editBridgeStart=null;
    }else if(variant.toothMode==='Челюсть'){
      const arch=jaws[control.dataset.editJawToggle||(Number(control.dataset.editTooth)<30?'upper':'lower')];
      const current=variant.selectedTeeth;
      variant.selectedTeeth=arch.every(tooth=>current.includes(tooth))?current.filter(tooth=>!arch.includes(tooth)):sortedEditTeeth([...current,...arch]);
    }else if(variant.toothMode==='Мост'){
      const number=Number(control.dataset.editTooth),start=variant.editBridgeStart;
      const singles=variant.selectedTeeth.filter(tooth=>!variant.bridgeRanges.some(range=>range.includes(tooth)));
      const range=start&&bridgeRange(start,number);
      if(start===number)variant.editBridgeStart=null;
      else if(range){
        variant.bridgeRanges=variant.bridgeRanges.filter(saved=>!saved.some(tooth=>range.includes(tooth))).concat([range]);
        variant.editBridgeStart=null;
      }else if(start)variant.editBridgeStart=number;
      else if(variant.bridgeRanges.some(range=>range.includes(number)))variant.bridgeRanges=variant.bridgeRanges.filter(range=>!range.includes(number));
      else variant.editBridgeStart=number;
      variant.selectedTeeth=sortedEditTeeth([...singles,...variant.bridgeRanges.flat()]);
    }else{
      const number=Number(control.dataset.editTooth);
      if(variant.bridgeRanges.some(range=>range.includes(number))){
        variant.bridgeRanges=variant.bridgeRanges.filter(range=>!range.includes(number));
      }
      variant.selectedTeeth=variant.selectedTeeth.includes(number)?variant.selectedTeeth.filter(tooth=>tooth!==number):sortedEditTeeth([...variant.selectedTeeth,number]);
    }
    if(variant.editLinkedQuantity&&Object.hasOwn(variant,'units'))variant.units=Math.max(1,variant.selectedTeeth.length);
    refreshEditPicker(card,control);
  }
  function urgencyChiefMarkup(order){
    if(!order.urgent||order.parentOrderId)return '';
    const approved=overrides[order.id]?.urgencyDecision?.status==='approved'||
      Boolean(order.serviceWorks?.length&&order.serviceWorks.every(work=>work.confirmedAt));
    const percent=order.urgency?.percent??30;
    return `<section class="tech-panel urgent-order-review" aria-labelledby="urgent-order-title">
      <header class="urgent-order-heading">
        <span class="urgent-order-icon" aria-hidden="true">${icon('clock',18)}</span>
        <h2 id="urgent-order-title">Срочная работа</h2>
        <span class="urgent-order-rate">${Number(percent)===0?'Без наценки':`+${safe(percent)}%`}</span>
      </header>
      <dl class="urgent-order-dates">
        <div><dt>Запрошено клиникой</dt><dd>${safe(order.urgency?.requestedDate||order.date||'—')}</dd></div>
        <div><dt>Подтверждённый срок</dt><dd class="${approved?'':'urgent-order-pending'}">${approved?safe(order.date||'—'):'Ожидает подтверждения'}</dd></div>
      </dl>
      <button type="button" class="btn outline urgent-order-edit" data-tech-order-action="edit" data-id="${safe(order.id)}">Изменить срок ${navIcon('edit',14)}</button>
    </section>`;
  }
  let newOrderDraft=null;
  function newOrderForm(){
    return newOrderDraft??={
      id:createOrderId(),
      fields:{clinicId:'',doctorId:'',orderDay:laboratoryDate(),productionType:'digital',patient:'',birth:'',shade:'',due:'',restorationMaterial:'',comment:''},
      variants:[createEditVariant({work:'',workOption:''},-1)]
    };
  }
  const editorVariants=()=>state.page==='new-order'?newOrderForm().variants:state.editOrderVariants;
  function clinicOrderFields(draft){
    const available=clients.filter(clinic=>!clinic.deleted&&clinic.approved!==false).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    const doctors=availableClinicDoctors(available.find(clinic=>clinic.id===draft.clinicId));
    const options=(items,selected)=>items.map(item=>`<option value="${safe(item.id)}"${item.id===selected?' selected':''}>${safe(item.name)}</option>`).join('');
    return `<section class="tech-new-order-section"><h2>Клиника и врач</h2><div class="tech-edit-patient-grid">
      <label>Клиника<select name="clinicId" required><option value="">Выберите клинику</option>${options(available,draft.clinicId)}</select></label>
      <label>Врач<select name="doctorId"${doctors.length?' required':' disabled'}><option value="">${doctors.length?'Выберите врача':draft.clinicId?'В клинике нет врачей':'Сначала выберите клинику'}</option>${options(doctors,draft.doctorId)}</select></label>
      <label>Тип заказа<select name="productionType"><option value="digital">Цифровой</option><option value="analog"${draft.productionType==='analog'?' selected':''}>Аналоговый</option></select></label>
      ${dateField('orderDay','Дата создания заказа',draft.orderDay,{today:laboratoryDate(),max:'9999-12-31',idPrefix:'order-create'})}
    </div></section>`;
  }
  function orderEditModal(creating=false){
    if(!creating&&!state.editOrderId)return '';
    const order=creating?newOrderForm().fields:orderById(state.editOrderId);
    if(!order)return '';
    const fallback={toothMode:order.toothMode||'Одиночка',bridgeRanges:order.bridgeRanges||[],selectedTeeth:order.teeth||[],work:order.work,workOption:order.material};
    const variants=creating?newOrderForm().variants:state.editOrderVariants?.length?state.editOrderVariants:[...(Array.isArray(order.variants)&&order.variants.length?order.variants:[fallback])];
    if(!creating)state.editOrderVariants=variants;
    const draft=creating?order:editOrderFields||order;
    const serviceOptionsFor=variant=>{const known=workCatalog.some(category=>category.name===variant.work&&category.options.some(option=>(typeof option==='string'?option:option.name)===variant.workOption)),current=!known&&variant.work&&variant.workOption?`<option value="${safe(variant.work+'|'+variant.workOption)}" selected>${safe(variant.workOption)}</option>`:'';return current+workCatalog.map(category=>`<optgroup label="${safe(category.name)}">${category.options.map(option=>{const name=typeof option==='string'?option:option.name;return `<option value="${safe(category.name+'|'+name)}" ${variant.work===category.name&&variant.workOption===name?'selected':''}>${safe(name)}</option>`}).join('')}</optgroup>`).join('')};
    const cards=variants.map((variant,index)=>{
      const modeLocked=editUsesQuantity(variant)||variantUsesJawSplit(variant);
      const modes=editUsesQuantity(variant)?'<option value="Одиночка">Количество</option>':editToothModes.map(mode=>`<option${variant.toothMode===mode?' selected':''}>${mode}</option>`).join('');
      const amount=editVariantPrice(variant),unitPrice=editUnitPrice(variant);
      return `<article class="tech-edit-variant" data-edit-variant="${index}">
        <header class="tech-edit-service-head">
          <div class="tech-edit-service-title"><h4 data-edit-card-price>${safe(variant.work||'Новая услуга')}</h4><span>Услуга ${index+1}</span></div>
          <div class="tech-edit-service-actions">
            <div class="tech-edit-price"><span>Сумма услуги</span><strong data-edit-amount>${amount===null?'Стоимость уточняется':rubles(amount)}</strong></div>
            ${variants.length>1?`<button type="button" class="tech-edit-remove" data-tech-order-action="remove-edit-variant" data-index="${index}" aria-label="Удалить услугу ${index+1}" title="Удалить услугу">${icon('x',16)}</button>`:''}
          </div>
        </header>
        <div class="tech-edit-grid">
          <label class="tech-edit-service-choice">Услуга<select aria-label="Услуга" data-edit-service required>${!variant.work?'<option value="">Выберите услугу</option>':''}${serviceOptionsFor(variant)}</select></label>
          ${creating&&variant.work&&isProstheticVariant(variant)?`<label class="tech-edit-service-choice">Система имплантатов<select data-edit-implant-system><option value="">Выберите систему</option>${implantSystems.map(name=>`<option value="${safe(name)}" ${variant.implantSystem===name?'selected':''}>${safe(name)}</option>`).join('')}</select></label>`:''}
          <label>Режим<select aria-label="Режим выбора" data-edit-mode${modeLocked?' disabled':''}>${modes}</select></label>
          <label>Цена за единицу, ₽<input type="number" inputmode="decimal" min="0" max="100000000" step="0.01" data-edit-unit-price value="${safe(variant.editPriceText??unitPrice??'')}" ${variant.editPriceText!==undefined||Number.isFinite(unitPrice)?'required':''} placeholder="Укажите цену"></label>
        </div>
        <div data-edit-picker>${creating&&!variant.work?'':editToothPicker(variant)}</div>
      </article>`;
    }).join('');

    const needsShade=variants.some(requiresRestorationShade);
    const currentShade=draft.shade=normalizeOrderShade(variants,draft.shade);
    const extraShades=['Другой'];
    const knownShade=extraShades.includes(currentShade)||restorationShadeGroups.some(([,shades])=>shades.includes(currentShade));
    const shadeOption=shade=>`<option value="${safe(shade)}"${shade===currentShade?' selected':''}>${safe(shade)}</option>`;
    const shadeGroups=restorationShadeGroups.map(([name,shades])=>
      `<optgroup label="${safe(name)}">${shades.map(shadeOption).join('')}</optgroup>`
    ).join('');
    const today=isoDateLocal(new Date());
    const opening=creating?`<div class="tech-heading"><div><h1>Новый заказ</h1></div></div>
      <section class="tech-dialog tech-order-edit-modal tech-new-order" aria-label="Оформление заказа">`:`<div class="tech-dialog-backdrop" data-tech-modal="order-edit">
      <section class="tech-dialog tech-order-modal tech-order-edit-modal" role="dialog" aria-modal="true" aria-labelledby="tech-order-edit-title" aria-describedby="tech-order-edit-id">
        <header class="tech-edit-dialog-head">
          <div><h2 id="tech-order-edit-title">Редактировать заказ</h2><p id="tech-order-edit-id">${safe(order.id)}</p></div>
          <button type="button" class="tech-dialog-close" data-tech-order-action="close-modal" aria-label="Закрыть">${icon('x',18)}</button>
        </header>`;
    return `${opening}
        <form id="tech-order-edit-form" class="tech-client-form">
          <div class="tech-edit-dialog-body">
            ${creating?clinicOrderFields(draft)+'<section class="tech-new-order-section"><h2>Пациент и срок</h2>':''}
            <div class="tech-edit-patient-grid">
              <label>ФИО пациента<input name="patient" value="${safe(draft.patient)}" required></label>
              ${dateField('birth','Дата рождения',draft.birth||'',{today,max:today,clearable:true,idPrefix:'order-edit'})}
              <label>Цвет<select name="shade"${needsShade?' required':''}>${needsShade?`${currentShade?(knownShade?'':shadeOption(currentShade)):'<option value="" selected>Выберите цвет</option>'}${shadeGroups}${extraShades.map(shadeOption).join('')}`:shadeOption('Не требуется')}</select></label>
              ${creating?dateField('due','Срок сдачи',draft.due,{today,max:'9999-12-31',idPrefix:'order-create'}):`<label>Срок<input name="date" value="${safe(draft.date)}" required placeholder="дд.мм.гггг"></label>`}
            </div>${creating?'</section>':''}

            <section class="tech-edit-variants-wrap" aria-labelledby="tech-edit-variants-title">
              <div class="tech-edit-variants-heading"><h3 id="tech-edit-variants-title">Услуги и зубы</h3><span>${variants.length} из 10</span></div>
              ${cards}
            ${creating&&variants.some(requiresRestorationMaterial)?`<label>Материал реставраций<select name="restorationMaterial" required><option value="">Выберите материал</option>${restorationMaterials.map(material=>`<option${material===draft.restorationMaterial?' selected':''}>${safe(material)}</option>`).join('')}</select></label>`:''}
              <button type="button" class="btn outline tech-edit-add" data-tech-order-action="add-edit-variant">${icon('plus',16)} Добавить услугу</button>
            </section>
            <label class="tech-edit-comment">Комментарий<textarea name="comment" rows="3">${safe(draft.comment||'')}</textarea></label>
          </div>
          <footer class="tech-client-form-actions tech-edit-dialog-footer">
            <button type="button" class="btn outline" ${creating?'data-tech-order-action="cancel-create"':'data-tech-order-action="close-modal"'}>Отмена</button>
            <button type="submit" class="btn primary"${editOrderSaving?' disabled':''}>${creating?'Создать заказ':'Сохранить'}</button>
          </footer>
        </form>
      </section>
    ${creating?'':'</div>'}`;
  }
  function orderDeleteModal(){
    if(!state.confirmOrderDeleteId)return '';
    const order=orderById(state.confirmOrderDeleteId);
    if(!order)return '';
    return `<div class="tech-dialog-backdrop" data-tech-modal="order-delete"><section class="tech-dialog" role="dialog" aria-modal="true" aria-labelledby="tech-order-delete-title"><button class="tech-dialog-close" data-tech-order-action="close-modal" aria-label="Закрыть">×</button><h2 id="tech-order-delete-title">Удалить заказ?</h2><p>Заказ ${safe(order.id)}, его папка на Яндекс Диске и все файлы в ней будут удалены без возможности восстановления. Данные клиники и остальные заказы не изменятся.</p><div><button class="btn outline" data-tech-order-action="close-modal">Отмена</button><button class="btn danger" data-tech-order-action="confirm-delete" data-id="${safe(order.id)}">Удалить</button></div></section></div>`;
  }
  // Bind to the current table or board only. Searches can replace the table
  // without re-rendering the surrounding page.
  const columnViews={orders:'.tech-orders-table-wrap',production:'.production-board',clients:'.tech-client-layout .tech-table-wrap',team:'.tech-client-layout .tech-table-wrap'};
  let scrollObserver;
  function bindColumnNavigation(previousLeft=0){
    scrollObserver?.disconnect();
    const heading=root().querySelector('.tech-content > .tech-heading');
    heading?.querySelector('.chief-column-nav')?.remove();
    const viewport=root().querySelector(columnViews[state.page]);
    if(!heading||!viewport)return;
    const board=viewport.classList.contains('production-board');
    const controls=document.createElement('div');
    controls.className='chief-column-nav';
    controls.hidden=true;
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',board?'Прокрутка этапов производства':state.page==='clients'?'Прокрутка таблицы клиник':state.page==='team'?'Прокрутка таблицы сотрудников':'Прокрутка таблицы заказов');
    const buttons=[-1,1].map(direction=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label',direction<0?'Прокрутить влево':'Прокрутить вправо');
      button.innerHTML=icon('chevron',18);
      button.addEventListener('click',()=>{
        const columns=viewport.querySelectorAll('.production-column');
        const stride=columns.length>1?columns[1].offsetLeft-columns[0].offsetLeft:0;
        const distance=stride>0?stride*Math.max(1,Math.floor(viewport.clientWidth/stride)-1):viewport.clientWidth*.75;
        viewport.scrollBy({left:direction*distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      });
      controls.append(button);
      return button;
    });
    heading.append(controls);
    function sync(){
      const limit=viewport.scrollWidth-viewport.clientWidth;
      controls.hidden=limit<=1;
      buttons[0].disabled=viewport.scrollLeft<=1;
      buttons[1].disabled=viewport.scrollLeft>=limit-1;
    }
    viewport.scrollLeft=previousLeft;
    viewport.addEventListener('scroll',sync,{passive:true});
    scrollObserver=new ResizeObserver(sync);
    scrollObserver.observe(viewport);
    if(viewport.firstElementChild)scrollObserver.observe(viewport.firstElementChild);
    sync();
  }

  let statusObserver;
  function fitJournalStatuses(){
    const space=root().querySelector('.chief-status-space');
    if(!space)return;
    const strip=space.firstElementChild,more=strip.querySelector('.chief-status-more');
    const trigger=more.querySelector('button'),label=trigger.querySelector('span'),menu=more.querySelector('[popover]');
    const buttons=[...strip.querySelectorAll('[data-tech-filter]')];
    function positionMenu(){
      const box=trigger.getBoundingClientRect();
      menu.style.left=Math.max(8,Math.min(box.right-menu.offsetWidth,innerWidth-menu.offsetWidth-8))+'px';
      menu.style.top=(box.bottom+menu.offsetHeight+8<=innerHeight?box.bottom+4:Math.max(8,box.top-menu.offsetHeight-4))+'px';
    }
    menu.addEventListener('toggle',()=>{
      if(menu.matches(':popover-open'))positionMenu();
    });
    function fit(){
      if(!space.isConnected)return;
      if(!space.clientWidth){if(menu.matches(':popover-open'))menu.hidePopover();return}
      const focus=document.activeElement;
      for(const button of buttons)strip.insertBefore(button,more);
      more.hidden=true;
      label.textContent='Ещё';
      trigger.classList.remove('active');
      if(strip.getBoundingClientRect().width>space.clientWidth){
        more.hidden=false;
        for(let i=buttons.length-1;i>=0&&strip.getBoundingClientRect().width>space.clientWidth;i--){
          const button=buttons[i];
          menu.prepend(button);
          if(button.classList.contains('active')){
            label.textContent=button.textContent;
            trigger.classList.add('active');
          }
        }
      }
      trigger.setAttribute('aria-label',label.textContent==='Ещё'?'Ещё статусы':label.textContent+', другие статусы');
      if(more.hidden&&menu.matches(':popover-open'))menu.hidePopover();
      if(menu.matches(':popover-open'))positionMenu();
      if(buttons.includes(focus))((menu.contains(focus)&&!menu.matches(':popover-open'))?trigger:focus).focus({preventScroll:true});
    }
    statusObserver=new ResizeObserver(fit);
    statusObserver.observe(space);
    document.fonts.ready.then(fit);
    fit();
  }
  function ordersPage(){
    const all=allOrders();
    journalDay=laboratoryDate();
    const groupedView=state.orderDisplayMode==='grouped',tableHead=groupedView?`<thead><tr><th></th><th>Заказ</th><th>Сумма заказа</th>${orderSortHeading('productionType','Тип заказа')}${orderSortHeading('work','Услуги')}${orderSortHeading('clinic','Клиника')}${orderSortHeading('date','Срок')}${orderSortHeading('stage','Этап')}${orderSortHeading('assignee','Сотрудники')}<th></th></tr></thead>`:`<thead><tr><th>Заказ</th>${orderSortHeading('clinic','Заказчик')}${orderSortHeading('createdAt','Создан')}${orderSortHeading('productionType','Тип заказа')}${orderSortHeading('work','Тип работы')}${orderSortHeading('patient','Пациент')}${orderSortHeading('date','Срок')}${orderSortHeading('stage','Этап')}${orderSortHeading('assignee','Сотрудники')}<th></th></tr></thead>`,columnCount=10,colgroup=`<colgroup>${'<col>'.repeat(columnCount)}</colgroup>`;
    const filters=mobileOrderFilters(),initialRows=visibleOrders(all,filters);
    const orderMarkup=list=>{
      return mobileLayout.matches?mobileOrderResults(list,groupedView):`<div class="tech-table-wrap tech-orders-table-wrap"><table class="tech-table tech-orders-table ${groupedView?'tech-orders-table-grouped':'tech-orders-table-list'}">${colgroup}${tableHead}<tbody>${orderRows(list)}</tbody></table></div>`};
    updateOrderResults=()=>{
      const host=root().querySelector('[data-chief-order-results]');
      if(!host)return;
      const list=visibleOrders(all,mobileOrderFilters());
      const left=host.querySelector('.tech-orders-table-wrap')?.scrollLeft;
      host.innerHTML=orderMarkup(list);
      bindColumnNavigation(left);
      const count=root().querySelector('.clinic-mobile-status-trigger b');
      if(count)count.textContent=mobileCount(list);
    };
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОИЗВОДСТВО</span><h1>Заказы лаборатории</h1></div></div>${state.orderDueFilter?`<div class="active-date-filter"><span>Срок сдачи: <strong>${safe(state.orderDueFilter)}</strong></span><button data-tech-date-filter-clear aria-label="Сбросить фильтр по дате">×</button></div>`:''}<div class="tech-panel">
      <div class="tech-order-tools chief-journal-tools">
        <div class="tech-order-viewbar"><div class="tech-order-view-toggle tech-segment" role="group" aria-label="Вид списка заказов"><button type="button" data-tech-order-view="grouped" aria-pressed="${state.orderDisplayMode==='grouped'}" class="${state.orderDisplayMode==='grouped'?'active':''}">Группировка</button><button type="button" data-tech-order-view="list" aria-pressed="${state.orderDisplayMode==='list'}" class="${state.orderDisplayMode==='list'?'active':''}">Все заказы</button></div></div>
        <div class="tech-order-searchbar"><input id="tech-search" type="search" aria-label="Поиск заказов" placeholder="Поиск по заказам" value="${safe(state.search)}">${orderFilterPanel(all)}</div>
        ${mobileOrders.controlsMarkup({filters,statuses:mobileOrderStatuses,total:mobileCount(initialRows)})}
        <div class="chief-status-space"><div class="tech-segment chief-status-strip" role="group" aria-label="Статус заказа">
          ${orderStatuses.map(([label,key])=>`<button type="button" data-tech-filter="${key}" aria-pressed="${state.filter===key}" class="${state.filter===key?'active':''}">${label}</button>`).join('')}
          <div class="chief-status-more" hidden><button type="button" class="chief-more-trigger" popovertarget="chief-extra-statuses" aria-label="Другие статусы"><span>Ещё</span></button>
          <div id="chief-extra-statuses" popover="auto" role="group" aria-label="Другие статусы"></div></div>
        </div></div>
      </div><div data-chief-order-results data-order-deadlines>${orderMarkup(initialRows)}</div></div><dialog id="chief-order-actions-sheet" class="clinic-mobile-sheet chief-order-actions-sheet" aria-labelledby="chief-order-actions-title"><header class="clinic-sheet-header"><h2 id="chief-order-actions-title">Действия с заказом</h2><button type="button" class="clinic-sheet-icon" data-chief-order-actions-close aria-label="Закрыть">${icon('x',20)}</button></header><div class="clinic-sheet-scroll chief-order-actions-list"></div></dialog>${orderDeleteModal()}`;
  }
  const productionColumns=[
    ['new','Новые'],['intake','Приём'],['preprod','Препрод'],['cad','CAD'],
    ['doctor','Согласование врача'],['cam','CAM'],['esthetic','Эстетика'],
    ['quality','ОТК'],['final','Финальная ОТК'],['rework','Доработка'],
    ['delivery','Доставка'],['done','Готово']
  ];
  function productionColumn(order){
    if(['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(order.stage))return 'new';
    if(order.stage==='Подготовка')return 'intake';
    if(['Препрод','Аналоговая подготовка'].includes(order.stage))return 'preprod';
    if(order.stage==='Моделирование')return 'cad';
    if(order.stage==='Согласование CAD')return 'doctor';
    if(order.stage==='Изготовление')return order.manufacturingStatus===manufacturingStatuses[1]?'esthetic':'cam';
    if(order.stage==='Контроль качества')return order.qualityRequest?.kind==='final'?'final':'quality';
    if(order.stage==='Работа принята')return 'final';
    if(order.stage==='На доработке')return 'rework';
    if(order.stage==='В доставке')return 'delivery';
    if(['Принято доктором','Готово к выдаче'].includes(order.stage))return 'done';
    return 'new';
  }
  let groupedProduction=true,taskListView=false,conversationQuery='';
  function productionCard(order){
    const status=order.stage==='Изготовление'&&productionColumn(order)==='cam'?camWorkflowStatus(order):
      order.stage==='Изготовление'&&productionColumn(order)==='esthetic'?(order.painterStatus||order.ceramicistStatus||'Ожидает принятия'):
      order.stage==='Контроль качества'?qualityStageTitle(order.qualityRequest?.kind):chiefDisplayStageLabel(order);
    const teamNames=order.participants.slice(0,2).map(person=>person.name).join(', ');
    const extraCount=Math.max(0,order.participants.length-2);
    if(!mobileLayout.matches){
      // The lane describes this work. Group delivery and the next action are context only.
      const stage=productionColumn(order);
      const stageName=productionColumns.find(([id])=>id===stage)[1];
      const groupStage=journalStage(order);
      let detail='';
      if(groupStage!==order.stage)detail=groupStage==='В доставке'?'Общий заказ в доставке':'Общий заказ принят врачом';
      else if(stage==='delivery')detail=order.doctorAcceptedAt?'Принято врачом':'Ожидает приёмки врачом';
      else if(stage==='intake'&&status==='CAD')detail='Можно назначить CAD';
      else if(stage==='final'&&order.stage==='Работа принята')detail=order.finalQualityApprovedAt?'Контроль пройден':'Производство завершено';
      else if(['esthetic','cam','quality','done'].includes(stage)&&status!==stageName)detail=status;
      const route=['new','intake','preprod','cad','doctor','cam','esthetic','quality','final','delivery','done'];
      const step=route.indexOf(stage);
      return `<button type="button" class="production-card" data-tech-order="${safe(order.id)}" aria-label="Открыть заказ ${safe(order.id)}">
        <span class="production-card-id">${safe(order.id)}</span>
        <strong class="production-card-patient">${safe(order.patient||'Пациент не указан')}</strong>
        <span class="production-card-clinic">${staffClinicName(order)}</span>
        <span>${safe(orderWorkLabel(order))}</span>
        <span class="chief-ticket"><span class="production-card-status">${safe(stageName)}</span>${orderDeadline(order.date,'—',new Date(),{relative:true})}</span>
        ${detail?`<span class="chief-stage-detail">${safe(detail)}</span>`:''}
        ${step<0?'':`<span aria-hidden="true" class="chief-stage-track"><i style="width:${(step+1)/route.length*100}%"></i></span>`}
        <span class="production-card-footer">${icon('user',15)}<span>${safe(teamNames||'Не назначен')}${extraCount?` +${extraCount}`:''}</span>${icon('chevron',14)}</span>
      </button>`;
    }
    return `<button type="button" class="production-card" data-tech-order="${safe(order.id)}" aria-label="Открыть заказ ${safe(order.id)}"><span class="production-card-id">${safe(order.id)}</span><strong>${safe(orderWorkLabel(order))}</strong><span class="production-card-clinic">${staffClinicName(order)}</span><span class="production-card-patient">${safe(order.patient)}</span><span class="production-card-status">${safe(status)}</span><span class="production-card-footer"><span>Срок ${orderDeadline(order.date)}</span><span>${safe(teamNames||'Не назначен')}${extraCount?` +${extraCount}`:''}</span></span></button>`;
  }
  function productionFilterPanel(all){
    const selected=state.productionFilters;
    const clinics=[...new Set(all.map(order=>order.clinic).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    const months=[...new Set(all.map(orderMonthKey))].sort().reverse();
    const workTypes=[...new Set(all.flatMap(order=>order.workTypes))].sort((a,b)=>a.localeCompare(b,'ru'));
    const doctors=[...new Set(all.map(order=>String(order?.doctor||order?.doctorName||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    const count=[selected.orderClinicFilter,selected.orderMonthFilter,selected.orderDoctorFilter,selected.orderWorkFilter].filter(Boolean).length;
    const button=`<button type="button" class="btn outline tech-filter-button ${count?'active':''}" data-tech-filter-panel="toggle" aria-expanded="${selected.orderFilterOpen}">Фильтр${count?` · ${count}`:''}</button>`;
    if(!selected.orderFilterOpen)return button;
    return `${button}<div class="tech-order-filter-panel"><div><strong>Клиника</strong><select aria-label="Клиника" data-tech-order-clinic-filter><option value="">Все клиники</option>${clinics.map(clinic=>`<option value="${safe(clinic)}" ${selected.orderClinicFilter===clinic?'selected':''}>${safe(clinic)}</option>`).join('')}</select></div><div><strong>Врач</strong><select aria-label="Врач" data-tech-order-doctor-filter><option value="">Все врачи</option><option value="${noDoctorFilter}" ${selected.orderDoctorFilter===noDoctorFilter?'selected':''}>Врач не указан</option>${doctors.map(doctor=>`<option value="${safe(doctor)}" ${selected.orderDoctorFilter===doctor?'selected':''}>${safe(doctor)}</option>`).join('')}</select></div><div><strong>Месяц заказа</strong><select aria-label="Месяц заказа" data-tech-order-month-filter><option value="">Все месяцы</option>${months.map(month=>`<option value="${month}" ${selected.orderMonthFilter===month?'selected':''}>${orderMonthLabel(month)}</option>`).join('')}</select></div><div><strong>Тип работы</strong><select aria-label="Тип работы" data-tech-order-work-filter><option value="">Все типы работ</option>${workTypes.map(work=>`<option value="${safe(work)}" ${selected.orderWorkFilter===work?'selected':''}>${safe(work)}</option>`).join('')}</select></div><div class="tech-order-filter-actions"><button type="button" class="btn outline" data-tech-filter-panel="reset">Сбросить</button><button type="button" class="btn primary" data-tech-filter-panel="close">Готово</button></div></div>`;
  }
  function productionPage(){
    const query=state.productionSearch.trim().toLocaleLowerCase('ru');
    const all=allOrders(),selected=state.productionFilters;
    const list=all.filter(order=>{
      if(state.productionScope==='active'&&productionColumn(order)==='done')return false;
      if(selected.orderClinicFilter&&order.clinic!==selected.orderClinicFilter)return false;
      if(selected.orderMonthFilter&&orderMonthKey(order)!==selected.orderMonthFilter)return false;
      if(!orderDoctorMatches(order,selected.orderDoctorFilter))return false;
      if(selected.orderWorkFilter&&!order.workTypes.includes(selected.orderWorkFilter))return false;
      return !query||[order.id,order.clinic,order.clinicShortName,order.patient,orderWorkLabel(order),order.participantLabel,order.date].some(value=>String(value||'').toLocaleLowerCase('ru').includes(query));
    });
    const byStage=new Map(productionColumns.map(([id])=>[id,[]]));
    for(const order of list)byStage.get(productionColumn(order)).push(order);
    const byDeadline=(a,b)=>(parseDate(String(a.date||''))?.getTime()||Infinity)-(parseDate(String(b.date||''))?.getTime()||Infinity);
    for(const column of byStage.values())column.sort(byDeadline);
    const mobileStage=state.productionMobileStage||productionColumns.find(([id])=>byStage.get(id).length)?.[0]||productionColumns[0][0];
    const stagePicker=`<label class="chief-production-stage">Этап производства<select data-chief-production-stage>${productionColumns.map(([id,label])=>`<option value="${id}" ${id===mobileStage?'selected':''}>${label} · ${byStage.get(id).length}</option>`).join('')}</select></label>`;
    const grouped=!mobileLayout.matches&&groupedProduction;
    const lanes=grouped?[
      ['Приём и подготовка',['new','intake','preprod']],['CAD',['cad','doctor']],
      ['CAM и эстетика',['cam','esthetic']],['Контроль и доставка',['quality','final','rework','delivery','done']]
    ]:productionColumns.map(([id,label])=>[label,[id]]);
    const columns=lanes.map(([label,ids])=>{
      const id=ids[0],items=ids.flatMap(key=>byStage.get(key));
      if(grouped)items.sort(byDeadline);
      return `<section class="production-column" data-chief-stage-current="${id===mobileStage}" aria-label="${label}: ${items.length}"><header><span>${label}</span><b>${items.length}</b></header><div class="production-column-cards">${items.map(productionCard).join('')||'<p class="production-column-empty">Нет заказов</p>'}</div></section>`}).join('');
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОИЗВОДСТВО</span><h1>Доска производства</h1></div>${mobileLayout.matches?'':`<div class="chief-board-links"><button class="tech-link" data-tech-page="production-settings">Пути производства →</button><button class="btn primary" data-tech-page="new-order">${icon('plus',16)} Новый заказ</button></div>`}</div><section class="tech-panel production-panel"><div class="production-toolbar"><div class="tech-segment" aria-label="Какие заказы показать"><button type="button" data-production-scope="all" class="${state.productionScope==='all'?'active':''}" aria-pressed="${state.productionScope==='all'}">Все</button><button type="button" data-production-scope="active" class="${state.productionScope==='active'?'active':''}" aria-pressed="${state.productionScope==='active'}">Незавершённые</button></div><input id="production-search" type="search" aria-label="Поиск заказов на доске" placeholder="Поиск по доске" value="${safe(state.productionSearch)}"><div class="production-filter-wrap">${productionFilterPanel(all)}</div><span class="production-total">${orderCountLabel(list.length)}</span>${mobileLayout.matches?'':`<button class="btn outline" type="button" data-chief-lanes>${grouped?'Все этапы':'По группам'}</button>`}</div>${stagePicker}<div class="production-board${grouped?' is-grouped':''}" data-order-deadlines data-lab-day="${laboratoryDate()}" role="region" aria-label="Канбан-доска производства" tabindex="0">${columns}</div></section>`;
  }
  function pulsePage(){
    const orders=allOrders(),commercialOrders=commercialOrdersForLab(orders),pulse=calculateCompanyPulse(orders,activeTeam(),new Date(),orderHistory(),clientRequests(),commercialOrders);
    const score=pulse.score;
    const status=score===null?'Недостаточно данных':pulse.critical?'Нужны действия':score>=85?'Ритм стабильный':score>=65?'Есть зоны внимания':'Нужны действия';
    const ranked=[['сроки',pulse.deadlines.score],['поток заказов',pulse.flow.score],['качество',pulse.quality.score],['назначения',pulse.staffing.score],['оплаты',pulse.payments.score]].filter(([,value])=>value!==null).sort((a,b)=>a[1]-b[1]);
    const summary=score===null?'Показатели появятся по мере появления подтверждённых данных.':`Главная зона внимания — ${ranked[0]?.[0]||'текущие заказы'}. Ниже — заказы, где требуется действие.`;
    const metric=(title,value,detail,foot)=>`<div class="pulse-metric"><div class="pulse-metric-heading"><strong>${title}</strong><b>${value===null?'—':value+'%'}</b></div><div class="pulse-track" role="meter" aria-label="${title}" aria-valuemin="0" aria-valuemax="100" ${value===null?'aria-valuetext="Нет данных"':`aria-valuenow="${value}"`}><i style="width:${value??0}%"></i></div><p>${detail}</p><small>${foot}</small></div>`;
    const orderLink=(order,note)=>`<button type="button" class="pulse-order" data-tech-order="${safe(order.id)}"><span><strong>${safe(order.id)}</strong><small>${staffClinicName(order)} · ${safe(order.patient||'Пациент не указан')}</small></span><em>${safe(note)}</em>${icon('chevron',16)}</button>`;
    const actionGroup=(title,count,items,empty)=>`<section class="pulse-action-group"><header><strong>${title}</strong><b>${count}</b></header>${items.length?items.join(''):`<p class="pulse-action-empty">${empty}</p>`}</section>`;
    const deadlineItems=pulse.deadlines.risks.slice(0,5).map(({order,days})=>orderLink(order,days<0?`Просрочен на ${-days} дн.`:days===0?'Срок сегодня':`Через ${days} дн.`));
    const stalledItems=pulse.flow.stalled.slice(0,5).map(({order,hours})=>orderLink(order,`${order.stage} · ${hours} ч без перехода`));
    const qualityItems=pulse.quality.pending.slice(0,5).map(({order,since})=>orderLink(order,since?`На ОТК ${Math.max(0,Math.floor((Date.now()-since)/3600000))} ч`:'Ожидает решения ОТК'));
    const assignmentItems=pulse.staffing.unassigned.slice(0,5).map(order=>orderLink(order,'Нет активного специалиста'));
    const overloadedItems=pulse.staffing.overloaded.slice(0,5).flatMap(({name,count,limit,orders})=>orders.slice(0,1).map(order=>orderLink(order,`${name}: ${count} из ${limit} допустимых`)));
    const paymentItems=pulse.payments.unpaid.slice(0,5).map(({order,amount,daysLate})=>orderLink(order,`${daysLate===null?'Срок оплаты не задан':daysLate>0?`Просрочено ${daysLate} дн.`:'Ожидает оплаты'} · ${money(amount)}`));
    const requests=pulse.amendments.pending.slice(0,5).map(request=>{const order=orders.find(item=>item.id===request.orderId)||commercialOrders.find(item=>item.id===request.orderId);return order?orderLink(order,'Ожидает решения по правке'):''}).filter(Boolean);
    const failures=pulse.quality.recentFailures.slice(0,5).map(event=>{const order=orders.find(item=>item.id===event.orderId);return order?orderLink(order,`${event.reasonCategory||'Возврат ОТК'} · ${event.kind.toUpperCase()}`):''}).filter(Boolean);
    const loads=pulse.staffing.loads.slice(0,8).map(({name,count,limit})=>`<div class="pulse-load"><span>${safe(name)}</span><strong class="${limit&&count>limit?'pulse-overloaded':''}">${count}${limit?` / ${limit}`:''} заказов</strong></div>`).join('');
    const reasons=pulse.quality.reasons.slice(0,5).map(({label,count})=>`<div class="pulse-load"><span>${safe(label)}</span><strong>${count}</strong></div>`).join('');
    return `<div class="tech-heading"><div><span class="tech-eyebrow">АНАЛИТИКА ЛАБОРАТОРИИ</span><h1>Пульс компании</h1><p>Сроки, поток, качество, команда и оплаты</p></div></div><div class="pulse-layout"><section class="tech-panel pulse-score-card"><div class="pulse-score-head"><div class="pulse-ring ${score===null?'is-empty':''}" style="--pulse-value:${score??0}"><div><strong>${score===null?'—':score+'%'}</strong><small>общий ритм</small></div></div><div><h2>${status}</h2><p>${summary}</p><span class="pulse-live">По открытым заказам и их работам · обновляется при открытии</span></div></div><div class="pulse-metrics">${metric('СРОКИ',pulse.deadlines.score,pulse.deadlines.total?`${pulse.deadlines.overdue} просрочено · ${pulse.deadlines.soon} скоро`:'Нет заказов с датой срока','Незавершённые заказы с указанным сроком.')}${metric('ПОТОК',pulse.flow.score,pulse.flow.total?`${pulse.flow.stalled.length} заказов задержались на этапе`:'Нет известных дат перехода на этап','Порог: 24 ч на ОТК, 48 ч в производстве.')}${metric('КАЧЕСТВО',pulse.quality.score,pulse.quality.sample?`${pulse.quality.passedFirstTime} из ${pulse.quality.sample} с первого раза`:'Нет решений ОТК за 30 дней',pulse.quality.sample<5?'Оценка появится после 5 решений ОТК.':'Первое решение ОТК по заказу и виду проверки.')}${metric('НАЗНАЧЕНИЯ',pulse.staffing.score,pulse.staffing.total?`${pulse.staffing.assigned} из ${pulse.staffing.total} работ назначены`:'Нет работ на этапе специалиста','Перегрузка видна, если задан лимит сотрудника.')}${metric('ОПЛАТЫ',pulse.payments.score,pulse.payments.total?`${money(pulse.payments.paidAmount)} из ${money(pulse.payments.totalAmount)}`:'Нет открытых заказов на выдаче или в доставке с указанной суммой','Доля оплаченной суммы; просрочка только при сроке оплаты.')}</div></section></div><div class="pulse-detail-grid"><section class="tech-panel pulse-attention"><h2>Требуют внимания</h2><p>Откройте карточку и выполните следующий шаг.</p>${actionGroup('Сроки',pulse.deadlines.risks.length,deadlineItems,'Срочных заказов нет.')}${actionGroup('Задержка этапа',pulse.flow.stalled.length,stalledItems,'Этапы идут в пределах выбранного порога.')}${actionGroup('Ожидают ОТК',pulse.quality.pending.length,qualityItems,'Заказов на проверке нет.')}${actionGroup('Без исполнителя',pulse.staffing.unassigned.length,assignmentItems,pulse.staffing.total?'Все текущие работы назначены.':'Нет работ на этапе специалиста.')}${pulse.staffing.overloaded.length?actionGroup('Перегрузка специалистов',pulse.staffing.overloaded.length,overloadedItems,''):''}${pulse.payments.unpaid.length?actionGroup('Неоплаченные заказы',pulse.payments.unpaid.length,paymentItems,''):''}${pulse.amendments.pending.length?actionGroup('Клиентские правки',pulse.amendments.pending.length,requests,'Откройте раздел клиентских правок.'):''}${pulse.quality.recentFailures.length?actionGroup('Возвраты с ОТК за 30 дней',pulse.quality.rejected,failures,''):''}</section><aside class="tech-panel pulse-side"><h2>Загрузка команды</h2><p>Текущие заказы / личный лимит. Лимит задаётся в карточке сотрудника.</p>${loads||'<div class="pulse-side-empty">Нет назначенных текущих работ.</div>'}${pulse.staffing.limitsMissing?`<p class="pulse-data-note">У ${pulse.staffing.limitsMissing} сотрудников лимит ещё не задан.</p>`:''}<button class="pulse-side-link" data-tech-page="team">Настроить команду ${icon('chevron',14)}</button><h2 class="pulse-side-subtitle">Качество и правки</h2><div class="pulse-load"><span>Возвратов с ОТК за 30 дней</span><strong>${pulse.quality.rejected}</strong></div><div class="pulse-load"><span>Клиентских правок за 30 дней</span><strong>${pulse.amendments.recent.length}${pulse.amendments.rate===null?'':` · ${pulse.amendments.rate}%`}</strong></div>${reasons||'<p class="pulse-side-empty">Причины возвратов появятся после решений ОТК.</p>'}<button class="pulse-side-link" data-tech-page="requests">Клиентские правки ${icon('chevron',14)}</button>${pulse.flow.externalWaiting.length?`<h2 class="pulse-side-subtitle">Ожидание врача</h2>${pulse.flow.externalWaiting.slice(0,3).map(({order,hours})=>orderLink(order,`${hours} ч`)).join('')}`:''}<details class="pulse-method"><summary>Как рассчитываются показатели</summary><p>Общий балл: сроки 30%, поток 20%, качество 30%, назначения 10%, оплаты 10%. Показатели без достаточных данных исключаются с перерасчётом весов. Качество — доля первых успешных решений ОТК по текущим работам за 30 дней, минимум 5 проверок. Задержка этапа — более 24 ч на ОТК и в начале заказа, более 48 ч в производстве. Ожидание врача показывается отдельно. Перегрузка требует личного лимита в карточке сотрудника. Просрочка оплаты определяется только при указанном сроке оплаты. Проценты помогают заметить риск, а не заменяют проверку заказа.</p></details></aside></div>`;
  }
  const boardLabel=status=>mobileLayout.matches?status.label:({backlog:'К выполнению',in_progress:'В работе',review:'На проверке',done:'Готово'}[status.key]||status.label);
  const taskEmployeeSelect=activeTeam=>`<select aria-label="Исполнитель" data-task-employee-filter><option value="">Все сотрудники</option>${activeTeam.map(employee=>`<option value="${safe(employee.id)}" ${state.taskEmployeeFilter===employee.id?'selected':''}>${safe(employee.name)}</option>`).join('')}</select>`;
  function desktopTaskCard(task,order){

    const title=task.title||'Задача',person=task.assigneeName||'Не назначен';
    const description=String(task.description||'').trim();
    const reference=order?displayOrderId(order):task.orderId;
    const summary=reference||(description.startsWith(title.trim())?description.slice(title.trim().length).trim():description);
    const today=task.dueDate===laboratoryDate();
    const date=taskDateLabel(task.dueDate);
    const priority=taskPriorityLabel(task.priority);
    return `<article class="task-card task-ticket" draggable="true" data-task-drag="${safe(task.id)}" aria-label="Перетащить задачу ${safe(title)}">
      <header><span title="Приоритет · ${safe(priority)}">${safe(order&&orderWorkTypes(order).join(' · ')||priority+' приоритет')}</span>
        <time class="${today?'today':taskIsOverdue(task)?'overdue':''}" title="${safe(date)}">${today?'Сегодня':task.dueDate?date.slice(0,5):date}</time></header>
      <div><h3><button type="button" data-task-edit="${safe(task.id)}">${safe(title)}</button></h3>${summary?`<p>${safe(summary)}</p>`:''}</div>
      <footer><span class="task-initials" aria-hidden="true">${task.assigneeName?safe(initials(person)):'—'}</span><span>${safe(person)}</span>${taskFileCount(task)}
        ${task.canDelete?`<button type="button" aria-label="Удалить задачу" title="Удалить задачу" data-task-delete="${safe(task.id)}">×</button>`:''}${icon('chevron',14)}</footer>
    </article>`;
  }
  function taskFilterPanel(activeTeam){
    const count=[mobileLayout.matches&&state.taskEmployeeFilter,state.taskStatusFilter,state.taskPriorityFilter].filter(Boolean).length;
    const button=`<button type="button" class="btn outline tech-filter-button ${count?'active':''}" data-task-filter-panel="toggle">Фильтр${count?` · ${count}`:''}</button>`;
    if(!state.taskFilterOpen)return button;
    return `${button}<div class="tech-order-filter-panel task-filter-panel">${mobileLayout.matches?`<div><strong>Исполнитель</strong>${taskEmployeeSelect(activeTeam)}</div>`:''}<div><strong>Статус</strong><select aria-label="Статус задачи" data-task-status-filter><option value="">Все статусы</option>${taskStatuses.map(status=>`<option value="${status.key}" ${state.taskStatusFilter===status.key?'selected':''}>${boardLabel(status)}</option>`).join('')}</select></div><div><strong>Приоритет</strong><select aria-label="Приоритет задачи" data-task-priority-filter><option value="">Все приоритеты</option>${taskPriorities.map(priority=>`<option value="${priority.key}" ${state.taskPriorityFilter===priority.key?'selected':''}>${priority.label}</option>`).join('')}</select></div><div class="tech-order-filter-actions"><button type="button" class="btn outline" data-task-filter-panel="reset">Сбросить</button><button type="button" class="btn primary" data-task-filter-panel="close">Готово</button></div></div>`;
  }
  function filteredTasks(list){
    const query=state.taskSearch.trim().toLocaleLowerCase('ru-RU');
    return list.filter(task=>(!query||[task.title,task.description,task.assigneeName,task.orderId].some(value=>String(value||'').toLocaleLowerCase('ru-RU').includes(query)))&&(!state.taskEmployeeFilter||task.assigneeId===state.taskEmployeeFilter)&&(!state.taskStatusFilter||task.status===state.taskStatusFilter)&&(!state.taskPriorityFilter||task.priority===state.taskPriorityFilter));
  }
  function taskBoardMarkup(list){
    const linked=new Map();
    if(!mobileLayout.matches&&list.some(task=>task.orderId)){
      for(const order of orders){
        linked.set(displayOrderId(order),order);
        if(order.clinicOrder?.id)linked.set(displayOrderId(order.clinicOrder),order.clinicOrder);
      }
    }
    const card=task=>{if(!mobileLayout.matches)return desktopTaskCard(task,linked.get(displayOrderId(task.orderId)));const details=String(task.description||'').trim(),comment=details===String(task.title||'').trim()?'':details.startsWith(String(task.title||'').trim())?details.slice(String(task.title||'').trim().length).trim():details;return `<article class="task-card ${taskIsOverdue(task)?'is-overdue':''}" draggable="true" data-task-drag="${safe(task.id)}" aria-label="Перетащить задачу ${safe(task.title||'Задача')}"><header><span class="task-priority ${safe(task.priority)}">${safe(taskPriorityLabel(task.priority))}</span><time>${safe(taskDateLabel(task.dueDate))}</time></header><h3>${safe(task.title||'Задача')}</h3>${comment?`<p>${safe(comment)}</p>`:''}<footer><span>${safe(task.assigneeName||'Не назначен')} ${taskFileCount(task)}</span><span class="task-card-actions"><button type="button" class="task-card-action" data-task-edit="${safe(task.id)}">Изменить</button>${task.canDelete?`<button type="button" class="task-card-action danger" data-task-delete="${safe(task.id)}">Удалить</button>`:''}<span class="task-drag-hint" aria-hidden="true">Перетащить</span></span></footer></article>`};
    return `<section class="task-board${taskListView?' is-list':''}" data-task-board>${taskStatuses.map(status=>{const items=list.filter(task=>task.status===status.key);return `<section class="task-column" data-task-column="${status.key}"><header><h2>${boardLabel(status)}</h2><b>${items.length}</b></header><div>${items.map(card).join('')||'<p class="task-column-empty">Задач нет</p>'}</div></section>`}).join('')}</section>`;
  }
  function taskCreateDialog(activeTeam){
    if(!state.taskCreateOpen)return '';
    const editing=state.taskEditId?tasks().find(task=>task.id===state.taskEditId):null;
    const orderField=mobileLayout.matches?'':`<label>Номер заказа (необязательно)
      <input name="linkedOrder" list="task-orders" placeholder="Начните вводить номер" autocomplete="off" value="${safe(displayOrderId(editing?.orderId))}">
      <datalist id="task-orders">${orders.map(order=>`<option value="${safe(displayOrderId(order))}">${safe(orderWorkTypes(order).join(' · '))}</option>`).join('')}</datalist>
    </label>`;
    const currentEmployee=editing&&team.find(employee=>employee.id===editing.assigneeId);
    const currentOption=currentEmployee&&!activeTeam.some(employee=>employee.id===currentEmployee.id)?`<option value="${safe(currentEmployee.id)}" selected disabled>${safe(currentEmployee.name)} · недоступен</option>`:'';
    const employeeOptions=activeTeam.map(employee=>`<option value="${safe(employee.id)}" ${editing?.assigneeId===employee.id?'selected':''}>${safe(employee.name)} · ${safe(employeeSpecialtyDisplayLabel(employee.specialty))}</option>`).join('');
    const comment=editing?.description||editing?.title||'',createLabel=mobileLayout.matches?'Добавить карточку':'Создать задачу',title=editing?'Редактировать задачу':createLabel,submit=editing?'Сохранить изменения':createLabel;
    return `<div class="tech-dialog-backdrop task-create-backdrop" data-task-create="backdrop"><section class="tech-dialog task-create-dialog" role="dialog" aria-modal="true" aria-labelledby="task-create-title"><button type="button" class="tech-dialog-close" data-task-create="close" aria-label="Закрыть">×</button><span class="upload-dialog-eyebrow">КАНБАН ЗАДАЧ</span><h2 id="task-create-title">${title}</h2><p>Назначьте исполнителя и опишите, что нужно сделать.</p><form id="tech-task-form" class="task-modal-form"><div class="task-modal-grid"><label>Исполнитель<select name="assigneeId" required><option value="">Выберите сотрудника</option>${currentOption}${employeeOptions}</select></label><label>Приоритет<select name="priority">${taskPriorities.map(item=>`<option value="${item.key}" ${item.key===(editing?.priority||'normal')?'selected':''}>${item.label}</option>`).join('')}</select></label><label>Срок<input type="hidden" name="dueDate" value="${safe(editing?.dueDate||'')}"><button type="button" aria-expanded="false" aria-haspopup="dialog" data-task-picker="date"><span>${taskDateLabel(editing?.dueDate)}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7"/></svg></button></label></div>${orderField}<label>Комментарий<textarea name="comment" rows="4" maxlength="4000" required placeholder="Что нужно сделать и какой результат ожидается">${safe(comment)}</textarea></label><div class="task-files"></div><p role="alert" data-task-create-error hidden></p><div class="task-modal-actions"><button type="button" class="btn outline" data-task-create="close">Отмена</button><button class="btn primary" type="submit">${submit}</button></div></form></section></div>`;
  }
  function taskAssignees(){
    return [{id:'chief-self-'+currentUser().subjectId,name:'Себе',specialty:'Главный техник',status:'active'},...team.filter(employee=>employee.status==='active'&&!employee.deleted)];
  }
  function tasksPage(){
    const list=tasks(),activeTeam=taskAssignees(),visible=filteredTasks(list);
    return `<div class="tech-heading"><div><span class="tech-eyebrow">РАБОЧИЙ КОНТУР</span><h1>Задачи</h1></div><button class="btn primary" type="button" data-task-create="open">${mobileLayout.matches?'Добавить карточку':icon('plus',16)+' Создать задачу'}</button></div><section class="tech-panel task-filter-panel-wrap"><div class="task-searchbar">${mobileLayout.matches?'':`<label class="task-query">${icon('search',16)}`}<input id="task-search" aria-label="Поиск задач" title="Поиск по задаче, сотруднику или описанию" placeholder="${mobileLayout.matches?'Задача или сотрудник':'Поиск задач'}" value="${safe(state.taskSearch)}">${mobileLayout.matches?'':'</label>'+taskEmployeeSelect(activeTeam)}${taskFilterPanel(activeTeam)}<div class="tech-segment chief-task-view"><button data-chief-task-view="board" aria-pressed="${!taskListView}" class="${!taskListView?'active':''}">Доска</button><button data-chief-task-view="list" aria-pressed="${taskListView}" class="${taskListView?'active':''}">Список</button></div></div></section>${taskBoardMarkup(visible)}${taskCreateDialog(activeTeam)}`;
  }
  function clearTaskDrag(){
    taskDragId='';
    root().querySelectorAll('.task-card.is-dragging,.task-column.is-drag-over').forEach(element=>element.classList.remove('is-dragging','is-drag-over'));
  }
  async function moveTaskToStatus(id,status){
    const current=tasks().find(task=>task.id===id);
    if(!current||!taskStatuses.some(item=>item.key===status)||current.status===status)return;
    const stamp=new Date().toISOString(),next=tasks().map(task=>task.id===id?{...task,status,updatedAt:stamp,completedAt:status==='done'?(task.completedAt||stamp):''}:task);
    try{await savePortal('tasks',next);tasks().splice(0,tasks().length,...next);toast('Задача перемещена');render()}
    catch(error){toast('Не удалось переместить задачу: '+error.message);render()}
  }
  function assignmentOptions(order){
    const active=activeTeam();
    const current=team.find(employee=>employee.originalName===order.assigneeKey);
    const unavailable=order.assigneeKey&&!active.some(employee=>employee.originalName===order.assigneeKey)
      ?`<option value="${safe(order.assigneeKey)}" selected disabled>${safe(current?.name||order.assigneeKey)} · недоступен</option>`:'';
    return unavailable+active.map(employee=>`<option value="${safe(employee.originalName)}" ${order.assigneeKey===employee.originalName?'selected':''}>${safe(employee.name)}</option>`).join('');
  }
  let parentFilesRequest=0;
  const orderFilesState={orderId:'',files:[],folderUrl:'',loading:false,error:''};
  function orderUploadDialog(){
    const dialog=state.orderUpload;
    if(!dialog||dialog.orderId!==state.orderId)return '';
    const total=dialog.files.length?Math.floor(dialog.files.reduce((sum,item)=>sum+item.progress,0)/dialog.files.length):0;
    const finished=dialog.files.length&&dialog.files.every(item=>['success','error'].includes(item.status));
    return `<div class="tech-dialog-backdrop order-upload-backdrop" data-tech-modal="order-upload"><section class="tech-dialog order-upload-dialog" role="dialog" aria-modal="true"><button class="tech-dialog-close" data-tech-order-action="close-upload" aria-label="Закрыть">×</button><span class="upload-dialog-eyebrow">ЯНДЕКС ДИСК</span><h2>Загрузка файлов заказа</h2><p>Перетащите файлы сюда или выберите их. Загрузка начнётся сразу.</p><label class="upload-dialog-picker ">${icon('upload',22)}<span>${dialog.files.length?'Добавить другие файлы':'Выбрать файлы'}</span><input type="file" id="tech-order-upload-dialog-input" accept="*/*" multiple hidden ></label>${dialog.message&&!dialog.uploading?`<p class="order-upload-result" role="status">${safe(dialog.message)}</p>`:''}${!dialog.uploading&&dialog.files.some(item=>item.status==='error')?`<button type="button" class="btn outline" data-tech-order-action="start-upload">Повторить файлы с ошибкой</button>`:''}${dialog.files.length?`<div class="upload-overall"><span>Общий прогресс</span><strong data-tech-upload-total>${total}%</strong><div class="upload-progress-track"><i data-tech-upload-total-bar style="width:${total}%"></i></div></div><div class="upload-progress-list">${dialog.files.map((item,index)=>`<article class="upload-progress-file ${item.status}" data-tech-upload-row="${index}"><div><strong>${safe(item.file.name)}</strong><small data-tech-upload-label>${item.status==='success'?uploadedFileLabel(item):item.status==='error'?safe(item.error||'Не удалось загрузить'):item.status==='uploading'?`Загрузка · ${item.progress}%`:'Ожидает загрузки'}</small></div>${!dialog.uploading&&item.status!=='success'?`<button type="button" class="upload-queue-remove" data-tech-order-action="remove-upload" data-index="${index}" aria-label="Убрать файл ${safe(item.file.name)}">${icon('x',16)}</button>`:''}<div class="upload-progress-track"><i data-tech-upload-bar style="width:${item.progress}%"></i></div></article>`).join('')}</div>`:''}${finished&&!dialog.uploading?'<button type="button" class="btn outline upload-dialog-done" data-tech-order-action="close-upload">Готово</button>':''}</section></div>`;
  }
  function syncOrderUploadProgress(index){
    const dialog=state.orderUpload,row=root().querySelector(`[data-tech-upload-row="${index}"]`);if(!dialog||!row)return;
    const item=dialog.files[index],label=row.querySelector('[data-tech-upload-label]'),bar=row.querySelector('[data-tech-upload-bar]');row.className=`upload-progress-file ${item.status}`;
    if(label)label.textContent=item.status==='success'?uploadedFileLabel(item):item.status==='error'?(item.error||'Не удалось загрузить'):item.status==='uploading'?`Загрузка · ${item.progress}%`:'Ожидает загрузки';if(bar)bar.style.width=`${item.progress}%`;
    const total=Math.floor(dialog.files.reduce((sum,file)=>sum+file.progress,0)/dialog.files.length),totalLabel=root().querySelector('[data-tech-upload-total]'),totalBar=root().querySelector('[data-tech-upload-total-bar]');if(totalLabel)totalLabel.textContent=`${total}%`;if(totalBar)totalBar.style.width=`${total}%`;
  }
  function queueOrderUpload(selected){
    const dialog=state.orderUpload??={orderId:state.orderId,files:[]};
    if(appendUploadQueue(dialog,selected))toast('Проверьте формат файлов. Пустые файлы загрузить нельзя.');
    render();
    return startOrderUpload(false);
  }
  async function startOrderUpload(retry=true){
    const dialog=state.orderUpload;if(!dialog)return;

    const row=index=>{if(state.orderUpload===dialog)syncOrderUploadProgress(index)};
    const processed=await drainOrderUploads(dialog,{retry,render,row,
      transfer:(item,index)=>uploadOrderFile(dialog.orderId,item.file,{purpose:/\.html$/i.test(item.file.name)?'cad-review':'order-file',onProgress:progress=>{item.progress=progress;row(index)}}),
      refresh:async()=>{
        const result=await loadOrderFiles(dialog.orderId).catch(()=>null);
        if(result&&state.orderId===dialog.orderId){orderFilesState.files=result.files||[];orderFilesState.folderUrl=result.folderUrl||''}
      }
    });
    if(!processed)return;
    dialog.message=uploadSummary(dialog.files);

    toast(dialog.message);
  }
  function adaptChiefCharts(){
    const main=root().querySelector('[data-chief-page="detail"] main');
    if(!main)return;
    if(!mobileLayout.matches){
      for(const item of main.querySelectorAll('.chief-chart'))item.replaceWith(item.querySelector('.tech-order-service-chart'));
      return;
    }
    for(const chart of main.querySelectorAll('.tech-order-service-body > .tech-order-service-chart')){
      const disclosure=document.createElement('details');
      disclosure.className='chief-chart';
      disclosure.innerHTML=`<summary>Схема зубов${icon('chevron',18)}</summary>`;
      chart.replaceWith(disclosure);
      disclosure.append(chart);
    }
  }
  function orderServiceCards(order){
    const variants=Array.isArray(order.variants)&&order.variants.length?order.variants:[{toothMode:order.toothMode||'Одиночка',bridgeRanges:order.bridgeRanges||[],selectedTeeth:order.teeth||[],work:order.work,workOption:order.material,units:order.quantity}];
    return `<section class="tech-order-services tech-panel"><div class="tech-panel-heading"><div><h2>Услуги заказа</h2><p>${variants.length} ${({one:'услуга',few:'услуги'})[new Intl.PluralRules('ru').select(variants.length)]||'услуг'}</p></div></div><div class="tech-order-service-list">${variants.map((variant,index)=>{const teeth=Array.isArray(variant.selectedTeeth)?variant.selectedTeeth:[],ranges=Array.isArray(variant.bridgeRanges)?variant.bridgeRanges:[],pricing=orderServicePricing(order,variant,variants.length===1),units=pricing.units;return `<article class="tech-order-service"><header><span>Услуга ${index+1}</span><strong>${safe(variant.work||'Работа')}</strong></header><div class="tech-order-service-body"><div class="tech-order-service-chart">${toothChart(false,teeth,ranges)}</div><dl><div><dt>Зубы</dt><dd>${safe(teeth.join(', ')||'Не указаны')}</dd></div><div><dt>Режим</dt><dd>${safe(variant.toothMode||'Одиночка')}</dd></div>${ranges.length?`<div><dt>Мосты</dt><dd>${safe(ranges.map(range=>`${range[0]}–${range.at(-1)}`).join(', '))}</dd></div>`:''}${variant.workOption?`<div><dt>Исполнение</dt><dd>${safe(variant.workOption)}</dd></div>`:''}${variant.implantSystem?`<div><dt>Система</dt><dd>${safe(variant.implantSystem)}</dd></div>`:''}${restorationMaterialLabel(variant)?`<div><dt>Материал</dt><dd>${safe(restorationMaterialLabel(variant))}</dd></div>`:''}<div><dt>${isSurgicalSocket(variant)?'Гнёзда под имплант':isSurgicalTemplate(variant)?'Количество шаблонов':'Количество'}</dt><dd>${units}</dd></div><div><dt>Сумма</dt><dd>${orderServicePriceMarkup(pricing)}</dd></div></dl></div></article>`}).join('')}</div></section>`;
  }
  function qualityApproveButton(order,label='Одобрить'){
    const final=order.qualityRequest?.kind==='final';
    return `<button class="btn primary" data-tech-action="${final?'approve-final':'approve'}" data-quality-kind="${safe(order.qualityRequest?.kind||'')}" data-id="${safe(order.id)}">${final?'Финальная ОТК пройдена':label}</button>`;
  }
  function parentMillingBlockReason(work){
    if(!work)return 'В заказе нет работ для фрезеровки.';
    const prefix=`Подзаказ ${displayOrderId(work)}: `;
    if(!cadReadyForProduction(work,work))return prefix+(requiresDoctorCadApproval(work)?'ожидается согласование CAD врачом.':'ожидается внутренняя ОТК CAD.');
    return '';
  }
  function parentSharedMilling(order){
    if(order.sharedMilling&&['sent','sending','uncertain'].includes(order.sharedMilling.status))return order.sharedMilling;
    const legacy=(order.serviceWorks||[]).find(work=>work.milling?.sentAt)?.milling;
    return legacy?{...legacy,status:'sent',scopeId:order.id}:null;
  }
  function applySharedMillingResult(result){
    const receipt=result.sharedMilling||result.milling;
    if(!receipt)return;
    for(const id of result.workIds||[])overrides[id]={...(overrides[id]||{}),milling:receipt};
    for(const order of orders)if(order.clinicOrder?.id===result.scopeId)order.clinicOrder={...order.clinicOrder,sharedMilling:receipt};
    if(!orders.some(order=>order.parentOrderId===result.scopeId))overrides[result.scopeId]={...(overrides[result.scopeId]||{}),milling:receipt,sharedMilling:receipt};
    localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
  }
  async function refreshParentFiles(parentId){
    orderFilesState.orderId=parentId;orderFilesState.loading=true;orderFilesState.error='';const request=++parentFilesRequest;
    try{const result=await loadOrderFiles(parentId);if(request!==parentFilesRequest||orderFilesState.orderId!==parentId)return;orderFilesState.files=result.files||[];orderFilesState.folderUrl=result.folderUrl||'';}
    catch(error){if(request===parentFilesRequest&&orderFilesState.orderId===parentId)orderFilesState.error=error.message||'Не удалось проверить файлы';}
    finally{if(request===parentFilesRequest&&orderFilesState.orderId===parentId){orderFilesState.loading=false;if(isActive()&&state.page==='detail'&&state.orderId===parentId)render();}}
  }
  function parentWorkTracking(work){
    if(productionReadyForDelivery(work))return work.finalQualityApprovedAt?{stage:'Финальная ОТК',status:'Пройдена · подзаказ готов',person:'Главный техник'}:{stage:'Производство завершено',status:'Подзаказ готов к доставке',person:work.participantLabel||'—'};
    const stage=chiefDisplayStageLabel(work);
    const status=work.stage==='Изготовление'&&work.manufacturingStatus===manufacturingStatuses[0]?camWorkflowStatus(work):work.stage==='Моделирование'?work.cadOperatorStatus:work.stage==='Препрод'||work.stage==='Подготовка'?work.preprodTechnicianStatus||work.cadOperatorStatus:work.stage==='Техник первой категории'?work.category1TechnicianStatus:work.stage==='Изготовление'?work.painterStatus||work.ceramicistStatus:work.stage==='Контроль качества'?'На проверке':work.stage==='На доработке'?work.reworkReason:work.stage==='Согласование CAD'?'Ожидает решения врача':work.stage==='В доставке'?'Доставляется':work.stage==='Принято доктором'?'Принято врачом':'Ожидает начала';
    const person=work.stage==='Моделирование'?work.cadOperatorName:work.stage==='Препрод'||work.stage==='Подготовка'?work.preprodTechnicianName:work.stage==='Изготовление'&&work.manufacturingStatus===manufacturingStatuses[0]?work.frameTechnicianName:work.stage==='Изготовление'?work.painterName:work.stage==='Техник первой категории'?employeeName(work.category1Technician):'';
    return {stage,status:status||'Ожидает начала',person:person||work.participantLabel||'Не назначен'};
  }
  const parentAssignmentDefinitions=[
    {role:'preprod',routeRole:'preprod',label:'Препрод техник',key:'preprodTechnicianKey',matches:isPreprodEmployee},
    {role:'cad',routeRole:'cad',label:'CAD оператор',key:'cadOperatorKey',matches:isCadOperatorEmployee},
    {role:'frame',routeRole:'cam',label:'CAM оператор',key:'frameTechnicianKey',matches:isFrameEmployee},
    {role:'category1',routeRole:'category1',label:'Техник первой категории',key:'category1TechnicianKey',matches:isCategory1Employee},
    {role:'painter',routeRole:'esthetic',label:'Эстетист',key:'painterKey',matches:isPainterEmployee}
  ];
  function parentAssignmentValue(work,definition){
    if(definition.role==='frame')return work.frameTechnicianKey||work.technicianKey||'';
    if(definition.role==='painter')return work.painterKey||work.ceramicistKey||'';
    return work[definition.key]||'';
  }
  async function parentAssignmentChange(parentId,role,name,revisions){
    const response=await fetch(`/api/orders/${encodeURIComponent(parentId)}/group-assignment`,{method:'POST',headers:{'Content-Type':'application/json','X-Portal-Token':portalToken()},body:JSON.stringify({role,name,revisions})});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'Не удалось сохранить назначение');
    return result;
  }
  function skipOption(works,role,group=false){
    if(!works.length)return '';
    const reason=works.map(work=>stageSkipReason(work,role)).find(Boolean);
    const label=group?'Пропустить CAD · подзаказов: '+works.length:'Пропустить этап';
    return `<option data-skip-stage value="__skip_stage__" ${reason?'disabled':''}>${safe(reason?'Пропуск недоступен · '+reason:label)}</option>`;
  }
  function parentAssignmentMarkup(order,works){
    const definitions=parentAssignmentDefinitions;
    if(!definitions.length)return '';
    const rows=definitions.map(definition=>{
      const relevant=works.filter(work=>routeForOrder(work).roles.includes(definition.routeRole));
      if(!relevant.length)return '';
      const assignable=relevant.filter(work=>productionAssignmentAllowed(work,definition.role));
      const affected=assignable.map(work=>displayOrderId(work)).join(', ');
      const values=[...new Set(assignable.map(work=>parentAssignmentValue(work,definition)))];
      const current=values.length===1?values[0]:'';
      const currentEmployee=team.find(employee=>employee.originalName===current);
      const options=[...activeTeam(),...chiefWorkbenches].filter(definition.matches);
      const mixed=values.length>1;
      const status=assignable.length?`Доступно для назначения: ${assignable.length} из ${works.length}`:'Сейчас нет подзаказов для назначения';
      return `<label class="parent-assignment-field"><span><strong>${safe(definition.label)}</strong>${affected?`<small>Для: ${safe(affected)}</small>`:''}<small>${status}</small></span><select data-tech-parent-assign="${safe(order.id)}" data-tech-parent-role="${definition.role}" ${assignable.length?'':'disabled'}><option value="">${mixed?'Несколько сотрудников':'Не назначен'}</option>${definition.role==='cad'?skipOption(assignable,definition.role,true):''}${currentEmployee&&!options.some(employee=>employee.originalName===current)?`<option value="${safe(current)}" selected disabled>${safe(currentEmployee.name||current)} · недоступен</option>`:''}${options.map(employee=>`<option value="${safe(employee.originalName)}" ${current===employee.originalName?'selected':''}>${safe(employee.name)}</option>`).join('')}</select></label>`;
    }).join('');
    return `<div class="parent-control-section parent-assignment-section"><div class="parent-assignment-heading"><h3>Назначить специалиста на услуги</h3></div><div class="parent-assignment-grid">${rows}</div></div>`;
  }
  function chiefOrderEventLabel(order,event){
    if(event.action==='stage_changed')return event.from&&event.to?`Статус: ${event.from} → ${event.to}`:event.to?`Статус изменён на «${event.to}»`:'Статус заказа изменён';
    if(event.action==='manufacturing_status_changed')return event.from&&event.to?`Производство: ${manufacturingStatusLabel(event.from)} → ${manufacturingStatusLabel(event.to)}`:'Статус производства изменён';
    const summary=orderEventSummary(order,event);
    if(summary&&summary!==event.action)return summary;
    return ({assignee_changed:'Назначен исполнитель',rework_requested:'Запрошена доработка',order_created:'Заказ создан',order_updated:'Данные заказа обновлены',file_uploaded:'Загружен файл',cad_approved:'CAD подтверждён врачом',quality_approved:'ОТК пройдена'})[event.action]||'Заказ обновлён';
  }
  function orderCreationDate(order){
    const created=order.createdAt?new Date(order.createdAt):null;
    return created&&Number.isFinite(created.getTime())?laboratoryDate(created).split('-').reverse().join('.'):'—';
  }
  function parentOrderDetail(order){
    if(orderFilesState.orderId!==order.id){orderFilesState.files=[];orderFilesState.folderUrl='';void refreshParentFiles(order.id);}
    const works=order.serviceWorks||[],millingWorks=works.filter(work=>!work.skippedProductionStages?.cam&&camMethodForOrder(work)==='milling'&&routeForOrder(work).flow.includes('cam')),receipt=parentSharedMilling(order);
    const reason=millingWorks.length?millingWorks.map(parentMillingBlockReason).find(Boolean)||'':'В заказе нет работ для фрезеровки.';
    const millingFiles=orderFilesState.files.filter(file=>/\.constructionInfo$/i.test(file.name||'')||/_cad\.stl$/i.test(file.name||''));
    const fileReason=orderFilesState.loading?'Проверяем производственные файлы…':orderFilesState.error||(!millingFiles.length?'Добавьте .constructionInfo или _cad.stl в общую папку заказа.':'');
    const busy=Boolean(state.millingSendingOrderId),disabled=busy||Boolean(receipt&&receipt.status!=='sent')||Boolean(reason)||Boolean(fileReason),notice=state.parentMillingNotice?.parentId===order.id?state.parentMillingNotice:null;
    const folder=orderFilesState.folderUrl?`<a class="parent-resource-action" href="${safe(orderFilesState.folderUrl)}" target="_blank" rel="noopener noreferrer">${icon('disk',18)}<span>Папка на Яндекс Диске</span>${icon('chevron',14)}</a>`:'';
    const cad=orderFilesState.files.filter(file=>file.purpose==='cad-review'&&/\.html$/i.test(file.name)).at(-1);
    const events=orderHistory().filter(isVisibleOrderHistoryEvent).filter(event=>event.orderId===order.id||works.some(work=>work.id===event.orderId)).slice().sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
    const history=`<section class="tech-panel parent-history"><h2>История заказа</h2>${events.length?`<ol>${events.slice(0,30).map(event=>`<li><time>${safe(event.at?new Date(event.at).toLocaleString('ru-RU'):'')}</time><div>${safe(chiefOrderEventLabel(order,event))}<small>${safe(event.actorName||event.actor||(event.actorRole?displayActor(event):''))}</small></div></li>`).join('')}</ol>`:'<p class="muted">История пока пуста.</p>'}</section>`;
    const facts=[['Пациент',order.patient],['Дата рождения',order.birth],['Клиника',order.clinic],['Врач',order.doctor||order.doctorName],['Дата создания',orderCreationDate(order)],['Срок',order.date],['Цвет',order.shade],['Тип заказа',order.productionType==='analog'?'Аналоговый':'Цифровой'],['Стоимость заказа',order.sum]];
    const cadPreview=state.cadPreview?.orderId===order.id?`<div class="cad-preview-backdrop" data-tech-modal="cad-preview"><section class="cad-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="tech-cad-preview-title"><header><h2 id="tech-cad-preview-title">${safe(state.cadPreview.name||'CAD')}</h2><button data-tech-order-action="close-cad" aria-label="Закрыть">×</button></header>${cadStageMarkup}</section></div>`:'';
    const needsConfirmation=works.some(pendingConfirmation);
    const millingExplanation=needsConfirmation?'Сначала подтвердите заказ. Отправка станет доступна после подготовки подзаказов.':reason||fileReason;
    const millingStatus=receipt?receipt.status==='sent'?'Заказ отправлен на фрезеровку':receipt.status==='sending'?'Заказ отправляется':'Отправка зарегистрирована':disabled?'Ожидает готовности':'Готов к отправке';
    const readyWorks=works.filter(work=>productionReadyForDelivery(work)),deliverySent=Boolean(order.groupDeliveryAt),deliveryReady=works.length>0&&readyWorks.length===works.length;
    const deliveryPanel=`<div class="parent-control-section"><div class="parent-milling-heading"><h3>Доставка</h3><p>${deliverySent?'Заказ передан в доставку целиком.':deliveryReady?'Все подзаказы готовы к доставке.':`Готовы к доставке: ${readyWorks.length} из ${works.length}`}</p></div><div class="parent-milling-state" role="status">${icon(deliverySent?'check':'clock',18)}<strong>${deliverySent?'В доставке':deliveryReady?'Готов к общей доставке':'Ожидает готовности всех подзаказов'}</strong></div>${!deliverySent?`<button type="button" class="btn ${deliveryReady?'primary':'outline'}" data-tech-order-action="parent-send-delivery" data-id="${safe(order.id)}" ${!deliveryReady||state.deliverySending?'disabled':''}>${state.deliverySending?'Передаём…':'Передать заказ в доставку'}</button>`:''}</div>`;
    const urgencyPanel=urgencyChiefMarkup(order);
    const orderResources=`
      <div class="parent-control-section parent-resource-section"><h3>Файлы заказа</h3><div class="parent-resource-actions">
        <button type="button" class="parent-resource-action" data-tech-order-action="open-upload" data-id="${safe(order.id)}">${icon('upload',18)}<span>Загрузить файлы</span>${icon('chevron',14)}</button>
        ${cad?`<button type="button" class="parent-resource-action" data-tech-order-action="open-cad" data-id="${safe(order.id)}" data-file-id="${safe(cad.id)}">${icon('file',18)}<span>Открыть CAD</span>${icon('chevron',14)}</button>`:''}${folder}
      </div></div>
      ${works.filter(work=>work.stage==='Контроль качества'&&work.qualityRequest?.kind==='cad').map(work=>`<div class="parent-control-section"><h3>Проверка CAD</h3><p>${safe(work.cadReview?.fileName||displayOrderId(work))}</p><div class="order-folder-actions"><button class="btn outline" data-tech-order-action="open-cad" data-id="${safe(order.id)}" data-file-id="${safe(work.cadReview?.fileId)}">Открыть CAD</button>${qualityApproveButton(work,'Одобрить CAD')}<button class="btn outline" data-tech-action="rework" data-id="${safe(work.id)}">На доработку</button></div></div>`).join('')}
      <div class="parent-control-section parent-single-milling"><div class="parent-milling-heading"><h3>Фрезеровка</h3><p>Одна отправка для всех подзаказов.</p></div>
        <div class="parent-milling-state" role="status">${icon(receipt?.status==='sent'?'check':'clock',18)}<div><strong>${millingStatus}</strong>${!receipt&&millingExplanation?`<p id="parent-milling-help">${safe(millingExplanation)}</p>`:''}${receipt?.sentAt?`<p>${safe(new Date(receipt.sentAt).toLocaleString('ru-RU'))}</p>`:''}${millingFiles.length&&!receipt?`<p>Производственных файлов: ${millingFiles.length}</p>`:''}</div></div>
        <p class="parent-milling-resend-help">Назначьте CAM-оператора на услуги с этапом CAM. Он примет работу, отправит файлы на фрезеровку и после её завершения передаст работу вам на ОТК.</p>
        ${notice?`<p class="parent-action-feedback" role="${notice.error?'alert':'status'}">${safe(notice.text)}</p>`:''}
      </div>
      ${deliveryPanel}`;
    const controlPanel=`<section class="tech-panel parent-milling-panel parent-order-control" aria-labelledby="parent-control-title">
      <h2 id="parent-control-title">Главный заказ</h2>
      ${needsConfirmation?`<div class="parent-confirmation"><p>Подтвердите заказ, чтобы передать все подзаказы в работу.</p><button type="button" class="btn primary parent-confirm-button" data-tech-action="approve-draft" data-id="${safe(order.id)}" ${confirmingOrderId?'disabled aria-busy="true"':''}>${confirmingOrderId===order.id?'Подтверждаем…':order.urgent?'Подтвердить срок и заказ':'Подтвердить заказ'}</button></div>`:`<div class="parent-confirmed-state">${icon('check',16)}<span>Заказ подтверждён</span></div>`}
      ${parentAssignmentMarkup(order,works)}
      ${urgencyPanel?'':orderResources}
    </section>${urgencyPanel?`${urgencyPanel}<section class="tech-panel parent-milling-panel parent-order-control parent-order-resources" aria-label="Файлы заказа и производство">${orderResources}</section>`:''}`;
    return `<a href="${pathFor('technician','orders')}" class="tech-back" data-tech-page="orders">← Все заказы</a><div class="tech-heading parent-order-heading"><div><h1>Заказ ${safe(displayOrderId(order))}</h1><p>${safe(order.patient||'Пациент не указан')}</p></div><div class="parent-card-actions"><button class="btn outline" data-tech-order-action="print-order" data-id="${safe(order.id)}">Распечатать наряд</button><button class="btn outline" data-tech-order-action="edit" data-id="${safe(order.id)}">Редактировать заказ</button>${orderPaymentButton(order.id)}</div></div><div class="parent-card-grid"><div class="parent-card-main"><section class="tech-panel"><h2>Данные заказа</h2><dl class="parent-order-facts">${facts.filter(([,value])=>value!==undefined&&value!==null&&value!=='').map(([label,value])=>`<div><dt>${label}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>${orderDoctorCommentMarkup(order.comment)}</section><section class="tech-panel tech-restored-parent"><div class="tech-panel-heading"><h2>Подзаказы</h2><span class="parent-tracking-note">Статусы обновляются автоматически</span></div><div class="parent-work-list">${works.map(work=>{const tracking=parentWorkTracking(work);return `<a class="parent-work-link parent-work-tracking" href="${pathFor('technician','detail',work.id)}" data-tech-order="${safe(work.id)}"><div><strong>${safe(displayOrderId(work))} · ${safe(orderWorkLabel(work))}</strong><dl><div><dt>Этап</dt><dd>${safe(tracking.stage)}</dd></div><div><dt>Статус</dt><dd>${safe(tracking.status)}</dd></div><div><dt>Исполнитель</dt><dd>${safe(tracking.person)}</dd></div></dl></div>${icon('chevron',16)}</a>`}).join('')}</div></section>${orderServiceCards(order)}${history}</div><aside class="parent-card-side">${controlPanel}</aside></div>${orderUploadDialog()}${orderDeleteModal()}${cadPreview}`;
  }
  function orderPaymentButton(id){
    return `<button type="button" class="btn outline" data-tech-order-action="record-payment" data-id="${safe(id)}">Записать оплату</button>`;
  }
  function orderDetail(){
    const order=orderById(state.orderId);
    if(!order)return ordersPage();
    if(order.serviceWorks?.length)return parentOrderDetail(order);
    const productionTypeLabel=order.productionType==='analog'?'Аналоговый':'Цифровой';
    if(orderFilesState.orderId!==order.id){orderFilesState.orderId=order.id;orderFilesState.files=[];orderFilesState.folderUrl='';loadOrderFiles(order.id).then(result=>{if(state.orderId===order.id&&isActive()){orderFilesState.files=result.files||[];orderFilesState.folderUrl=result.folderUrl||'';render()}}).catch(()=>{})}
    const stageIndex=order.stage==='Работа принята'?chiefStages.indexOf('Контроль качества'):chiefTimelineIndex(order);
    const events=orderHistory().filter(isVisibleOrderHistoryEvent).filter(event=>event.orderId===order.id).slice().reverse().map(event=>event.actorRole==='clinic'?{...event,clinic:order.clinic}:event);
    const sourcePhotos=orderFilesState.files.filter(file=>file.purpose==='source-photo');
    const millingFiles=orderFilesState.files.filter(file=>/(?:\.constructionInfo|_cad\.stl)$/i.test(file.name||''));
    const millingSent=order.milling?.sentAt;
    const millingCompleteButton='';
    const cadApproved=order.cadReview?.status==='approved';
    const millingLocked=!cadApproved||!millingFiles.length||state.millingSendingOrderId===order.id;
    const uploadMillingEnabled=cadApproved;
    const millingNote=!cadApproved?'Загрузка производственных файлов будет доступна после согласования CAD врачом. Фрезеровкой управляет CAM-оператор.':millingFiles.length?`Файлы для фрезеровки: ${millingFiles.map(file=>safe(file.name)).join(', ')}`:'Загрузите файлы .constructionInfo или _cad.stl';
    const resourceEnd=icon('chevron',14);
    const folderMarkup=orderFilesState.folderUrl
      ?`<a class="parent-resource-action" href="${safe(orderFilesState.folderUrl)}" target="_blank" rel="noopener noreferrer">${icon('disk',18)}<span>Папка на Яндекс Диске</span>${resourceEnd}</a>`
      :`<span class="parent-resource-action" aria-disabled="true">${icon('disk',18)}<span>Папка на Яндекс Диске</span>${resourceEnd}</span>`;
    const uploadMarkup=order.parentOrderId
      ?''
      :`<button type="button" class="parent-resource-action" data-tech-order-action="open-upload" data-id="${safe(order.id)}" ${uploadMillingEnabled?'':'disabled aria-describedby="suborder-files-help"'}>${icon('upload',18)}<span>Загрузить файлы</span>${resourceEnd}</button>`;
    const millingAction='';
    const suborderFilesNote=order.parentOrderId?'':millingNote;
    const orderFolderMarkup=`<section class="tech-panel tech-order-files suborder-file-panel" aria-labelledby="suborder-files-title"><h3 id="suborder-files-title">Файлы заказа</h3><div class="parent-resource-actions">${uploadMarkup}${folderMarkup}${millingAction}</div>${suborderFilesNote?`<p class="suborder-files-help" id="suborder-files-help">${suborderFilesNote}</p>`:''}</section>`;
    const sourcePhotoMarkup=order.productionType==='analog'?`<section class="tech-panel source-photo-upload"><div class="tech-panel-heading"><div><h3>Исходные фото</h3><p>Фото, полученные от клиники, сохраняются отдельно в папке «Исходные фото».</p></div><span class="tech-stage work">${sourcePhotos.length} фото</span></div><label class="btn outline">${sourcePhotos.length?'Добавить ещё фото':'Загрузить исходные фото'}<input type="file" id="tech-source-photo" accept="image/jpeg,image/png,image/webp,.3fr,.arq,.arw,.bay,.bmq,.cap,.cr2,.cr3,.crw,.cs1,.dc2,.dcr,.dcs,.dng,.drf,.dsc,.dxo,.eip,.erf,.fff,.gpr,.hdr,.ia,.iiq,.k25,.kc2,.kdc,.lfp,.lfr,.mdc,.mef,.mfw,.mos,.mrw,.nef,.nrw,.orf,.ori,.pef,.ptx,.pxn,.qtk,.raf,.raw,.rdc,.rw2,.rwl,.rwz,.sr2,.srf,.srw,.sti,.tif,.tiff,.x3f,.cip,.crn" capture="environment" multiple hidden></label></section>`:'';
    const cadFiles=orderFilesState.files.filter(file=>file.purpose==='cad-review'&&/\.html$/i.test(file.name));
    const cadReview=order.cadReview||{};
    const cadModelMarkup=!order.parentOrderId&&cadFiles.length?`<section class="tech-panel tech-cad-model"><div class="tech-panel-heading"><div><h3>CAD-модель</h3><p>HTML-файл моделировщика для просмотра и проверки.</p></div><span class="tech-stage ${cadReview.status==='approved'?'ready':cadReview.status==='returned'?'review':'work'}">${cadReview.status==='approved'?'Подтверждено':cadReview.status==='returned'?'На доработке':'Ожидает согласования'}</span></div>${cadFiles.slice(-1).map(file=>`<div class="tech-cad-file"><strong>${safe(file.name)}</strong><small>${file.uploadedAt?new Date(file.uploadedAt).toLocaleString('ru-RU'):'Файл CAD'}</small><button class="btn outline" data-tech-order-action="open-cad-page" data-id="${order.id}" data-file-id="${safe(file.id)}">Открыть CAD</button></div>`).join('')}</section>`:'';
    const paymentMarkup=order.parentOrderId?'':orderPaymentButton(order.id);
    const cadPreview=state.cadPreview?.orderId===order.id?`<div class="cad-preview-backdrop" data-tech-modal="cad-preview"><section class="cad-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="tech-cad-preview-title"><header><div><h2 id="tech-cad-preview-title">${safe(state.cadPreview.name||'CAD')}</h2><p>Интерактивный предпросмотр из HTML-файла</p></div><button data-tech-order-action="close-cad" aria-label="Закрыть">×</button></header>${cadStageMarkup}</section></div>`:'';
    const detailTitle=order.parentOrderId?'Подзаказ':'Заказ';
    const printIcon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6zM18 12h.01"/></svg>';
    const detailHeader=`<nav class="order-detail-context" aria-label="Навигация по заказу"><a class="tech-back" href="${pathFor('technician',state.detailReturnPage==='production'?'production':state.detailReturnPage==='pulse'?'pulse':'orders')}" data-tech-page="orders">${icon('back',14)}<span>${state.detailReturnPage==='pulse'?'Пульс компании':state.detailReturnPage==='production'?'Производство':'Все заказы'}</span></a>${order.parentOrderId?`<span class="order-context-separator" aria-hidden="true">/</span><a class="order-parent-link" href="${pathFor('technician','detail',order.parentOrderId)}" data-tech-order-parent="${safe(order.parentOrderId)}"><span>Главный заказ ${safe(displayOrderId(order.parentOrderId))}</span>${icon('chevron',14)}</a>`:''}</nav>
      <header class="tech-heading order-detail-header"><div class="order-detail-identity"><h1>${detailTitle} ${safe(displayOrderId(order))}</h1><p class="order-detail-subtitle"><span>${safe(order.patient||'Пациент не указан')}</span><span aria-hidden="true">·</span><span>${safe(orderWorkLabel(order))}</span></p><div class="order-detail-meta"><span>Клиника: ${safe(order.clinic)}</span><span>Срок: ${safe(order.date||'Не указан')}</span>${order.doctor?`<span>Врач: ${safe(order.doctor)}</span>`:''}<span class="order-detail-type">${productionTypeLabel} заказ</span></div></div><div class="order-detail-header-actions"><button type="button" class="order-detail-action" data-tech-order-action="edit" data-id="${safe(order.id)}">${navIcon('edit',16)}<span>Редактировать</span></button><button type="button" class="order-detail-action" data-tech-order-action="print-order" data-id="${safe(order.id)}">${printIcon}<span>Распечатать наряд</span></button></div></header>`;
    return `${detailHeader}<div class="tech-detail-grid"><div class="tech-order-main">${order.qualityDecision?.photos?.length?`<section class="tech-panel"><h2>Комментарий ОТК</h2><p>${safe(order.qualityDecision.reason)}</p>${qualityPhotosMarkup(order.qualityDecision.photos)}</section>`:''}<section class="tech-panel"><h2>Данные заказа</h2><div class="tech-facts"><div><span>Клиника</span><strong>${safe(order.clinic)}</strong></div><div><span>Пациент</span><strong>${safe(order.patient)}</strong></div><div><span>Тип заказа</span><strong>${productionTypeLabel}</strong></div><div><span>Конструкция</span><strong>${safe(orderWorkLabel(order))}</strong></div><div><span>Дата создания</span><strong>${orderCreationDate(order)}</strong></div>${order.source==='telegram'?`<div><span>Источник</span><strong>Telegram</strong></div><div><span>Запросил</span><strong>Клиент</strong></div><div><span>Подтвердил</span><strong>Клиент</strong></div>`:''}<div><span>Срок</span><strong>${order.date}</strong></div><div><span>Цвет</span><strong>${safe(order.shade||'—')}</strong></div><div><span>Приоритет</span><strong>${safe(order.priority)}</strong></div><div><span>Сумма</span><strong>${safe(order.sum)}</strong></div><div><span>Оплата</span><strong>${order.paidAt?'Оплачено':'Не оплачено'}</strong></div></div>${orderDoctorCommentMarkup(order.clinicOrder ? order.clinicOrder.comment : order.comment)}${paymentMarkup}${orderServiceCards(order)}<section class="tech-panel"></section><h2>История заказа</h2><ol class="order-history">${events.map(event=>`<li><time>${new Date(event.at).toLocaleString('ru-RU')}</time><strong>${safe(displayActor(event))}</strong><span>${event.action==='stage_changed'?`${safe(event.from)} → ${safe(event.to)}`:event.action==='manufacturing_status_changed'?`${safe(manufacturingStatusLabel(event.from))} → ${safe(manufacturingStatusLabel(event.to))}`:event.action==='rework_requested'?`Доработка: ${safe(event.reason)}`:safe(chiefOrderEventLabel(order,event))}</span></li>`).join('')||'<li>Действий пока нет</li>'}</ol></section></div><div class="tech-detail-side">${urgencyChiefMarkup(order)}${orderFolderMarkup}<section class="tech-panel"><h2>Управление работой</h2>${order.parentOrderId?`<div class="tech-assignment-parent-note"><p>Назначение сотрудников выполняется в главном заказе.</p><a href="${pathFor('technician','detail',order.parentOrderId)}" data-tech-order-parent="${safe(order.parentOrderId)}">Открыть главный заказ</a></div>`:`<label class="tech-assign">CAM оператор и Эстетист<select data-tech-assign="${order.id}"><option value="">Не назначен</option>${assignmentOptions(order)}</select></label>`}<h3>Этапы производства</h3><ol class="tech-timeline">${chiefStages.map((stage,index)=>`<li class="${index<stageIndex?'done':index===stageIndex?'current':''} ${stage==='Принято доктором'&&index===stageIndex?'final':''}"><i></i><span>${displayChiefTimelineStage(stage,order)}</span></li>`).join('')}</ol><div class="tech-detail-actions">${['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(order.stage)?`${order.parentOrderId?`<p class="tech-status-note">Подтверждение выполняется один раз в главном заказе.</p><button type="button" class="btn outline" data-tech-order-parent="${safe(order.parentOrderId)}">Открыть главный заказ</button>`:`<p class="tech-status-note">Подтвердите заказ, затем назначьте специалиста на этапе «Приём / Доставка».</p><button class="btn primary" data-tech-action="approve-draft" data-id="${order.id}" ${confirmingOrderId?'disabled':''}>${confirmingOrderId===order.id?'Подтверждаем…':order.urgent?'Подтвердить срок и заказ':'Подтвердить заказ'}</button>`}`:order.stage==='Моделирование'?'<p class="tech-status-note">Моделировщик должен загрузить HTML и отправить CAD врачу.</p>':order.stage==='Согласование CAD'?'<p class="tech-status-note">CAD ожидает решения врача в кабинете клиники.</p>':order.stage==='Изготовление'?`<p class="tech-status-note">Текущий этап: ${safe(order.manufacturingStatus===manufacturingStatuses[0]?camWorkflowStatus(order):manufacturingStatusLabel(order.manufacturingStatus))}.</p>${millingCompleteButton}${order.manufacturingStatus===manufacturingStatuses[0]&&!millingSent?'<p class="tech-status-note">Назначенный CAM-оператор принимает заказ и выполняет фрезеровку в своём кабинете.</p>':order.milling?.completedAt&&camWorkflowStatus(order)==='Ожидает принятия'?'<p class="tech-status-note">Фрезеровка завершена. CAM-оператор передаст работу на ОТК.</p>':''}`:order.stage==='Контроль качества'?`${order.qualityRequest?.kind==='cad'?'<p class="tech-status-note">Проверка CAD главным техником перед согласованием с врачом.</p>':''}${qualityApproveButton(order,order.qualityRequest?.kind==='cad'?'Принять CAD':'Принять работу')}<button class="btn outline" data-tech-action="rework" data-id="${safe(order.id)}">Вернуть на доработку</button>`:order.stage==='На доработке'?`<p>${safe(order.reworkReason||'Клиника запросила доработку')}</p><button class="btn primary" data-tech-action="rework-resume" data-id="${safe(order.id)}">Вернуть в производство</button>`:order.stage==='Принято доктором'?'<p class="tech-status-note">Работа принята доктором.</p>':order.stage==='В доставке'?'<p class="tech-status-note">Заказ находится в доставке.</p>':''}</div></section>${sourcePhotoMarkup}${cadModelMarkup}</div></div>${cadPreview}${orderUploadDialog()}`;
  }
  async function showFinancialResult(){
    const slot=root().querySelector('[data-month-result]');
    if(!slot||state.technician!=='Все техники')return;
    const token=portalToken(),prefix=analyticsYear+'-'+String(state.month+1).padStart(2,'0')+'-';
    const from=prefix+'01',to=prefix+new Date(analyticsYear,state.month+1,0).getDate();
    try{
      const result=await fetch('/api/chief-finance/accounting?'+new URLSearchParams({from,to}),{cache:'no-store',headers:{'X-Portal-Token':token}});
      if(!result.ok)return;
      const {pnl,period}=await result.json();
      if(!slot.isConnected||token!==portalToken()||period.from!==from||!pnl)return;
      const rate=pnl.revenue?(100*pnl.profit/pnl.revenue).toLocaleString('ru-RU',{maximumFractionDigits:1})+' %':'—';
      slot.innerHTML=`<section class="tech-panel"><div class="tech-panel-heading"><h2>Результат за месяц</h2><button class="tech-link" data-tech-page="finance-pnl">P&L →</button></div>
        ${[['Выручка',money(pnl.revenue)],['Расходы',money(pnl.revenue-pnl.profit)],['Чистая прибыль',money(pnl.profit)],['Маржинальность',rate]].map(([k,v])=>`<div class="desk-line"><span>${k}</span><strong>${v}</strong></div>`).join('')}
        <small>По переданным заказам · ${monthName(state.month)}${pnl.missingHandoff||pnl.missingPrice?' · неполные данные':''}</small></section>`;
    }catch{/* Keep links to the reports available when the summary is offline. */}
  }
  function analyticsPage(){
    if(!mobileLayout.matches)return `<div class="tech-heading"><h1>Финансовые результаты</h1>${filters()}<button class="btn outline" data-export-metrics>${icon('download',16)} Выгрузить</button></div>${kpis()}
      <div class="dashboard-grid tech-dashboard-grid"><div class="dashboard-main tech-dashboard-main">${chart()}${breakdown('clinic')}</div>
      <aside class="dashboard-aside tech-dashboard-aside"><div data-month-result></div><section class="tech-panel chief-reports"><h2>Отчёты за период</h2>
      ${['finance-pnl','finance-cash-flow','finance-journal'].map(page=>`<button data-tech-page="${page}">${navIcon(chiefFinancePages[page].icon,18)}${safe(chiefFinancePages[page].title)}${icon('chevron',14)}</button>`).join('')}</section>${breakdown('technician')}</aside></div>`;
    return `<div class="tech-heading"><div><span class="tech-eyebrow">АНАЛИТИКА</span><h1>Финансовые результаты</h1><p>Сравнивайте месяцы, клиники и исполнителей.</p></div></div>${filters()}${kpis()}${chart()}<div class="tech-analytics-grid tech-breakdown-grid">${breakdown('clinic')}${breakdown('technician')}</div>`;
  }
  function clientForm(){
    if(!state.editClientId)return '';
    const client=state.editClientId==='new'?{name:'',contact:'',phone:'',email:'',address:'',telegramCode:nextTelegramCode()}:clients.find(item=>item.id===state.editClientId);
    if(!client)return '';
    const field=(label,name,type='text',required=false)=>`<label>${label}<input name="${name}" type="${type}" value="${safe(client[name]||'')}" ${required?'required':''}></label>`;
    return `<section class="tech-panel tech-client-editor"><div class="tech-panel-heading"><div><h2>${state.editClientId==='new'?'Новый заказчик':'Редактировать заказчика'}</h2><p>Данные клиники для справочника</p></div><button class="tech-client-close" data-tech-client-action="cancel" aria-label="Закрыть">×</button></div><form id="tech-client-form" class="tech-client-form">${field('Название клиники','name','text',true)}<label>Короткое название<input name="shortName" maxlength="40" value="${safe(client.shortName||'')}" placeholder="Например, Доктор Даламан"><small>Только для списков заказов техников</small></label><label>Код подключения Telegram<input value="${safe(client.telegramCode||'Будет присвоен автоматически')}" readonly aria-label="Код подключения Telegram"><small>Временный код: после подтверждения его можно убрать из названия чата</small></label>${field('Контактное лицо','contact')}${field('Телефон','phone','tel')}${field('Электронная почта','email','email')}${field('Город','city')}${field('Адрес','address')}<div class="tech-client-form-actions"><button type="button" class="btn outline" data-tech-client-action="cancel">Отмена</button><button type="submit" class="btn primary" ${state.clientSaving?'disabled':''}>${state.clientSaving?'Сохраняем…':'Сохранить'}</button></div></form></section>`;
  }
  function clientActions(client){return `<div class="tech-client-actions">${client.approved!==false?`<button type="button" data-tech-client-action="enter-cabinet" data-client-id="${safe(client.id)}" aria-label="Войти в кабинет · ${safe(client.name)}">Войти в кабинет</button>`:''}<button data-tech-client-action="edit" data-client-id="${safe(client.id)}">Изменить</button>${client.approved===false?`<button data-tech-client-action="approve" data-client-id="${safe(client.id)}">Апрув</button>`:''}<button class="danger" data-tech-client-action="delete" data-client-id="${safe(client.id)}">Удалить</button></div>`}
  function employeeActions(employee){return `<div class="tech-client-actions">${employee.status==='active'&&currentUser()?.subjectId==='chief'?`<button type="button" data-tech-employee-action="enter-cabinet" data-employee-id="${safe(employee.id)}" aria-label="Войти в кабинет · ${safe(employee.name)}">Войти в кабинет</button>`:''}<button data-tech-employee-action="edit" data-employee-id="${safe(employee.id)}">Изменить</button>${employee.status==='active'?`<button data-tech-employee-action="disable" data-employee-id="${safe(employee.id)}">Отключить</button>`:employee.status==='disabled'?`<button data-tech-employee-action="enable" data-employee-id="${safe(employee.id)}">Включить</button>`:''}<button class="danger" data-tech-employee-action="delete" data-employee-id="${safe(employee.id)}">Удалить</button></div>`}
  const desktopHeading=(title,actions='')=>`<div class="tech-heading"><h1>${safe(title)}</h1><div class="desk-actions">${actions}</div></div>`;
  const personIcon=name=>`<span class="desk-initials">${safe(initials(name))}</span>`;
  const exportButton=`<button type="button" class="btn outline" data-desk-export>${icon('download',16)} Экспорт</button>`;
  function exportRows(title,rows){
    const csv=rows.map(row=>row.map(value=>{
      const text=String(value??'').trim();
      return '"'+(/^[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
    }).join(';')).join('\r\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    link.download=title+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const deskTabs=(items,selected)=>`<div class="desk-tabs">${items.map(([key,label,count])=>`<button data-desk-tab="${key}" aria-pressed="${key===selected}">${label} <small>${count??''}</small></button>`).join('')}</div>`;
  function deskTable(labels,rows,extra=''){
    return `<div class="tech-table-wrap"><table class="tech-table desk-table ${extra}"><thead><tr>${labels.map(label=>label?`<th>${label}</th>`:'<th aria-label="Действия">&nbsp;</th>').join('')}</tr></thead><tbody>${rows.join('')||`<tr><td class="tech-empty" colspan="${labels.length}">Нет данных</td></tr>`}</tbody></table></div>`;
  }
  const belongsTo=(order,person,staff)=>staff?
    [order.assigneeKey,order.cadOperatorKey,order.preprodTechnicianKey,order.frameTechnicianKey,order.ceramicistKey].some(key=>key&&(key===person.originalName||key===person.name)):
    order.clinicId?order.clinicId===person.id:[person.name,person.originalName].filter(Boolean).includes(order.clinic);
  const codeCopy=c=>`<button class="desk-copy" data-tech-client-action="copy-telegram-code" data-telegram-code="${safe(c.telegramCode||'')}" title="Скопировать код Telegram">${safe(c.telegramCode||'—')}</button>`;
  function directoryCard(person,staff,orders){
    const list=orders.filter(o=>belongsTo(o,person,staff));
    return `<button class="tech-back" data-directory-id="">← ${staff?'Команда':'Клиентская база'}</button>
      ${desktopHeading(person.name,staff?employeeActions(person):clientActions(person))}
      <div class="desk-pair"><section class="tech-panel"><h2>${staff?'Текущие работы':'Заказы клиники'}</h2>
      ${list.map(o=>`<button class="desk-line" data-tech-order="${safe(o.id)}"><span><b>${safe(o.patient||displayOrderId(o))}</b><small>${safe(displayOrderId(o))} · ${safe(orderWorkLabel(o))}</small></span>${safe(o.date)} ${icon('chevron',16)}</button>`).join('')||'<p class="tech-empty">Заказов пока нет</p>'}</section>
      <aside><section class="tech-panel"><h2>Контакты</h2><p>${safe(staff?employeeSpecialtyDisplayLabel(person.specialty):person.contact)}</p>
      <p>${safe(phoneDisplay(person.phone))}</p><p>${safe(person.email)}</p>${staff?`<p>Ранг ${employeeRank(person)}</p>`:`<p>${safe(person.address)}</p><p>Время работы · ${safe(person.workHours||'Не указано')}</p>`}</section>
      <section class="tech-panel">${staff?`<h2>Начисления</h2><button class="desk-line" data-tech-page="salary">Расчёт за месяц ${icon('chevron',16)}</button>`:`<h2>Подключение Telegram</h2>${codeCopy(person)}`}</section></aside></div>`;
  }
  const dirArrow=person=>`<div class="tech-client-actions"><button data-directory-id="${safe(person.id)}" aria-label="Открыть · ${safe(person.name)}">${icon('chevron',16)}</button></div>`;
  function clientOrderCount(client){
    return uniqueGroupOrders(allOrders()).filter(order=>order.clinicId?order.clinicId===client.id:[client.name,client.originalName].filter(Boolean).includes(order.clinic)).length;
  }
  function clientsPage(){
    const active=clients.filter(client=>!client.deleted);
    const q=state.clientSearch.trim().toLowerCase();
    const visible=active.filter(client=>[client.name,client.shortName,client.telegramCode,client.contact,client.phone,client.email,client.address].some(value=>String(value||'').toLowerCase().includes(q)));
    if(state.desktop&&!state.confirmDeleteId){
      if(state.editClientId)return desktopHeading('Клиентская база')+clientForm();
      const selected=active.find(c=>c.id===state.directoryId);
      if(selected)return directoryCard(selected,false,uniqueGroupOrders(allOrders()));
      const doctors=active.flatMap(c=>availableClinicDoctors(c).map(d=>({c,d})));
      const showDoctors=state.directoryTab==='doctors';
      const rows=showDoctors?doctors.filter(({c,d})=>[c.name,d.name,d.specialty,d.phone,d.email].join(' ').toLowerCase().includes(q)).map(({c,d})=>
        `<tr data-directory-id="${safe(c.id)}"><td><strong>${safe(d.name)}</strong></td><td>${safe(c.name)}</td><td>${safe(d.specialty||'—')}</td><td>${safe(d.phone||d.email||'—')}</td><td>${dirArrow(c)}</td></tr>`):
        visible.map(c=>`<tr data-directory-id="${safe(c.id)}"><td><strong>${safe(c.name)}</strong><small>${safe(c.address||c.city||'')}</small></td><td><strong>${safe(c.contact||'—')}</strong><small>${safe(phoneDisplay(c.phone)||c.email||'')}</small></td><td>${codeCopy(c)}</td><td>${clientOrderCount(c)}</td><td><span class="tech-employee-status ${c.approved===false?'disabled':'active'}">${c.approved===false?'Ожидает':'Подтверждён'}</span></td><td>${dirArrow(c)}</td></tr>`);
      return desktopHeading('Клиентская база',exportButton+`<button class="btn primary" data-tech-client-action="new">${icon('plus',16)} Добавить клинику</button>`)+
        deskTabs([['clinics','Клиники',active.length],['doctors','Врачи',doctors.length]],showDoctors?'doctors':'clinics')+
        `<div class="tech-client-layout"><section class="tech-panel"><div class="tech-client-toolbar"><h2>Клиники и врачи</h2><label class="desk-search">${icon('search',16)}<input id="tech-client-search" type="search" placeholder="${showDoctors?'Врач или клиника':'Клиника, код или контакт'}" value="${safe(state.clientSearch)}" aria-label="Поиск по базе"></label></div>
        ${deskTable(showDoctors?['Врач','Клиника','Специализация','Контакт','']:['Клиника','Контакт','Код Telegram','Заказов','Доступ',''],rows,showDoctors?'':'tech-client-table')}</section></div>`;
    }
    return `<div class="tech-heading"><div><span class="tech-eyebrow">СПРАВОЧНИК</span><h1>Заказчики</h1></div><button class="btn primary" data-tech-client-action="new">+ Добавить заказчика</button></div><div class="tech-client-layout"><section class="tech-panel"><div class="tech-client-toolbar"><div><h2>Клиники <span>${active.length}</span></h2><p>Все сохранённые заказы клиник</p></div><input id="tech-client-search" type="search" title="Поиск по заказчику, ID или контакту" placeholder="Клиника, ID или контакт" value="${safe(state.clientSearch)}" aria-label="Поиск заказчиков"></div><div class="tech-table-wrap"><table class="tech-table tech-client-table"><thead><tr><th>Клиника</th><th>Код Telegram</th><th>Контакт</th><th>Заказов</th><th>Доступ</th><th>Действия</th></tr></thead><tbody>${visible.map(client=>{const count=clientOrderCount(client);return `<tr><td><strong>${safe(client.name)}</strong><small>${safe(client.address||'Адрес не указан')}</small><small>Время работы: ${safe(String(client.workHours||'').trim()||'Не внесено')}</small></td><td><button class="tech-telegram-code" data-tech-client-action="copy-telegram-code" data-telegram-code="${safe(client.telegramCode||'')}" title="Скопировать Telegram ID"><strong>${safe(client.telegramCode||'—')}</strong><small>Скопировать</small></button></td><td>${safe(client.contact||'Не указано')}<small>${safe(phoneDisplay(client.phone)||client.email||'Контакт не указан')}</small></td><td>${count}</td><td><span class="tech-employee-status ${client.approved===false?'disabled':'active'}">${client.approved===false?'Ожидает апрув':'Подтверждён'}</span></td><td>${clientActions(client)}</td></tr>`}).join('')||'<tr><td colspan="6" class="tech-empty">Заказчиков не найдено</td></tr>'}</tbody></table></div></section>${clientForm()}</div>${state.confirmDeleteId?`<div class="tech-dialog-backdrop"><section class="tech-dialog" role="dialog" aria-modal="true" aria-labelledby="tech-delete-title"><h2 id="tech-delete-title">Удалить заказчика из списка?</h2><p>${safe(clients.find(client=>client.id===state.confirmDeleteId)?.name||'Заказчик')} исчезнет из справочника. История заказов и финансовые результаты сохранятся.</p><div><button class="btn outline" data-tech-client-action="cancel-delete">Отмена</button><button class="btn danger" data-tech-client-action="confirm-delete" data-client-id="${safe(state.confirmDeleteId)}">Удалить</button></div></section></div>`:''}`;
  }
  function requestValue(value){
    if(Array.isArray(value))return value.join(', ')||'—';
    if(value===null||value===undefined||value==='')return '—';
    return String(value);
  }
  function requestFieldLabel(field){
    return ({patient:'Пациент',birth:'Дата рождения',work:'Раздел работы',material:'Услуга',teeth:'Зубы',quantity:'Количество',toothMode:'Режим',date:'Срок',shade:'Цвет',comment:'Комментарий',sum:'Стоимость',bridgeRanges:'Диапазоны моста'})[field]||field;
  }
  function currentRequestValue(order,field){
    if(field==='bridgeRanges')return (order?.bridgeRanges||[]).map(range=>range.join('–')).join(', ');
    return requestValue(order?.[field]);
  }
  function confirmClientRequestDeletion(request){
    const dialog=document.createElement('dialog');
    dialog.className='tech-dialog tech-request-delete-dialog';
    dialog.setAttribute('aria-labelledby','tech-request-delete-title');
    dialog.innerHTML=`<h2 id="tech-request-delete-title">Удалить запрос?</h2><p>Запрос по заказу <strong>${safe(request.orderId)}</strong> будет удалён без возможности восстановления. Удаление запроса не влияет на заказ.</p><div><button type="button" class="btn outline" value="cancel" autofocus>Отмена</button><button type="button" class="btn danger" value="delete">Удалить запрос</button></div>`;
    dialog.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>dialog.close(button.value)));
    return new Promise(resolve=>{
      dialog.addEventListener('close',()=>{
        dialog.remove();
        resolve(dialog.returnValue==='delete');
      },{once:true});
      document.body.append(dialog);
      dialog.showModal();
    });
  }
  function clientRequestsPage(){
    const rank={pending:0,archived:1,rejected:1,approved:1};
    const requests=[...clientRequests()].sort((a,b)=>(rank[a.status]??2)-(rank[b.status]??2)||(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
    const selected=state.requestSearchFilters,query=state.requestSearch.trim().toLocaleLowerCase('ru');
    const requestOrders=[...new Map(requests.map(request=>{const order=orderById(request.orderId);return [order?.id,order]}).filter(([id])=>id)).values()];
    const pending=requests.filter(request=>request.status==='pending').length;
    const typeLabel={edit:'Изменение заказа',deadline:'Перенос срока',cancel:'Отмена заказа'};
    const statusLabel={pending:'Ожидает решения',approved:'Одобрено',rejected:'Отклонено'};
    const requestFilters=[['all','Все'],['cancel','Отмены'],['edit','Редактирование'],['deadline','Перенос срока'],['archive','Архив']];
    const isArchived=request=>request.status==='archived'||['approved','rejected'].includes(request.status);
    const visibleRequests=requests.filter(request=>{
      const archived=isArchived(request);
      if(state.requestFilter==='archive'){if(!archived)return false}
      else {if(archived)return false;if(state.requestFilter!=='all'&&request.type!==state.requestFilter)return false}
      const order=orderById(request.orderId);
      if(selected.orderClinicFilter&&order?.clinic!==selected.orderClinicFilter)return false;
      if(selected.orderMonthFilter&&(!order||orderMonthKey(order)!==selected.orderMonthFilter))return false;
      if(order&&!orderDoctorMatches(order,selected.orderDoctorFilter))return false;
      if(!order&&selected.orderDoctorFilter)return false;
      if(order&&(!matchesParticipantAndWork(order,selected.orderEmployeeFilter,selected.orderWorkFilter)))return false;
      if(!order&&selected.orderEmployeeFilter)return false;
      const haystack=[request.orderId,request.requestedBy,request.summary,request.reason,order?.patient,order?.clinic,order?.assignee,order?.participantLabel,order?orderWorkLabel(order):'',...(order?.workTypes||[]),order?.date].map(value=>String(value||'').toLocaleLowerCase('ru'));
      return !query||haystack.some(value=>value.includes(query));
    });
    const picked=visibleRequests.find(r=>r.id===state.reviewRequest)||visibleRequests[0];
    const cards=(!state.desktop?visibleRequests:picked?[picked]:[]).map(request=>{
      const order=orderById(request.orderId),clinic=clients.find(item=>item.id===request.clinicId),changes=Object.entries(request.changes||{});
      const details=request.type==='cancel'
        ?`<div class="tech-request-reason"><span>Причина отмены</span><strong>${safe(request.reason||request.summary||'Не указана')}</strong></div>`
        :request.reason&&!changes.length
          ?`<div class="tech-request-reason"><span>Просьба клиента</span><strong>${safe(request.reason)}</strong></div>`
        :`<div class="tech-request-changes">${changes.map(([field,value])=>`<div><span>${safe(requestFieldLabel(field))}</span><del>${safe(Object.prototype.hasOwnProperty.call(request.before||{},field)?requestValue(request.before[field]):currentRequestValue(order,field))}</del><b>→</b><ins>${safe(requestValue(value))}</ins></div>`).join('')||'<p class="tech-empty">Изменения не распознаны</p>'}</div>`;
      const archived=isArchived(request);
      const review=request.status==='pending'
        ?order?`<button class="btn outline" data-tech-client-request="reject" data-request-id="${safe(request.id)}">Отклонить</button><button class="btn primary" data-tech-client-request="approve" data-request-id="${safe(request.id)}">Одобрить</button>`:'<span class="tech-request-reviewed">Заказ недоступен</span>'
        :`<span class="tech-request-reviewed">Решение: ${request.decision==='rejected'||request.status==='rejected'?'Отклонено':'Одобрено'} · Create Dental Team · ${shortDate(request.reviewedAt)}</span>`;
      const actions=`<div class="tech-request-actions"><button class="btn outline tech-request-delete" type="button" data-tech-client-request="delete" data-request-id="${safe(request.id)}">Удалить запрос</button>${review}</div>`;
      const sender=request.confirmedBy&&request.confirmedBy!==request.requestedBy?`<span>Отправил запрос: <strong>${safe('Create Dental Team')}</strong></span>`:'';
      return `<article class="tech-request-card ${safe(archived?'archived':request.status)}"><header><div><span class="tech-request-type">${safe(typeLabel[request.type]||'Правка')}</span><h2>${safe(order?.patient||request.orderId)}</h2><p>${safe(clinic?.name||order?.clinic||'Клиника')} · заказ ${safe(request.orderId)}</p></div><span class="tech-request-status ${safe(archived?'archived':request.status)}">${archived?'Архив':safe(statusLabel[request.status]||request.status)}</span></header><div class="tech-request-meta"><span>Запросил: <strong>${safe(request.requestedBy||'Клиент')}</strong></span>${sender}<span>${shortDate(request.createdAt)}</span></div>${details}${actions}</article>`;
    }).join('');
    const filterMarkup=`<section class="tech-panel tech-request-filter-panel"><div class="tech-order-tools"><div class="tech-segment tech-request-filter-tabs">${requestFilters.map(([key,label])=>`<button class="${state.requestFilter===key?'active':''}" data-tech-request-filter="${key}">${label}</button>`).join('')}</div><div class="tech-order-searchbar"><input id="tech-request-search" aria-label="Поиск правок от клиентов" title="Поиск по заказу, клинике или технику" placeholder="Заказ, клиника или техник" value="${safe(state.requestSearch)}">${orderFilterPanel(requestOrders)}</div></div></section>`;
    if(state.desktop){
      const queue=visibleRequests.map(r=>{
        const order=orderById(r.orderId);
        return `<button class="desk-line" data-review-request="${safe(r.id)}" aria-pressed="${r===picked}">${navIcon('file',16)}<span><b>${safe(order?.patient||r.orderId)}</b><small>${safe(displayOrderId(r.orderId))} · ${safe(order?.clinic||'')}</small></span><em>${safe(typeLabel[r.type]||'Правка')}</em></button>`;
      }).join('');
      return desktopHeading('Клиентские правки')+filterMarkup+`<div class="desk-pair"><section class="tech-panel"><h2>Запросы клиник</h2>${queue||'<p>Нет запросов</p>'}</section><div>${cards}</div></div>`;
    }
    return `<div class="tech-heading"><div><span class="tech-eyebrow">СОГЛАСОВАНИЕ</span><h1>Правки от клиентов</h1></div><div class="tech-task-count"><strong>${pending}</strong><span>на рассмотрении</span></div></div>${filterMarkup}<div class="tech-request-list">${cards||'<section class="tech-panel tech-empty">Запросов в этом разделе пока нет</section>'}</div>`;
  }
  function employeeForm(){
    if(!state.editEmployeeId)return '';
    const employee=state.editEmployeeId==='new'?{name:'',specialty:'',phone:'',email:''}:team.find(item=>item.id===state.editEmployeeId);
    if(!employee)return '';
    const field=(label,name,type='text',required=false)=>`<label>${label}<input name="${name}" type="${type}" value="${safe(employee[name]||'')}" ${required?'required':''}></label>`;
    const specialtyOptions=[['Препрод техник','Препрод техник'],['CAD/CAM оператор','CAD оператор'],['Каркасист','CAM оператор'],['Техник первой категории','Техник I категории'],['Красильщик','Эстетист']],rawSpecialty=String(employee.specialty||''),specialty=normalizeEmployeeSpecialty(rawSpecialty);
    const specialtyField=`<label>Специализация<select name="specialty" required>${specialtyOptions.map(([value,label])=>`<option value="${value}" ${specialty===value?'selected':''}>${label}</option>`).join('')}</select></label>`;
    return `<section class="tech-panel tech-client-editor"><div class="tech-panel-heading"><div><h2>${state.editEmployeeId==='new'?'Новый техник':'Редактировать техника'}</h2><p>Данные сотрудника лаборатории</p></div><button class="tech-client-close" data-tech-employee-action="cancel" aria-label="Закрыть">×</button></div><form id="tech-employee-form" class="tech-client-form">${field('Имя и фамилия','name','text',true)}${specialtyField}<label>Ранг<select name="rank" required>${[1,2,3,4,5].map(rank=>`<option value="${rank}" ${employeeRank(employee)===rank?'selected':''}>Ранг ${rank}</option>`).join('')}</select></label>${field('Телефон','phone','tel')}${field('Электронная почта','email','email',true)}<label>Лимит одновременных заказов<input name="wipLimit" type="number" min="1" max="100" step="1" value="${safe(employee.wipLimit||'')}" placeholder="Не задан"></label><label>${state.editEmployeeId==='new'?'Пароль для входа':'Новый пароль (если нужно сменить)'}<input name="password" type="password" minlength="8" ${state.editEmployeeId==='new'?'required':''}></label><div class="tech-client-form-actions"><button type="button" class="btn outline" data-tech-employee-action="cancel">Отмена</button><button type="submit" class="btn primary">Сохранить</button></div></form></section>`;
  }
  function teamPage(){
    const open=allOrders().filter(order=>!['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(order.stage));
    const query=state.employeeSearch.trim().toLowerCase();
    const visible=team.filter(employee=>!employee.deleted&&(state.employeeFilter==='all'||employee.status===state.employeeFilter)&&[employee.name,employee.specialty,employee.phone,employee.email].some(value=>String(value||'').toLowerCase().includes(query)));
    const statusText={active:'Активен',disabled:'Отключен',fired:'Уволен'};
    if(state.desktop&&!state.confirmEmployeeDeleteId&&!state.confirmFireId){
      if(state.editEmployeeId)return desktopHeading('Сотрудники лаборатории')+employeeForm();
      const selected=team.find(e=>!e.deleted&&e.id===state.directoryId);
      if(selected)return directoryCard(selected,true,open);
      const amounts=new Map(payRows().map(r=>[r.id,r.auto+r.bonus]));
      const labels=[['all','Все'],['active','Активные'],['disabled','Отключённые'],['fired','Уволенные']];
      return desktopHeading('Сотрудники лаборатории',`<button class="btn primary" data-tech-employee-action="new">${icon('plus',16)} Добавить сотрудника</button>`)+
        `<div class="chief-summary">${[['В команде',team.filter(e=>!e.deleted).length],['Активные техники',activeTeam().length],['В работе',open.length],['Без исполнителя',open.filter(o=>!o.participants.length).length]].map(([name,n])=>`<div>${name}<strong>${n}</strong></div>`).join('')}</div>
        <div class="tech-client-layout"><section class="tech-panel"><div class="tech-client-toolbar"><h2>Команда</h2><div class="desk-actions">
        <select data-staff-filter aria-label="Статус сотрудника">${labels.map(([v,l])=>`<option value="${v}" ${state.employeeFilter===v?'selected':''}>${l}</option>`).join('')}</select>
        <label class="desk-search">${icon('search',16)}<input id="tech-employee-search" type="search" placeholder="Поиск сотрудника" value="${safe(state.employeeSearch)}" aria-label="Поиск сотрудника"></label></div></div>
        ${deskTable(['Сотрудник','Специализация','Статус','Работ','Начислено',''],visible.map(e=>`<tr data-directory-id="${safe(e.id)}"><td><div class="desk-name">${personIcon(e.name)}<strong>${safe(e.name)}</strong></div></td>
        <td>${safe(employeeSpecialtyDisplayLabel(e.specialty))}</td><td><span class="tech-employee-status ${safe(e.status)}">${statusText[e.status]||'—'}</span></td>
        <td>${open.filter(o=>belongsTo(o,e,true)).length}</td><td data-team-pay="${safe(e.id)}">${payrollReport?payAmount(amounts.get(e.id)||0):'—'}</td><td>${dirArrow(e)}</td></tr>`),'tech-employee-table')}</section></div>`;
    }
    return `<div class="tech-heading"><div><span class="tech-eyebrow">КОМАНДА</span><h1>Сотрудники лаборатории</h1></div><button class="btn primary" data-tech-employee-action="new">+ Добавить техника</button></div>
      <div class="chief-summary">
        <div>В команде<strong>${team.filter(employee=>!employee.deleted).length}</strong></div>
        <div>Активные техники<strong>${activeTeam().length}</strong></div>
        <div>В работе<strong>${open.length}</strong></div>
        <div>Без исполнителя<strong>${open.filter(order=>!order.participants.length).length}</strong></div>
      </div><div class="tech-client-layout"><section class="tech-panel"><div class="tech-client-toolbar"><div><h2>Техники <span>${team.filter(employee=>!employee.deleted).length}</span></h2><p>Активных: ${activeTeam().length} · данные сохраняются на сервере</p></div><input id="tech-employee-search" type="search" title="Поиск по имени, специализации или контакту" placeholder="Имя или специальность" value="${safe(state.employeeSearch)}" aria-label="Поиск техников"></div><div class="tech-segment tech-employee-filters">${[['all','Все'],['active','Активные'],['disabled','Отключённые'],['fired','Уволенные']].map(([value,label])=>`<button data-tech-employee-filter="${value}" class="${state.employeeFilter===value?'active':''}">${label}</button>`).join('')}</div><div class="tech-table-wrap"><table class="tech-table tech-employee-table"><thead><tr><th>Техник</th><th>Специализация</th><th>Контакты</th><th>В работе</th><th>Статус</th><th>Действия</th></tr></thead><tbody>${visible.map(employee=>`<tr><td><strong>${safe(employee.name)}</strong></td><td>${safe(employeeSpecialtyDisplayLabel(employee.specialty))}<small>Ранг ${employeeRank(employee)}</small></td><td>${safe(phoneDisplay(employee.phone))}<small>${safe(employee.email||'')}</small></td><td>${open.filter(order=>[order.assigneeKey,order.cadOperatorKey,order.preprodTechnicianKey,order.frameTechnicianKey,order.ceramicistKey].includes(employee.originalName)).length}</td><td><span class="tech-employee-status ${employee.status}">${statusText[employee.status]||'Неизвестно'}</span></td><td>${employeeActions(employee)}</td></tr>`).join('')||'<tr><td colspan="6" class="tech-empty">Техников не найдено</td></tr>'}</tbody></table></div></section>${employeeForm()}</div>${state.confirmFireId?`<div class="tech-dialog-backdrop"><section class="tech-dialog" role="dialog" aria-modal="true" aria-labelledby="tech-fire-title"><h2 id="tech-fire-title">Уволить техника?</h2><p>${safe(team.find(employee=>employee.id===state.confirmFireId)?.name||'Сотрудник')} исчезнет из списка активных исполнителей. Незавершённые заказы перейдут в очередь на распределение; история выручки сохранится.</p><div><button class="btn outline" data-tech-employee-action="cancel-fire">Отмена</button><button class="btn danger" data-tech-employee-action="confirm-fire" data-employee-id="${safe(state.confirmFireId)}">Уволить</button></div></section></div>`:''}${state.confirmEmployeeDeleteId?`<div class="tech-dialog-backdrop"><section class="tech-dialog" role="dialog" aria-modal="true" aria-labelledby="tech-employee-delete-title"><h2 id="tech-employee-delete-title">Удалить техника?</h2><p>${safe(team.find(employee=>employee.id===state.confirmEmployeeDeleteId)?.name||'Сотрудник')} будет удалён из списка и потеряет доступ в кабинет. История заказов и начислений сохранится.</p><div><button class="btn outline" data-tech-employee-action="cancel-delete">Отмена</button><button class="btn danger" data-tech-employee-action="confirm-delete" data-employee-id="${safe(state.confirmEmployeeDeleteId)}">Удалить</button></div></section></div>`:''}`;
  }
  function qualityPage(){
    const filters=[['all','Все ОТК'],['preprod','Препрод'],['cad','CAD'],['cam','CAM'],['esthetic','Эстетист'],['final','Финальная ОТК']];
    const orders=allOrders();
    const all=orders.filter(order=>order.stage==='Контроль качества').map(order=>{
      if(order.qualityRequest?.kind!=='cad'||!order.parentOrderId)return order;
      const siblings=orders.filter(item=>item.parentOrderId===order.parentOrderId);
      return {...order,qualityParentId:order.parentOrderId,qualityWorkTypes:[...new Set(siblings.flatMap(item=>item.workTypes||[]))]};
    }),selected=state.qualitySearchFilters,query=state.qualitySearch.trim().toLocaleLowerCase('ru');
    const list=all.filter(order=>{
      if(state.qualityFilter!=='all'&&(order.qualityRequest?.kind||'final')!==state.qualityFilter)return false;
      if(selected.orderClinicFilter&&order.clinic!==selected.orderClinicFilter)return false;
      if(selected.orderMonthFilter&&orderMonthKey(order)!==selected.orderMonthFilter)return false;
      if(!orderDoctorMatches(order,selected.orderDoctorFilter))return false;
      const employeeMatches=['intake','quality'].includes(state.page)
        ? (!selected.orderEmployeeFilter||qualitySubmitter(order)?.id===selected.orderEmployeeFilter)
        : matchesParticipantAndWork(order,selected.orderEmployeeFilter,selected.orderWorkFilter);
      if(!employeeMatches||selected.orderWorkFilter&&!(order.qualityWorkTypes||order.workTypes).includes(selected.orderWorkFilter))return false;
      return !query||[order.id,order.qualityParentId,order.patient,order.clinic,order.clinicShortName,order.assignee,order.participantLabel,...(order.qualityWorkTypes||order.workTypes),order.date].some(value=>String(value||'').toLocaleLowerCase('ru').includes(query));
    });
    const filterMarkup=`<section class="tech-panel tech-request-filter-panel"><div class="tech-order-tools"><div class="tech-segment tech-request-filter-tabs" aria-label="Вид ОТК">${filters.map(([value,label])=>`<button type="button" data-tech-quality-filter="${value}" class="${state.qualityFilter===value?'active':''}" aria-pressed="${state.qualityFilter===value}">${label}</button>`).join('')}</div><div class="tech-order-searchbar"><input id="tech-search" aria-label="Поиск работ на ОТК" title="Поиск по заказу, клинике или технику" placeholder="Заказ, клиника или техник" value="${safe(state.qualitySearch)}">${orderFilterPanel(all)}</div></div></section>`;
    if(state.desktop){
      const active=list.find(o=>o.id===state.reviewOrder)||list[0];
      const queue=list.map(o=>`<button class="desk-line" data-review-order="${safe(o.id)}" aria-pressed="${active===o}">${navIcon('orders',17)}<span><b>${safe(o.patient||'Без имени')}</b><small>${safe(displayOrderId(o))} · ${safe(o.clinic)}</small></span><em>${safe(filters.find(([id])=>id===(o.qualityRequest?.kind||'final'))?.[1]||'ОТК')}</em></button>`).join('');
      const checking=state.reviewing&&active&&active.id===state.reviewOrder;
      const detail=active?`<section class="tech-panel"><h2>${safe(active.patient||'Проверка работы')}</h2>
        <button class="desk-line" data-tech-order="${safe(active.qualityParentId||active.id)}"><span>Заказ</span>${safe(displayOrderId(active.qualityParentId||active.id))} ${icon('chevron',16)}</button>
        <p>${safe(active.qualityParentId?'CAD всего заказа':orderWorkLabel(active))}</p><p>Срок · ${safe(active.date)}</p><p>${safe(active.clinic)}</p>
        <p>Ответственный · ${safe(qualitySubmitter(active)?.name||active.qualityRequest?.requestedByName||active.qualityRequest?.requestedBy||'—')}</p>
        ${active.qualityRequest?.next?`<p>Далее · ${safe(active.qualityRequest.next)}</p>`:''}
        ${checking?'':`<div class="desk-actions"><button class="btn primary" data-review-start="${safe(active.id)}">Начать проверку</button></div>`}</section>`:'';
      if(checking){
        return desktopHeading('Проверка работы',`<button class="btn outline" data-review-back>К очереди</button>`)+
          `<div class="desk-pair"><section class="tech-panel"><h2>Работа</h2><p>${safe(orderWorkLabel(active))}</p><p>${safe(active.material||'')}</p>
          <p>${safe(active.doctor||'')}</p><p>${safe(active.comment||'')}</p><button class="btn outline" data-tech-order="${safe(active.qualityParentId||active.id)}">Подробнее</button>
          <div class="desk-actions"><button class="btn outline" data-tech-action="rework" data-id="${safe(active.id)}">На доработку</button>${qualityApproveButton(active)}</div></section>${detail}</div>`;
      }
      return desktopHeading('Отдел качества')+filterMarkup+`<div class="desk-pair"><section class="tech-panel"><h2>Работы на проверку · ${list.length}</h2>${queue||'<p>В этой категории нет работ на ОТК</p>'}</section>${detail}</div>`;
    }
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРИЕМ РАБОТ</span><h1>Прием работ</h1></div><div class="tech-task-count"><strong>${list.length}</strong><span>на проверке</span></div></div>${filterMarkup}<div class="tech-quality-list">${list.map(order=>{const request=order.qualityRequest,submitter=qualitySubmitter(order),kind=request?.kind==='cad'?'CAD оператора':request?.kind==='preprod'?'Препрод техника':request?.kind==='cam'?'CAM оператора':request?.kind==='esthetic'?'Эстетиста':request?.kind==='final'?'финальная ОТК':'производства';const checkedStage=request?`Проверяется: ${kind}`:'Финальный контроль качества';return `<article class="tech-panel tech-quality-item"><div><span class="tech-eyebrow" title="${safe(order.clinic)}">${safe(order.clinicShortName||order.clinic)} · ${order.date}</span><h2>${safe(displayOrderId(order.qualityParentId||order.id))} · ${order.qualityParentId?'CAD всего заказа':safe(orderWorkLabel(order))}</h2><p>${safe(order.patient)} · ${safe(checkedStage)} · подал на ОТК: ${safe(submitter?.name||request?.requestedByName||request?.requestedBy||'—')}${request?.next?` · далее: ${safe(request.next)}`:''}</p></div><div><button class="btn outline" data-tech-order="${safe(order.qualityParentId||order.id)}">Подробнее</button><button class="btn outline" data-tech-action="rework" data-id="${order.id}">На доработку</button>${qualityApproveButton(order)}</div></article>`}).join('')||'<div class="tech-panel tech-empty">В этой категории нет работ на ОТК</div>'}</div>`;
  }
  function sentMailSettingsMarkup(){
    const sent=state.integration?.sentMail||{};
    return `<details class="tech-panel sent-mail-settings"><summary><span class="sent-mail-summary-copy"><strong>Копии писем в «Отправленные»</strong><small>orders@createdental.io · Яндекс Почта</small></span><span class="tech-stage ${sent.configured?'ready':'work'}">${sent.configured?'Настроено':'Нужно подключение'}</span>${icon('chevron',18)}</summary><div class="sent-mail-settings-body"><p>Письма, отправленные с сайта, будут сохраняться в папке «Отправленные» этого ящика.</p>${sent.pending?`<p>Ожидают сохранения: ${Number(sent.pending)}. Копии появятся после подключения.</p>`:''}${sent.lastError?`<p role="status">${safe(sent.lastError)}</p>`:''}<form id="tech-sent-mail-form" class="tech-client-form" autocomplete="off"><label>Пароль приложения Яндекс Почты<input name="sentMailPassword" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="${sent.configured?'Введите новый пароль только для замены':'Пароль приложения для orders@createdental.io'}" ${state.sentMailSaving?'disabled':''}></label><p class="tech-profile-note">В Яндекс Почте разрешите доступ по IMAP и создайте пароль приложения «Почта». <a href="https://yandex.ru/support/yandex-360/business/mail/ru/mail-clients/others" target="_blank" rel="noopener">Инструкция Яндекса</a>. Пароль хранится на сервере и не отображается после сохранения.</p><div class="tech-client-form-actions"><button class="btn primary" type="submit" ${state.sentMailSaving?'disabled aria-busy="true"':''}>${state.sentMailSaving?'Проверяем подключение…':'Проверить и подключить'}</button></div></form></div></details>`;
  }
  function profilePage(){
    const profile=chiefProfile();
    const integration=state.integration||{};
    const status=(ready,label)=>`<span class="tech-integration-status ${ready?'ready':''}"><i></i>${label}: ${ready?'сохранено':'не заполнено'}</span>`;
    const placeholder=(ready,label)=>ready?`${label} сохранён · введите только для замены`:label;
    const requests=(integration.pairingRequests||[]).map(item=>`<div class="tech-bot-row"><span><strong>${safe(item.clinicName)}</strong><small>${safe(item.chatTitle)} · запросил ${safe(item.requestedBy)}</small></span><div><button class="btn primary" data-tech-bot-action="approve-binding" data-request-id="${safe(item.id)}">Подключить</button><button class="btn outline" data-tech-bot-action="reject-binding" data-request-id="${safe(item.id)}">Отклонить</button></div></div>`).join('')||'<p class="tech-empty">Новых запросов нет</p>';
    const bindings=(integration.bindings||[]).map(item=>`<div class="tech-bot-row"><span><strong>${safe(item.clinicName)}</strong><small>${safe(item.chatTitle||item.chatId)} · подтверждено ${item.approvedAt?new Date(item.approvedAt).toLocaleString('ru-RU'):'ранее'}</small></span><button class="btn outline" data-tech-bot-action="unbind" data-clinic-id="${safe(item.clinicId)}">Отключить</button></div>`).join('')||'<p class="tech-empty">Подключённых чатов пока нет</p>';
    const lastUpdate=integration.lastUpdateAt?new Date(integration.lastUpdateAt).toLocaleString('ru-RU'):'сообщений ещё не было';
    const security=!state.desktop?'':`<section class="tech-panel"><h2>Безопасность</h2><button class="desk-line" type="button" data-password-change><span>Пароль</span>Сменить пароль ${icon('chevron',16)}</button><button class="desk-line" type="button" data-auth-logout><span>Завершить сеанс</span>Выйти ${icon('chevron',16)}</button></section>`;
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОФИЛЬ</span><h1>${!state.desktop?'Главный техник':'Профиль'}</h1></div></div><div class="tech-profile-stack"><section class="tech-panel tech-profile-editor">${!state.desktop?'':'<h2>Личные данные</h2>'}<div class="tech-profile-avatar">${avatarMarkup(profile,'large')}<label class="btn outline">Загрузить аватар<input id="tech-profile-avatar" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>${profile.avatar?'<button class="tech-link" data-tech-profile-avatar="remove">Убрать аватар</button>':''}</div><form id="tech-profile-form" class="tech-client-form">${profileField('Имя в кабинете','displayName',profile.displayName||'Главный техник','text',true)}${profileField('Электронная почта','email',profile.email||'','email')}<div class="tech-client-form-actions">${!state.desktop?'<button type="button" class="btn outline" data-password-change>Сменить пароль</button>':''}<button type="submit" class="btn primary">Сохранить профиль</button></div></form></section>${security}<section class="tech-panel tech-integration-panel"><div class="tech-panel-heading"><div><h2>Telegram и Yandex</h2><p>Голосовые сообщения и управление заказами после подтверждения</p></div><div><strong class="tech-integration-overall ${integration.enabled?'ready':''}">${state.integrationLoading?'Проверка…':integration.enabled?'Подключено':'Требуется настройка'}</strong><button class="tech-link" data-tech-bot-action="refresh">Обновить</button></div></div><div class="tech-integration-statuses">${status(integration.telegramBot,'Telegram')}${status(integration.employeeTelegramBot,'Telegram сотрудников')}${status(integration.speechKit,'SpeechKit')}${status(integration.yandexGpt,'YandexGPT')}${status(integration.folderId,'Каталог')}${status(integration.yandexDisk,'Яндекс Диск')}</div><div class="tech-bot-health"><div><span>Последнее сообщение</span><strong>${safe(lastUpdate)}</strong></div><div><span>Ожидают подтверждения</span><strong>${Number(integration.pendingActions)||0}</strong></div><div><span>Очередь событий</span><strong>${Number(integration.queuedUpdates)||0}</strong></div><div><span>Последняя ошибка</span><strong>${safe(integration.lastError||'Нет')}</strong></div></div><div class="tech-bot-bindings"><h3>Запросы на подключение</h3>${requests}<details class="tech-connected-chats"><summary>Подключённые чаты</summary>${bindings}</details></div><details class="tech-api-keys"><summary>API-ключи</summary><form id="tech-integration-form" class="tech-client-form tech-integration-form" autocomplete="off"><label>Токен Telegram-бота<input name="telegramBotToken" type="password" placeholder="${safe(placeholder(integration.telegramBot,'Токен Telegram'))}" autocomplete="new-password"></label><label>Токен Telegram-бота сотрудников<input name="employeeTelegramBotToken" type="password" placeholder="${safe(placeholder(integration.employeeTelegramBot,'Токен нового бота сотрудников'))}" autocomplete="new-password"></label><label>API-ключ SpeechKit<input name="speechKitKey" type="password" placeholder="${safe(placeholder(integration.speechKit,'Ключ SpeechKit'))}" autocomplete="new-password"></label><label>API-ключ YandexGPT<input name="yandexGptKey" type="password" placeholder="${safe(placeholder(integration.yandexGpt,'Ключ YandexGPT'))}" autocomplete="new-password"></label><label>ID каталога Yandex Cloud<input name="folderId" type="password" placeholder="${safe(placeholder(integration.folderId,'ID каталога'))}" autocomplete="new-password"></label><label>OAuth-токен Яндекс Диска<input name="yandexDiskToken" type="password" placeholder="${safe(placeholder(integration.yandexDisk,'OAuth-токен Диска'))}" autocomplete="new-password"></label><p class="tech-integration-note">Сохранённые значения скрыты. Пустые поля не изменяют настройки. Токен сотрудников хранится отдельно и не заменяет токен бота клиник.</p><div class="tech-client-form-actions"><button type="submit" class="btn primary">Сохранить и подключить</button></div></form></details></section>${sentMailSettingsMarkup()}${finance.telegramMarkup()}</div>`;
  }
  function catalogSearch(){
    return `<div class="chief-catalog-search"><input type="search" data-chief-service-search placeholder="Поиск услуги" aria-label="Поиск услуги"><span role="status"></span></div>`;
  }
  function serviceToolbar(catalog,actions=''){
    return `<div class="desk-actions service-tools"><label class="desk-search">${icon('search',16)}<input type="search" placeholder="Поиск услуги" aria-label="Поиск услуги" data-service-query></label>
      <select data-service-group aria-label="Раздел"><option value="">Все категории</option>${catalog.map((c,i)=>`<option value="${i}">${safe(c.name)}</option>`).join('')}</select>${actions}</div><p hidden data-service-empty>Услуги не найдены</p>`;
  }
  function pricingPage(){
    if(!state.pricingDraft)state.pricingDraft=structuredClone(workCatalog);
    if(!state.deliverySettingsDraft)state.deliverySettingsDraft=structuredClone(deliverySettings()||{freeThreshold:4000,fee:500});
    if(!state.promoCodesDraft)state.promoCodesDraft=preparePromoDraft(promoCodes()||[],clients);
    const delivery=state.deliverySettingsDraft;
    const dayLabel=days=>{if(days===null||days===undefined)return 'Без фиксированного срока';const last=days%10,teens=days%100>=11&&days%100<=14;return `${days} ${!teens&&last===1?'рабочий день':!teens&&last>=2&&last<=4?'рабочих дня':'рабочих дней'}`};
    if(state.desktop&&!state.priceEditor){
      return desktopHeading('Прайс и сроки',`<button class="btn outline" data-tech-pricing-action="download-pdf">${icon('download',16)} Скачать прайс</button><button class="btn primary" data-add-service>${icon('plus',16)} Добавить услугу</button>`)+
        serviceToolbar(state.pricingDraft,`<button class="btn outline" data-price-view>Изменить цены</button>`)+
        `<section class="tech-panel">${deskTable(['Услуга','Раздел','Срок','Цена',''],state.pricingDraft.flatMap((c,i)=>c.options.map((o,j)=>`<tr data-service-row="${i}"><td><strong>${safe(o.name)}</strong></td><td>${safe(c.name)}</td><td>${dayLabel(o.productionDays)}</td><td>${o.price==null?'—':rubles(o.price)}</td><td><button aria-label="Изменить услугу" data-tech-pricing-action="edit" data-category="${i}" data-option="${j}">${chiefEditIcon}</button></td></tr>`)))}</section>`;
    }
    const dayOptions=days=>`<option value="" ${days===null||days===undefined?'selected':''}>Без фиксированного срока</option>${Array.from({length:366},(_,day)=>`<option value="${day}" ${day===days?'selected':''}>${dayLabel(day)}</option>`).join('')}`;
    const categoryMarkup=state.pricingDraft.map((category,categoryIndex)=>{
      const isNewCategory=!String(category.name||'').trim(),categoryEditing=state.pricingEditingCategories[categoryIndex]===true||isNewCategory;
      const title=categoryEditing?`<input class="tech-pricing-category-name" type="text" placeholder="Название раздела" aria-label="Название раздела" data-pricing-category-name data-category="${categoryIndex}" value="${safe(category.name||'')}">`:`<h2 class="tech-pricing-category-title">${safe(category.name)}</h2>`;
      const rows=category.options.map((option,optionIndex)=>{
        const days=option.productionDays,rowKey=categoryIndex+':'+optionIndex,rowEditing=state.pricingEditingRows[rowKey]===true;
        const handle=`<button type="button" class="tech-pricing-drag" data-pricing-drag draggable="false" ${category.options.length<2||state.pricingSaving?'disabled':''} aria-label="Переместить услугу ${safe(option.name||'Без названия')}" title="Перетащите услугу; клавиши ↑ и ↓ меняют порядок"><svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.3"/><circle cx="11" cy="5" r="1.3"/><circle cx="5" cy="10" r="1.3"/><circle cx="11" cy="10" r="1.3"/><circle cx="5" cy="15" r="1.3"/><circle cx="11" cy="15" r="1.3"/></svg></button>`;
        const nameControl=rowEditing?`<label class="tech-pricing-control"><span>Услуга</span><input class="tech-pricing-service-name" type="text" aria-label="Название услуги" placeholder="Название услуги" maxlength="200" data-pricing-field="name" data-category="${categoryIndex}" data-option="${optionIndex}" value="${safe(option.name||'')}"></label>`:`<div class="tech-pricing-control"><span>Услуга</span><div class="tech-pricing-value tech-pricing-service-value">${safe(option.name||'Без названия')}</div></div>`;
        const batch=productionBatchRule(category.name,option.name);
        const deadlineNote=batch?`<small class="tech-pricing-deadline-note">До ${batch.limit} ед. включительно — ${dayLabel(days)}. От ${batch.limit+1} ед. — ${dayLabel(batch.largeDays)}.</small>`:'';
        const deadlineControl=`<label class="tech-pricing-control tech-pricing-deadline-editor"><span>Срок, рабочих дней</span><select aria-label="Срок производства" title="${safe(dayLabel(days))}" ${rowEditing?'':'disabled'} data-pricing-field="days" data-category="${categoryIndex}" data-option="${optionIndex}">${dayOptions(days)}</select></label>`;
        const controls=(rowEditing?`<label class="tech-pricing-control"><span>Цена</span><div class="tech-pricing-input"><input type="number" aria-label="Цена услуги" min="0" step="50" data-pricing-field="price" data-category="${categoryIndex}" data-option="${optionIndex}" value="${Number(option.price)||0}"><i>₽</i></div></label>`:`<div class="tech-pricing-control"><span>Цена</span><div class="tech-pricing-value tech-pricing-price-value">${rubles(Number(option.price)||0)}</div></div>`)+deadlineControl;
        return `<div class="tech-pricing-row tech-catalog-row ${rowEditing?'is-editing':''} ${!String(option.name||'').trim()?'is-new':''}" data-pricing-row data-category="${categoryIndex}" data-option="${optionIndex}"><div class="tech-pricing-service-cell tech-pricing-name">${handle}${nameControl}</div>${controls}<button type="button" class="tech-pricing-edit" data-tech-pricing-action="edit" data-category="${categoryIndex}" data-option="${optionIndex}" aria-label="${rowEditing?'Завершить редактирование услуги':'Редактировать услугу'}" title="${rowEditing?'Готово':'Редактировать'}">${rowEditing?icon('check',15):chiefEditIcon}</button><button type="button" class="tech-pricing-remove" data-tech-pricing-action="remove" data-category="${categoryIndex}" data-option="${optionIndex}" aria-label="Удалить услугу ${safe(option.name||'')||'без названия'}" title="Удалить услугу">×</button>${deadlineNote}</div>`;
      }).join('');
      const categoryHandle=`<button type="button" class="tech-pricing-category-drag" data-pricing-category-drag aria-label="Переместить раздел ${safe(category.name||'Без названия')}" title="Перетащите раздел; клавиши ↑ и ↓ меняют порядок"><svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.3"/><circle cx="11" cy="5" r="1.3"/><circle cx="5" cy="10" r="1.3"/><circle cx="11" cy="10" r="1.3"/><circle cx="5" cy="15" r="1.3"/><circle cx="11" cy="15" r="1.3"/></svg></button>`;
      return `<section class="tech-pricing-category ${isNewCategory?'is-new':''}" data-pricing-category-row data-category="${categoryIndex}"><header class="tech-pricing-category-head ${categoryEditing?'is-editing':''}"><div class="tech-pricing-category-title-cell">${categoryHandle}<div><span class="tech-pricing-kicker">РАЗДЕЛ ПРАЙСА</span>${title}</div></div><div class="tech-pricing-category-actions"><span class="tech-pricing-count">${category.options.length} ${category.options.length===1?'услуга':'услуг'}</span><button type="button" class="tech-link tech-pricing-add" data-tech-pricing-action="add" data-category="${categoryIndex}">+ Добавить услугу</button><button type="button" class="tech-pricing-edit" data-tech-pricing-action="edit-category" data-category="${categoryIndex}" aria-label="${categoryEditing?'Завершить редактирование раздела':'Редактировать раздел'}" title="${categoryEditing?'Готово':'Редактировать'}">${categoryEditing?icon('check',15):chiefEditIcon}</button><button type="button" class="tech-pricing-remove" data-tech-pricing-action="remove-category" data-category="${categoryIndex}" aria-label="Удалить раздел ${safe(category.name||'')||'прайса'}" title="Удалить раздел">×</button></div></header>${category.options.length?`<div class="tech-pricing-labels"><span>Услуга</span><span>Цена</span><span>Срок производства</span><span aria-hidden="true"></span></div><div class="tech-pricing-rows">${rows}</div>`:'<p class="tech-empty">В этом разделе пока нет услуг</p>'}</section>`;
    }).join('');
    const threshold=Number.isFinite(Number(delivery.freeThreshold))?Number(delivery.freeThreshold):4000,fee=Number.isFinite(Number(delivery.fee))?Number(delivery.fee):500;
    const promoServices=state.pricingDraft.flatMap(category=>category.options.map(option=>({category:category.name,name:typeof option==='string'?option:option.name})));
    const promoMarkup=state.promoCodesDraft.map((promo,index)=>promoAccordionMarkup(promo,index,`<div class="tech-promo-head"><div class="tech-delivery-settings-grid"><label>Промокод<input type="text" maxlength="40" data-promo-field="code" data-promo-index="${index}" value="${safe(promo.code||'')}"></label><label>Название акции<input type="text" maxlength="120" data-promo-field="name" data-promo-index="${index}" value="${safe(promo.name||'')}"></label><label>Лимит заказов со скидкой<input type="number" min="1" step="1" placeholder="Без лимита" data-promo-field="orderLimit" data-promo-index="${index}" value="${safe(promo.orderLimit??'')}"></label></div><label class="tech-promo-active"><input type="checkbox" data-promo-field="active" data-promo-index="${index}" ${promo.active!==false?'checked':''}> Активен</label><button class="tech-pricing-remove" type="button" data-tech-pricing-action="remove-promo" data-promo-index="${index}" aria-label="Удалить промокод">×</button></div>${promoClinicPickerMarkup(promo,index,clients,state.promoCodesDraft)}<h3>Специальные цены по услугам</h3><p class="tech-promo-hint">${promoPricingEnabled?"Оставьте поле пустым, чтобы использовать обычную цену.":"Специальные цены временно отключены. Для всех клиник действует общий прайс."}</p><div class="tech-promo-price-grid">${promoServices.map(service=>{const key=service.category+'|||'+service.name,value=promo.prices?.[key];return `<label><span>${safe(service.category)} · ${safe(service.name)}</span><input type="number" min="0" step="50" placeholder="Обычная цена" data-promo-price ${promoPricingEnabled?"":"disabled"} data-promo-index="${index}" data-promo-key="${safe(key)}" value="${value===undefined?'':Number(value)}"><i>₽</i></label>`}).join('')}</div>`,state.promoOpenIndex===index)).join('');
    const promoSection='<section class="tech-panel tech-promo-settings"><div class="tech-panel-heading"><div><span class="tech-pricing-kicker">ПРОДАЖИ</span><h2>Промокоды</h2><p>Выберите клиники и задайте для них специальные цены по услугам.</p></div><div><button class="btn outline" data-tech-pricing-action="add-promo">+ Добавить промокод</button><button class="btn primary" data-tech-pricing-action="save-promos" '+(state.promoCodesSaving?'disabled':'')+'>'+(state.promoCodesSaving?'Сохранение…':'Сохранить промокоды')+'</button></div></div>'+(promoMarkup||'<p class="tech-empty">Промокодов пока нет. Добавьте первый код.</p>')+'</section>';
    const urgentClinic=state.urgencyClinic||'all',urgentSettings=delivery.urgency||{defaultPercent:30,clinics:{}},urgentPercent=urgentClinic==='all'?urgentSettings.defaultPercent:urgentSettings.clinics?.[urgentClinic]??urgentSettings.defaultPercent;
    const urgencySection=`<section class="tech-panel tech-urgency-settings"><div class="tech-panel-heading"><div><h2>Срочность</h2><p>Наценка применяется к новым срочным заказам. Желаемую дату подтверждает главный техник.</p></div><button type="button" class="btn primary" data-tech-pricing-action="save-delivery" ${state.deliverySettingsSaving?'disabled':''}>${state.deliverySettingsSaving?'Сохранение…':'Сохранить срочность'}</button></div><div class="tech-delivery-settings-grid"><label>Клиника<select data-urgency-clinic><option value="all" ${urgentClinic==='all'?'selected':''}>Общий процент для всех клиник</option>${clients.filter(client=>!client.deleted).map(client=>`<option value="${safe(client.id)}" ${urgentClinic===client.id?'selected':''}>${safe(client.name)}</option>`).join('')}</select></label><label>Наценка за срочность, %<input type="number" min="0" max="1000" step="0.1" data-urgency-percent value="${safe(urgentPercent??30)}"><small>${urgentClinic==='all'?'Применяется к клиникам без индивидуальной ставки.':'Для выбранной клиники. Остальные используют свои настройки.'}</small></label></div></section>`;

    return `<div class="tech-heading tech-pricing-heading"><div><span class="tech-eyebrow">КАТАЛОГ</span><h1>Прайс и сроки</h1></div><div class="tech-pricing-heading-actions">${!state.desktop?'':'<button class="btn outline" data-price-view>К прайсу</button>'}<button class="btn outline" data-tech-pricing-action="download-pdf">Скачать PDF</button><button class="btn outline" data-tech-pricing-action="add-category">+ Добавить раздел прайса</button><button class="btn primary" data-tech-pricing-action="save" ${state.pricingSaving?'disabled':''}>${state.pricingSaving?'Сохранение…':'Сохранить изменения'}</button></div></div>${state.pricingOrderChanged?'<p class="tech-pricing-order-hint" role="status">Порядок изменён. Нажмите «Сохранить изменения», чтобы обновить прайс у клиник.</p>':''}<div class="tech-pricing-list">${categoryMarkup}</div><section class="tech-panel tech-delivery-settings"><div class="tech-panel-heading"><div><span class="tech-pricing-kicker">УСЛОВИЯ ЗАКАЗОВ</span><h2>Доставка</h2><p>Эти условия применяются к новым заказам клиник и отображаются в корзине до отправки заказа.</p></div><button class="btn primary" data-tech-pricing-action="save-delivery" ${state.deliverySettingsSaving?'disabled':''}>${state.deliverySettingsSaving?'Сохранение…':'Сохранить условия'}</button></div><div class="tech-delivery-settings-grid"><label>Бесплатная доставка от суммы услуг<input type="number" min="0" step="100" data-delivery-setting="freeThreshold" value="${threshold}"><small>Если услуги дешевле этого порога, добавляется платная доставка.</small></label><label>Стоимость доставки ниже порога<input type="number" min="0" step="50" data-delivery-setting="fee" value="${fee}"><small>Можно поставить 0, если доставка всегда бесплатная.</small></label></div><div class="tech-delivery-settings-summary">Сейчас: до ${rubles(threshold)} услуг — доставка ${rubles(fee)}; от ${rubles(threshold)} — бесплатно.</div></section>`+promoSection+urgencySection;
  }

  function camSettingsPage(){
    if(!state.camMethodDraft)state.camMethodDraft=structuredClone(workCatalog);
    if(state.desktop)return desktopHeading('Настроить CAM',`<button class="btn primary" data-tech-cam-action="save" ${state.camMethodSaving?'disabled':''}>Сохранить настройки</button>`)+serviceToolbar(state.camMethodDraft)+
      `<section class="tech-panel">${deskTable(['Услуга','Раздел','Способ CAM'],state.camMethodDraft.flatMap((c,i)=>c.options.map((o,j)=>`<tr data-service-row="${i}"><td>${safe(o.name)}</td><td>${safe(c.name)}</td><td><select aria-label="Способ CAM" data-cam-method data-category="${i}" data-option="${j}">${['milling','manufacturing'].map(key=>`<option value="${key}" ${key===o.camMethod?'selected':''}>${camMethodLabel(key)}</option>`).join('')}</select></td></tr>`)))}</section>`;
    const rows=state.camMethodDraft.flatMap((category,categoryIndex)=>category.options.map((option,optionIndex)=>{
      const method=option.camMethod==='manufacturing'?'manufacturing':'milling';
      return `<div class="tech-pricing-row cam-settings-row"><div class="tech-pricing-name"><strong>${safe(option.name||'Без названия')}</strong><small>${safe(category.name||'Раздел без названия')}</small></div><label class="tech-pricing-control"><span>Способ CAM</span><select data-cam-method data-category="${categoryIndex}" data-option="${optionIndex}"><option value="milling" ${method==='milling'?'selected':''}>${camMethodLabel('milling')}</option><option value="manufacturing" ${method==='manufacturing'?'selected':''}>${camMethodLabel('manufacturing')}</option></select></label></div>`;
    })).join('');
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОИЗВОДСТВО</span><h1>Настройка CAM</h1></div><button class="btn primary" data-tech-cam-action="save" ${state.camMethodSaving?'disabled':''}>${state.camMethodSaving?'Сохранение…':'Сохранить настройки'}</button></div><section class="tech-panel cam-settings-panel"><div class="tech-panel-heading"><div><h2>Способ изготовления по услугам</h2><p>«Фрезеровка» включает отправку файлов на фрезеровку. «Процесс изготовления» оставляет CAM обычным этапом без этой кнопки.</p></div><span class="tech-stage work">${rows?state.camMethodDraft.flatMap(category=>category.options).length:0} услуг</span></div><div class="tech-pricing-rows cam-settings-rows">${rows||'<p class="tech-empty">В прайсе пока нет услуг</p>'}</div></section>`;
  }

  function productionSettingsPage(){
    if(!state.productionRouteDraft)state.productionRouteDraft=structuredClone(workCatalog);
    const context=state.productionRouteContext||'digital';
    const contextLabel=productionFlowContexts.find(item=>item.id===context)?.label||'Цифровые';
    const routeForOption=(category,option)=>{
      const fallback=defaultProductionFlowForService(category.name,option.name,context.toLowerCase().endsWith('analog')?'analog':'digital',{work:category.name,material:option.name,productionType:context.toLowerCase().endsWith('analog')?'analog':'digital'});
      option.productionFlows=option.productionFlows||{};
      option.productionFlows[context]=normalizeServiceProductionFlow(option.productionFlows[context],category.name,fallback);
      return option.productionFlows[context];
    };
    const stageControls=(categoryIndex,optionIndex,option,category)=>{
      const flow=routeForOption(category,option);
      return `<div class="production-route-stages" aria-label="Маршрут услуги ${safe(option.name)}">${flow.map((id,index)=>{const stage=productionStageById[id]||{id,label:id},required=requiredProductionStageIds.includes(id),movable=!required&&id!=='quality';return `<span class="production-route-stage ${required?'required':''}" draggable="${movable}" data-production-route-stage data-category="${categoryIndex}" data-option="${optionIndex}" data-stage="${id}" title="${movable?'Перетащить этап':id==='quality'?'Финальная проверка перед доставкой':'Обязательный этап'}"><button type="button" draggable="false" class="production-route-move" data-production-route-action="up" data-category="${categoryIndex}" data-option="${optionIndex}" data-stage="${id}" aria-label="Поднять этап ${safe(stage.label)}" ${!movable||index===0?'disabled':''}>↑</button><button type="button" draggable="false" class="production-route-toggle" data-production-route-action="toggle" data-category="${categoryIndex}" data-option="${optionIndex}" data-stage="${id}" ${required?'disabled':''} aria-label="${required?'Обязательный этап':'Убрать этап '+stage.label}">${safe(stage.label)}</button><button type="button" draggable="false" class="production-route-move" data-production-route-action="down" data-category="${categoryIndex}" data-option="${optionIndex}" data-stage="${id}" aria-label="Опустить этап ${safe(stage.label)}" ${!movable||index===flow.length-1?'disabled':''}>↓</button></span>`}).join('')}</div><div class="production-route-add">${productionStageDefinitions.filter(stage=>!flow.includes(stage.id)).map(stage=>`<button type="button" class="btn outline" data-production-route-action="toggle" data-category="${categoryIndex}" data-option="${optionIndex}" data-stage="${stage.id}">+ ${safe(stage.label)}</button>`).join('')}</div>`;
    };
    const productionType=context.toLowerCase().endsWith('analog')?'analog':'digital';
    const entries=state.productionRouteDraft.flatMap((category,categoryIndex)=>(category.options||[]).map((option,optionIndex)=>({category,categoryIndex,option,optionIndex,key:`${categoryIndex}:${optionIndex}`}))).filter(entry=>productionContextForService(entry.category.name,entry.option.name,productionType)===context);
    const query=String(state.productionRouteSearch||'').trim().toLocaleLowerCase('ru');
    const availableCategories=new Set(entries.map(entry=>String(entry.categoryIndex)));
    const categoryFilter=availableCategories.has(state.productionRouteCategory)?state.productionRouteCategory:'all';
    state.productionRouteCategory=categoryFilter;
    const filteredEntries=entries.filter(entry=>{const matchesCategory=categoryFilter==='all'||categoryFilter===String(entry.categoryIndex);const text=`${entry.category.name||''} ${entry.option.name||''}`.toLocaleLowerCase('ru');return matchesCategory&&(!query||text.includes(query))});
    const selectedEntry=filteredEntries.find(entry=>entry.key===state.productionRouteSelectedKey)||filteredEntries[0];
    state.productionRouteSelectedKey=selectedEntry?.key||'';
    const selectedKey=selectedEntry?.key||'';
    const serviceItems=filteredEntries.map(entry=>{const flow=routeForOption(entry.category,entry.option);const visible=flow.slice(0,4).map(id=>`<span>${safe(productionStageById[id]?.label||id)}</span>`).join('');const more=flow.length>4?`<b>+${flow.length-4}</b>`:'';return `<button type="button" class="production-route-service ${entry.key===selectedKey?'active':''}" data-production-route-service data-category="${entry.categoryIndex}" data-option="${entry.optionIndex}" data-key="${entry.key}" aria-pressed="${entry.key===selectedKey}"><strong>${safe(entry.option.name||'Без названия')}</strong><small>${safe(entry.category.name||'Раздел без названия')}</small><span class="production-route-service-summary">${visible}${more}</span></button>`}).join('');
    const editor=selectedEntry?`<div class="production-route-editor-head"><div><span class="tech-pricing-kicker">${safe(selectedEntry.category.name||'РАЗДЕЛ ПРАЙСА')}</span><h2>${safe(selectedEntry.option.name||'Без названия')}</h2><p>${safe(contextLabel)} · маршрут услуги</p></div><span class="tech-pricing-count">${routeForOption(selectedEntry.category,selectedEntry.option).length} этапов</span></div>${stageControls(selectedEntry.categoryIndex,selectedEntry.optionIndex,selectedEntry.option,selectedEntry.category)}<p class="production-route-editor-hint">Перетащите производственный этап мышью или пальцем. ОТК можно убрать или добавить; включённая ОТК остаётся перед доставкой.</p>`:'<div class="production-route-editor-empty"><strong>Выберите услугу</strong><span>Слева появится список услуг из прайса.</span></div>';
    const categoryOptions=state.productionRouteDraft.map((category,index)=>availableCategories.has(String(index))?`<option value="${index}" ${categoryFilter===String(index)?'selected':''}>${safe(category.name||'Раздел без названия')}</option>`:'').join('');
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОИЗВОДСТВО</span><h1>${!state.desktop?'Настройка производства':'Пути производства'}</h1></div><button class="btn primary" data-tech-production-action="save" ${state.productionRouteSaving?'disabled':''}>${state.productionRouteSaving?'Сохранение…':'Сохранить маршруты'}</button></div><section class="tech-panel production-route-builder"><div class="tech-panel-heading"><div><h2>Конструктор маршрутов</h2><p>Настройка применяется к новым и уже созданным заказам. Для реставраций доступны отдельные маршруты для цифры и аналога.</p></div><span class="tech-stage work">${entries.length} услуг</span></div><div class="production-route-contexts" role="tablist" aria-label="Тип производства">${productionFlowContexts.map(item=>`<button type="button" class="tech-segment-button ${context===item.id?'active':''}" data-production-context="${item.id}" role="tab" aria-selected="${context===item.id}">${item.label}</button>`).join('')}</div><div class="production-route-legend"><span><i class="required"></i> обязательный этап</span><span><i></i> настраиваемый этап</span><span>Стрелки и перетаскивание меняют порядок</span></div><div class="production-route-workspace"><aside class="production-route-picker"><div class="production-route-picker-head"><div><h3>Услуги</h3><span>${filteredEntries.length} из ${entries.length}</span></div><input id="production-route-search" type="search" value="${safe(state.productionRouteSearch||'')}" placeholder="Найти услугу…" aria-label="Найти услугу"></div><label class="production-route-category-filter"><span>Раздел прайса</span><select data-production-route-category aria-label="Фильтр по разделу прайса"><option value="all" ${categoryFilter==='all'?'selected':''}>Все разделы</option>${categoryOptions}</select></label><div class="production-route-services" role="listbox" aria-label="Услуги">${serviceItems||'<p class="tech-empty">Услуги не найдены</p>'}</div></aside><section class="production-route-editor" aria-live="polite">${editor}</section></div></section>`;
  }
  function profileField(label,name,value='',type='text',required=false,placeholder=''){return `<label>${label}<input name="${name}" type="${type}" value="${safe(value)}" ${placeholder?`placeholder="${safe(placeholder)}"`:''} ${required?'required':''}></label>`}
  async function loadIntegrationStatus(){
    if(state.integrationLoading)return;
    state.integrationLoading=true;
    try{
      const response=await fetch('/api/integrations/telegram',{headers:{'X-Portal-Token':portalToken()},cache:'no-store'});
      if(!response.ok)throw new Error('Не удалось проверить интеграцию');
      state.integration=(await response.json()).status||{};
    }catch(error){toast(error.message)}
    finally{state.integrationLoading=false;if(isActive()&&state.page==='profile'&&!hasCabinetEditor(root()))shell(profilePage())}
  }
  function messageDateLabel(value){
    const date=new Date(value),today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);
    const key=d=>d.toLocaleDateString('ru-RU');
    if(key(date)===key(today))return 'Сегодня';
    if(key(date)===key(yesterday))return 'Вчера';
    return date.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  }
  const messageFileSize=size=>size>=1024*1024?`${(size/1024/1024).toFixed(1)} МБ`:`${Math.max(1,Math.ceil(size/1024))} КБ`;
  function messageAttachmentMarkup(attachment,pending=false){if(!attachment)return '';const preview=attachment.preview?`<img src="${safe(attachment.preview)}" loading="lazy" decoding="async" alt="">`:'<span class="chat-file-icon">📄</span>';return `<${pending?'div':'button'} class="chat-attachment ${pending?'pending':''}" ${pending?'':`type="button" ${isPreviewImage(attachment)||attachment.preview?photoAttributes('clinic',attachment):`data-chief-chat-file="${safe(attachment.id)}"`}`}>${preview}<span><strong>${safe(attachment.name)}</strong><small>${messageFileSize(attachment.size)}</small></span>${pending?'<button type="button" data-tech-message-attachment="remove" aria-label="Убрать файл">×</button>':''}</${pending?'div':'button'}>`}
  function messageImagePreview(file){return new Promise((resolve,reject)=>{if(!/\.(jpg|jpeg|png|webp)$/i.test(file.name))return resolve('');const image=new Image(),url=URL.createObjectURL(file);image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Не удалось открыть изображение'))};image.onload=()=>{const scale=Math.min(1,240/image.width,180/image.height),canvas=document.createElement('canvas'),context=canvas.getContext('2d');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));context.drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/jpeg',.72))};image.src=url})}
  async function selectMessageAttachment(file){if(!file)return;const allowed=/\.(jpg|jpeg|png|webp|pdf|stl|dentalCAD|3fr|arq|arw|bay|bmq|cap|cr2|cr3|crw|cs1|dc2|dcr|dcs|dng|drf|dsc|dxo|eip|erf|fff|gpr|hdr|ia|iiq|k25|kc2|kdc|lfp|lfr|mdc|mef|mfw|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|qtk|raf|raw|rdc|rw2|rwl|rwz|sr2|srf|srw|sti|tif|tiff|x3f|cip|crn|ply|zip|rar|7z|doc|docx|xls|xlsx|txt|rtf|html)$/i;if(!allowed.test(file.name))return toast('Выберите изображение, PDF, 3D-файл, архив, Word, Excel или текстовый документ');if(file.size>200*1024*1024)return toast('Файл должен быть не больше 200 МБ');const clinicId=state.activeConversation;try{const preview=await messageImagePreview(file);if(state.activeConversation!==clinicId||state.page!=='messages')return;state.messageAttachment={file,name:file.name,size:file.size,type:file.type||'application/octet-stream',preview};render()}catch(error){toast(error.message)}}
  function chiefMessagesMarkup(messages){
    let previous='';
    return messages.map(message=>{
      const day=new Date(message.time).toDateString();
      const divider=day!==previous?`<div class="chat-date-divider">${messageDateLabel(message.time)}</div>`:'';
      previous=day;
      const side=['support','bot'].includes(message.from)?'me':'them';
      const author=message.from==='bot'?'Ответ AI':message.source==='telegram'&&message.from==='support'?safe('Create Dental Team'):message.source==='telegram'&&message.sender?safe('Клиент'):'';
      const delivery=message.from==='support'&&message.deliveryStatus?`<span class="message-delivery ${safe(message.deliveryStatus)}">${message.deliveryStatus==='delivered'?'Доставлено в Telegram':message.deliveryStatus==='sending'?'Отправляется…':`Не доставлено${message.deliveryError?`: ${safe(message.deliveryError)}`:''}${message.deliveryStatus==='error'?` <button data-tech-message-retry="${safe(message.id)}">Повторить</button>`:''}`}</span>`:'';
      return `${divider}<div class="bubble ${side} ${message.from==='bot'?'bot':''} message-${['support','bot'].includes(message.from)?message.from:'client'}">${orderMessageReference(message,true)}${author?`<small class="message-author">${author}</small>`:''}${message.text?`<p>${formattedMessageText(message.text)}</p>`:''}${messageAttachmentMarkup(message.attachment)}<time>${new Date(message.time).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}</time>${delivery}</div>`;
    }).join('');
  }
  function matchesConversation(item={}){
    return [item.name,item.lastMessage].some(text=>String(text||'').toLowerCase().includes(conversationQuery.trim().toLowerCase()));
  }
  function messagesPage(){
    const active=state.conversations.find(item=>item.id===state.activeConversation);
    const avatar=(item)=>`<span class="contact-avatar ${item.logo?'has-image':''}">${item.logo?`<img src="${safe(item.logo)}" alt="">`:safe(item.name.slice(0,2).toUpperCase())}</span>`;
    return `<div class="tech-heading"><div><span class="tech-eyebrow">КЛИНИКИ</span><h1>Сообщения</h1></div></div><div class="messages-layout chief-messages ${state.conversations.length?'':'is-empty'} ${active&&state.mobileConversationOpen?'chief-thread-open':''}"><div class="contacts"><div class="chief-dialog-search"><input type="search" aria-label="Поиск диалогов" placeholder="Поиск диалогов" value="${safe(conversationQuery)}" data-chief-dialog-search></div>${state.conversations.map(item=>`<button class="contact ${matchesConversation(item)?'':'chief-filtered'} ${item.id===state.activeConversation?'active':''}" data-tech-conversation="${safe(item.id)}">${avatar(item)}<span><strong>${safe(item.name)}</strong><small>${safe(item.lastMessage)}</small></span></button>`).join('')}<p class="chief-no-dialogs">Диалоги не найдены</p></div><div class="conversation">${active?`<div class="conversation-head"><button type="button" class="chief-chat-back" data-chief-chat-back aria-label="К списку диалогов">${icon('chevron',18)}</button>${avatar(active)}<span><strong>${safe(active.name)}</strong><small>Диалог с клиникой</small></span>${!mobileLayout.matches&&clients.some(c=>c.id===active.id&&!c.deleted)?`<button class="tech-link" style="margin-left:auto" data-clinic-card="${safe(active.id)}">Карточка клиники →</button>`:''}</div><div class="chat-bubbles" id="chief-chat-bubbles" data-conversation-id="${safe(active.id)}">${state.conversationMessages.length?chiefMessagesMarkup(state.conversationMessages):'<p class="chat-empty">Сообщений пока нет.</p>'}</div><form class="chat-compose chat-compose-files" id="chief-chat-form">${state.messageAttachment?`<div class="chat-pending-file">${messageAttachmentMarkup(state.messageAttachment,true)}</div>`:''}<label class="chat-attach-button" title="Прикрепить файл">📎<input id="chief-chat-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.stl,.dentalCAD,.3fr,.arq,.arw,.bay,.bmq,.cap,.cr2,.cr3,.crw,.cs1,.dc2,.dcr,.dcs,.dng,.drf,.dsc,.dxo,.eip,.erf,.fff,.gpr,.hdr,.ia,.iiq,.k25,.kc2,.kdc,.lfp,.lfr,.mdc,.mef,.mfw,.mos,.mrw,.nef,.nrw,.orf,.ori,.pef,.ptx,.pxn,.qtk,.raf,.raw,.rdc,.rw2,.rwl,.rwz,.sr2,.srf,.srw,.sti,.tif,.tiff,.x3f,.cip,.crn,.ply,.zip,.rar,.7z,.doc,.docx,.xls,.xlsx,.txt,.rtf,.html" hidden></label><input name="text" maxlength="2000" placeholder="Напишите ответ..." autocomplete="off" value="${safe(messageDraft)}" ${messageSending?'readonly':''}><button class="send-btn" aria-label="Отправить ответ" ${messageSending?'disabled':''}>➤</button></form>`:state.conversations.length?'<p class="chat-empty">Выберите клинику из списка.</p>':'<p class="chat-empty">Сообщений от клиник пока нет. Здесь появятся новые диалоги.</p>'}<p class="chat-error" data-chief-chat-error role="status" ${messageSendError||state.messagesError?'':'hidden'}>${safe(messageSendError||state.messagesError)}</p></div></div>`;
  }
  function chiefChatPosition(){
    const box=root().querySelector('#chief-chat-bubbles');
    return box?.dataset.conversationId===state.activeConversation?chatReadingPosition(box):null;
  }
  function scrollChiefChat(top=null){restoreChatPosition(root().querySelector('#chief-chat-bubbles'),top)}
  function decorateOrderMessaging(){
    if(state.page==='detail'){
      const order=orderById(state.orderId);
      if(order){
        const addButton=container=>{
          if(!container||container.querySelector('[data-tech-order-action="message-clinic"]'))return;
          const button=document.createElement('button');button.type='button';button.className=container.classList.contains('parent-card-actions')?'btn outline':'order-detail-action';button.dataset.techOrderAction='message-clinic';button.dataset.id=order.id;button.innerHTML=`${icon('message',16)}<span>Написать в клинику</span>`;container.prepend(button);
        };
        addButton(root().querySelector('.parent-card-actions'));addButton(root().querySelector('.order-detail-header-actions'));
        const actions=root().querySelector('.parent-card-actions')||root().querySelector('.order-detail-header-actions');
        if(actions&&!actions.querySelector('[data-tech-contact-worker]')){const button=document.createElement('button');button.type='button';button.className=actions.classList.contains('parent-card-actions')?'btn outline':'order-detail-action';button.dataset.techContactWorker=order.id;button.innerHTML=`${icon('message',16)}<span>Написать сотруднику</span>`;actions.querySelector('[data-tech-order-action="message-clinic"]').after(button)}
      }
    }
    if(state.page==='messages'&&state.messageOrderId){
      const order=orderById(state.messageOrderId),form=root().querySelector('#chief-chat-form');
      if(order&&form){
        if(!form.querySelector('[data-tech-message-order]')){const badge=document.createElement('div');badge.className='clinic-chat-order-context';badge.dataset.techMessageOrder='1';badge.innerHTML=`<div><span>Сообщение по заказу</span><strong>${safe(displayOrderId(order.parentOrderId?orderById(order.parentOrderId):order))}</strong><small>${safe(order.patient||'')}</small></div><button type="button" data-tech-message-order-clear aria-label="Убрать привязку к заказу">${icon('x',18)}</button>`;form.prepend(badge)}
        const input=form.elements.namedItem('text');if(input)input.placeholder='Сообщение по этому заказу...';
      }
    }
  }
  async function refreshMessages(){
    if(!isActive()||state.page!=='messages')return;
    const requestId=++messagesRequest;
    try{
      const {conversations=[]}=await loadChiefConversations();
      const selected=conversations.some(item=>item.id===state.activeConversation)?state.activeConversation:conversations[0]?.id||null;
      const messages=selected?(await loadChiefConversation(selected)).messages||[]:[];
      if(requestId!==messagesRequest||!isActive()||state.page!=='messages')return;
      const changed=JSON.stringify([conversations,selected,messages])!==JSON.stringify([state.conversations,state.activeConversation,state.conversationMessages]);
      selectChiefConversation(selected);
      state.conversations=conversations;state.conversationMessages=messages;state.messagesError='';
      if(changed&&!messageSending){
        const top=chiefChatPosition(),input=root().querySelector('#chief-chat-form input[name="text"]');
        const focused=input&&input===document.activeElement,selection=focused?[input.selectionStart,input.selectionEnd]:null;
        shell(messagesPage());decorateOrderMessaging();scrollChiefChat(top);
        if(focused){const next=root().querySelector('#chief-chat-form input[name="text"]');if(next){next.focus({preventScroll:true});next.setSelectionRange(...selection)}}
      }
      else showChiefChatError();
    }catch(error){
      if(requestId!==messagesRequest||!isActive()||state.page!=='messages')return;
      state.messagesError=error.status===401?'Сеанс завершился. Войдите в кабинет снова.':'Не удалось обновить диалог. Повторим автоматически.';
      showChiefChatError();
    }
  }
  function showChiefChatError(){
    const error=root().querySelector('[data-chief-chat-error]');
    if(!error)return;
    error.textContent=messageSendError||state.messagesError;
    error.hidden=!error.textContent;
  }
  function selectChiefConversation(clinicId){
    if(state.activeConversation===clinicId)return;
    messageDraft='';messageSendError='';state.messageAttachment=null;state.messageOrderId='';
    state.activeConversation=clinicId;state.conversationMessages=[];
  }
  function portalFooter(){return `<footer class="portal-footer"><span class="portal-footer-copy">© 2019–2026 Create Dental</span><span class="portal-footer-tagline">Для клиник, которым важен результат</span><a class="portal-footer-email" href="mailto:orders@createdental.io">orders@createdental.io</a><nav class="portal-footer-legal" aria-label="Правовые документы"><a href="/assets/legal/privacy.html?v=read-2">Политика конфиденциальности</a><a href="/assets/legal/consent-data.html?v=consent-2">Согласие на обработку персональных данных</a></nav></footer>`}
  function openSectionSearch(){
    const rail=root().querySelector('#tech-sidebar');
    if(mobileLayout.matches||!rail||document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return;
    const dialog=document.createElement('dialog');
    dialog.className='chief-finder';
    dialog.setAttribute('aria-label','Найти раздел');
    dialog.innerHTML=`<header>${icon('search',18)}<input type="search" autofocus placeholder="Найти раздел" aria-label="Найти раздел"><button aria-label="Закрыть">${icon('x',18)}</button></header><nav></nav><p hidden>Раздел не найден</p>`;
    const input=dialog.querySelector('input'),list=dialog.querySelector('nav');
    for(const link of rail.querySelectorAll('a[data-tech-page]')){
      const entry=link.cloneNode(true);
      entry.dataset.keywords=[link.closest('details')?.querySelector('summary')?.textContent,link.ariaLabel,
        {messages:'сообщения','staff-messages':'рабочие диалоги',analytics:'аналитика','finance-pnl':'прибыли и убытки','finance-cash-flow':'движение денежных средств'}[link.dataset.techPage],
        link.textContent].join(' ').toLowerCase().replaceAll('ё','е');
      list.append(entry);
    }
    input.oninput=()=>{
      for(const entry of list.children)entry.hidden=!entry.dataset.keywords.includes(input.value.trim().toLowerCase().replaceAll('ё','е'));
      dialog.querySelector('p').hidden=!!list.querySelector('a:not([hidden])');
      list.scrollTop=0;
    };
    dialog.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();dialog.close();return}
      const links=[...list.querySelectorAll('a:not([hidden])')];
      if(e.key==='Enter'&&e.target===input){e.preventDefault();links[0]?.click()}
      if(['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();
        (links[links.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)]||input).focus();
      }
    };
    dialog.onclick=e=>{
      const r=dialog.getBoundingClientRect();
      if(e.target.closest('button,a')||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    };
    dialog.onclose=()=>dialog.remove();
    root().append(dialog);
    dialog.showModal();
  }
  function shell(content){
    root().toggleAttribute('data-tech-pricing-restored',state.page==='pricing');
    const contacts=state.page==='messages'&&!mobileLayout.matches?root().querySelector('.chief-messages .contacts'):null;
    const contactsTop=contacts?.scrollTop;
    root().toggleAttribute('data-tech-orders-restored',state.page==='orders'||state.page==='detail'&&Boolean(orderById(state.orderId)?.serviceWorks?.length));
    const pendingRequests=clientRequests().filter(request=>request.status==='pending').length;
    const newOrders=allOrders().filter(order=>['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(order.stage)).length;
    const intakeOrders=allOrders().filter(order=>order.stage==='Контроль качества').length;
    const newClients=clients.filter(client=>client.approved===false).length;
    const navPage=state.page==='quality'?'intake':state.page==='detail'?state.detailReturnPage:state.page;
    const crmItems=[['orders','Заказы','orders',newOrders],['new-order','Новый заказ','plus'],['clients','Клиентская база','clinic',newClients],['leads','Лиды','users'],['messages','Сообщения','message']];
    const managementItems=[['analytics','Финансовые результаты','wallet'],['pulse','Пульс компании','pulse'],['tasks','Задачи','check',tasks().filter(task=>task.status!=='done').length],['team','Команда','users'],['pricing','Прайс и сроки','tag'],['salary','Зарплаты','wallet']];
    const productionItems=[['production','Производство','grid'],['production-settings','Пути производства','edit'],['cam-settings','Настроить CAM','sliders'],['requests','Клиентские правки','file',pendingRequests],['intake','Отдел качества','shieldCheck',intakeOrders]];
    const navButton=([page,label,ico,count])=>`<a class="nav-link ${navPage===page?'active':''}" href="${pathFor('technician',page)}" data-tech-page="${page}" data-sidebar-label="${label}" aria-label="${label}${count?`, ${count}`:''}" ${navPage===page?'aria-current="page"':''}>${navIcon(ico,20)}<span>${label}</span>${page==='staff-messages'?staffChat.badge():''}${count?`<i class="tech-nav-count">${count>99?'99+':count}</i>`:''}</a>`;
    const navGroup=(label,ico,items)=>{const open=sidebarCollapsed()&&!mobileLayout.matches?state.sidebarGroup===label:items.some(([page])=>page===navPage)||state.sidebarGroup===label;return `<details class="tech-nav-group" ${open?'open':''}><summary data-sidebar-label="${label}" aria-label="${label}">${navIcon(ico,20)}<span>${label}</span>${icon('chevron',14)}</summary><div class="tech-nav-group-items">${items.map(navButton).join('')}</div></details>`};
    const financeItems=Object.entries(chiefFinancePages).map(([page,{title,icon}])=>[page,title,icon]);
    const sections=[['CRM',crmItems],['Менеджмент',managementItems],['Финансы',financeItems],['Производство',productionItems]];
    const [section,items]=sections.find(([,links])=>links.some(([id])=>id===navPage))||['Лаборатория',[]];
    const pageTitle=items.find(([id])=>id===navPage)?.[1]||({overview:'Обзор',profile:'Профиль','staff-messages':'Рабочие диалоги'})[navPage];
    const workspace=!['orders','new-order','detail','pulse'].includes(state.page)&&pageTitle;
    const path=workspace?`<div class="chief-path"><span>${section}</span>${icon('chevron',14)}<strong>${state.page==='production'?'Доска':safe(pageTitle)}</strong></div>`:'';
    const navMarkup=[navButton(['overview','Обзор','home']),navGroup('CRM','crm',crmItems),navGroup('Менеджмент','management',managementItems),navGroup('Финансы','wallet',financeItems),navButton(['staff-messages','Рабочие диалоги','message']),navGroup('Производство','factory',productionItems),navButton(['profile','Профиль','user'])].join('');
    const profile=chiefProfile();
    const avatar=profile.avatar?`<span class="avatar"><img src="${safe(profile.avatar)}" alt=""></span>`:`<span class="avatar">${safe(initials(profile.displayName||'Главный техник'))}</span>`;
    const divider='<div class="chief-menu-rule"></div>';
    const desktopNav=[
      navButton(['overview','Обзор','home']),navButton(crmItems[0]),navButton(managementItems[2]),divider,
      navGroup('CRM','crm',[crmItems[2],crmItems[3],['messages','Чаты с клиниками','message',state.conversations.reduce((n,c)=>n+(Number(c.unread)||0),0)]]),
      navGroup('Производство','factory',[['production','Доска производства','grid'],...productionItems.slice(1)]),
      navGroup('Менеджмент','management',managementItems.filter(([id])=>id!=='tasks')),
      navGroup('Финансы','wallet',financeItems),divider,navButton(['staff-messages','Чат команды','users'])
    ].join('');
    const railBody=sidebarCollapsed()?`<nav class="sidebar-nav" aria-label="Разделы кабинета">${navMarkup}</nav>`:
      `<button class="chief-find-trigger" type="button" aria-haspopup="dialog">${icon('search',16)}<span>Найти раздел</span><kbd>⌘ K</kbd></button>
      <a class="chief-new-link" data-tech-page="new-order" href="${pathFor('technician','new-order')}" ${navPage==='new-order'?'aria-current="page"':''}>${icon('plus',17)}Новый заказ</a>
      <nav class="sidebar-nav" aria-label="Разделы кабинета">${desktopNav}</nav>
      <a class="chief-account" data-tech-page="profile" href="${pathFor('technician','profile')}" aria-label="Профиль" ${navPage==='profile'?'aria-current="page"':''}>${avatar}<span><b>${safe(profile.displayName||'Профиль')}</b><small>Главный техник</small></span>${icon('chevron',15)}</a>`;
    const mobileItems=[['overview','Обзор','home'],['orders','Заказы','orders',newOrders],['production','Цех','grid'],['messages','Сообщения','message']];
    const activePage=state.page==='quality'?'intake':state.page==='detail'?state.detailReturnPage:state.page,moreActive=!mobileItems.some(([page])=>page===activePage);
    const mobileNav=`<nav class="mobile-bottom-nav" aria-label="Основная навигация">${mobileItems.map(([page,label,ico,count])=>`<button type="button" class="mobile-bottom-item ${activePage===page?'active':''}" data-tech-page="${page}" aria-label="${label}" ${activePage===page?'aria-current="page"':''}>${navIcon(ico,20)}<span>${label}</span>${count?`<i class="mobile-nav-count">${count>99?'99+':count}</i>`:''}</button>`).join('')}<button type="button" class="mobile-bottom-item ${moreActive?'active':''}" data-tech-action="menu" aria-label="Ещё разделы" aria-haspopup="dialog" aria-controls="chief-mobile-menu" aria-expanded="false" ${moreActive?'aria-current="page"':''}>${icon('more',20)}<span>Ещё</span></button></nav>`;
    const mobileMenu=`<dialog id="chief-mobile-menu" class="clinic-mobile-sheet chief-mobile-menu" aria-labelledby="chief-mobile-menu-title"><header class="clinic-sheet-header"><h2 id="chief-mobile-menu-title">Разделы кабинета</h2><button type="button" class="clinic-sheet-icon" data-tech-action="menu-close" aria-label="Закрыть меню">${icon('x',20)}</button></header><div class="clinic-sheet-scroll chief-mobile-menu-body"><nav aria-label="Все разделы кабинета">${navMarkup}</nav><button type="button" class="btn outline" data-auth-logout>Выйти из кабинета</button></div></dialog>`;
    root().innerHTML=`<aside class="sidebar tech-sidebar ${sidebarCollapsed()?'sidebar-collapsed':''}" id="tech-sidebar"><button class="brand brand-home" data-tech-page="overview" aria-label="На главную"><img class="portal-logo" src="${logo}" alt="Create Dental">${sidebarMark}</button>${sidebarCollapseMarkup()}${railBody}<button type="button" class="mobile-sidebar-logout" data-auth-logout>↪ <span>Выйти из кабинета</span></button></aside><button type="button" class="mobile-drawer-backdrop" data-tech-action="menu-close" aria-label="Закрыть меню"></button><div class="shell tech-shell ${sidebarCollapsed()?'sidebar-shell-collapsed':''}" data-chief-page="${state.page}"${workspace?' data-chief-workspace':''}><header class="topbar">${path}<a class="chief-mobile-brand" href="${pathFor('technician','overview')}" data-tech-page="overview" aria-label="Create Dental · Обзор"><img src="${logo}" alt="Create Dental"></a><button class="mobile-menu" data-tech-action="menu" aria-label="Открыть меню">☰</button><div class="topbar-spacer"></div>${languageSwitcherMarkup()}${notificationCenterMarkup({staff:true})}<button class="role-toggle" data-auth-logout>Выйти</button><button class="profile" data-tech-page="profile" aria-label="Профиль главного техника">${avatar}<span><strong>${safe(profile.displayName||'Главный техник')}</strong><small>Главный техник</small></span>${icon('chevron',13)}</button></header><main class="content tech-content ${state.page==='staff-messages'?'staff-chat-content':''}">${content}</main>${portalFooter()}</div>${mobileNav}${mobileMenu}<div class="toast ${state.toast?'visible':''}">${safe(state.toast)}</div>${qualityReworkDialog()}`;
    const find=root().querySelector('.chief-find-trigger');
    if(find)find.onclick=openSectionSearch;
    const serviceQuery=root().querySelector('[data-service-query]'),group=root().querySelector('[data-service-group]');
    if(serviceQuery)serviceQuery.oninput=group.onchange=()=>{
      let count=0;
      for(const row of root().querySelectorAll('[data-service-row]')){
        row.hidden=Boolean(group.value&&row.dataset.serviceRow!==group.value)||!row.textContent.toLowerCase().includes(serviceQuery.value.trim().toLowerCase());
        if(!row.hidden)count++;
      }
      root().querySelector('[data-service-empty]').hidden=!!count;
    };
    const staffFilter=root().querySelector('[data-staff-filter]');
    if(staffFilter)staffFilter.onchange=()=>{state.employeeFilter=staffFilter.value;render()};
    const payMonth=root().querySelector('[data-pay-month]');
    if(payMonth)payMonth.onchange=()=>{state.payMonth=payMonth.value;render()};
    if(contactsTop!==undefined){
      const next=root().querySelector('.chief-messages .contacts');
      if(next)next.scrollTop=contactsTop;
    }
  }
  let qualityDraft=null;
  function closeQualityRework(){
    state.qualityReworkOrderId=null;
    if(!qualityDraft?.saving)qualityDraft=null;
    render();
  }
  function qualityReworkDialog(){
    const order=state.qualityReworkOrderId&&orderById(state.qualityReworkOrderId);
    if(!qualityDraft||!order||order.stage!=='Контроль качества')return '';
    const sharedCad=order.qualityRequest?.kind==='cad'&&order.parentOrderId;
    const orderLabel=(sharedCad?'CAD заказа ':'Заказ ')+displayOrderId(sharedCad?order.parentOrderId:order);
    const disabled=qualityDraft.saving?'disabled':'';
    return `<div class="tech-dialog-backdrop" data-tech-modal="quality-rework">
      <section class="tech-dialog pulse-rework-dialog" role="dialog" aria-modal="true" aria-labelledby="pulse-rework-title qc-order-label">
        <header class="qc-dialog-head">
          <div><h2 id="pulse-rework-title">Возврат на доработку</h2><p id="qc-order-label">${safe(orderLabel)}</p></div>
          <button type="button" class="tech-dialog-close" data-tech-action="cancel-quality-rework" aria-label="Закрыть" ${disabled}>${icon('x',18)}</button>
        </header>
        <form id="quality-rework-form" class="tech-client-form">
          <fieldset class="qc-fields" ${disabled}>
            <label>Категория причины<select name="category" required><option value="">Выберите категорию</option>${['Посадка и геометрия','Цвет и эстетика','Не соответствует заданию','Файлы или исходные данные','Другое'].map(value=>`<option ${qualityDraft.category===value?'selected':''}>${value}</option>`).join('')}</select></label>
            <label>Что нужно исправить<textarea name="reason" rows="3" minlength="8" maxlength="1000" required placeholder="Опишите, что технику нужно изменить">${safe(qualityDraft.reason)}</textarea></label>
            <div class="qc-photo-field">
              <div class="qc-photo-heading"><strong>Фотографии</strong><small>По желанию</small></div>
              <input hidden data-qc-input type="file" accept="image/jpeg,image/png,image/webp" multiple>
              <div class="qc-photo-tools"><button type="button" class="btn outline" data-qc-action="choose">${icon('paperclip',16)}Выбрать фото</button><button type="button" class="btn outline" data-qc-action="paste" aria-label="Вставить фото из буфера">Из буфера</button></div>
              <small>Перетащите сюда фото JPG, PNG или WebP. Скриншот можно вставить через Ctrl+V или ⌘V.</small>
              ${qualityDraft.files.length?`<div class="qc-photo-list">${qualityDraft.files.map(({file},index)=>`<div><span>${safe(file.name)}</span><button type="button" class="btn outline" data-qc-remove="${index}" aria-label="Убрать ${safe(file.name)}">Убрать</button></div>`).join('')}</div>`:''}
            </div>
            ${qualityDraft.error?`<p role="alert" class="chat-error">${safe(qualityDraft.error)}</p>`:''}
          </fieldset>
          <footer class="qc-dialog-actions"><button type="button" class="btn outline" data-tech-action="cancel-quality-rework" ${disabled}>Отмена</button><button type="submit" class="btn primary" ${disabled}>${qualityDraft.saving?'Отправляем…':'Вернуть на доработку'}</button></footer>
        </form>
      </section>
    </div>`;
  }
  function arrangeProductionTimeline(){
    if(state.page!=='detail')return;
    const order=orderById(state.orderId);
    const timeline=root().querySelector('.tech-detail-side .tech-timeline');
    if(!order||!timeline)return;
    timeline.classList.add('production-timeline');
    timeline.setAttribute('aria-label','Этапы производства');
    const labels=['Ожидает принятия','В работе','ОТК','Передал дальше'];
    const displayStatus=status=>status==='Принял работу'?'В работе':status==='Работа сдана'?'Передал дальше':status;
    const qualityKind=order.qualityRequest?.kind;
    const preManufacturingQuality=order.stage==='Контроль качества'&&['cad','preprod'].includes(qualityKind);
    const roleStatus={
      preprod:displayStatus(order.preprodTechnicianStatus)||(order.stage==='Препрод'?'В работе':order.productionType==='analog'&&['Изготовление','Контроль качества','Работа принята','В доставке','Принято доктором'].includes(order.stage)?'Передал дальше':''),
      cad:order.cadReview?.status==='approved'?'Передал дальше':order.stage==='Подготовка'?(productionAssignmentAllowed(order,'cad')?(displayStatus(order.cadOperatorStatus)||'Ожидает принятия'):''):order.stage==='Моделирование'?(displayStatus(order.cadOperatorStatus)||'В работе'):order.stage==='Контроль качества'&&qualityKind==='cad'?'ОТК':order.stage==='Согласование CAD'?'Согласование с врачом':['Изготовление','Работа принята','В доставке','Принято доктором'].includes(order.stage)?'Передал дальше':'',
      frame:preManufacturingQuality?'':order.frameTechnician||order.technician?camWorkflowStatus(order):'',
      category1:order.stage==='Техник первой категории'?(!order.category1TechnicianKey?'Ожидает назначения':displayStatus(order.category1TechnicianStatus)||'Ожидает принятия'):order.stage==='Контроль качества'&&qualityKind==='category1'?'ОТК':['Работа принята','В доставке','Принято доктором'].includes(order.stage)?'Передал дальше':'',
      painter:preManufacturingQuality?'':displayStatus(order.painterStatus||order.ceramicistStatus)||(order.stage==='Контроль качества'&&qualityKind==='esthetic'?'ОТК':order.stage==='Работа принята'?'Передал дальше':order.stage==='Изготовление'&&order.manufacturingStatus===manufacturingStatuses[1]||order.stage==='На доработке'&&order.reworkKind==='esthetic'?'Ожидает принятия':'')
    };
    const roleState=role=>{
      if(order.skippedProductionStages?.[({frame:'cam',painter:'esthetic'})[role]||role])return 'Этап пропущен';
      if(role==='preprod'&&order.stage==='Препрод')return 'Сейчас работает';
      if(role==='cad'&&order.stage==='Подготовка'&&!productionAssignmentAllowed(order,'cad'))return 'Ожидает завершения препрода и ОТК';
      if(role==='cad'&&order.stage==='Согласование CAD')return 'Ожидает решения врача';
      if(role==='frame'&&order.stage==='Контроль качества'&&qualityKind==='cam')return 'На проверке у главного техника';
      if(role==='frame'&&order.stage==='Изготовление'&&order.manufacturingStatus===manufacturingStatuses[0])return roleStatus.frame==='В работе'?'Сейчас работает':roleStatus.frame==='Отправлено на фрезеровку'?'Фрезеровка выполняется':roleStatus.frame==='Ожидает принятия'?'Ожидает принятия CAM-оператором':'Ожидает назначения CAM-оператора';
      if(role==='painter'&&roleStatus.painter==='Ожидает принятия')return 'Ожидает принятия эстетистом';
      if(role==='painter'&&roleStatus.painter==='В работе')return 'Сейчас работает';
      if(role==='painter'&&roleStatus.painter==='ОТК')return 'На проверке качества';
      if(role==='frame'&&roleStatus.frame==='Передал дальше')return 'Передал дальше';
      if(role==='category1'&&roleStatus.category1==='Ожидает назначения')return 'Ожидает назначения';
      if(role==='category1'&&order.stage==='Техник первой категории'&&roleStatus.category1==='В работе')return 'Сейчас работает';
      if(role==='category1'&&roleStatus.category1==='Передал дальше')return 'Передал дальше';
      if(role==='painter'&&roleStatus.painter==='Передал дальше')return 'Передал дальше';
      if(role==='painter'&&order.stage==='Изготовление'&&order.manufacturingStatus===manufacturingStatuses[0])return 'Ожидает передачи';
      if(role==='frame'&&order.stage!=='Изготовление')return 'Ожидает этапа изготовления';
      if(role==='category1'&&!roleStatus.category1)return 'Ожидает этапа техника I категории';
      if(role==='painter'&&!roleStatus.painter)return 'Ожидает этапа доработки и эстетики';
      return '';
    };
    const progressPercent=status=>({'Принял работу':50,'Заказ принят':50,'Принял в работу':50,'В работе':50,'ОТК':75,'Согласование с врачом':90,'Работа сдана':100,'Передал дальше':100}[status]||0);
    const manufacturingProgress=()=>camWorkflowProgress(order);
    const stageProgress=progress=>`<div class="tech-stage-progress" role="progressbar" aria-label="Прогресс этапа" aria-valuenow="${progress}"><div class="tech-progress-head"><span>Прогресс этапа</span><b>${progress}%</b></div><div class="tech-progress-track"><i style="width:${progress}%"></i></div></div>`;
    const marker='<i class="tech-timeline-marker" aria-hidden="true"></i>';
    const stateLabels={done:'Завершён',current:'Текущий',upcoming:'Предстоит'};
    const route=routeForOrder(order);
    const nestedRole=(title,role,parentState,awaitsOwnQuality)=>{
      const roleLabels=[...(role==='frame'?camWorkflowStagesForOrder(order):labels)];
      if(role==='cad'&&(route.flow.includes('doctor')||order.stage==='Согласование CAD')){
        roleLabels.splice(roleLabels.length-1,0,'Согласование с врачом');
      }
      const rank=roleLabels.indexOf(awaitsOwnQuality?'ОТК':roleStatus[role]);
      const completed=!awaitsOwnQuality&&(roleStatus[role]==='Передал дальше'||parentState==='done');
      const note=completed?'':roleState(role);
      const steps=roleLabels.map((label,index)=>{
        const stepState=completed||index<rank?'done':index===rank?'current':'upcoming';
        return `<li class="tech-timeline-specialist ${stepState}"${stepState==='current'?' aria-current="step"':''}>${marker}<span>${label}</span><span class="tech-timeline-step-state">${stateLabels[stepState]}</span></li>`;
      }).join('');
      return `<ol class="tech-timeline-steps" aria-label="${title}"><li class="tech-timeline-role${parentState==='upcoming'?' future':''}"><strong>${title}</strong>${note?`<small>${note}</small>`:''}</li>${steps}</ol>`;
    };
    const labelsByRole={
      intake:'Приём / Доставка',preprod:'Аналоговая подготовка',cad:'Моделирование',
      cam:'Изготовление',category1:'Техник первой категории',esthetic:'Доработка и эстетика',
      quality:'Контроль качества',delivery:'Доставка в клинику',done:'Принято врачом'
    };
    labelsByRole.doctor='CAD на согласовании у врача';
    const stageByLabel=new Map(productionStages.map(stage=>[stage.label,stage]));
    const visibleStages=[
      productionStages[0],
      ...route.flow.filter(role=>!order.parentOrderId||!['delivery','done'].includes(role))
        .map(role=>stageByLabel.get(labelsByRole[role])).filter(Boolean)
    ];
    const reworkRole=order.stage==='На доработке'?(order.reworkKind||'esthetic'):null;
    const estheticActive=order.stage==='Изготовление'&&order.manufacturingStatus===manufacturingStatuses[1];
    const activeLabel=reworkRole?labelsByRole[reworkRole]:estheticActive?labelsByRole.esthetic:null;
    const activeStage=order.stage;
    const matchesActive=item=>activeLabel?item.label===activeLabel:item.matches.includes(activeStage);
    const visibleCurrent=visibleStages.findIndex(matchesActive);
    const qualityAfter={cad:'Моделирование',preprod:'Аналоговая подготовка',cam:'Изготовление',category1:'Техник первой категории',esthetic:'Доработка и эстетика'}[qualityKind];
    const qualityTimeline=order.stage==='Контроль качества'&&Boolean(qualityAfter);
    const suborderComplete=Boolean(order.parentOrderId&&productionReadyForDelivery(order));
    const qualityPassed=route.flow.includes('quality')&&['Работа принята','Готово к выдаче'].includes(order.stage);
    const finalQualityActive=order.stage==='Контроль качества'&&!qualityTimeline;
    const reviewedStage=visibleStages.findIndex(item=>item.label===qualityAfter);
    const finalQualityIndex=visibleStages.findIndex(item=>item.label==='Контроль качества');
    const qualityIndex=qualityTimeline&&reviewedStage>=0?reviewedStage:finalQualityIndex;
    const finalDeliveryAccepted=order.stage==='Принято доктором';
    const specialists={
      'Моделирование':['CAD оператор','cad',()=>progressPercent(roleStatus.cad)],
      'Аналоговая подготовка':['Препрод техник','preprod',()=>progressPercent(roleStatus.preprod)],
      'Изготовление':['CAM оператор','frame',manufacturingProgress],
      'Техник первой категории':['Техник I категории','category1',null],
      'Доработка и эстетика':['Эстетист','painter',()=>progressPercent(roleStatus.painter)]
    };
    const overall=visibleStages.map((item,index)=>{
      let stageState='upcoming';
      if(suborderComplete||finalDeliveryAccepted)stageState='done';
      else if(qualityTimeline||finalQualityActive){
        if(index<qualityIndex)stageState='done';
        if(index===qualityIndex)stageState='current';
      }else if(qualityPassed){
        if(index<=qualityIndex)stageState='done';
      }else if(index<visibleCurrent)stageState='done';
      else if(index===visibleCurrent)stageState='current';

      const specialist=specialists[item.label];
      const inspecting=qualityTimeline&&index===qualityIndex;
      const progress=stageState==='current'&&!inspecting?specialist?.[2]?.():null;
      const label=inspecting&&!specialist?qualityStageTitle(qualityKind)
        :item.label==='Контроль качества'?'Финальная ОТК'
        :compactStageLabel(item.label);
      const routeRole=Object.keys(labelsByRole).find(role=>labelsByRole[role]===item.label);
      if(order.skippedProductionStages?.[routeRole])return timelineStageMarkup(label,'done',{status:'Пропущен',content:''});
      const steps=specialist?nestedRole(specialist[0],specialist[1],stageState,inspecting):'';
      const content=(progress!=null&&progress>0?stageProgress(progress):'')+steps;
      return timelineStageMarkup(label,stageState,{status:inspecting?'На ОТК':undefined,content});
    }).join('');
    timeline.innerHTML=overall;
    const badge=root().querySelector('.tech-heading .tech-stage');
    if(badge)badge.textContent=qualityTimeline?qualityStageTitle(qualityKind):(finalQualityActive||qualityPassed)?'Финальная ОТК':suborderComplete?'Производство завершено':productionStageLabel(order.stage);
    let note=root().querySelector('.tech-detail-actions p');
    if(suborderComplete&&!note){note=document.createElement('p');note.className='tech-status-note';root().querySelector('.tech-detail-actions')?.append(note)}
    if(note&&suborderComplete)note.textContent=order.finalQualityApprovedAt?'Финальная ОТК пройдена. Подзаказ готов.':'Производство завершено. Подзаказ готов к доставке.';
    if(note&&order.stage==='Согласование CAD')note.textContent='CAD отправлен врачу. Ожидается решение или комментарий врача.';
    if(note&&order.stage==='Моделирование')note.textContent='Моделирование работы выполняется.';
    if(note&&order.stage==='Изготовление'&&order.manufacturingStatus===manufacturingStatuses[1])note.textContent=`Текущий этап: Эстетика · ${roleStatus.painter||'Ожидает принятия'}.`;
  }
  function arrangeAssignmentFilters(){
    if(state.page!=='detail')return;
    const order=orderById(state.orderId);
    let legacy=root().querySelector('.tech-assign');
    if(!legacy&&order?.parentOrderId){
      const note=root().querySelector('.tech-assignment-parent-note');
      if(note){
        const noteText=note.querySelector('p');
        if(noteText)noteText.remove();
        legacy=document.createElement('label');
        legacy.className='tech-assign';
        legacy.innerHTML=`<span>Исполнители этого подзаказа</span><select data-tech-assign="${safe(order.id)}"><option value="">Не назначен</option>${assignmentOptions(order)}</select>`;
        note.after(legacy);
      }
    }
    if(!legacy||!order)return;
    const displayStatus=status=>status==='Принял работу'?'В работе':status==='Работа сдана'?'Передал дальше':status;
    // Сначала главный техник подтверждает заказ, затем назначает первого
    // специалиста после этапа «Приём / Доставка». CAM/CAD и Эстетист
    // остаются заблокированы до завершения предыдущего этапа.
    const preprodUnlocked=productionAssignmentAllowed(order,'preprod');
    const cadUnlocked=productionAssignmentAllowed(order,'cad');
    const frameUnlocked=productionAssignmentAllowed(order,'frame');
    const painterUnlocked=productionAssignmentAllowed(order,'painter');
    const optionMarkup=(role)=>{
      const matches=role==='cad'?employee=>isCadOperatorEmployee(employee):role==='preprod'?isPreprodEmployee:role==='frame'?isFrameEmployee:role==='category1'?isCategory1Employee:isPainterEmployee;
      const employees=[...activeTeam(),...chiefWorkbenches].filter(matches);
      const key=state.assignmentPending?.id===order.id&&state.assignmentPending.role===role?state.assignmentPending.name:(role==='cad'?order.cadOperatorKey:role==='preprod'?order.preprodTechnicianKey:role==='frame'?order.frameTechnicianKey:role==='category1'?order.category1TechnicianKey:order.painterKey);
      const current=team.find(employee=>employee.originalName===key),currentInGroup=current&&matches(current);
      return `<option value="">Не назначен</option>${productionAssignmentAllowed(order,role)?skipOption([order],role):''}${current&&!activeTeam().some(employee=>employee.originalName===current.originalName)&&currentInGroup?`<option value="${safe(current.originalName)}" selected disabled>${safe(current.name||current.originalName)} · недоступен</option>`:''}${employees.map(employee=>`<option value="${safe(employee.originalName)}" ${key===employee.originalName?'selected':''}>${safe(employee.name)}</option>`).join('')}`;
    };
    const specialistStatus=role=>{
      if(order.skippedProductionStages?.[roleRoutes[role]])return 'Этап пропущен';
      if(state.assignmentPending?.id===order.id&&state.assignmentPending.role===role)return 'Сохраняем…';
      if(order.stage==='Контроль качества'){
        const checked={cad:'cad',preprod:'preprod',cam:'frame',esthetic:'painter',final:'painter'}[order.qualityRequest?.kind];
        if(role===checked)return 'На проверке качества';
      }
      if(role==='preprod')return displayStatus(order.preprodTechnicianStatus)||(order.stage==='Препрод'?'В работе':'');
      if(role==='frame')return order.frameTechnician||order.technician?camWorkflowStatus(order):'';
      if(role==='category1')return order.stage==='Техник первой категории'&&!order.category1TechnicianKey?'Ожидает назначения':displayStatus(order.category1TechnicianStatus)||(order.stage==='Техник первой категории'?'Ожидает принятия':order.stage==='Работа принята'?'Передал дальше':'');
      if(role==='painter')return displayStatus(order.painterStatus||order.ceramicistStatus)||(order.stage==='Работа принята'?'Передал дальше':'');
      if(order.stage==='Подготовка')return productionAssignmentAllowed(order,'cad')?(displayStatus(order.cadOperatorStatus)||'Ожидает принятия'):'Ожидает завершения препрода и ОТК';
      if(order.stage==='Моделирование')return 'В работе';
      if(order.stage==='Контроль качества'&&order.qualityRequest?.kind==='cad')return 'ОТК';
      if(order.stage==='Согласование CAD')return 'Согласование с врачом';
      if(['Изготовление','Контроль качества','Работа принята','В доставке','Принято доктором'].includes(order.stage))return 'Передал дальше';
      return '';
    };
    const assignmentLabel=(role,label)=>`${label}${specialistStatus(role)?` <small class="tech-assign-status">${safe(specialistStatus(role))}</small>`:''}`;
    const wrapper=document.createElement('div');
    wrapper.className='tech-assign-filters';
    const routeRoles=new Set(routeForOrder(order).roles),roleRoutes={preprod:'preprod',cad:'cad',frame:'cam',category1:'category1',painter:'esthetic'};
    const assignmentFields=[['preprod','Препрод техник'],['cad','CAD оператор'],['frame','CAM оператор'],['category1','Техник I категории'],['painter','Эстетист']];
    wrapper.innerHTML=assignmentFields.map(([role,label])=>{
      const inRoute=routeRoles.has(roleRoutes[role]);
      const caption=inRoute?assignmentLabel(role,label):label+' <small class="tech-assign-status">Вне пути производства</small>';
      return `<label>${caption}<select data-tech-assign="${safe(order.id)}" data-tech-assign-role="${role}" ${inRoute?'':'disabled'}>${optionMarkup(role)}</select></label>`;
    }).join('');
    const preprodSelect=wrapper.querySelector('[data-tech-assign-role="preprod"]'),frameSelect=wrapper.querySelector('[data-tech-assign-role="frame"]'),category1Select=wrapper.querySelector('[data-tech-assign-role="category1"]'),painterSelect=wrapper.querySelector('[data-tech-assign-role="painter"]'),cadSelect=wrapper.querySelector('[data-tech-assign-role="cad"]');
    if(preprodSelect&&!preprodUnlocked)preprodSelect.disabled=true;
    if(frameSelect&&!frameUnlocked)frameSelect.disabled=true;
    if(category1Select&&!productionAssignmentAllowed(order,'category1'))category1Select.disabled=true;
    if(painterSelect&&!painterUnlocked)painterSelect.disabled=true;
    if(cadSelect&&!cadUnlocked)cadSelect.disabled=true;
    if(state.assignmentPending)wrapper.querySelectorAll('select').forEach(select=>select.disabled=true);
    for(const employee of chiefWorkbenches){
      if(![order.cadOperatorKey,order.frameTechnicianKey,order.painterKey].includes(employee.originalName))continue;
      wrapper.insertAdjacentHTML('beforeend',`<button type="button" class="btn outline" data-tech-employee-action="enter-cabinet" data-employee-id="${employee.id}">Моя работа · ${employee.specialty}</button>`);
    }
    legacy.replaceWith(wrapper);
  }

  function render(){
    state.desktop=!mobileLayout.matches;
    orderEditCalendar.closeCalendar();
    const orderEditScroll=root().querySelector('.tech-order-edit-modal')?.scrollTop;
    const route=routeFromPath(location.pathname);
    if(route.role==='technician'){state.page=route.page;if(route.orderId)state.orderId=orderById(route.orderId)?.id||route.orderId}
    if(state.page!=='orders'){mobileOrders.close({restoreFocus:false});updateOrderResults=undefined}
    try {overrides=JSON.parse(localStorage.getItem('create-dental-tech-orders')||'{}')||{}} catch {overrides={}}
    team=loadEmployees();
    try {const saved=JSON.parse(localStorage.getItem('create-dental-tech-clients')||'null');if(Array.isArray(saved))clients=saved} catch { /* Keep current directory. */ }
    const pages={'new-order':()=>orderEditModal(true),leads:()=>'<section class="chief-leads" data-chief-leads></section>',overview,orders:ordersPage,production:productionPage,pulse:pulsePage,tasks:tasksPage,requests:clientRequestsPage,detail:orderDetail,clients:clientsPage,messages:messagesPage,'staff-messages':()=>staffChat.page(),analytics:analyticsPage,team:teamPage,intake:qualityPage,quality:qualityPage,pricing:pricingPage,'cam-settings':camSettingsPage,'production-settings':productionSettingsPage,salary:salaryPage,profile:profilePage};
    const financePage=chiefFinancePages[state.page];
    const chatTop=state.page==='messages'?chiefChatPosition():null;
    if(reportIdentity!==portalToken()||!['salary','team'].includes(state.page)){payrollReport=null;reportError=false}
    if(state.page!=='salary')state.payMonth='';
    if(!['team','clients'].includes(state.page))state.directoryId='';
    const pageContent=financePage?finance.markup(financePage):(pages[state.page]||overview)();
    const view=columnViews[state.page];
    const previousLeft=view?root().querySelector(view)?.scrollLeft:0;
    scrollObserver?.disconnect();
    statusObserver?.disconnect();
    shell(pageContent+(['orders','detail'].includes(state.page)?orderEditModal():''));
    if(state.page==='pricing'&&state.priceEditor&&!mobileLayout.matches){
      root().querySelector('main .tech-heading')?.insertAdjacentHTML('afterend',catalogSearch());
    }
    adaptChiefCharts();
    const taskForm=root().querySelector('#tech-task-form');
    if(taskForm)mountTaskFiles(taskForm,tasks().find(t=>t.id===state.taskEditId),portalToken);
    if(state.page==='orders')fitJournalStatuses();
    if(view)bindColumnNavigation(previousLeft);
    if(state.page==='overview')void showTeamPhotos();
    if(state.page==='analytics')void showFinancialResult();
    const editDialog=root().querySelector('.tech-order-edit-modal');
    if(editDialog&&orderEditScroll!==undefined)editDialog.scrollTop=orderEditScroll;
    if(state.page==='leads')leadsUI.mount(root().querySelector('[data-chief-leads]'),route.leadId);
    decorateOrderMessaging();
    if(state.page==='staff-messages')queueMicrotask(()=>staffChat.mount());
    root().querySelectorAll('.tech-panel:empty').forEach(panel=>panel.remove());
    if(state.page==='salary'&&(mobileLayout.matches||state.payEditor))queueMicrotask(()=>payrollUI.load());
    if(!mobileLayout.matches&&(state.page==='team'||state.page==='salary'&&!state.payEditor)&&!payrollReport&&!reportError)queueMicrotask(readPayReport);
    if(financePage)queueMicrotask(finance.load);
    showCadFrame(root().querySelector('.cad-preview-dialog .cad-stage'),state.cadPreview?.url,'tech-cad-preview-frame');
    arrangeAssignmentFilters();
    arrangeProductionTimeline();
    if(state.page==='messages'){scrollChiefChat(chatTop);void refreshMessages()}
    if(state.page==='profile'&&!state.integration)queueMicrotask(loadIntegrationStatus);
  }
  document.addEventListener('pointerdown',event=>{
    if(!isActive()||state.page!=='pricing'||event.button!==0||state.pricingSaving)return;
    const categoryHandle=event.target.closest?.('[data-pricing-category-drag]'),categoryRow=categoryHandle?.closest('[data-pricing-category-row]');
    if(categoryHandle&&categoryRow){
      pricingCategoryPointerDrag={pointerId:event.pointerId,x:event.clientX,y:event.clientY,row:categoryRow,started:false};
      pricingCategoryDrag={from:Number(categoryRow.dataset.category)};event.preventDefault();categoryHandle.focus({preventScroll:true});categoryHandle.setPointerCapture?.(event.pointerId);return;
    }
    const handle=event.target.closest?.('[data-pricing-drag]'),row=handle?.closest('[data-pricing-row]');if(!row||handle.disabled)return;
    pricingPointerDrag={pointerId:event.pointerId,x:event.clientX,y:event.clientY,row,started:false};
    pricingDrag={category:Number(row.dataset.category),from:Number(row.dataset.option)};event.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture?.(event.pointerId);
  });
  document.addEventListener('pointermove',event=>{
    const categoryPointer=pricingCategoryPointerDrag;
    if(categoryPointer&&categoryPointer.pointerId===event.pointerId){
      if(!categoryPointer.started&&Math.hypot(event.clientX-categoryPointer.x,event.clientY-categoryPointer.y)<7)return;
      if(!categoryPointer.started){
        categoryPointer.started=true;categoryPointer.row.classList.add('is-dragging');categoryPointer.preview=document.createElement('div');categoryPointer.preview.className='tech-pricing-drag-preview';categoryPointer.preview.textContent=state.pricingDraft?.[pricingCategoryDrag.from]?.name||'Раздел прайса';root().append(categoryPointer.preview);
      }
      event.preventDefault();categoryPointer.preview.style.left=Math.max(8,Math.min(event.clientX+14,innerWidth-categoryPointer.preview.offsetWidth-8))+'px';categoryPointer.preview.style.top=Math.max(8,Math.min(event.clientY+14,innerHeight-categoryPointer.preview.offsetHeight-8))+'px';
      root().querySelectorAll('.tech-pricing-category.is-drop-before,.tech-pricing-category.is-drop-after').forEach(item=>item.classList.remove('is-drop-before','is-drop-after'));
      const target=pricingCategoryDropTarget(event.clientX,event.clientY);if(target&&Number(target.dataset.category)!==pricingCategoryDrag.from){const rect=target.getBoundingClientRect();target.classList.add(event.clientY>rect.top+rect.height/2?'is-drop-after':'is-drop-before')}
      if(event.clientY<70)window.scrollBy(0,-16);else if(event.clientY>innerHeight-70)window.scrollBy(0,16);return;
    }
    const drag=pricingPointerDrag;if(!drag||drag.pointerId!==event.pointerId)return;
    if(!drag.started&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7)return;
    if(!drag.started){
      drag.started=true;drag.row.classList.add('is-dragging');drag.preview=document.createElement('div');drag.preview.className='tech-pricing-drag-preview';
      drag.preview.textContent=state.pricingDraft?.[pricingDrag.category]?.options?.[pricingDrag.from]?.name||'Услуга';root().append(drag.preview);
    }
    event.preventDefault();
    drag.preview.style.left=Math.max(8,Math.min(event.clientX+14,innerWidth-drag.preview.offsetWidth-8))+'px';drag.preview.style.top=Math.max(8,Math.min(event.clientY+14,innerHeight-drag.preview.offsetHeight-8))+'px';
    markPricingDrop(pricingDropTarget(event.clientX,event.clientY),event.clientY);
    if(event.clientY<70)window.scrollBy(0,-16);else if(event.clientY>innerHeight-70)window.scrollBy(0,16);
  },{passive:false});
  document.addEventListener('pointerup',event=>{
    if(pricingCategoryPointerDrag?.pointerId===event.pointerId){if(pricingCategoryPointerDrag.started)finishPricingCategoryDrop(pricingCategoryDropTarget(event.clientX,event.clientY),event.clientY);else clearPricingDrag();return}
    if(!pricingPointerDrag||pricingPointerDrag.pointerId!==event.pointerId)return;
    if(pricingPointerDrag.started)finishPricingDrop(pricingDropTarget(event.clientX,event.clientY),event.clientY);else clearPricingDrag();
  });
  document.addEventListener('pointercancel',()=>{if(pricingPointerDrag||pricingCategoryPointerDrag)clearPricingDrag()});
  document.addEventListener('dragstart',event=>{
    if(!isActive()||state.page!=='production-settings')return;
    const stage=event.target.closest?.('[data-production-route-stage]');
    if(!stage||requiredProductionStageIds.includes(stage.dataset.stage)||stage.dataset.stage==='quality')return;
    productionDrag={category:Number(stage.dataset.category),option:Number(stage.dataset.option),stage:stage.dataset.stage,element:stage};
    stage.classList.add('is-dragging');
    event.dataTransfer?.setData('text/plain',stage.dataset.stage||'');
    if(event.dataTransfer)event.dataTransfer.effectAllowed='move';
  });
  document.addEventListener('dragover',event=>{
    if(!isActive()||state.page!=='production-settings'||!productionDrag)return;
    const target=event.target.closest?.('[data-production-route-stage]');
    if(!target)return;
    event.preventDefault();
    if(event.dataTransfer)event.dataTransfer.dropEffect='move';
    root().querySelectorAll('.production-route-stage.is-drop-target').forEach(item=>{if(item!==target)item.classList.remove('is-drop-target')});
    if(target!==productionDrag.element)target.classList.add('is-drop-target');
  });
  document.addEventListener('drop',event=>{
    if(!isActive()||state.page!=='production-settings'||!productionDrag)return;
    const target=event.target.closest?.('[data-production-route-stage]');
    if(!target)return;
    event.preventDefault();
    moveProductionStage(productionDrag,{category:Number(target.dataset.category),option:Number(target.dataset.option),stage:target.dataset.stage,element:target},event.clientX,event.clientY);
  });
  document.addEventListener('dragend',()=>{if(productionDrag)clearProductionDrag()});
  document.addEventListener('pointerdown',event=>{
    if(!isActive()||state.page!=='production-settings'||event.pointerType==='mouse'||event.target.closest?.('button'))return;
    const stage=event.target.closest?.('[data-production-route-stage]');
    if(!stage||requiredProductionStageIds.includes(stage.dataset.stage)||stage.dataset.stage==='quality')return;
    productionPointerDrag={category:Number(stage.dataset.category),option:Number(stage.dataset.option),stage:stage.dataset.stage,element:stage,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,started:false};
  });
  document.addEventListener('pointermove',event=>{
    const drag=productionPointerDrag;
    if(!drag||drag.pointerId!==event.pointerId)return;
    if(!drag.started&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<7)return;
    drag.started=true;
    event.preventDefault();
    drag.element.classList.add('is-dragging');
    const target=document.elementFromPoint(event.clientX,event.clientY)?.closest?.('[data-production-route-stage]');
    root().querySelectorAll('.production-route-stage.is-drop-target').forEach(item=>{if(item!==target)item.classList.remove('is-drop-target')});
    if(target&&target!==drag.element)target.classList.add('is-drop-target');
  },{passive:false});
  document.addEventListener('pointerup',event=>{
    const drag=productionPointerDrag;
    if(!drag||drag.pointerId!==event.pointerId)return;
    if(drag.started){
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest?.('[data-production-route-stage]');
      if(target)moveProductionStage(drag,{category:Number(target.dataset.category),option:Number(target.dataset.option),stage:target.dataset.stage,element:target},event.clientX,event.clientY);
      else clearProductionDrag();
    }else clearProductionDrag();
  });
  document.addEventListener('pointercancel',()=>{if(productionPointerDrag)clearProductionDrag()});
  document.addEventListener('dragstart',event=>{
    if(!isActive()||state.page!=='tasks')return;
    const card=event.target.closest('[data-task-drag]');
    if(!card)return;
    taskDragId=card.dataset.taskDrag;
    card.classList.add('is-dragging');
    event.dataTransfer?.setData('text/plain',taskDragId);
    if(event.dataTransfer)event.dataTransfer.effectAllowed='move';
  });
  document.addEventListener('dragover',event=>{
    if(!isActive()||state.page!=='tasks'||!taskDragId)return;
    const column=event.target.closest('[data-task-column]');
    if(!column)return;
    event.preventDefault();
    if(event.dataTransfer)event.dataTransfer.dropEffect='move';
    root().querySelectorAll('.task-column.is-drag-over').forEach(item=>{if(item!==column)item.classList.remove('is-drag-over')});
    column.classList.add('is-drag-over');
  });
  document.addEventListener('drop',event=>{
    if(!isActive()||state.page!=='tasks'||!taskDragId)return;
    const column=event.target.closest('[data-task-column]');
    if(!column)return;
    event.preventDefault();
    const id=event.dataTransfer?.getData('text/plain')||taskDragId,status=column.dataset.taskColumn;
    clearTaskDrag();
    void moveTaskToStatus(id,status);
  });
  document.addEventListener('dragend',()=>{if(taskDragId)clearTaskDrag()});
  bindOrderFileDrop('[data-tech-modal="order-upload"] .order-upload-dialog',queueOrderUpload,toast);
  document.addEventListener('click',async event=>{
    if(currentUser()?.role!=='technician')return;
    if(event.target.matches?.('#chief-mobile-menu[open],.chief-order-actions-sheet[open]')){event.target.close();return}
    if(event.target.closest('[data-chief-order-actions-close]')){root().querySelector('.chief-order-actions-sheet[open]')?.close();return}
    const orderMenuTrigger=event.target.closest('[data-chief-order-actions]');
    if(orderMenuTrigger){openMobileOrderActions(orderMenuTrigger);return}
    if(event.target.closest?.('[data-chief-lanes]')){
      groupedProduction=!groupedProduction;
      render();
      root().querySelector('[data-chief-lanes]')?.focus({preventScroll:true});
      return;
    }
    const view=event.target.closest?.('[data-chief-task-view]');
    if(view){
      taskListView=view.dataset.chiefTaskView==='list';
      root().querySelector('.task-board')?.classList.toggle('is-list',taskListView);
      for(const button of view.parentElement.children){
        button.classList.toggle('active',button===view);
        button.setAttribute('aria-pressed',String(button===view));
      }
      return;
    }
    const groupSummary=event.target.closest?.('.tech-nav-group>summary');
    if(groupSummary&&!mobileLayout.matches&&groupSummary.closest('#tech-sidebar.sidebar-collapsed')){
      event.preventDefault();
      const selectedGroup=groupSummary.parentElement,open=!selectedGroup.open;
      state.sidebarGroup=open?groupSummary.dataset.sidebarLabel||'':'';
      root().querySelectorAll('.tech-nav-group').forEach(group=>{group.open=group===selectedGroup&&open});
      return;
    }
    if(groupSummary){
      state.sidebarGroup='';
      groupSummary.closest('nav')?.querySelectorAll('.tech-nav-group[open]').forEach(group=>{if(!group.contains(groupSummary))group.removeAttribute('open')});
    }
    // A compact flyout is transient: clicking anywhere in the workspace
    // closes it, while clicks inside the flyout keep it available for a
    // second navigation choice.
    if(sidebarCollapsed()&&!groupSummary&&state.sidebarGroup&&!event.target.closest('.tech-nav-group')){
      state.sidebarGroup='';
      root().querySelectorAll('.tech-nav-group[open]').forEach(group=>group.removeAttribute('open'));
    }
    if(root().querySelector('.notification-panel')&&!event.target.closest('.notification-center')){closeNotificationCenter();root().querySelector('.notification-panel')?.remove()}
    if(activeOrderFilters().orderFilterOpen&&!event.target.closest('.tech-order-filter-panel')&&!event.target.closest('[data-tech-filter-panel]')){activeOrderFilters().orderFilterOpen=false;root().querySelector('.tech-order-filter-panel')?.remove()}
    if(state.taskFilterOpen&&!event.target.closest('.task-filter-panel')&&!event.target.closest('[data-task-filter-panel]')&&!event.target.closest('[data-task-create]')){state.taskFilterOpen=false;render();return}
    const staffOrder=event.target.closest('[data-tech-contact-worker]');if(staffOrder){const order=orderById(staffOrder.dataset.techContactWorker);if(order)void staffChat.openOrder(order);return}
    const historyButton=event.target.closest('.notice-toggle');
    if(historyButton){toggleNoticeHistory(historyButton);return}
    if(event.target.closest('[data-notification-toggle]')){await toggleNotificationCenter();render();return}
    const sidebarToggle=event.target.closest('[data-tech-sidebar-toggle]');
    if(sidebarToggle){try{localStorage.setItem('create-dental-sidebar-collapsed',sidebarCollapsed()?'0':'1')}catch{};render();return}
    if(event.target.closest('[data-notification-close]')){closeNotificationCenter();render();return}
    const picker=event.target.closest('#tech-task-form [data-task-picker]');
    if(picker)return openTaskPicker(picker);
    const taskCreateAction=event.target.closest('[data-task-create]');
    if(taskCreateAction){
      const action=taskCreateAction.dataset.taskCreate;
      // Clicks on the form bubble through the backdrop; only the backdrop itself dismisses it.
      if(action==='backdrop'&&event.target!==taskCreateAction)return;
      if(taskSaving)return;
      if(action==='open'){state.taskCreateOpen=true;state.taskEditId=null;state.taskFilterOpen=false}
      else if(action==='close'||action==='backdrop'){state.taskCreateOpen=false;state.taskEditId=null}
      render();
      return;
    }
    const taskEditAction=event.target.closest('[data-task-edit]');
    if(taskEditAction){
      const task=tasks().find(item=>item.id===taskEditAction.dataset.taskEdit);
      if(!task)return;
      state.taskEditId=task.id;state.taskCreateOpen=true;state.taskFilterOpen=false;render();
      return;
    }
    const taskDeleteAction=event.target.closest('[data-task-delete]');
    if(taskDeleteAction){
      const task=tasks().find(item=>item.id===taskDeleteAction.dataset.taskDelete);
      if(!task?.canDelete||taskSaving)return;
      if(!window.confirm(`Удалить задачу «${task.title||'Задача'}»?`))return;
      const next=tasks().filter(item=>item.id!==task.id);
      taskSaving=true;
      try{await savePortal('tasks',next);tasks().splice(0,tasks().length,...next);toast('Задача удалена');render()}
      catch(error){toast('Не удалось удалить задачу: '+error.message)}
      finally{taskSaving=false}
      return;
    }
    const notification=event.target.closest('[data-notification-id]');
    if(notification){
      const orderId=notification.dataset.notificationOrder,target=notification.dataset.notificationTarget,clinicId=notification.dataset.notificationClinic;
      closeNotificationCenter();
      if(notification.dataset.notificationTask){
        Object.assign(state,{taskSearch:'',taskEmployeeFilter:'',taskPriorityFilter:'',taskStatusFilter:'',taskFilterOpen:false});
        return openTaskNotice(notification.dataset.notificationTask,{tasks,isActive,setPage,toast});
      }
      if(target==='messages'){
        if(clinicId)state.activeConversation=clinicId;
        state.mobileConversationOpen=true;
        state.conversationMessages=[];setPage('messages');
      }else if(target==='clients')setPage('clients');
      else if(target==='profile'){state.integration=null;setPage('profile')}
      else if(orderId&&orderById(orderId)){state.orderId=orderId;setPage('detail')}
      else setPage('overview');
      return;
    }
    const messageFile=event.target.closest('[data-chief-chat-file]');
    if(messageFile){try{await downloadClinicMessageFile(messageFile.dataset.chiefChatFile)}catch(error){toast(error.message)}return}
    const retryMessage=event.target.closest('[data-tech-message-retry]');
    if(retryMessage&&state.activeConversation){
      retryMessage.disabled=true;try{const response=await fetch(`/api/chief/conversations/${encodeURIComponent(state.activeConversation)}/retry/${encodeURIComponent(retryMessage.dataset.techMessageRetry)}`,{method:'POST',headers:{'X-Portal-Token':portalToken()}});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось отправить сообщение');await refreshMessages();toast('Сообщение доставлено')}catch(error){toast(error.message)}finally{retryMessage.disabled=false}return;
    }
    if(event.target.closest('[data-tech-message-attachment="remove"]')){state.messageAttachment=null;render();return}
    if(event.target.closest('[data-tech-message-order-clear]')){state.messageOrderId='';render();return}
    const orderReply=event.target.closest('[data-tech-reply-order]');
    if(orderReply){const order=orderById(orderReply.dataset.techReplyOrder);if(order){state.messageOrderId=order.id;render();root().querySelector('#chief-chat-form input[name="text"]')?.focus()}return}
    const conversation=event.target.closest('[data-tech-conversation]');
    if(event.target.closest('[data-chief-chat-back]')){
      state.mobileConversationOpen=false;
      render();
      root().querySelector('.chief-messages .contact.active')?.focus({preventScroll:true});
      return;
    }
    if(conversation){
      state.mobileConversationOpen=true;
      selectChiefConversation(conversation.dataset.techConversation);
      render();return;
    }
    const orderSort=event.target.closest('[data-tech-order-sort]');
    if(orderSort){const key=orderSort.dataset.techOrderSort;state.orderSortDirection=state.orderSortKey===key&&state.orderSortDirection==='asc'?'desc':'asc';state.orderSortKey=key;render();return}
    const orderView=event.target.closest('[data-tech-order-view]');
    if(orderView){state.orderDisplayMode=orderView.dataset.techOrderView==='list'?'list':'grouped';try{localStorage.setItem('create-dental-order-display-mode',state.orderDisplayMode)}catch{}render();return}
    const orderGroupToggle=event.target.closest('[data-tech-order-group-toggle]');
    if(orderGroupToggle){
      const groupId=orderGroupToggle.dataset.techOrderGroupToggle;
      state.expandedOrderGroups[groupId]=!state.expandedOrderGroups[groupId];
      updateOrderResults?.();
      root().querySelector('[data-tech-order-group-toggle="'+CSS.escape(groupId)+'"]')?.focus({preventScroll:true});
      return;
    }
    const orderParentOpen=event.target.closest('[data-tech-order-parent]');
    if(orderParentOpen&&(!event.target.closest('button')||event.target.closest('button')===orderParentOpen)){if(orderParentOpen.matches('a[href]')&&(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey))return;event.preventDefault();state.orderId=orderParentOpen.dataset.techOrderParent;state.detailReturnPage='orders';setPage('detail');return}
    const orderFilterButton=event.target.closest('[data-tech-filter-panel]');
    if(orderFilterButton){
      const action=orderFilterButton.dataset.techFilterPanel,filterState=activeOrderFilters();
      if(action==='toggle')filterState.orderFilterOpen=!filterState.orderFilterOpen;
      else if(action==='close')filterState.orderFilterOpen=false;
      else if(action==='reset'){filterState.orderClinicFilter='';filterState.orderMonthFilter='';filterState.orderDoctorFilter='';filterState.orderEmployeeFilter='';filterState.orderWorkFilter='';filterState.orderFilterOpen=false;}
      render();
      return;
    }
    const taskFilterButton=event.target.closest('[data-task-filter-panel]');
    if(taskFilterButton){
      const action=taskFilterButton.dataset.taskFilterPanel;
      if(action==='toggle')state.taskFilterOpen=!state.taskFilterOpen;
      else if(action==='close')state.taskFilterOpen=false;
      else if(action==='reset'){state.taskEmployeeFilter='';state.taskStatusFilter='';state.taskPriorityFilter='';state.taskFilterOpen=false}
      render();
      return;
    }
    const qualityFilter=event.target.closest('[data-tech-quality-filter]');
    if(qualityFilter){state.qualityFilter=qualityFilter.dataset.techQualityFilter||'all';render();return}
    const requestFilter=event.target.closest('[data-tech-request-filter]');
    if(requestFilter){state.requestFilter=requestFilter.dataset.techRequestFilter||'all';render();return}
    const clientRequestAction=event.target.closest('[data-tech-client-request]');
    if(clientRequestAction){
      const action=clientRequestAction.dataset.techClientRequest,id=clientRequestAction.dataset.requestId;
      if(action==='delete'){
        const request=clientRequests().find(item=>item.id===id);
        if(!request||!await confirmClientRequestDeletion(request))return;
      }
      const cardButtons=clientRequestAction.closest('.tech-request-card').querySelectorAll('[data-tech-client-request]');
      cardButtons.forEach(button=>{button.disabled=true});
      try{
        const response=await fetch(`/api/client-requests/${encodeURIComponent(id)}${action==='delete'?'':`/${action}`}`,{method:action==='delete'?'DELETE':'POST',headers:{'X-Portal-Token':portalToken()}});
        const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось обработать запрос');
        if(action==='delete'){
          const list=clientRequests();list.splice(0,list.length,...data.clientRequests);
        }else if(data.portal){
          if(Array.isArray(data.portal.orders))orders.splice(0,orders.length,...data.portal.orders);
          if(data.portal.orderOverrides){overrides=data.portal.orderOverrides;localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides))}
          if(Array.isArray(data.portal.clientRequests)){const list=clientRequests();list.splice(0,list.length,...data.portal.clientRequests)}
          if(Array.isArray(data.portal.orderHistory)){const history=orderHistory();history.splice(0,history.length,...data.portal.orderHistory)}
        }
        toast(action==='delete'?'Запрос удалён':action==='approve'?'Запрос одобрен, заказ обновлён':'Запрос отклонён, заказ не изменён');
        if(action==='delete')root().querySelector('#tech-request-search')?.focus({preventScroll:true});
      }catch(error){toast(error.message)}finally{cardButtons.forEach(button=>{button.disabled=false})}
      return;
    }
    const botAction=event.target.closest('[data-tech-bot-action]');
    if(botAction){
      const action=botAction.dataset.techBotAction;
      if(action==='refresh'){state.integration=null;await loadIntegrationStatus();return}
      botAction.disabled=true;
      try{
        const body={action};if(botAction.dataset.requestId)body.requestId=botAction.dataset.requestId;if(botAction.dataset.clinicId)body.clinicId=botAction.dataset.clinicId;
        const response=await fetch('/api/integrations/telegram',{method:'POST',headers:{'Content-Type':'application/json','X-Portal-Token':portalToken()},body:JSON.stringify(body)});
        const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось выполнить действие');
        state.integration=data.status||{};
        if(action==='approve-binding'){const portalResponse=await fetch('/api/portal',{headers:{'X-Portal-Token':portalToken()},cache:'no-store'});if(portalResponse.ok){const portal=await portalResponse.json();if(Array.isArray(portal.clients)){clients=portal.clients;localStorage.setItem('create-dental-tech-clients',JSON.stringify(clients))}}}
        render();toast(action==='approve-binding'?'Чат подключён, код безопасности обновлён':action==='reject-binding'?'Запрос отклонён':'Чат отключён');
      }catch(error){toast(error.message)}finally{botAction.disabled=false}
      return;
    }
    const profileAvatar=event.target.closest('[data-tech-profile-avatar]');
    if(profileAvatar?.dataset.techProfileAvatar==='remove'){
      saveChiefProfile({avatar:''},'Аватар удалён').catch(error=>toast(error.message));
      return;
    }
    const employeeAction=event.target.closest('[data-tech-employee-action]');
    if(employeeAction){
      const action=employeeAction.dataset.techEmployeeAction;
      const id=employeeAction.dataset.employeeId;
      const employee=team.find(item=>item.id===id);
      if(action==='enter-cabinet'){
        employeeAction.disabled=true;
        try{
          await authRequest('worker-access',{employeeId:id});
          location.replace('/worker');
        }catch(error){employeeAction.disabled=false;toast(error.message)}
        return;
      }
      if(action==='new')state.editEmployeeId='new';
      else if(action==='edit'&&employee)state.editEmployeeId=id;
      else if(action==='cancel')state.editEmployeeId=null;
      else if(action==='disable'&&employee&&employee.status==='active'){employee.status='disabled';saveTeam().catch(()=>{})}
      else if(action==='enable'&&employee&&employee.status==='disabled'){employee.status='active';saveTeam().catch(()=>{})}
      else if(action==='fire'&&employee&&employee.status!=='fired')state.confirmFireId=id;
      else if(action==='cancel-fire')state.confirmFireId=null;
      else if(action==='delete'&&employee&&!employee.deleted)state.confirmEmployeeDeleteId=id;
      else if(action==='cancel-delete')state.confirmEmployeeDeleteId=null;
      else if(action==='confirm-delete'&&employee&&!employee.deleted){
        for(const order of allOrders().filter(order=>[order.assigneeKey,order.cadOperatorKey,order.preprodTechnicianKey,order.frameTechnicianKey,order.painterKey,order.ceramicistKey].includes(employee.originalName)&&!['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(order.stage))){
          overrides[order.id]={...(overrides[order.id]||{}),assignee:'',cadOperator:'',preprodTechnician:'',technician:'',frameTechnician:'',painter:'',ceramicist:'',cadOperatorStatus:'',preprodTechnicianStatus:'',technicianStatus:'',frameTechnicianStatus:'',painterStatus:'',ceramicistStatus:'',stage:'Ожидает распределения'};
        }
        localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
        savePortal('orderOverrides',overrides).catch(error=>toast('Не удалось сохранить заказы на сервере: '+error.message));
        employee.status='fired';employee.deleted=true;
        saveTeam().catch(()=>{});
        state.confirmEmployeeDeleteId=null;
        if(state.editEmployeeId===id)state.editEmployeeId=null;
      }
      else if(action==='confirm-fire'&&employee&&employee.status!=='fired'){
        for(const order of allOrders().filter(order=>[order.assigneeKey,order.cadOperatorKey,order.frameTechnicianKey,order.painterKey].includes(employee.originalName)&&!['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(order.stage))){
          overrides[order.id]={...(overrides[order.id]||{}),assignee:'',stage:'Ожидает распределения'};
        }
        localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
        savePortal('orderOverrides',overrides).catch(error=>toast('Не удалось сохранить заказы на сервере: '+error.message));
        employee.status='fired';
        saveTeam().catch(()=>{});
        state.confirmFireId=null;
        if(state.editEmployeeId===id)state.editEmployeeId=null;
      }
      render();
      if(mobileLayout.matches&&(action==='edit'||action==='new'))root().querySelector('.tech-client-editor')?.scrollIntoView({block:'start'});
      return;
    }
    const clientAction=event.target.closest('[data-tech-client-action]');
    if(clientAction){
      const action=clientAction.dataset.techClientAction;
      const id=clientAction.dataset.clientId;
      if(action==='enter-cabinet'){
        clientAction.disabled=true;
        try{
          await authRequest('clinic-access',{clinicId:id});
          location.replace('/clinic');
        }catch(error){clientAction.disabled=false;toast(error.message)}
        return;
      }
      if(action==='copy-telegram-code'){
        const telegramCode=clientAction.dataset.telegramCode;
        if(telegramCode){await copyText(telegramCode);toast(`Код Telegram ${telegramCode} скопирован`)}
      }
      else if(action==='new')state.editClientId='new';
      else if(action==='edit')state.editClientId=id;
      else if(action==='cancel')state.editClientId=null;
      else if(action==='approve'){const client=clients.find(item=>item.id===id);if(client){client.approved=true;saveClients();toast('Доступ клиники подтверждён')}}
      else if(action==='delete')state.confirmDeleteId=id;
      else if(action==='cancel-delete')state.confirmDeleteId=null;
      else if(action==='confirm-delete'){
        const client=clients.find(item=>item.id===id);
        if(client){client.deleted=true;saveClients()}
        state.confirmDeleteId=null;
        if(state.editClientId===id)state.editClientId=null;
      }
      render();
      if(mobileLayout.matches&&(action==='edit'||action==='new'))root().querySelector('.tech-client-editor')?.scrollIntoView({block:'start'});
      return;
    }
    const dateControl=event.target.closest('#tech-order-edit-form [data-finance-calendar]');
    orderEditCalendar.dismissCalendarOutside(event.target);
    if(dateControl){orderEditCalendar.activateCalendar(dateControl);return;}
    const toothControl=event.target.closest('#tech-order-edit-form :is([data-edit-tooth],[data-edit-clear-teeth],[data-edit-jaw-toggle])');
    if(toothControl){if(!editOrderSaving)changeEditTeeth(toothControl);return;}
    const modal=event.target.closest('[data-tech-modal]');
    if(event.target===modal&&modal?.dataset.techModal==='quality-rework'){closeQualityRework();return}
    if(modal&&event.target===modal){if(editOrderSaving)return;if(modal.dataset.techModal==='cad-preview'){cadPreviewRequest++;if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url)}state.editOrderId=null;state.editOrderVariants=null;state.confirmOrderDeleteId=null;state.orderUpload=null;state.cadPreview=null;render();return}
      const orderAction=event.target.closest('[data-tech-order-action]');
    if(orderAction){
      orderAction.closest('.chief-order-actions-sheet[open]')?.close();
      const action=orderAction.dataset.techOrderAction,id=orderAction.dataset.id;
      if(action==='record-payment'){
        finance.openPayment(id);
        setPage('finance-journal');
        return;
      }
      if(action==='message-clinic'){
        const order=orderById(id);
        if(!order)return;
        selectChiefConversation(order.clinicId||'');
        state.messageOrderId=order.id;
        state.mobileConversationOpen=true;
        state.conversationMessages=[];
        setPage('messages');
        return;
      }
      if(action==='parent-send-delivery'){
        const parent=orderById(id),works=parent?.serviceWorks||[];
        if(state.deliverySending||!works.length||!works.every(work=>productionReadyForDelivery(work)))return;
        state.deliverySending=true;render();
        try{const response=await fetch(`/api/orders/${encodeURIComponent(id)}/delivery`,{method:'POST',headers:{'X-Portal-Token':portalToken()}});const result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось передать заказ в доставку');await refreshProduction();toast('Весь заказ передан в доставку.');}
        catch(error){toast(error.message)}finally{state.deliverySending=false;render()}return;
      }
      if(action==='parent-send-milling'){toast('Фрезеровкой управляет назначенный CAM-оператор в своём кабинете.');return;}
      if(action==='print-order'){const order=orderById(id);if(order)openOrderPrint({order,toothChart,logo});return}
      if(action==='send-milling'||action==='milling-complete'){toast('Фрезеровкой управляет назначенный CAM-оператор в своём кабинете.');return;}
      if(action==='open-cad-page'){
        const fileId=orderAction.dataset.fileId;if(!fileId||orderAction.disabled)return;
        const popup=window.open('about:blank','_blank');if(popup)popup.opener=null;
        orderAction.disabled=true;orderAction.setAttribute('aria-busy','true');
        try{
          const previewUrl=await loadCadPreviewLink(id,fileId);
          if(popup&&!popup.closed)popup.location.replace(previewUrl);else window.location.assign(previewUrl);
        }catch(error){popup?.close();toast(error.message||'Не удалось открыть CAD')}
        finally{orderAction.disabled=false;orderAction.removeAttribute('aria-busy')}
        return;
      }
      if(action==='open-cad'){
        const fileId=orderAction.dataset.fileId,order=orderById(id);
        if(!fileId||!order)return;
        const requestId=++cadPreviewRequest;
        state.cadPreview={orderId:id,fileId,name:'Загрузка CAD…',html:'',url:''};render();
        try{
          // Keep CAD on its signed same-origin URL. A blob: wrapper breaks
          // relative scripts/assets used by the modelling viewer.
          const url=await loadCadPreviewSource(id,fileId);
          if(requestId!==cadPreviewRequest||!state.cadPreview||state.cadPreview.fileId!==fileId)return;
          state.cadPreview={orderId:id,fileId,name:orderFilesState.files.find(file=>file.id===fileId)?.name||'CAD',html:'',url};render()
        }
        catch(error){if(requestId!==cadPreviewRequest)return;state.cadPreview=null;toast(error.message||'Не удалось открыть CAD');render()}
        return;
      }
      if(action==='close-cad'){cadPreviewRequest++;if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null;render();return}
      if(action==='toggle-paid'){
        const order=orders.find(item=>item.id===id);
        if(order)await saveOrderRecord(id,order.paidAt?{paidAt:'',paidAmount:0,paymentStatus:'Не оплачено'}:{paidAt:new Date().toISOString(),paidAmount:orderAmountValue(order)??0,paymentStatus:'Оплачено'});
        return;
      }
      if(action==='disk'){
        const popup=window.open('about:blank','_blank');
        if(popup)popup.opener=null;
        try{
          const result=await loadOrderFiles(id);
          if(!result.folderUrl)throw new Error('Папка заказа недоступна');
          if(popup)popup.location.replace(result.folderUrl);
          else window.open(result.folderUrl,'_blank','noopener');
        }catch(error){if(popup)popup.close();toast('Не удалось открыть папку: '+error.message)}
        return;
      }
      if(action==='edit'){
        const order=orderById(id);
        if(!order)return;
        const fallback={toothMode:order.toothMode||'Одиночка',bridgeRanges:order.bridgeRanges||[],selectedTeeth:order.teeth||[],work:order.work,workOption:order.material};
        if(variantNeedsNoTeeth(fallback)&&order.quantity)fallback.units=order.quantity;
        state.editOrderId=id;
        const stored=orders.find(item=>item.id===id)||orders.find(item=>item.clinicOrder?.id===id)?.clinicOrder||order;
        state.editOrderVariants=orderVariants({...stored,variants:stored.variants?.length?stored.variants:[fallback]}).map(createEditVariant);
        editOrderFields=Object.fromEntries(['patient','birth','shade','date','comment'].map(key=>[key,order[key]??'']));
        state.confirmOrderDeleteId=null;render();return;
      }
      if(action==='cancel-create'){if(!editOrderSaving){newOrderDraft=null;setPage('orders')}return}
      if(action==='add-edit-variant'){
        if(editOrderSaving)return;
        if(editorVariants().length>=10)return toast('В одном заказе можно добавить до 10 услуг');
        editorVariants().push(createEditVariant({work:'',workOption:''},-1));
        render();return;
      }
      if(action==='remove-edit-variant'){
        if(editOrderSaving)return;
        if(editorVariants().length<=1)return toast('Оставьте хотя бы одну услугу');
        editorVariants().splice(Number(orderAction.dataset.index),1);
        render();return;
      }
      if(action==='delete'){state.confirmOrderDeleteId=id;state.editOrderId=null;state.editOrderVariants=null;render();return}
      if(action==='open-upload'){state.orderUpload={orderId:id||state.orderId,uploading:false,files:[]};render();return}
      if(action==='start-upload'){startOrderUpload();return}
      if(action==='remove-upload'){removeUploadQueueItem(state.orderUpload,Number(orderAction.dataset.index));render();return}
      if(action==='close-upload'){state.orderUpload=null;render();return}
      if(action==='close-modal'){if(editOrderSaving)return;state.editOrderId=null;state.editOrderVariants=null;state.confirmOrderDeleteId=null;render();return}
      if(action==='confirm-delete'){deleteOrderRecord(id);state.confirmOrderDeleteId=null;return}
    }
    const action=event.target.closest('[data-tech-action]');
    if(action){
      const id=action.dataset.id;
      const order=id&&orderById(id);
      if(action.dataset.techAction==='menu'){
        if(!mobileLayout.matches)return;
        const menu=root().querySelector('#chief-mobile-menu');
        if(menu&&!menu.open){
          menu.showModal();
          action.setAttribute('aria-expanded','true');
          menu.addEventListener('close',()=>action.setAttribute('aria-expanded','false'),{once:true});
        }
        return;
      }
      if(action.dataset.techAction==='menu-close'){root().querySelector('#chief-mobile-menu[open]')?.close();return}
      if(action.dataset.techAction==='cancel-quality-rework'){closeQualityRework();return}
      if(!order)return;
      if(action.dataset.techAction==='approve-draft'){
        if(order.parentOrderId||confirmingOrderId)return;
        confirmingOrderId=id;action.disabled=true;action.textContent='Подтверждаем…';
        try{
          const response=await fetch(`/api/orders/${encodeURIComponent(id)}/confirm`,{method:'POST',headers:{'X-Portal-Token':portalToken()}});
          const result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось подтвердить заказ');
          const data=await loadPortal('compact');
          if(Array.isArray(data.orders))orders.splice(0,orders.length,...data.orders);
          overrides=data.orderOverrides||{};localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
          if(Array.isArray(data.orderHistory)){const history=orderHistory();history.splice(0,history.length,...data.orderHistory)}
          toast(order.serviceWorks?.length?'Заказ подтверждён. Все новые подзаказы переведены на этап «Приём / Доставка».':'Заказ подтверждён и переведён на этап «Приём / Доставка».');
        }catch(error){toast(error.message)}
        finally{confirmingOrderId='';render()}
        return;
      }
      if(['approve','approve-final'].includes(action.dataset.techAction)&&order.stage==='Контроль качества'){
        if(event.detail>1)return;
        const request=order.qualityRequest,qualityApprovedAt=new Date().toISOString(),final=request?.kind==='final';
        if((action.dataset.techAction==='approve-final')!==final)return;
        if(action.dataset.qualityKind!==undefined&&action.dataset.qualityKind!==(request?.kind||''))return;
        if(state.qualitySavingId||qualityDraft?.saving)return;
        state.qualitySavingId=id;action.disabled=true;
        const change=qualityApprovalChange(order,action.dataset.qualityKind??request?.kind??'',qualityApprovedAt);
        if(!change){state.qualitySavingId='';return}
        try{
          const decision=request?.kind?{qualityDecision:{kind:request.kind,result:'approved',at:qualityApprovedAt,requestedAt:request.requestedAt||'',reasonCategory:'',reason:''}}:{};
          const next={...overrides,[id]:{...overrides[id],...change,...decision}};
          await savePortal('orderOverrides',next);overrides=next;
          localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
          toast(final?(order.parentOrderId?'Финальная ОТК пройдена. Подзаказ готов.':'Финальная ОТК пройдена. Заказ передан на доставку.'):change.qualityRequest?.kind==='final'?'ОТК эстетиста принята. Заказ ожидает отдельной финальной ОТК.':'Работа принята.');
        }catch(error){toast('Не удалось принять работу: '+error.message)}
        finally{state.qualitySavingId='';render()}
        return;
      }
      if(action.dataset.techAction==='rework'&&order.stage==='Контроль качества'){
        if(qualityDraft?.saving){toast('Отправляем возврат на доработку');return}
        qualityDraft={orderId:id,requestAt:order.qualityRequest?.requestedAt,kind:order.qualityRequest?.kind,category:'',reason:'',files:[],error:'',saving:false};state.qualityReworkOrderId=id;render();return;
      }
      if(action.dataset.techAction==='rework-resume'&&order.stage==='На доработке')saveOrder(id,{stage:order.reworkKind==='preprod'?'Препрод':'Изготовление',manufacturingStatus:order.reworkKind==='preprod'?'':order.reworkKind==='esthetic'?manufacturingStatuses[1]:manufacturingStatuses[0],preprodTechnicianStatus:order.reworkKind==='preprod'?'Принял работу':'',technicianStatus:'В работе'});
      return;
    }
    const calendar=event.target.closest('[data-tech-calendar-action]');
    if(calendar){
      const action=calendar.dataset.techCalendarAction;
      if(action==='mode'){
        fullCalendar=!(fullCalendar||state.deadlineDay==null);
        state.deadlineDay??=1;
      }
      else if(action==='day')state.deadlineDay=Number(calendar.dataset.value);
      else if(action==='all'){
        state.orderDueFilter=calendar.dataset.value;state.filter='Все';state.search='';setPage('orders');return;
      }
      else{
        state.deadlineMonth=new Date(state.deadlineMonth.getFullYear(),state.deadlineMonth.getMonth()+(action==='next'?1:-1),1);
        state.deadlineDay=null;
      }
      render();
      return;
    }
    const month=event.target.closest('[data-tech-month]');
    if(month){state.month=Number(month.dataset.techMonth);render();return}
    const metric=event.target.closest('[data-tech-metric]');
    if(metric){
      if(state.metric===metric.dataset.techMetric)return;
      state.metric=metric.dataset.techMetric;
      const panel=metric.closest('.tech-chart');
      const template=document.createElement('template');
      template.innerHTML=chart();
      const next=template.content;
      panel.querySelector('.tech-panel-heading p').textContent=next.querySelector('.tech-panel-heading p').textContent;
      for(const button of panel.querySelectorAll('[data-tech-metric]')){
        button.classList.toggle('active',button===metric);
        button.setAttribute('aria-pressed',String(button===metric));
      }
      panel.querySelector('.chief-empty-chart')?.remove();
      const emptyChart=next.querySelector('.chief-empty-chart');
      if(emptyChart)panel.querySelector('.tech-bars').before(emptyChart);
      if(!mobileLayout.matches){
        panel.querySelector('.tech-bars').replaceWith(next.querySelector('.tech-bars'));
        return;
      }
      const bars=next.querySelectorAll('.tech-bar');
      panel.querySelectorAll('.tech-bar').forEach((bar,index)=>{
        bar.title=bars[index].title;
        bar.querySelector('.tech-month-value').textContent=bars[index].querySelector('.tech-month-value').textContent;
        const fill=bar.querySelector('i');
        fill.style.setProperty('--bar-offset',bars[index].querySelector('i').style.getPropertyValue('--bar-offset'));
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const value=bar.querySelector('.tech-month-value');
          for(const animation of value.getAnimations())animation.cancel();
          value.animate([{opacity:.35},{opacity:1}],{duration:480,delay:index*32,fill:'backwards',easing:'ease-out'});
        }
      });
      return;
    }
    const sort=event.target.closest('[data-tech-sort]');
    if(sort){state.sort=sort.dataset.techSort;render();return}
    const filter=event.target.closest('[data-tech-filter]');
    if(filter){
      state.filter=filter.dataset.techFilter;render();
      const active=root().querySelector('.chief-status-strip > [aria-pressed="true"]')||root().querySelector('.chief-more-trigger');
      active?.focus({preventScroll:true});return;
    }
    const employeeFilter=event.target.closest('[data-tech-employee-filter]');
    if(employeeFilter){state.employeeFilter=employeeFilter.dataset.techEmployeeFilter;render();return}
    if(event.target.closest('[data-tech-date-filter-clear]')){state.orderDueFilter='';render();return}
    const review=event.target.closest('[data-review-request],[data-review-order],[data-review-start],[data-review-back],[data-clinic-card]');
    if(review){
      if(review.dataset.clinicCard){setPage('clients');state.directoryId=review.dataset.clinicCard}
      if(review.dataset.reviewRequest)state.reviewRequest=review.dataset.reviewRequest;
      state.reviewing=!!review.dataset.reviewStart;
      state.reviewOrder=review.dataset.reviewStart||review.dataset.reviewOrder||state.reviewOrder;
      render();return;
    }
    if(event.target.closest('[data-pay-view]')){state.payEditor=!state.payEditor;payrollReport=null;reportError=false;render();return}
    const directory=event.target.closest('[data-directory-id]');
    if(directory&&!event.target.closest('[data-tech-client-action]')){
      state.directoryId=directory.dataset.directoryId;render();window.scrollTo(0,0);return;
    }
    const deskTab=event.target.closest('[data-desk-tab]');
    if(deskTab){
      state.directoryTab=deskTab.dataset.deskTab;state.clientSearch='';render();return;
    }
    if(event.target.closest('[data-export-metrics]')){
      exportRows('Финансовые результаты',[[monthName(state.month),analyticsYear,state.technician],...[...root().querySelectorAll('.tech-revenue-kpis>*,.tech-chart .tech-bar')].map(e=>e.innerText.split('\\n'))]);return;
    }
    if(event.target.closest('[data-desk-export]')){
      const table=root().querySelector('main .desk-table');
      if(table)exportRows(root().querySelector('main h1').textContent,[...table.rows].filter(row=>!row.hidden).map(row=>[...row.cells].map(cell=>cell.innerText.replaceAll('\n',' '))));
      return;
    }
    if(event.target.closest('[data-price-view]')){state.priceEditor=!state.priceEditor;render();return}
    if(event.target.closest('[data-add-service]')){
      const group=root().querySelector('[data-service-group]').value;
      if(!group){
        const el=root().querySelector('[data-service-group]');
        el.options[0].textContent='Выберите раздел для услуги';
        el.focus();toast('Выберите раздел и нажмите «Добавить услугу»');return;
      }
      state.priceEditor=true;render();
      root().querySelector(`[data-tech-pricing-action="add"][data-category="${group}"]`)?.click();return;
    }
    const pricingAction=event.target.closest('[data-tech-pricing-action]');
    if(pricingAction&&pricingAction.dataset.techPricingAction==='edit-category'){
      const categoryIndex=Number(pricingAction.dataset.category);
      state.pricingEditingCategories[categoryIndex]=state.pricingEditingCategories[categoryIndex]!==true;render();
      if(state.pricingEditingCategories[categoryIndex])queueMicrotask(()=>root().querySelector(`[data-pricing-category-name][data-category="${categoryIndex}"]`)?.focus());
      return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='edit'){
      state.priceEditor=true;
      const categoryIndex=Number(pricingAction.dataset.category),optionIndex=Number(pricingAction.dataset.option),rowKey=categoryIndex+':'+optionIndex;
      state.pricingEditingRows[rowKey]=state.pricingEditingRows[rowKey]!==true;render();
      if(state.pricingEditingRows[rowKey])queueMicrotask(()=>root().querySelector(`[data-pricing-field="name"][data-category="${categoryIndex}"][data-option="${optionIndex}"]`)?.focus());
      return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='download-pdf'){
      openPricePrint({catalog:state.pricingDraft||workCatalog,logo:`${assets}create-dental-logo-print.png`,onError:()=>toast('Не удалось открыть печать прайса. Обновите страницу и повторите попытку.')});
      return;
    }

    if(pricingAction&&pricingAction.dataset.techPricingAction==='add-promo'){
      if(!state.promoCodesDraft)return;
      state.promoCodesDraft.push({code:'',name:'',active:true,prices:{},clinicIds:[]});state.promoOpenIndex=state.promoCodesDraft.length-1;render();return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='remove-promo'){
      const index=Number(pricingAction.dataset.promoIndex);state.promoCodesDraft?.splice(index,1);if(state.promoOpenIndex===index)state.promoOpenIndex=-1;else if(state.promoOpenIndex>index)state.promoOpenIndex--;render();return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='save-promos'){
      const normalized=(state.promoCodesDraft||[]).map(item=>({...item,orderLimit:item.orderLimit==null||item.orderLimit===''?null:Number(item.orderLimit),code:String(item.code||'').trim().toUpperCase(),name:String(item.name||'').trim(),active:item.active!==false,clinicIds:[...new Set(item.clinicIds||[])],prices:Object.fromEntries(Object.entries(item.prices||{}).filter(([,price])=>(typeof price==='number'||typeof price==='string'&&price.trim()!=='')&&Number.isFinite(Number(price))&&Number(price)>=0&&Number(price)<=100000000).map(([key,price])=>[key,Number(price)]))}));
      if(normalized.some(item=>!/^[A-Z0-9_-]{2,40}$/.test(item.code)))return toast('Промокод должен содержать 2–40 латинских букв, цифр, дефисов или подчёркиваний');
      if(new Set(normalized.map(item=>item.code)).size!==normalized.length)return toast('Промокоды должны быть уникальными');
      if(normalized.some(item=>item.orderLimit!=null&&(!Number.isSafeInteger(item.orderLimit)||item.orderLimit<1)))return toast('Введите целое положительное число или оставьте лимит пустым');
      state.promoCodesSaving=true;render();
      try{await savePortal('promoCodes',normalized);onPromoCodesUpdate(normalized);state.promoCodesDraft=null;toast('Промокоды и клиники сохранены')}catch(error){toast('Не удалось сохранить промокоды: '+error.message)}finally{state.promoCodesSaving=false;render()}
      return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='add-category'){
      if(!state.pricingDraft)return;
      const categoryIndex=state.pricingDraft.push({name:'',options:[]})-1;
      state.pricingEditingCategories[categoryIndex]=true;
      state.pricingAddingCategory=categoryIndex;render();
      queueMicrotask(()=>root().querySelector(`[data-pricing-category-name][data-category="${categoryIndex}"]`)?.focus());
      return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='add'){
      const categoryIndex=Number(pricingAction.dataset.category),category=state.pricingDraft?.[categoryIndex];
      if(category){const optionIndex=category.options.push({name:'',price:0,productionDays:null})-1;state.pricingEditingRows[categoryIndex+':'+optionIndex]=true;state.pricingAddingCategory=categoryIndex;render();queueMicrotask(()=>root().querySelector(`[data-pricing-field="name"][data-category="${categoryIndex}"][data-option="${optionIndex}"]`)?.focus())}
      return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='remove'){
      const category=state.pricingDraft?.[Number(pricingAction.dataset.category)],index=Number(pricingAction.dataset.option);
      const option=category?.options?.[index];
      if(!category||!option)return;
      if(String(option.name||'').trim()&&!window.confirm(`Удалить услугу «${option.name}»? Она исчезнет из прайса после сохранения.`))return;
      category.options.splice(index,1);
      render();return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='remove-category'){
      const category=state.pricingDraft?.[Number(pricingAction.dataset.category)];
      if(!category)return;
      const categoryLabel=String(category.name||'').trim()||'без названия';
      const serviceNote=category.options?.length?` Вместе с ним будут удалены услуги: ${category.options.length}.`:' '; 
      if(!window.confirm(`Удалить раздел «${categoryLabel}»?${serviceNote} Изменение вступит в силу после сохранения.`))return;
      state.pricingDraft.splice(Number(pricingAction.dataset.category),1);
      render();return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='save'){
      const unnamedCategory=state.pricingDraft?.find(category=>!String(category.name||'').trim());
      if(unnamedCategory)return toast('Укажите название нового раздела прайса');
      const unnamed=state.pricingDraft?.flatMap(category=>category.options).find(option=>!String(option.name||'').trim());
      if(unnamed)return toast('Укажите название каждой услуги прайса');
      if(!state.pricingDraft)return;
      const invalidDeadline=[...root().querySelectorAll('[data-pricing-field="days"]')].find(input=>!input.validity.valid);
      if(invalidDeadline){invalidDeadline.reportValidity();return toast('Срок — целое число от 0 до 365 рабочих дней')}
      if(state.pricingDraft.some(category=>category.options.some(option=>option.productionDays!==null&&option.productionDays!==undefined&&(!Number.isInteger(option.productionDays)||option.productionDays<0||option.productionDays>365))))return toast('Срок — целое число от 0 до 365 рабочих дней');
      state.pricingSaving=true;render();
      try{await savePortal('workCatalog',state.pricingDraft);workCatalog.splice(0,workCatalog.length,...structuredClone(state.pricingDraft));state.pricingDraft=null;state.pricingOrderChanged=false;state.pricingEditingRows={};state.pricingEditingCategories={};toast('Названия услуг, цены и сроки сохранены для кабинета и Telegram-бота')}catch(error){toast('Не удалось сохранить цены и сроки: '+error.message)}finally{state.pricingSaving=false;render()}
      return;
    }
    if(pricingAction&&pricingAction.dataset.techPricingAction==='save-delivery'){
      if(!state.deliverySettingsDraft)return;
      if(state.urgencyInvalid)return toast('Укажите корректный процент срочности');
      const freeThreshold=Math.max(0,Number(state.deliverySettingsDraft.freeThreshold)||0),fee=Math.max(0,Number(state.deliverySettingsDraft.fee)||0),saved={...state.deliverySettingsDraft,freeThreshold,fee};
      state.deliverySettingsSaving=true;render();
      try{await savePortal('deliverySettings',saved);onDeliverySettingsUpdate(saved);state.deliverySettingsDraft=null;toast('Условия доставки сохранены для новых заказов')}catch(error){toast('Не удалось сохранить условия доставки: '+error.message)}finally{state.deliverySettingsSaving=false;render()}
      return;
    }
    const productionContext=event.target.closest('[data-production-context]');
    if(productionContext){state.productionRouteContext=productionContext.dataset.productionContext||'digital';render();return}
    const productionService=event.target.closest('[data-production-route-service]');
    if(productionService){state.productionRouteSelectedKey=productionService.dataset.key||'';render();return}
    const productionAction=event.target.closest('[data-production-route-action]');
    if(productionAction){
      const category=state.productionRouteDraft?.[Number(productionAction.dataset.category)],option=category?.options?.[Number(productionAction.dataset.option)],stage=productionAction.dataset.stage,action=productionAction.dataset.productionRouteAction;
      if(!option||!stage)return;
      const context=state.productionRouteContext||'digital';
      const fallback=defaultProductionFlowForService(category.name,option.name,context.toLowerCase().endsWith('analog')?'analog':'digital',{work:category.name,material:option.name,productionType:context.toLowerCase().endsWith('analog')?'analog':'digital'});
      option.productionFlows=option.productionFlows||{};
      let flow=normalizeServiceProductionFlow(option.productionFlows[context],category.name,fallback);
      if(requiredProductionStageIds.includes(stage))return;
      if(stage==='quality'&&action!=='toggle')return;
      if(action==='toggle'&&!requiredProductionStageIds.includes(stage))flow=flow.includes(stage)?flow.filter(id=>id!==stage):[...flow.filter(id=>id!=='done'),stage,'done'];
      if(action==='up'||action==='down'){
        const index=flow.indexOf(stage),next=index+(action==='up'?-1:1);
        if(index>0&&next>=0&&next<flow.length-1&&!requiredProductionStageIds.includes(stage)){[flow[index],flow[next]]=[flow[next],flow[index]]}
      }
      option.productionFlows[context]=normalizeServiceProductionFlow(flow,category.name,fallback);render();return;
    }
    const productionSave=event.target.closest('[data-tech-production-action]');
    if(productionSave&&productionSave.dataset.techProductionAction==='save'){
      if(!state.productionRouteDraft)return;
      const next=state.productionRouteDraft.map(category=>({...category,options:(category.options||[]).map(option=>{const productionFlows={};for(const item of productionFlowContexts){const fallback=defaultProductionFlowForService(category.name,option.name,item.id.toLowerCase().endsWith('analog')?'analog':'digital',{work:category.name,material:option.name,productionType:item.id.toLowerCase().endsWith('analog')?'analog':'digital'});productionFlows[item.id]=normalizeServiceProductionFlow(option.productionFlows?.[item.id],category.name,fallback)}return {...option,productionFlows}})}));
      state.productionRouteSaving=true;render();
      try{await savePortal('workCatalog',next);workCatalog.splice(0,workCatalog.length,...structuredClone(next));state.productionRouteDraft=null;toast('Маршруты производства сохранены для новых и текущих заказов')}catch(error){toast('Не удалось сохранить маршруты: '+error.message)}finally{state.productionRouteSaving=false;render()}
      return;
    }
    const camAction=event.target.closest('[data-tech-cam-action]');
    if(camAction&&camAction.dataset.techCamAction==='save'){
      if(!state.camMethodDraft)return;
      const next=state.camMethodDraft.map(category=>({...category,options:(category.options||[]).map(option=>({...option,camMethod:option.camMethod==='manufacturing'?'manufacturing':'milling'}))}));
      state.camMethodSaving=true;render();
      try{await savePortal('workCatalog',next);workCatalog.splice(0,workCatalog.length,...structuredClone(next));state.camMethodDraft=null;toast('Настройки CAM сохранены для новых и текущих заказов')}catch(error){toast('Не удалось сохранить настройки CAM: '+error.message)}finally{state.camMethodSaving=false;render()}
      return;
    }
    const scope=event.target.closest('[data-production-scope]');
    if(scope){state.productionScope=scope.dataset.productionScope;render();return}
    const page=event.target.closest('[data-tech-page]');
    if(page){if(page.matches('a[href]')&&(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey))return;event.preventDefault();state.sidebarGroup='';root().querySelector('#tech-sidebar')?.classList.remove('open');const destination=page.classList.contains('tech-back')&&['production','pulse'].includes(state.detailReturnPage)?state.detailReturnPage:page.dataset.techPage;if(destination==='orders'){state.orderDueFilter='';if(page.dataset.techOverdue)state.filter='Врач не принял 2 дня'}if(destination==='messages')state.mobileConversationOpen=false;if(destination==='staff-messages')staffChat.openInbox();else setPage(destination);return}
    const order=event.target.closest('[data-tech-order]');
    if(order){if(order.matches('a[href]')&&(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey))return;event.preventDefault();state.orderId=order.dataset.techOrder;if(state.page!=='detail')state.detailReturnPage=state.page;setPage('detail')}
  });
  document.addEventListener('keydown',event=>{
    if(!isActive())return;
    if((event.metaKey||event.ctrlKey)&&event.code==='KeyK'&&!mobileLayout.matches){
      event.preventDefault();openSectionSearch();return;
    }
    if(event.key==='Escape'&&event.target.closest?.('#tech-order-edit-form [data-finance-date]')){
      orderEditCalendar.handleCalendarKey(event);
      if(event.defaultPrevented)return;
    }
    const tooth=event.target.closest?.('#tech-order-edit-form [data-edit-tooth]');
    if(tooth&&['Enter',' '].includes(event.key)){
      event.preventDefault();
      if(!editOrderSaving)changeEditTeeth(tooth);
      return;
    }
    if(event.key==='Escape'&&sidebarCollapsed()&&state.sidebarGroup){
      const summary=root().querySelector('.tech-nav-group[open]>summary');
      state.sidebarGroup='';
      root().querySelectorAll('.tech-nav-group[open]').forEach(group=>{group.open=false});
      summary?.focus();event.preventDefault();return;
    }
    if(event.key==='Escape'&&(pricingDrag||pricingCategoryDrag)){clearPricingDrag();return}
    const handle=event.target.closest?.('[data-pricing-drag]');
    if(state.page==='pricing'&&handle&&['ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();const row=handle.closest('[data-pricing-row]');movePricingService(Number(row.dataset.category),Number(row.dataset.option),Number(row.dataset.option)+(event.key==='ArrowUp'?-1:1));return;
    }
    const categoryHandle=event.target.closest?.('[data-pricing-category-drag]');
    if(state.page==='pricing'&&categoryHandle&&['ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();const row=categoryHandle.closest('[data-pricing-category-row]');movePricingCategory(Number(row.dataset.category),Number(row.dataset.category)+(event.key==='ArrowUp'?-1:1));return;
    }

    if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-tech-order-parent]:not(a)')){event.preventDefault();event.target.click();return}
    if((event.key==='Enter'||event.key===' ')&&event.target.matches('tr[data-tech-order]')){event.preventDefault();event.target.click()}
  });
  document.addEventListener('change',event=>{
    if(!isActive())return;
    if(event.target.matches('[data-task-employee-filter],[data-task-status-filter],[data-task-priority-filter]')){
      if(event.target.matches('[data-task-employee-filter]'))state.taskEmployeeFilter=event.target.value;
      if(!mobileLayout.matches&&event.target.matches('[data-task-employee-filter]')){
        const board=root().querySelector('[data-task-board]');
        if(board)board.outerHTML=taskBoardMarkup(filteredTasks(tasks()));
      }
      if(event.target.matches('[data-task-status-filter]'))state.taskStatusFilter=event.target.value;
      if(event.target.matches('[data-task-priority-filter]'))state.taskPriorityFilter=event.target.value;
      return;
    }
    if(event.target.matches('[data-pricing-field]')){
      if(event.target.dataset.pricingField==='days'&&!state.pricingEditingRows?.[event.target.dataset.category+':'+event.target.dataset.option])return;
      const category=state.pricingDraft?.[Number(event.target.dataset.category)],option=category?.options?.[Number(event.target.dataset.option)];
      if(!option)return;
      if(event.target.dataset.pricingField==='name')option.name=event.target.value;
      if(event.target.dataset.pricingField==='days')option.productionDays=event.target.value===''?null:Number(event.target.value);
      if(event.target.dataset.pricingField==='price')option.price=Math.max(0,Number(event.target.value)||0);
      return;
    }
    if(event.target.matches('[data-urgency-percent]')){const percent=Number(event.target.value);if(!event.target.value.trim()||!Number.isFinite(percent)||percent<0||percent>1000){state.urgencyInvalid=true;return toast('Укажите процент от 0 до 1000')}state.urgencyInvalid=false;const delivery=state.deliverySettingsDraft;delivery.urgency=delivery.urgency||{defaultPercent:30,clinics:{}};if((state.urgencyClinic||'all')==='all')delivery.urgency.defaultPercent=percent;else delivery.urgency.clinics={...delivery.urgency.clinics,[state.urgencyClinic]:percent};return}
    if(event.target.matches('[data-urgency-clinic]')){state.urgencyClinic=event.target.value;render();return}
    if(event.target.matches('[data-chief-production-stage]')){
      state.productionMobileStage=event.target.value;
      root().querySelectorAll('[data-chief-stage-current]').forEach((column,index)=>{
        column.dataset.chiefStageCurrent=String(productionColumns[index][0]===state.productionMobileStage);
      });
      return;
    }
    if(event.target.matches('[data-production-route-category]')){state.productionRouteCategory=event.target.value||'all';render();return}
    if(event.target.matches('[data-cam-method]')){
      const category=state.camMethodDraft?.[Number(event.target.dataset.category)],option=category?.options?.[Number(event.target.dataset.option)];
      if(option)option.camMethod=event.target.value==='manufacturing'?'manufacturing':'milling';
      return;
    }
    if(event.target.matches('[data-delivery-setting]')){
      if(!state.deliverySettingsDraft)state.deliverySettingsDraft=structuredClone(deliverySettings()||{freeThreshold:4000,fee:500});
      state.deliverySettingsDraft[event.target.dataset.deliverySetting]=Math.max(0,Number(event.target.value)||0);
      return;
    }
    if(event.target.matches('[data-promo-clinic]')){
      setPromoClinic(state.promoCodesDraft,Number(event.target.dataset.promoIndex),event.target.value,event.target.checked);
      render();return;
    }
    if(event.target.matches('[data-promo-field]')){
      const promo=state.promoCodesDraft?.[Number(event.target.dataset.promoIndex)];
      if(!promo)return;
      const field=event.target.dataset.promoField;promo[field]=field==='active'?event.target.checked:event.target.value;
      return;
    }
    if(event.target.matches('[data-promo-price]')){
      const promo=state.promoCodesDraft?.[Number(event.target.dataset.promoIndex)];
      if(!promo)return;
      promo.prices=promo.prices||{};
      const key=event.target.dataset.promoKey,value=event.target.value.trim();
      if(value==='')delete promo.prices[key];else promo.prices[key]=Math.max(0,Number(value)||0);
      return;
    }
    if(event.target.form?.id==='tech-order-edit-form'){
      const field=event.target,card=field.closest('[data-edit-variant]');
      if(state.page==='new-order'&&!card){
        const draft=newOrderForm().fields;
        if(Object.hasOwn(draft,field.name))draft[field.name]=field.value;
        if(field.name==='clinicId'){
          draft.doctorId='';
          for(const variant of editorVariants())delete variant.editPriceText;
          render();
        }
        return;
      }
      if(!card)return;
      const index=Number(card.dataset.editVariant),variant=editorVariants()[index];
      if(field.matches('[data-edit-implant-system]')){variant.implantSystem=field.value;return;}
      if(field.matches('[data-edit-material]')){
        variant.restorationMaterialsByTooth=Object.fromEntries(variant.selectedTeeth.map(tooth=>[tooth,variant.restorationMaterialsByTooth?.[tooth]||variant.restorationMaterial||'']));
        delete variant.restorationMaterial;
        variant.restorationMaterialsByTooth[field.dataset.editMaterial]=field.value;
        return;
      }
      if(field.matches('[data-edit-units]')){variant.units=field.valueAsNumber;refreshEditPrices(field.form);return;}
      if(field.matches('[data-edit-mode]')){
        if(field.value==='Челюсть'||variant.toothMode==='Челюсть'){
          variant.selectedTeeth=[];variant.bridgeRanges=[];
        }
        variant.toothMode=field.value;
        variant.editBridgeStart=null;
        refreshEditPicker(card,field);return;
      }
      if(field.matches('[data-edit-service]')){
        const [work='',workOption='']=field.value.split('|');
        if(work===variant.work&&workOption===variant.workOption)return;
        const next={work,workOption,sourcePosition:variant.sourcePosition,selectedTeeth:[],bridgeRanges:[],toothMode:'Одиночка',editBridgeStart:null};
        if(variantUsesJawSplit(next))next.toothMode='Челюсть';
        if(editUsesQuantity(next))next.units=1;
        else if(next.toothMode===variant.toothMode&&!editUsesQuantity(variant)){
          next.selectedTeeth=variant.selectedTeeth;next.bridgeRanges=variant.bridgeRanges;
        }
        editorVariants()[index]=next;
        render();return;
      }
      return;
    }
    if(event.target.id==='chief-chat-file'){const file=event.target.files?.[0];event.target.value='';selectMessageAttachment(file);return}
    if(event.target.id==='tech-direct-order-upload'){const files=Array.from(event.target.files||[]);state.orderId=event.target.dataset.orderId||state.orderId;event.target.value='';queueOrderUpload(files);return}
    if(event.target.id==='tech-order-upload-dialog-input'){const files=Array.from(event.target.files||[]);event.target.value='';queueOrderUpload(files);return}
    if(event.target.id==='tech-source-photo'){
      const order=orderById(state.orderId),selected=Array.from(event.target.files||[]),files=selected.filter(file=>/\.(jpg|jpeg|png|webp|3fr|arq|arw|bay|bmq|cap|cr2|cr3|crw|cs1|dc2|dcr|dcs|dng|drf|dsc|dxo|eip|erf|fff|gpr|hdr|ia|iiq|k25|kc2|kdc|lfp|lfr|mdc|mef|mfw|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|qtk|raf|raw|rdc|rw2|rwl|rwz|sr2|srf|srw|sti|tif|tiff|x3f|cip|crn)$/i.test(file.name)&&file.size<=200*1024*1024);
      if(selected.length!==files.length)toast('Выберите фото JPG, PNG, WebP или RAW до 200 МБ.');
      if(!order||!files.length){event.target.value='';return}
      (async()=>{try{for(const file of files)await uploadOrderFile(order.id,file,{purpose:'source-photo'});const result=await loadOrderFiles(order.id);orderFilesState.files=result.files||[];orderFilesState.folderUrl=result.folderUrl||'';toast('Исходные фото сохранены в папке «Исходные фото»');render()}catch(error){toast(error.message)}})();event.target.value='';return;
    }
    if(event.target.id==='tech-profile-avatar'){
      const file=event.target.files?.[0];
      if(!file)return;
      avatarFromFile(file).then(avatar=>saveChiefProfile({avatar},'Аватар сохранён')).catch(error=>toast(error.message));
      return;
    }
    if(event.target.matches('[data-tech-order-employee-filter]')){activeOrderFilters().orderEmployeeFilter=event.target.value;render();return}
    if(event.target.matches('[data-tech-order-work-filter]')){activeOrderFilters().orderWorkFilter=event.target.value;render();return}
    if(event.target.matches('[data-tech-order-doctor-filter]')){activeOrderFilters().orderDoctorFilter=event.target.value;render();return}
    if(event.target.matches('[data-tech-order-clinic-filter]')){activeOrderFilters().orderClinicFilter=event.target.value;render();return}
    if(event.target.matches('[data-tech-order-month-filter]')){activeOrderFilters().orderMonthFilter=event.target.value;render();return}
    if(event.target.matches('[data-tech-month-select]')){state.month=Number(event.target.value);render()}
    if(event.target.matches('[data-tech-technician]')){state.technician=event.target.value;render()}
    if(event.target.selectedOptions?.[0]?.hasAttribute('data-skip-stage')&&event.target.matches('[data-tech-assign],[data-tech-parent-assign]')){
      const select=event.target,group=select.hasAttribute('data-tech-parent-assign');
      const id=group?select.dataset.techParentAssign:select.dataset.techAssign,role=group?select.dataset.techParentRole:select.dataset.techAssignRole;
      const order=orderById(id);
      if(!order||state.assignmentPending){render();return;}
      const works=group?order.serviceWorks.filter(work=>productionAssignmentAllowed(work,role)):[order];
      const revisions=Object.fromEntries(works.map(work=>[work.id,overrides[work.id]?._revision||0]));
      const token=portalToken();
      state.assignmentPending={id,role};select.disabled=true;
      (async()=>{
        try{
          const result=await assignOrderEmployee(id,{action:'skip',role,revisions});
          if(token!==portalToken()||!isActive())return;
          orders.splice(0,orders.length,...result.orders);
          overrides=result.orderOverrides;localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
          const next=orderById(works[0].id);
          toast(works.length===1&&next?'Этап пропущен. Далее — '+chiefDisplayStageLabel(next):'Этап пропущен в подзаказах: '+works.length);
        }catch(error){
          if(token!==portalToken()||!isActive())return;
          try{const fresh=await loadPortal('compact');if(token!==portalToken()||!isActive())return;orders.splice(0,orders.length,...fresh.orders);overrides=fresh.orderOverrides;}catch{}
          toast(error.message||'Не удалось пропустить этап');
        }finally{state.assignmentPending=null;if(token===portalToken()&&isActive())render();}
      })();
      return;
    }
    if(event.target.matches('[data-tech-parent-assign]')){
      const select=event.target,parentId=select.dataset.techParentAssign,role=select.dataset.techParentRole,parent=orderById(parentId),name=select.value;
      const definition=parentAssignmentDefinitions.find(item=>item.role===role);
      if(!parent?.serviceWorks?.length||!definition)return;
      if(name&&![...activeTeam(),...chiefWorkbenches].some(employee=>employee.originalName===name&&definition.matches(employee)))return;
      const token=portalToken();
      select.disabled=true;
      const revisions=Object.fromEntries(parent.serviceWorks.filter(work=>productionAssignmentAllowed(work,role)).map(work=>[work.id,overrides[work.id]?._revision||0]));
      parentAssignmentChange(parentId,role,name,revisions).then(result=>{
        if(token!==portalToken()||!isActive())return;
        overrides=result.orderOverrides;localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
        toast(`${definition.label} · ${name?'назначение сохранено':'назначение снято'}. Услуг: ${result.count}`);
      }).catch(error=>toast(error.message)).finally(()=>{if(token===portalToken()&&isActive())render()});
      return;
    }
    if(event.target.matches('[data-tech-assign]')){
      if(state.assignmentPending)return;
      const id=event.target.dataset.techAssign,name=event.target.value,role=event.target.dataset.techAssignRole;
      const employee=name?[...activeTeam(),...chiefWorkbenches].find(item=>item.originalName===name):null,current=orderById(id);
      if(!current||name&&!employee)return;
      if(!productionAssignmentAllowed(current,role)){render();toast('Назначение недоступно на текущем этапе заказа.');return;}
      const token=portalToken(),expectedRevision=overrides[id]?._revision||0;
      state.assignmentPending={id,role,name};render();
      (async()=>{
        try{
          const result=await assignOrderEmployee(id,{role,employeeId:employee?.id||'',expectedRevision});
          if(token!==portalToken()||!isActive())return;
          if(Array.isArray(result.orders))orders.splice(0,orders.length,...result.orders);
          overrides=result.orderOverrides;localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
          if(Array.isArray(result.employees)){team=result.employees;localStorage.setItem('create-dental-employees',JSON.stringify(team));}
          toast(name?'Сотрудник назначен.':'Назначение снято.');
        }catch(error){
          if(token!==portalToken()||!isActive())return;
          try{const fresh=await loadPortal('compact');if(token!==portalToken()||!isActive())return;if(Array.isArray(fresh.orders))orders.splice(0,orders.length,...fresh.orders);overrides=fresh.orderOverrides||{};localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));if(Array.isArray(fresh.employees)){team=fresh.employees;localStorage.setItem('create-dental-employees',JSON.stringify(team));}}catch{}
          toast(error.message||'Не удалось назначить сотрудника.');
        }finally{state.assignmentPending=null;if(token===portalToken()&&isActive())render();}
      })();
    }
  });

  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-order-edit-form')return;
    event.preventDefault();
    if(editOrderSaving)return;
    const form=event.target,creating=state.page==='new-order';
    const date=creating?form.elements.due.value.split('-').reverse().join('.'):form.elements.namedItem('date').value.trim();
    if(creating&&!form.elements.orderDay.value)return toast('Выберите дату создания заказа');
    if(creating&&!date)return toast('Выберите срок сдачи');
    if(creating&&form.elements.due.value<form.elements.orderDay.value)return toast('Срок сдачи не может быть раньше даты создания заказа');
    if(!/^\d{2}\.\d{2}\.\d{4}$/.test(date))return toast('Укажите срок в формате дд.мм.гггг');
    const variants=[...form.querySelectorAll('[data-edit-variant]')].map(editVariantFromCard);
    if(variants.some(variant=>!variant.work||!variant.workOption))return toast('Выберите услугу для каждой позиции');
    const shade=normalizeOrderShade(variants,form.elements.namedItem('shade').value),shadeError=restorationShadeError(variants,shade);
    if(shadeError)return toast(shadeError);
    if(editorVariants().some(variant=>variant.editBridgeStart))return toast('Выберите последний зуб моста');
    if(editorVariants().some(variant=>!editUsesQuantity(variant)&&!variant.selectedTeeth.length))return toast('Выберите зубы или челюсть для каждой услуги');
    const teeth=sortedEditTeeth(variants.flatMap(variant=>variant.selectedTeeth)),first=variants[0];
    const quantity=variants.reduce((sum,variant)=>sum+priceUnitsForSelection(variant.work,variant.selectedTeeth,editUnits(variant),variant.pricingUnit,variant.workOption),0);
    const update={...Object.fromEntries(new FormData(form)),patient:form.elements.namedItem('patient').value.trim(),date,shade,deadlineOverride:true,variants,quantity,teeth,
      toothMode:variants.length>1?'Несколько услуг':first.toothMode,bridgeRanges:variants.flatMap(variant=>variant.bridgeRanges||[]),
      work:variants.length>1?`Несколько услуг (${variants.length})`:first.work,
      material:variants.map(variant=>variant.workOption).join(' · ')};
    editOrderSaving=true;form.querySelector('[type=submit]').disabled=true;
    let saved;
    try{
      if(creating){
        const draft=newOrderForm();
        for(const variant of variants)if(requiresRestorationMaterial(variant))variant.restorationMaterial=form.elements.restorationMaterial.value;
        const result=await createChiefOrder({...update,id:draft.id});
        orders.splice(0,orders.length,...result.saved);
        if(result.orderOverrides)localStorage.setItem('create-dental-tech-orders',JSON.stringify(result.orderOverrides));
        saved=true;newOrderDraft=null;state.orderId=draft.id;state.detailReturnPage='orders';
        setPage('detail');toast('Заказ создан');return;
      }
      saved=await saveOrderRecord(state.editOrderId,update,()=>{
        state.editOrderId=null;state.editOrderVariants=null;editOrderFields=null;
      });
    }catch(error){toast(error.message||'Не удалось создать заказ')}
    finally{
      editOrderSaving=false;
      if(!saved)render();
    }
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='chief-chat-form')return;
    event.preventDefault();event.stopImmediatePropagation();
    const form=event.target,input=form.elements.namedItem('text'),text=input.value.trim();
    const pending=state.messageAttachment,clinicId=state.activeConversation;
    if(messageSending||(!text&&!pending)||!clinicId)return;
    const reply={text,orderId:state.messageOrderId};
    messageDraft=input.value;
    messageSending=true;messageSendError='';showChiefChatError();
    form.querySelector('.send-btn').disabled=true;input.readOnly=true;
    const currentThread=()=>isActive()&&state.page==='messages'&&state.activeConversation===clinicId;
    let replyStarted=false;
    try{
      const uploaded=pending?(pending.uploaded||await uploadClinicMessageFile(pending.file,clinicId)):null;
      if(pending&&state.messageAttachment===pending)pending.uploaded=uploaded;
      const attachment=uploaded?{...uploaded,preview:pending.preview||''}:null;
      replyStarted=true;
      const {message}=await replyToClinic(clinicId,{...reply,attachment});
      if(!message?.id)throw new Error('Не удалось подтвердить отправку');
      if(currentThread()){
        messageDraft='';state.messagesError='';
        if(state.messageAttachment===pending)state.messageAttachment=null;
        if(!state.conversationMessages.some(item=>item.id===message.id))state.conversationMessages.push(message);
        state.conversations=state.conversations.map(item=>item.id===clinicId?{...item,lastMessage:message.text||message.attachment?.name||'Файл',updatedAt:message.time}:item)
          .sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
      }
    }catch(error){
      if(currentThread()){
        messageSendError=replyStarted&&(!error.status||error.status>=500)
          ?'Не удалось подтвердить отправку. Проверьте диалог перед повтором.'
          :error instanceof TypeError?'Не удалось соединиться с сервером. Попробуйте ещё раз.':error.message;
      }
    }finally{
      messageSending=false;
      if(isActive()&&state.page==='messages'){
        const top=currentThread()&&!messageSendError?null:chiefChatPosition();
        shell(messagesPage());decorateOrderMessaging();scrollChiefChat(top);void refreshMessages();
      }
    }
  },true);
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-sent-mail-form')return;
    event.preventDefault();if(state.sentMailSaving)return;
    const form=event.target,password=form.elements.namedItem('sentMailPassword').value.trim(),token=portalToken();
    if(password.length<8||password.length>128||/\s/.test(password))return toast('Введите пароль приложения Яндекс Почты');
    state.sentMailSaving=true;form.querySelector('button[type="submit"]').disabled=true;
    form.querySelector('button[type="submit"]').textContent='Проверяем подключение…';
    try{
      const response=await fetch('/api/integrations/sent-mail',{method:'POST',headers:{'Content-Type':'application/json','X-Portal-Token':token},body:JSON.stringify({password})});
      const data=await response.json();if(token!==portalToken()||!isActive())return;
      if(!response.ok)throw new Error(data.error||'Не удалось подключить почту');
      form.reset();state.integration=data.status||{};toast('Сохранение копий в «Отправленные» подключено');
    }catch(error){if(token===portalToken()&&isActive())toast(error.message||'Не удалось подключить почту')}
    finally{if(token===portalToken()&&isActive()){state.sentMailSaving=false;if(state.page==='profile')shell(profilePage())}}
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-integration-form')return;
    event.preventDefault();
    const form=event.target,body={};
    for(const name of ['telegramBotToken','employeeTelegramBotToken','speechKitKey','yandexGptKey','folderId','yandexDiskToken']){
      const value=form.elements.namedItem(name).value.trim();
      if(value)body[name]=value;
    }
    if(!Object.keys(body).length)return toast('Введите хотя бы одно новое значение');
    const button=form.querySelector('button[type="submit"]');button.disabled=true;
    try{
      const response=await fetch('/api/integrations/telegram',{method:'POST',headers:{'Content-Type':'application/json','X-Portal-Token':portalToken()},body:JSON.stringify(body)});
      let data={};try{data=await response.json()}catch{}
      if(!response.ok)throw new Error(data.error||'Не удалось сохранить настройки');
      form.reset();state.integration=data.status||{};toast(state.integration.enabled?'Telegram и Yandex подключены':'Настройки сохранены. Заполните оставшиеся поля');
    }catch(error){toast(error.message)}
    finally{if(button.isConnected)button.disabled=false}
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-profile-form')return;
    event.preventDefault();
    const form=event.target,profile=chiefProfile();
    const displayName=form.elements.namedItem('displayName').value.trim();
    const email=form.elements.namedItem('email').value.trim();
    if(!displayName)return toast('Укажите имя');
    const button=form.querySelector('button[type="submit"]');button.disabled=true;
    try{
      const data=await authRequest('chief-profile',{displayName,email,avatar:profile.avatar||''});
      state.profile=data.user;
      onUserUpdate(data.user);
      render();
      toast('Профиль главного техника сохранён');
    }catch(error){toast(error.message)}
    finally{button.disabled=false}
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='pulse-payment-form')return;
    event.preventDefault();
    const form=event.target,id=form.dataset.orderId,order=orderById(id);
    if(!order)return toast('Заказ не найден');
    const total=orderAmountValue(order)??0;
    const paidAmount=Number(form.elements.namedItem('paidAmount').value);
    if(!Number.isFinite(paidAmount)||Math.round(paidAmount*100)/100!==paidAmount||paidAmount<0||paidAmount>total)return toast('Укажите оплаченную сумму от 0 до суммы заказа');
    const paymentDueDate=form.elements.namedItem('paymentDueDate').value;
    const button=form.querySelector('button[type="submit"]');button.disabled=true;
    try{
      if(await saveOrderRecord(id,{paymentDueDate,paidAmount,paidAt:total>0&&paidAmount===total?(order.paidAt||new Date().toISOString()):'',paymentStatus:total>0&&paidAmount===total?'Оплачено':paidAmount>0?'Частично оплачено':'Не оплачено'}))toast('Данные оплаты сохранены');
    }catch(error){toast('Не удалось сохранить оплату: '+error.message)}
    finally{if(button.isConnected)button.disabled=false}
  });
  const qualityForm=()=>isActive()&&qualityDraft&&root().querySelector('#quality-rework-form');
  function queueQualityPhotos(files){
    if(!qualityForm()||qualityDraft.saving)return;
    addQualityFiles(qualityDraft,files);
    render();
  }
  bindOrderFileDrop('#quality-rework-form .qc-photo-field',queueQualityPhotos,toast);
  function rememberQualityText(event){
    if(!qualityDraft||event.target.form?.id!=='quality-rework-form')return;
    if(['reason','category'].includes(event.target.name))qualityDraft[event.target.name]=event.target.value;
  }
  document.addEventListener('input',rememberQualityText);
  document.addEventListener('change',event=>{
    rememberQualityText(event);
    if(event.target.matches('#quality-rework-form [data-qc-input]'))queueQualityPhotos(event.target.files);
  });
  document.addEventListener('paste',event=>{
    if(!qualityForm()||qualityDraft.saving)return;
    const files=pastedPhotos(event.clipboardData);
    if(files.length){event.preventDefault();queueQualityPhotos(files)}
  });
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-qc-action],[data-qc-remove]');
    if(!button||!qualityForm()||qualityDraft.saving)return;
    if(button.dataset.qcAction==='choose'){qualityForm().querySelector('[data-qc-input]').click();return}
    const draft=qualityDraft;
    if(button.hasAttribute('data-qc-remove'))draft.files.splice(Number(button.dataset.qcRemove),1);
    else{
      try{const files=await readClipboardPhotos();if(draft!==qualityDraft||draft.saving)return;addQualityFiles(draft,files)}
      catch(error){if(draft!==qualityDraft||draft.saving)return;draft.error=error.message}
    }
    render();
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='quality-rework-form')return;
    event.preventDefault();
    const draft=qualityDraft;
    if(!draft||draft.saving)return;
    const id=draft.orderId,order=orderById(id),form=event.target;
    draft.category=form.elements.category.value;
    draft.reason=form.elements.reason.value;
    const reason=draft.reason.trim();
    if(!draft.category||reason.length<8){draft.error='Укажите категорию и конкретное исправление (не менее 8 символов)';render();return}
    const change=qualityReworkChange(order,draft.category,reason,new Date().toISOString());
    if(!change||order.qualityRequest?.requestedAt!==draft.requestAt||order.qualityRequest?.kind!==draft.kind){draft.error='Заказ больше не ожидает этого решения ОТК. Обновите страницу.';render();return}
    draft.saving=true;draft.error='';render();
    try{
      const photos=await uploadQualityPhotos(draft,uploadOrderFile);
      if(photos.length)change.qualityDecision.photos=photos;
      const next={...overrides,[id]:{...overrides[id],...change}};
      await savePortal('orderOverrides',next);overrides=next;
      localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
      qualityDraft=null;state.qualityReworkOrderId=null;toast('Работа возвращена на доработку.');
    }catch(error){
      draft.error=error.message;draft.saving=false;
      if(state.qualityReworkOrderId===id)render();
      else{qualityDraft=null;toast('Не удалось вернуть работу: '+error.message)}
    }
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-task-form')return;
    event.preventDefault();
    if(taskSaving)return;
    const form=event.target,editing=state.taskEditId?tasks().find(item=>item.id===state.taskEditId):null,assigneeId=form.elements.namedItem('assigneeId').value,employee=taskAssignees().find(item=>item.id===assigneeId&&item.status==='active');
    const comment=form.elements.namedItem('comment').value.trim(),priority=form.elements.namedItem('priority').value,dueDate=form.elements.namedItem('dueDate').value;
    const title=(comment.split(/\r?\n/).find(Boolean)||'Задача').trim().slice(0,200);
    const errorMessage=form.querySelector('[data-task-create-error]');
    const showError=message=>{errorMessage.textContent=message;errorMessage.hidden=false};
    if(!employee||!comment)return showError('Выберите исполнителя и добавьте комментарий');
    const stamp=new Date().toISOString(),task=editing?{...editing,title,description:comment,assigneeId:employee.id,assigneeName:employee.name,priority,dueDate,updatedAt:stamp}:{id:`task-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,title,description:comment,assigneeId:employee.id,assigneeName:employee.name,priority,status:'backlog',dueDate,createdBy:chiefProfile().displayName||'Главный техник',createdAt:stamp,updatedAt:stamp,completedAt:''};
    const link=form.elements.namedItem('linkedOrder');
    if(link&&link.value.trim()!==displayOrderId(editing?.orderId)){
      if(link.value.trim()){
        const id=displayOrderId(link.value.trim().toUpperCase());
        const order=orders.find(item=>displayOrderId(item).toUpperCase()===id);
        if(!order)return showError('Выберите номер из списка или оставьте поле пустым.');
        task.orderId=order.id;
      }else delete task.orderId;
    }
    const pending=form.pendingTaskFiles();
    if(pending.some(id=>!id))return;
    if(pending.length)task.pendingFiles=pending;
    const next=editing?tasks().map(item=>item.id===editing.id?task:item):[task,...tasks()];
    const button=form.querySelector('button[type="submit"]');
    taskSaving=true;button.disabled=true;button.textContent='Сохранение…';errorMessage.hidden=true;
    try{await savePortal('tasks',next);tasks().splice(0,tasks().length,...next);state.taskCreateOpen=false;state.taskEditId=null;toast(editing?'Карточка обновлена':'Карточка добавлена')}
    catch(error){showError('Не удалось добавить карточку: '+error.message)}
    finally{taskSaving=false;if(button.isConnected){button.disabled=false;button.textContent=editing?'Сохранить изменения':'Добавить карточку'}}
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-employee-form')return;
    event.preventDefault();
    const form=event.target;
    const values={};
    for(const name of ['name','specialty','phone','email'])values[name]=form.elements.namedItem(name).value.trim();
    const rawLimit=form.elements.namedItem('wipLimit').value.trim();
    if(rawLimit&&(!Number.isInteger(Number(rawLimit))||Number(rawLimit)<1||Number(rawLimit)>100))return toast('Лимит должен быть от 1 до 100 заказов');
    values.wipLimit=rawLimit?Number(rawLimit):null;
    values.rank=Number(form.elements.namedItem('rank').value);
    if(!Number.isInteger(values.rank)||values.rank<1||values.rank>5)return toast('Выберите ранг от 1 до 5');
    if(!values.name||!values.specialty||!values.email)return toast('Укажите имя, специализацию и email');
    const password=form.elements.namedItem('password').value;
    if(team.some(employee=>employee.name.toLowerCase()===values.name.toLowerCase()&&employee.id!==state.editEmployeeId))return toast('Техник с таким именем уже есть');
    if(state.editEmployeeId==='new')team.push({id:`tech-custom-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,originalName:values.name,...values,status:'active'});
    else {
      const employee=team.find(item=>item.id===state.editEmployeeId);
      if(!employee)return;
      Object.assign(employee,values);
    }
    const saved=team.find(item=>item.id===state.editEmployeeId)||team.at(-1);
    try{await saveTeam();await authRequest('staff',{employeeId:saved.id,email:saved.email,password});state.editEmployeeId=null;state.technician='Все техники';toast('Данные техника и вход сохранены')}catch(error){toast('Не удалось создать вход техника: '+error.message)}
  });
  document.addEventListener('submit',async event=>{
    if(!isActive()||event.target.id!=='tech-client-form')return;
    event.preventDefault();
    const form=event.target;
    if(state.clientSaving)return;
    const values={};
    for(const name of ['name','contact','phone','email','city','address'])values[name]=form.elements.namedItem(name).value.trim();
    const shortName=form.elements.namedItem('shortName')?.value;
    if(shortName!==undefined)values.shortName=shortName.trim();
    if(!values.name)return toast('Укажите название клиники');
    const duplicate=clients.some(client=>client.name.toLowerCase()===values.name.toLowerCase()&&client.id!==state.editClientId);
    if(duplicate)return toast('Клиент с таким названием уже есть');
    const next=structuredClone(clients),editingId=state.editClientId;
    if(editingId==='new')next.push({id:`client-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,originalName:values.name,telegramCode:nextTelegramCode(),...values});
    else {
      const client=next.find(item=>item.id===editingId&&!item.deleted);
      if(!client)return;
      Object.assign(client,values);
    }
    state.clientSaving=true;
    const submit=form.querySelector('[type=submit]');if(submit){submit.disabled=true;submit.textContent='Сохраняем…'}
    const saved=await saveClients(next);
    state.clientSaving=false;
    if(saved){if(state.editClientId===editingId)state.editClientId=null;state.clientSearch='';toast('Данные клиники сохранены')}
    else render();
  });
  document.addEventListener('toggle',event=>{
    const card=event.target;
    if(!isActive()||!card.isConnected||!card.matches?.('[data-tech-promo-index]'))return;
    const index=Number(card.dataset.techPromoIndex);
    if(card.open){state.promoOpenIndex=index;root().querySelectorAll('[data-tech-promo-index]').forEach(other=>{if(other!==card)other.open=false})}
    else if(state.promoOpenIndex===index)state.promoOpenIndex=-1;
  },true);
  document.addEventListener('input',event=>{
    if(event.target.matches('[data-chief-service-search]')){
      const query=event.target.value.trim().toLowerCase();
      const main=event.target.closest('main');
      let count=0;
      for(const row of main.querySelectorAll('.tech-catalog-row,.cam-settings-row')){
        const name=row.querySelector('.tech-pricing-name')?.textContent||'';
        const category=row.closest('.tech-pricing-category')?.querySelector('.tech-pricing-category-title')?.textContent||'';
        const match=!query||row.matches('.is-editing,.is-new')||(name+' '+category).toLowerCase().includes(query);
        row.classList.toggle('chief-filtered',!match);
        if(match)count++;
      }
      event.target.nextElementSibling.textContent=query?(count?'Услуг найдено · '+count:'Услуги не найдены'):'';
      return;
    }
    if(event.target.matches('[data-chief-dialog-search]')){
      conversationQuery=event.target.value;
      const contacts=event.target.closest('.contacts');
      const items=new Map(state.conversations.map(item=>[String(item.id),item]));
      contacts.querySelectorAll('[data-tech-conversation]').forEach(button=>{
        button.classList.toggle('chief-filtered',!matchesConversation(items.get(button.dataset.techConversation)));
      });
      contacts.scrollTop=0;
      return;
    }
    if(isActive()&&event.target.matches('#chief-chat-form [name=text]')){messageDraft=event.target.value;return}
    if(isActive()&&event.target.form?.id==='tech-order-edit-form'){
      const field=event.target;
      const fields=state.page==='new-order'?newOrderForm().fields:editOrderFields;
      if(fields&&Object.hasOwn(fields,field.name))fields[field.name]=field.value;
      if(field.matches('[data-edit-unit-price]')){
        editorVariants()[Number(field.closest('[data-edit-variant]').dataset.editVariant)].editPriceText=field.value;
        field.required=true;
        refreshEditPrices(field.form);
      }
      if(field.matches('[data-edit-units]')){
        editorVariants()[Number(field.closest('[data-edit-variant]').dataset.editVariant)].units=field.valueAsNumber;
        refreshEditPrices(field.form);
      }
      return;
    }
    if(isActive()&&event.target.matches('[data-promo-field]')){
      const input=event.target,promo=state.promoCodesDraft?.[Number(input.dataset.promoIndex)],field=input.dataset.promoField;
      if(promo){promo[field]=field==='active'?input.checked:input.value;const card=input.closest('[data-tech-promo-index]');if(card){card.querySelector('[data-promo-summary-code]').textContent=promo.code||'Новый промокод';card.querySelector('[data-promo-summary-name]').textContent=promo.name||'';card.querySelector('[data-promo-summary-status]').textContent=promo.active!==false?'Активен':'Отключён'}}
    }
    if(!isActive())return;
    if(event.target.matches('[data-promo-clinic-search]')){
      const picker=event.target.closest('.tech-promo-clinics'),query=event.target.value.trim().toLocaleLowerCase();
      let found=0;
      picker.querySelectorAll('[data-promo-clinic-row]').forEach(row=>{row.hidden=!row.dataset.search.includes(query);if(!row.hidden)found++});
      picker.querySelector('.tech-promo-clinic-empty').hidden=found>0;
      return;
    }
    if(event.target.id==='production-route-search'&&state.page==='production-settings'){
      const position=event.target.selectionStart;state.productionRouteSearch=event.target.value;render();
      const input=root().querySelector('#production-route-search');input?.focus();if(input&&position!==null)input.setSelectionRange(position,position);
      return;
    }
    if(event.target.id==='task-search'&&state.page==='tasks'){
      state.taskSearch=event.target.value;
      const board=root().querySelector('.task-board');
      if(board)board.outerHTML=taskBoardMarkup(filteredTasks(tasks()));
      return;
    }
    if(event.target.id==='production-search'&&state.page==='production'){
      const position=event.target.selectionStart;state.productionSearch=event.target.value;render();
      const input=root().querySelector('#production-search');input?.focus();if(input&&position!==null)input.setSelectionRange(position,position);
      return;
    }
    if(event.target.matches('[data-pricing-category-name]')){
      const category=state.pricingDraft?.[Number(event.target.dataset.category)];
      if(category)category.name=event.target.value;
      return;
    }
    if(event.target.matches('[data-promo-price]')){
      const promo=state.promoCodesDraft?.[Number(event.target.dataset.promoIndex)];if(!promo)return;
      promo.prices=promo.prices||{};const key=event.target.dataset.promoKey,value=event.target.value.trim();
      if(value==='')delete promo.prices[key];else promo.prices[key]=Math.max(0,Number(value)||0);return;
    }
    if(event.target.matches('[data-pricing-field]')){
      if(event.target.dataset.pricingField==='days'&&!state.pricingEditingRows?.[event.target.dataset.category+':'+event.target.dataset.option])return;
      const category=state.pricingDraft?.[Number(event.target.dataset.category)],option=category?.options?.[Number(event.target.dataset.option)];
      if(option&&event.target.dataset.pricingField==='name')option.name=event.target.value;
      if(option&&event.target.dataset.pricingField==='price')option.price=Math.max(0,Number(event.target.value)||0);
      if(option&&event.target.dataset.pricingField==='days')option.productionDays=event.target.value===''?null:Number(event.target.value);
      return;
    }
    if(event.target.id==='tech-employee-search'){
      state.employeeSearch=event.target.value;
      render();
      root().querySelector('#tech-employee-search')?.focus();
      return;
    }
    if(event.target.id==='tech-client-search'){
      state.clientSearch=event.target.value;
      render();
      root().querySelector('#tech-client-search')?.focus();
      return;
    }
    if(event.target.id==='tech-search'&&['intake','quality'].includes(state.page)){
      const position=event.target.selectionStart;state.qualitySearch=event.target.value;render();
      const input=root().querySelector('#tech-search');input?.focus();if(input&&position!==null)input.setSelectionRange(position,position);
      return;
    }
    if(event.target.id==='tech-request-search'&&state.page==='requests'){
      const position=event.target.selectionStart;state.requestSearch=event.target.value;render();
      const input=root().querySelector('#tech-request-search');input?.focus();if(input&&position!==null)input.setSelectionRange(position,position);
      return;
    }
    if(event.target.id!=='tech-search')return;
    state.search=event.target.value;
    if(state.page==='orders'){const position=event.target.selectionStart;render();const input=root().querySelector('#tech-search');input?.focus();if(input&&position!==null)input.setSelectionRange(position,position);return}
    root().querySelectorAll('.tech-order-row').forEach(row=>{row.hidden=!row.textContent.toLowerCase().includes(state.search.toLowerCase())});
  });
  async function refreshClientRequests(){
    if(!isActive()||state.page!=='requests'||hasCabinetEditor(root()))return;
    try{
      const response=await fetch('/api/portal',{headers:{'X-Portal-Token':portalToken()},cache:'no-store'});if(!response.ok)return;
      const portal=await response.json(),current=clientRequests(),next=Array.isArray(portal.clientRequests)?portal.clientRequests:[];
      if(!isActive()||state.page!=='requests'||hasCabinetEditor(root()))return;
      if(JSON.stringify(current)!==JSON.stringify(next)){
        current.splice(0,current.length,...next);
        if(Array.isArray(portal.orders))orders.splice(0,orders.length,...portal.orders);
        if(portal.orderOverrides){overrides=portal.orderOverrides;localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides))}
        render();
      }
    }catch{/* The next refresh will retry. */}
  }
  return {render,refreshMessages,refreshClientRequests,refreshProduction};
}
