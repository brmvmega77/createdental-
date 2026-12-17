import {clinicCadArtwork,createCrownRenderer,runCrownAnimation,mountCadArtwork,showCadFrame,cadStageMarkup} from './assets/cad-viewer.js?v=1';
const {doctorTelegramMarkup}=await import(import.meta.url.startsWith('file:')?'./public/assets/clinic-doctor-telegram.js':'/assets/clinic-doctor-telegram.js?v=chief-handle-1');
const {isPreviewImage,photoAttributes}=await import(import.meta.url.startsWith('file:')?'./public/assets/photo-preview.js':'/assets/photo-preview.js?v=2');
import {hasCabinetEditor} from '/assets/cabinet-editing.js?v=1';
import {openPricePrint,buildClinicPriceCatalog} from './price-print.js?v=price-20261213-3';
import {urgencyPercent,urgencyAmount} from './urgent-work.js?v=urgent-20261116-1';
const {appendUploadQueue,removeUploadQueueItem,uploadSummary,uploadedFileLabel,bindOrderFileDrop,drainOrderUploads,isClinicDraftFileAllowed}=await import(import.meta.url.startsWith('file:')?'./public/assets/order-upload-queue.js':'/assets/order-upload-queue.js?v=order-file-sha-1');
import {chatReadingPosition,restoreChatPosition} from '/assets/chat-scroll.js?v=chat-latest-1';
import {orderMessageReference} from '/assets/chat-ui.js?v=mobile-order-links-20261115-1';
import {createClinicMobileUI,clinicSections} from './assets/clinic-mobile-ui.js?v=sheet-1217';
import {renderPhoneProfile} from './assets/clinic-phone-profile.js?v=cabinets-1217';
import {createClinicPhone} from './assets/clinic-phone.js?v=cabinets-1217';
import { seedOrders } from './seed-orders.js?v=mobile-fast-1';
import {portalToken,setPortalToken,clearPortalToken,loadPortal,loadPortalSection,savePortal,authRequest,uploadOrderFile,uploadClinicDraftFile,discardClinicDraftFile,downloadOrderFile,loadOrderFiles,loadOrderFilePreview,acceptDelivery,requestOrderRework,uploadClinicMessageFile,downloadClinicMessageFile,decideCadReview,loadCadReviewHtml,loadCadPreviewSource} from './portal-client.js?v=delivery-receipt-1';
import {routeFromPath,pathFor,navigate} from './routes.js?v=chief-lead-route-1';
import {toggleNoticeHistory,notificationCenterMarkup,refreshNotificationCenter,markNotificationCenterRead,toggleNotificationCenter,closeNotificationCenter,notificationCenterState} from './notification-center.js?v=task-notices-1';
import {implantSystems,isLabImplantAnalog,implantAnalogRestorationTeeth,prostheticSelectionError,restorationMaterialLabel,restorationShadeGroups,restorationMaterials,requiresRestorationShade,normalizeOrderShade,restorationShadeError,requiresRestorationMaterial,restorationToothConflict,restorationMaterialError,workCatalog,rubles,productionDaysForOrder,earliestDueDateForOrder,isoDateLocal,estimateWork,priceUnitsForSelection,isAdditionalJawSelection,isQuantityOnlyAdditionalWork,siliconeKeySelectionError,promoPricingEnabled,promoPriceForSelection} from './work-catalog.js';
import {languageSwitcherMarkup} from './theme.js?v=light-1217';
import {createOrderId,timelineStageMarkup,orderDeadline,orderDoctorCommentMarkup,orderWorkTypes,orderWorkLabel,orderEventSummary,isVisibleOrderHistoryEvent,resolveOrderId} from './order-list-utils.js?v=order-id-4';
import {productionStages,compactStageLabel,clinicOrderStatus,clinicStatusPhase,clinicStatusTabs} from './production-stages.js?v=clinic-status-3';
import {routeForOrder} from './production-routes.js?v=order-production-20261213-1';
import {SURGICAL_TEMPLATE_CATEGORY,SURGICAL_SOCKET_OPTION,SURGICAL_SOCKETS_PER_JAW,adjustSurgicalSockets,isSurgicalTemplate,isSurgicalSocket,hasSurgicalJaw,maxSurgicalSockets,surgicalVariantUnits,groupSurgicalSockets} from '/assets/surgical-template-utils.js?v=surgical-sockets-3';
import './location-assist.js?v=register-locations-2';

customElements.define('clinic-order-tabs',class extends HTMLElement {
  connectedCallback(){
    const panel=this.parentElement, more=this.querySelector('[popovertarget]'), menu=this.querySelector('[popover]');
    const worker=panel.classList.contains('worker-order-tools');
    const tabs=[...this.querySelectorAll(worker?'[data-worker-order-filter]':'[data-action="filter"]')];
    // Keep every status reachable when native popovers or the grid rules are unavailable.
    if(typeof menu.hidePopover!=='function'||!CSS.supports('selector(:popover-open)')||
       !CSS.supports('selector(:has(*))')||!CSS.supports('selector(&)')){
      for(const tab of tabs)this.insertBefore(tab,more);
      more.hidden=menu.hidden=true;
      this.classList.add('wrapped-statuses');
      return;
    }
    const search=panel.querySelector(worker?'#tech-search':'#order-search');
    const mobile=matchMedia('(max-width:900px), (pointer:coarse) and (hover:none) and (orientation:landscape) and (max-height:560px)');
    const position=()=>{
      if(!menu.matches(':popover-open'))return;
      const rect=more.getBoundingClientRect();
      const x=getComputedStyle(this).direction==='rtl'?rect.right-menu.offsetWidth:rect.left;
      menu.style.left=Math.max(8,Math.min(x,document.documentElement.clientWidth-menu.offsetWidth-8))+'px';
      const below=innerHeight-rect.bottom-16,above=rect.top-16;
      const up=below<menu.scrollHeight&&above>below;
      menu.style.maxHeight=Math.max(0,up?above:below)+'px';
      menu.style.top=(up?rect.top-8-menu.offsetHeight:rect.bottom+8)+'px';
    };
    menu.ontoggle=position;
    this.events=new AbortController();
    const {signal}=this.events;
    window.addEventListener('scroll',position,{capture:true,signal});
    window.addEventListener('resize',position,{signal});
    const blurOnEscape=e=>{if(e.key==='Escape')search.blur()};
    const cad=tabs.find(tab=>tab.dataset.value==='На согласовании');
    const layout=()=>{
      if(!this.isConnected)return;
      const full=search.dataset.fullPlaceholder||=search.placeholder;
      if(mobile.matches){
        if(menu.matches(':popover-open'))menu.hidePopover();
        panel.classList.remove('compact-tools','short-search');
        search.placeholder=full;
        search.removeAttribute('type');
        search.onkeydown=null;
        return;
      }
      if(search.type!=='search')search.type='search';
      search.onkeydown=blurOnEscape;
      const width=panel.clientWidth-parseFloat(getComputedStyle(panel).paddingInlineStart)*2;
      panel.classList.toggle('compact-tools',width<690);
      panel.classList.toggle('short-search',width<910);
      search.placeholder=width<910?clinicTranslate('Поиск'):full;
      if(panel.classList.contains('compact-tools')&&search===document.activeElement)return;
      const style=getComputedStyle(this),gap=parseFloat(style.columnGap)||0;
      const budget=parseFloat(getComputedStyle(panel).gridTemplateColumns)-2*parseFloat(style.paddingInlineStart)-2;
      more.hidden=false;
      more.classList.remove('icon-only');
      if(cad){
        cad.title=clinicTranslate('Согласование CAD');
        cad.textContent=cad.classList.contains('active')&&budget<220?'CAD':cad.title;
      }
      for(const tab of tabs)this.insertBefore(tab,more);
      const widths=tabs.map(tab=>tab.getBoundingClientRect().width+gap);
      const fits=widths.reduce((sum,w)=>sum+w,-gap)<=budget;
      more.hidden=fits;
      if(fits){menu.hidePopover();return}
      let free=budget-more.getBoundingClientRect().width;
      const selected=tabs.findIndex(tab=>tab.classList.contains('active'));
      if(selected>=0)free-=widths[selected];
      if(free<0)more.classList.add('icon-only');
      const priority=width<500?['Все','В работе']:[];
      const visible=new Set([selected]);
      for(const key of priority){
        const i=tabs.findIndex(tab=>(tab.dataset.workerOrderFilter??tab.dataset.value)===key);
        if(i>=0&&i!==selected&&widths[i]<=free){visible.add(i);free-=widths[i]}
      }
      for(const [i,tab] of tabs.entries()){
        if(visible.has(i))continue;
        if(widths[i]<=free)free-=widths[i];
        else menu.append(tab);
      }
      position();
    };
    mobile.addEventListener('change',layout,{signal});
    search.onblur=()=>{if(!mobile.matches)requestAnimationFrame(layout)};
    this.observer=new ResizeObserver(layout);
    this.observer.observe(panel);
    this.observer.observe(panel.querySelector(worker?'.tech-order-searchbar':'.toolbar'));
    document.fonts.ready.then(layout);
  }
  disconnectedCallback(){this.observer?.disconnect();this.events?.abort()}
});

const $ = (selector) => document.querySelector(selector);
const icons = {
  team:'<path d="M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 4a4 4 0 0 1 0 7m1 4q5 0 5 6"/>',
  truck:'<path d="M2 17V5h13v12H9m-4 0H2m13-9h4l3 5v4h-2m-5-4h7M9 18a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 1 1 4.6 0Zm11 0a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 1 1 4.6 0Z"/>',
  note:'<path d="M13 3H5q-2 0-2 2v14q0 2 2 2h14q2 0 2-2v-8M9 15l1-4 9-9 3 3-9 9Z"/>',
  promo:'<path d="M3 3h9l9 9-9 9-9-9ZM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z"/>',
  tg:'<path d="m2 10 19-8-3 19-7-6-4 3v-6Zm5 2 10-6-6 9"/>',
  archive:'<path d="M3 4h18v4H3ZM5 8v12h14V8m-10 5h6"/>',
  camera:'<path d="M2 8h4l2-4h8l2 4h4v12H2Zm14 5a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z"/>',
  arrowRight:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
  cube:'<path d="m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',
  flag:'<path d="M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  sort:'<path d="M7 21V3m-4 4 4-4 4 4M17 3v18m-4-4 4 4 4-4"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v2"/>',
  'chevron-down':'<path d="m6 9 6 6 6-6"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  cart:'<path d="M1.5 4h2.4l3 11h12l3-8H5M7.1 15c-1.7 0-2 2.5-.2 2.5h12"/><path stroke-width="1.15" stroke-linejoin="miter" stroke-miterlimit="3" d="M8.1 6.2c0-2.4.45-4.9 1.9-4.9.55 0 .9.18 1.15.43l.55 2.1.74-2.02c.7-.43 1.74-.43 2.46.13l.12 2.65 1.03-2.34c1.65.48 2.45 2.35 2.45 4.27 0 3.03-2.14 6.57-5.06 6.57-3.22 0-5.34-2.77-5.34-6.89Z"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="20.7" r="1.55"/><circle cx="17.7" cy="20.7" r="1.55"/></g>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  orders:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M8.5 10h7M8.5 14h7M8.5 18h4"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  pulse:'<path d="M2 12h4l2.4-5 3.3 10 2.5-5H22"/>',
  folder:'<path d="M3 5h6l2.5 3H21v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  file:'<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v6h5M9 13h6M9 17h6"/>',
  message:'<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 3v-3a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2z"/><path d="M8 9h8M8 13h5"/>',
  book:'<path d="M12 6c-2.4-1.5-5.4-1.7-9-.8v14c3.6-.9 6.6-.7 9 .8 2.4-1.5 5.4-1.7 9-.8v-14c-3.6-.9-6.6-.7-9 .8zM12 6v14"/>',
  clinic:'<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 10h6M12 7v6"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
  download:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  disk:'<line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/>',
  heart:'<path d="M20.8 8.5c0 5-8.8 11.3-8.8 11.3S3.2 13.5 3.2 8.5a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6z"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3-7 8-7s8 2.5 8 7"/>',
  clinicLayers:'<path d="M12 2 3 7l9 5 9-5-9-5z M3 12l9 5 9-5M3 17l9 5 9-5"/>',
  clinicReceived:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  paperclip:'<path d="m20 11-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"/>',
  check:'<path d="m5 12 5 5L20 7"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  logout:'<path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m6-14 5 5-5 5m5-5H9"/>',
  more:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'
  ,wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M4 8h15M16 13h5"/><circle cx="16" cy="13" r=".8" fill="currentColor" stroke="none"/>'
};
const icon = (name,size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const displayOrderId = value => String(value ?? '').replace(/^CD-/i,'');
const displayActor = (event) => event?.actorRole === 'clinic' ? 'Вы' : 'Create Dental Team';
const assets = '/assets/';
// Use the wide transparent mark consistently across clinic and employee cabinets.
const logo = `${assets}create-dental-logo-transparent.png`;
const sidebarMark = '<span class="sidebar-mark" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9c3-3.2 7.4-3.5 12-1 4.6-2.5 9-2.2 12 1 2.6 2.8 1.6 8.2.6 12.9-.9 4.5-2 10.6-4.6 15-.9 1.5-3.1 1.4-4-.2l-3.9-8.1c-.8-1.6-3.3-1.6-4.1 0l-3.9 8.1c-.9 1.6-3.1 1.7-4 .2-2.6-4.4-3.7-10.5-4.6-15C10.4 17.2 9.4 11.8 12 9Z"/><path d="M18 10.5c.3 3.1.5 5.6 1.6 7.2M30 10.5c-.3 3.1-.5 5.6-1.6 7.2"/></svg></span>';
const orders = seedOrders.map(order=>({...order}));
const nav = [['home','Главная','home'],['new','Новый заказ','plus'],['orders','Мои заказы','orders'],['messages','Сообщения','message'],['clinic','Моя клиника','clinic']];
const steps = ['Пациент','Зубы и работа','Дополнительно','Подтверждение'];
const oldLink=new URLSearchParams(location.search);
// A direct lead link takes precedence over legacy cabinet query parameters.
if((oldLink.has('role')||oldLink.has('page'))&&!routeFromPath(location.pathname).leadId){
  const oldRole=['technician','worker'].includes(oldLink.get('role'))?oldLink.get('role'):'clinic';
  navigate(pathFor(oldRole,oldLink.get('page')|| (oldRole==='clinic'?'home':'overview'),oldLink.get('page')==='leads'?null:oldLink.get('order')),{replace:true});
}
const initialRoute=routeFromPath(location.pathname);
if(location.pathname.split('/').filter(Boolean).length>0&&['ru','am','uz','kz','uea','uae'].includes(location.pathname.split('/').filter(Boolean)[0])){
  const canonical=initialRoute.role?pathFor(initialRoute.role,initialRoute.page,initialRoute.leadId??initialRoute.orderId):pathFor(null,initialRoute.mode);
  navigate(canonical,{replace:true});
}
const state = {role:initialRoute.role||'clinic',page:initialRoute.role==='clinic'?initialRoute.page:'home',step:0,filter:'Все',query:'',dueDateFilter:'',orderMonthFilter:'',orderWorkFilter:'',orderStatusFilter:'',orderFilterOpen:false,sortKey:'',sortDirection:'asc',orderId:initialRoute.orderId||'',detailTab:'Обзор',fileTab:'Все файлы',clinicTab:'Основная информация',clinicMobileSection:'',clinicDrafts:{},selectedTeeth:[],bridgeRanges:[],bridgeStart:null,dentition:'Постоянные зубы',toothMode:'Одиночка',work:'',workOption:'',orderVariants:[],cart:[],messages:[],chatText:'',chatAttachment:null,chatStatus:'Служба поддержки онлайн · отвечаем 10:00–21:00 МСК',calendarMonth:new Date(new Date().getFullYear(),new Date().getMonth(),1),calendarDay:new Date().getDate(),datePickerOpen:false,datePickerField:'due',datePickerMonth:'',datePickerYearOpen:false,uploaded:[],orderFiles:[],orderFolderUrl:'',filesFor:'',orderUpload:null,reworkOrderId:'',cadReturnOrderId:'',cadReturnTargetId:'',cadReturnComment:'',cadReturnAttachments:[],cadPreview:null,clientRequest:null,form:{doctorId:'',surname:'',initials:'',patronymic:'',birth:'',orderType:'',construction:'',material:'',quantity:'1',due:new Date(Date.now()+14*86400000).toISOString().slice(0,10),shade:'',comment:''},toast:''};
let cadPreviewRequest=0;
let messagesRequestController=null;
let orderCreationInFlight=false;
let clinicPriceDownloadInFlight=false;
let portalHistory=[];
let portalClientRequests=[];
let portalTasks=[];
let portalPromoCodes=[];
const defaultDeliverySettings={freeThreshold:4000,fee:500};
let deliverySettings={...defaultDeliverySettings};
let activePromoCode='';
let promoPrices={};
let clinicPricingRequest=null,clinicPricingUpdatedAt=0,clinicPricingMarkupPending=false,clinicPricingGeneration=0;
const selectedWork=()=>workCatalog.find(item=>item.name===state.work);
const workOptionName=option=>typeof option==='string'?option:option.name;
const selectedWorkOption=()=>selectedWork()?.options.find(option=>workOptionName(option)===state.workOption);
const jawSplitCategories=new Set(['Каппы','Ложки прикуса','Сплинты','Хирургические шаблоны']);
const prostheticNoTeethOptions=new Set(['Титановое основание Geo Medi','Титановое основание Аналог']);
const isJawSplitSelection=(work,option)=>{
  const category=workCatalog.find(item=>item.id===work||item.name===work||item.aliases?.includes(work));
  return category?.pricingUnit==='jaw'||jawSplitCategories.has(work)||Boolean(category?.aliases?.some(name=>jawSplitCategories.has(name)))||Boolean(option)&&isAdditionalJawSelection(work,option);
};
const isQuantityOnlySelection=(work,option)=>isQuantityOnlyAdditionalWork(work,option)||(work==='Протетика'&&prostheticNoTeethOptions.has(option));
const isNoTeethSelection=(work,option)=>(work==='Протетика'&&prostheticNoTeethOptions.has(option))||isQuantityOnlySelection(work,option);
const currentUsesJawSplit=()=>isJawSplitSelection(state.work,state.workOption);
const currentQuantityOnly=()=>isQuantityOnlySelection(state.work,state.workOption);
const currentNeedsNoTeeth=()=>isNoTeethSelection(state.work,state.workOption);
const variantUsesJawSplit=variant=>isJawSplitSelection(variant?.work,variant?.workOption);
const variantNeedsNoTeeth=variant=>isNoTeethSelection(variant?.work,variant?.workOption);
const variantQuantityOnly=variant=>isQuantityOnlySelection(variant?.work,variant?.workOption);
const variantJawCount=variant=>variantUsesJawSplit(variant)?[upperTeeth.every(tooth=>variant.selectedTeeth?.includes(tooth)),lowerTeeth.every(tooth=>variant.selectedTeeth?.includes(tooth))].filter(Boolean).length:0;
const variantUnits=variant=>surgicalVariantUnits(variant)??(variantQuantityOnly(variant)?Math.max(1,Number(variant?.units)||1):variantNeedsNoTeeth(variant)?1:priceUnitsForSelection(variant?.work,variant?.selectedTeeth,variant?.units,variant?.pricingUnit,variant?.workOption));
const orderServiceCount=variants=>groupSurgicalSockets(variants).length;
const orderUnits=()=>variantUnits(currentVariant());
const promoPriceFor=(work,option)=>promoPriceForSelection(promoPrices,work,option);
const estimateWithPromo=variant=>{const base=estimateWork({work:variant.work,option:variant.workOption,teeth:variant.selectedTeeth,units:variantQuantityOnly(variant)?variant.units:surgicalVariantUnits(variant)}),special=promoPriceFor(variant.work,variant.workOption),amount=Number.isFinite(special)?special*base.units:base.amount;return {...base,amount,baseAmount:base.amount,promoPrice:special}};
const orderEstimate = () => estimateWithPromo(currentVariant()).amount;
const orderEstimateText = () => orderEstimate()===null?'Стоимость уточняется':rubles(orderEstimate());
const currentVariant = () => {
  const quantityOnly=isQuantityOnlySelection(state.work,state.workOption);
  const perJaw=currentUsesJawSplit();
  const toothMode=quantityOnly?'Одиночка':perJaw?'Челюсть':state.toothMode;
  let selectedTeeth=[...state.selectedTeeth];
  let bridgeRanges=toothMode==='Мост'?state.bridgeRanges.map(range=>[...range]):[];
  if(quantityOnly)selectedTeeth=[];
  else if(perJaw)selectedTeeth=[upperTeeth,lowerTeeth].filter(arch=>arch.some(tooth=>state.selectedTeeth.includes(tooth))).flat();
  else if(state.workOption&&state.orderVariants?.length&&requiresRestorationShade({work:state.work,workOption:state.workOption})){
    const occupied=occupiedRestorationTeeth(currentVariantBaseIndex());
    selectedTeeth=selectedTeeth.filter(tooth=>!occupied.has(tooth));
    bridgeRanges=bridgeRanges.filter(range=>range.every(tooth=>!occupied.has(tooth)));
  }
  return withRestorationMaterial({toothMode,bridgeRanges,selectedTeeth,work:state.work,workOption:state.workOption,...(quantityOnly?{units:Math.max(1,Number(state.form?.quantity)||1)}:{})});
};
function occupiedRestorationTeeth(exceptIndex=-1){
  return new Set((state.orderVariants||[]).flatMap((line,index)=>index!==exceptIndex&&requiresRestorationShade(line)?line.selectedTeeth||[]:[]));
}
function withRestorationMaterial(variant){
  const draft=state.restorationChoices;
  if(!draft||draft.option!==variant.workOption||variant.work!=='Реставрации')return variant;
  const teeth=variant.selectedTeeth;
  const assigned=Object.fromEntries(teeth.filter(tooth=>draft.byTooth[tooth]).map(tooth=>[tooth,draft.byTooth[tooth]]));
  if(!Object.keys(assigned).length)return variant;
  const material=assigned[teeth[0]];
  if(material&&teeth.every(tooth=>assigned[tooth]===material))return {...variant,restorationMaterial:material};
  return {...variant,restorationMaterialsByTooth:assigned};
}
const variantSignature = variant => JSON.stringify(variant);
const currentVariantSaved = () => (state.orderVariants||[]).some(variant=>variantSignature(variant)===variantSignature(currentVariant()));
const cloneVariant = variant => ({...variant,selectedTeeth:[...(variant.selectedTeeth||[])],bridgeRanges:(variant.bridgeRanges||[]).map(range=>[...range])});
const variantIsComplete = variant => Boolean(variant?.work&&(!workCatalog.find(item=>item.name===variant.work)?.options.length||variant.workOption)&&(variantQuantityOnly(variant)?Number(variant?.units)>=1:variantNeedsNoTeeth(variant)||variant?.selectedTeeth?.length));
const variantEstimate = variant => estimateWithPromo(variant).amount;
const promoPriceMarkup=(standard,special)=>{if(!Number.isFinite(special))return 'Стоимость уточняется';if(Number.isFinite(standard)&&Number(special)!==Number(standard))return `<span class="promo-price"><del>${rubles(standard)}</del><strong>${rubles(special)}</strong></span>`;return rubles(special)};
const standardVariantEstimate=variant=>estimateWithPromo(variant).baseAmount;
const serviceSubtotalStandardEstimate=()=>{const variants=allVariants().filter(variantIsComplete),values=variants.map(standardVariantEstimate);return variants.length&&values.every(Number.isFinite)?values.reduce((sum,value)=>sum+value,0):null};
const promoSummaryMarkup=()=>{const standard=serviceSubtotalStandardEstimate(),special=serviceSubtotalEstimate();return activePromoCode&&Number.isFinite(standard)&&Number.isFinite(special)&&standard!==special?`<div class="order-promo-row"><span>Цена по промокоду ${escapeHtml(activePromoCode)}</span><strong>${promoPriceMarkup(standard,special)}</strong></div>`:''};
const currentSurgicalGuideIncluded=()=>{const current=currentVariant(),jaws=['upper','lower'].filter(jaw=>hasSurgicalJaw(current,jaw));return isSurgicalTemplate(current)&&jaws.length>0&&jaws.every(jaw=>(state.orderVariants||[]).some(variant=>isSurgicalTemplate(variant)&&hasSurgicalJaw(variant,jaw)))};
const currentVariantBaseIndex = () => state.currentVariantBase?(state.orderVariants||[]).findIndex(variant=>variantSignature(variant)===variantSignature(state.currentVariantBase)):-1;
const allVariants = () => [...(state.orderVariants||[])];
const serviceSubtotalEstimate = () => {const variants=allVariants().filter(variantIsComplete),values=variants.map(variantEstimate);return variants.length&&values.every(Number.isFinite)?values.reduce((sum,value)=>sum+value,0):null};
const deliveryFeeForSubtotal = subtotal => {const threshold=Number(deliverySettings.freeThreshold),fee=Number(deliverySettings.fee);return Number.isFinite(subtotal)?(subtotal<(Number.isFinite(threshold)&&threshold>=0?threshold:4000)?(Number.isFinite(fee)&&fee>=0?fee:500):0):null};
const orderDeliveryFee = () => deliveryFeeForSubtotal(serviceSubtotalEstimate());
const currentUrgencyPercent=()=>urgencyPercent(deliverySettings,portalUser?.subjectId);
const currentUrgencyAmount=()=>state.form.urgent?urgencyAmount((serviceSubtotalEstimate()||0)+(orderDeliveryFee()||0),currentUrgencyPercent()):0;
const urgencySummaryMarkup=()=>state.form.urgent?`<div class="order-urgency-row"><span>Срочная работа +${currentUrgencyPercent()}%</span><strong>${rubles(currentUrgencyAmount())}</strong></div>`:'';
const totalOrderEstimate = () => {const subtotal=serviceSubtotalEstimate(),delivery=deliveryFeeForSubtotal(subtotal);return Number.isFinite(subtotal)&&Number.isFinite(delivery)?subtotal+delivery+currentUrgencyAmount():null};
const serviceSubtotalText = () => serviceSubtotalEstimate()===null?'Стоимость уточняется':rubles(serviceSubtotalEstimate());
const deliveryFeeText = () => orderDeliveryFee()===null?'Стоимость уточняется':rubles(orderDeliveryFee());
const totalOrderEstimateText = () => totalOrderEstimate()===null?'Стоимость уточняется':rubles(totalOrderEstimate());
const currentProductionOrder=()=>({variants:allVariants().filter(variantIsComplete)});
const currentProductionDays=()=>productionDaysForOrder(currentProductionOrder());
const currentEarliestDueDate=()=>earliestDueDateForOrder(currentProductionOrder(),new Date());
const currentEarliestDueIso=()=>isoDateLocal(currentEarliestDueDate());
const displayIsoDate=value=>{const date=dateValueParts(value);return date?`${String(date.getDate()).padStart(2,'0')}.${String(date.getMonth()+1).padStart(2,'0')}.${date.getFullYear()}`:''};
const upperTeeth=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
const lowerTeeth=[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
const statusClass = s => ['В работе','Приняты','Принято'].includes(clinicStatusPhase(s))?'green':clinicStatusPhase(s)==='Новые'?'blue':'orange';
const displayClientStatus = status => ({'На согласовании':'Согласование врача','В пути к вам':'Доставка','Принято':'Готово'}[status]||status);
const orderDateLabel = value => value || 'Без фиксированного срока';
const badge = (s,needsDoctor=false) => `<span class="badge ${statusClass(s)}${needsDoctor?' needs-doctor':''}">${s}</span>`;
const button = (label,action,kind='primary',extra='') => `<button class="btn ${kind}" data-action="${action}" ${extra}>${label}</button>`;
const sidebarCollapsed = () => { try { return localStorage.getItem('create-dental-sidebar-collapsed') === '1'; } catch { return false; } };
const sidebarCollapseMarkup = () => `<button class="sidebar-collapse-toggle" data-action="sidebar-toggle" aria-label="${sidebarCollapsed()?'Развернуть':'Свернуть'} боковое меню" title="${sidebarCollapsed()?'Развернуть':'Свернуть'} боковое меню">${icon('chevron',16)}</button>`;
// Первая поза из листа 2×2. Координаты мимики локальны относительно лица.
function clinicHelpArtem(){
  return `<div class="help-artem" aria-hidden="true">
    <svg viewBox="355 205 1220 1405" overflow="hidden">
      <defs>
        <clipPath id="clinic-help-apron"><rect x="800" y="1175" width="316" height="165"/></clipPath>
      </defs>
      <g transform="translate(1930 0) scale(-1 1)">
        <g class="artem-pose">
          <image id="clinic-help-pose" href="/assets/landing-poses.webp" width="3600" height="3600"/>
          <!-- Keep the original apron lettering readable inside the mirrored pose. -->
          <g clip-path="url(#clinic-help-apron)">
            <use href="#clinic-help-pose" transform="translate(1916 0) scale(-1 1)"/>
          </g>
          <g transform="translate(650 460)" fill="#101010">
            <path fill="white" d="M84 86L96 48L140 35L170 52L159 83ZM232 94L246 48L324 64L355 131L320 137Z"/>
            <g class="artem-brows">
              <path d="M89 77C91 53 136 38 151 62Q154 72 140 68Q113 63 89 77M252 80C264 57 322 74 333 119Q333 132 323 122Q298 89 256 86Z"/>
            </g>
            <g class="artem-blink">
              <ellipse fill="white" cx="87" cy="176" rx="31" ry="36"/>
              <circle fill="white" cx="234" cy="203" r="44"/>
              <path d="M58 185Q85 146 112 185M197 213Q233 164 273 213" fill="none" stroke="#101010" stroke-width="15" stroke-linecap="round"/>
            </g>
            <path fill="#0c0c0c" d="M95 339L140 335Q172 354 211 341L228 357Q171 424 95 352Z"/>
            <path class="artem-smile" fill="white" d="M111 349L139 345Q172 365 204 352L215 358Q166 405 111 349Z"/>
          </g>
          <g class="artem-joy" fill="none" stroke="#171717" stroke-width="24" stroke-linecap="round">
            <path d="M512 573l-70 -24M559 491l-53 -63M608 413l-24 -75M1410 470l62 -57M1448 557l81 -16M1348 387l31 -69"/>
          </g>
        </g>
      </g>
    </svg>
  </div>`;
}
function sidebar(){return `<aside class="sidebar ${sidebarCollapsed()?'sidebar-collapsed':''}" id="sidebar"><button class="brand brand-home" data-page="home" aria-label="На главную"><img class="portal-logo" src="${logo}" alt="Create Dental">${sidebarMark}</button>${sidebarCollapseMarkup()}<div class="tech-side-label">КАБИНЕТ КЛИНИКИ</div><nav class="sidebar-nav">${nav.map(([id,label,ico])=>`<button class="nav-link ${state.page===id||(state.page==='detail'&&id==='orders')?'active':''}" data-page="${id}" data-sidebar-label="${label}" title="${label}">${icon(ico,20)}<span>${label}</span></button>`).join('')}</nav>${clinicHelpArtem()}<button class="help-box" data-page="messages" aria-label="Написать в чат">${icon('message',20)}<span><strong>Нужна помощь?</strong><small>Написать в чат</small></span><i class="help-arrow" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15 15 5M5 5h10v10"/></svg></i></button><button type="button" class="mobile-sidebar-logout" data-auth-logout>↪ <span>Выйти из кабинета</span></button></aside>`}
function mobileBottomNav(){const items=[['home','Главная','home'],['orders','Заказы','orders'],['new','Создать','plus'],['messages','Сообщения','message']],moreActive=!['home','orders','new','messages','detail'].includes(state.page);return `<nav class="mobile-bottom-nav" aria-label="Основная навигация">${items.map(([page,label,ico])=>`<button type="button" class="mobile-bottom-item ${state.page===page||(state.page==='detail'&&page==='orders')?'active':''}" data-page="${page}" aria-label="${page==='new'?'Создать новый заказ':label}" ${state.page===page||(state.page==='detail'&&page==='orders')?'aria-current="page"':''}>${icon(ico,20)}<span>${label}</span></button>`).join('')}<button type="button" class="mobile-bottom-item ${moreActive?'active':''}" data-action="menu" data-mobile-ui="more" aria-haspopup="dialog" aria-label="Ещё разделы" ${moreActive?'aria-current="page"':''}>${icon('more',20)}<span>Ещё</span></button></nav>`}
function header(showHomeAssistant=false){const clinic=clinicRecord();return `<header class="topbar"><button class="cp-logo" data-page="home" aria-label="На главную"><img src="/assets/create-dental-logo-transparent.png" alt="Create Dental"></button><button class="mobile-menu" data-action="menu" data-mobile-ui="more" aria-haspopup="dialog" aria-label="Открыть меню">☰</button><div class="topbar-spacer"></div>${languageSwitcherMarkup()}${showHomeAssistant?'<button type="button" class="clinic-home-ai" data-action="home-assistant" aria-label="Открыть Гарри ИИ">✧ AI</button>':''}<button class="role-toggle" data-auth-logout>Выйти</button>${notificationCenterMarkup({clinic:true})}<button class="profile" data-page="clinic"><span class="avatar">${clinic?.logo?`<img src="${escapeHtml(clinic.logo)}" alt="Логотип ${escapeHtml(clinic.name||'клиники')}">`:escapeHtml((clinic?.name||'К').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span><span><strong>${escapeHtml(clinic?.name||'Клиника')}</strong><small>Стоматологическая клиника</small></span>${icon('chevron',13)}</button></header>`}
const clinicLocaleOptions=['ru','am','uz','kk','ar'];
function clinicIntlLocale(){const locale=(()=>{try{return localStorage.getItem('create-dental-locale')||'ru'}catch{return 'ru'}})();return ({ru:'ru-RU',am:'hy-AM',uz:'uz-UZ',kk:'kk-KZ',ar:'ar-AE'})[locale]||'ru-RU'}
const clinicTranslations={
'КАБИНЕТ КЛИНИКИ':['ԿԼԻՆԻԿԱՅԻ ԱՆՁՆԱԿԱՆ ԷՋ','KLINIKA KABINETI','КЛИНИКА КАБИНЕТІ','حساب العيادة'],
'Главная':['Գլխավոր','Bosh sahifa','Басты бет','الرئيسية'],
'Новый заказ':['Նոր պատվեր','Yangi buyurtma','Жаңа тапсырыс','طلب جديد'],
'Мои заказы':['Իմ պատվերները','Buyurtmalarim','Менің тапсырыстарым','طلباتي'],
'Сообщения':['Հաղորդագրություններ','Xabarlar','Хабарламалар','الرسائل'],
'Моя клиника':['Իմ կլինիկան','Mening klinikam','Менің клиникам','عيادتي'],
'Нужна помощь?':['Օգնությո՞ւն է պետք','Yordam kerakmi?','Көмек керек пе?','هل تحتاج إلى مساعدة؟'],
'Написать в чат':['Գրել չաթում','Chatga yozish','Чатқа жазу','اكتب في الدردشة'],
'Напишите нам':['Գրեք մեզ','Bizga yozing','Бізге жазыңыз','راسلنا'],
'Выйти':['Ելք','Chiqish','Шығу','تسجيل الخروج'],
'Стоматологическая клиника':['Ատամնաբուժական կլինիկա','Stomatologiya klinikasi','Стоматологиялық клиника','عيادة أسنان'],
'Заказы не найдены':['Պատվերներ չեն գտնվել','Buyurtmalar topilmadi','Тапсырыстар табылмады','لم يتم العثور على طلبات'],
'Календарь сроков':['Վերջնաժամկետների օրացույց','Muddatlar taqvimi','Мерзімдер күнтізбесі','تقويم المواعيد النهائية'],
'Все':['Բոլորը','Barchasi','Барлығы','الكل'],
'Все заказы':['Բոլոր պատվերները','Barcha buyurtmalar','Барлық тапсырыс','كل الطلبات'],
'В этот день нет сдачи':['Այս օրը հանձնում չկա','Bu kunda topshirish yo‘q','Бұл күні тапсыру жоқ','لا يوجد تسليم في هذا اليوم'],
'Выберите дату':['Ընտրեք ամսաթիվը','Sanani tanlang','Күнді таңдаңыз','اختر تاريخًا'],
'Сдачи на {…}':['Հանձնումներ՝ {…}','Topshirish sanasi: {…}','Тапсыру күні: {…}','التسليم في {…}'],
'Последние сообщения':['Վերջին հաղորդագրությունները','So‘nggi xabarlar','Соңғы хабарламалар','أحدث الرسائل'],
'Сообщений пока нет.':['Հաղորդագրություններ դեռ չկան։','Hozircha xabarlar yo‘q.','Әзірге хабарламалар жоқ.','لا توجد رسائل حتى الآن.'],
'Написать в поддержку →':['Գրել աջակցման ծառայությանը →','Yordam xizmatiga yozish →','Қолдау қызметіне жазу →','مراسلة الدعم ←'],
'Создать новый заказ':['Ստեղծել նոր պատվեր','Yangi buyurtma yaratish','Жаңа тапсырыс жасау','إنشاء طلب جديد'],
'Создавайте заказы, отслеживайте статус и получайте готовые работы в срок.':['Ստեղծեք պատվերներ, հետևեք դրանց ընթացքին և ստացեք պատրաստի աշխատանքները ժամանակին։','Buyurtma yarating, holatini kuzating va tayyor ishlarni o‘z vaqtida oling.','Тапсырыс беріп, мәртебесін бақылаңыз және дайын жұмысты уақытында алыңыз.','أنشئ الطلبات وتابع حالتها واستلم الأعمال الجاهزة في موعدها.'],
'Активные заказы':['Ակտիվ պատվերներ','Faol buyurtmalar','Белсенді тапсырыстар','طلبات نشطة'],
'CAD на согласовании у врача':['CAD-ը բժշկի հաստատմանն է սպասում','CAD shifokor tasdig‘ida','CAD дәрігердің келісуінде','CAD بانتظار موافقة الطبيب'],
'В работе':['Ընթացքում','Jarayonda','Жұмыста','قيد التنفيذ'],
'После приемки':['Ընդունումից հետո','Qabul qilingandan so‘ng','Қабылданғаннан кейін','بعد الاستلام'],
'Качество в каждой детали':['Որակ՝ յուրաքանչյուր մանրուքում','Har bir detalda sifat','Әр бөлшектегі сапа','الجودة في كل تفصيل'],
'Современные технологии.':['Ժամանակակից տեխնոլոգիաներ։','Zamonaviy texnologiyalar.','Заманауи технологиялар.','تقنيات حديثة.'],
'Индивидуальный подход.':['Անհատական մոտեցում։','Individual yondashuv.','Жеке тәсіл.','نهج فردي.'],
'Надежные сроки.':['Հուսալի ժամկետներ։','Ishonchli muddatlar.','Сенімді мерзімдер.','مواعيد موثوقة.'],
'Тип работы':['Աշխատանքի տեսակ','Ish turi','Жұмыс түрі','نوع العمل'],
'Статус':['Կարգավիճակ','Holat','Мәртебе','الحالة'],
'Месяц заказа':['Պատվերի ամիս','Buyurtma oyi','Тапсырыс айы','شهر الطلب'],
'Ещё':['Ավելին','Yana','Тағы','المزيد'],
'Поиск':['Որոնում','Qidiruv','Іздеу','بحث'],
'Фильтр':['Զտիչ','Filtr','Сүзгі','تصفية'],
'Все типы работ':['Աշխատանքի բոլոր տեսակները','Barcha ish turlari','Жұмыстың барлық түрі','كل أنواع العمل'],
'Все статусы':['Բոլոր կարգավիճակները','Barcha holatlar','Барлық мәртебелер','كل الحالات'],
'Все месяцы':['Բոլոր ամիսները','Barcha oylar','Барлық айлар','كل الأشهر'],
'Сбросить':['Մաքրել','Tozalash','Тазалау','إعادة ضبط'],
'Готово':['Պատրաստ է','Tayyor','Дайын','تم'],
'ПРОИЗВОДСТВО':['ԱՐՏԱԴՐՈՒԹՅՈՒՆ','ISHLAB CHIQARISH','ӨНДІРІС','الإنتاج'],
'Срок сдачи:':['Հանձնման ժամկետը՝','Topshirish muddati:','Тапсыру мерзімі:','موعد التسليم:'],
'Поиск по номеру заказа, пациенту или типу работы...':['Որոնել ըստ պատվերի համարի, հիվանդի կամ աշխատանքի տեսակի...','Buyurtma raqami, bemor yoki ish turi bo‘yicha qidirish...','Тапсырыс нөмірі, пациент немесе жұмыс түрі бойынша іздеу...','ابحث برقم الطلب أو المريض أو نوع العمل...'],
'ID заказа':['Պատվերի ID','Buyurtma ID','Тапсырыс ID','رقم الطلب'],
'Пациент':['Հիվանդ','Bemor','Пациент','المريض'],
'Создан':['Ստեղծվել է','Yaratilgan','Құрылған','تاريخ الإنشاء'],
'Срок':['Ժամկետ','Muddat','Мерзімі','الموعد النهائي'],
'Сумма':['Գումար','Summa','Сома','المبلغ'],
'Минимальная дата для выбранных услуг: {…}':['Ընտրված ծառայությունների նվազագույն ամսաթիվը՝ {…}','Tanlangan xizmatlar uchun eng erta sana: {…}','Таңдалған қызметтердің ең ерте күні: {…}','أقرب موعد للخدمات المحددة: {…}'],
'Выберите год':['Ընտրեք տարին','Yilni tanlang','Жылды таңдаңыз','اختر السنة'],
'‹ Раньше':['‹ Նախորդը','‹ Oldingi','‹ Алдыңғы','‹ السابق'],
'Позже ›':['Հաջորդը ›','Keyingi ›','Келесі ›','التالي ›'],
'Год: {…}':['Տարի՝ {…}','Yil: {…}','Жыл: {…}','السنة: {…}'],
'← Вернуться к календарю':['← Վերադառնալ օրացույց','← Taqvimga qaytish','← Күнтізбеге оралу','→ العودة إلى التقويم'],
'Очистить':['Մաքրել','Tozalash','Тазалау','مسح'],
'История':['Պատմություն','Tarix','Тарих','السجل'],
'Вчера':['Երեկ','Kecha','Кеше','أمس'],
'Сегодня':['Այսօր','Bugun','Бүгін','اليوم'],
'Данные пациента':['Հիվանդի տվյալներ','Bemor ma’lumotlari','Пациент деректері','بيانات المريض'],
'Выберите, по какому маршруту пойдёт заказ.':['Ընտրեք պատվերի մշակման ուղին։','Buyurtma qaysi yo‘nalishda bajarilishini tanlang.','Тапсырыс жүретін бағытты таңдаңыз.','اختر مسار تنفيذ الطلب.'],
'Цифровой':['Թվային','Raqamli','Цифрлық','رقمي'],
'Заказ по интраоральным сканам / STL-файлам':["Պատվեր՝ ըստ ներբերանային սկանների / STL ֆայլերի","Intraoral skanlar / STL fayllari asosidagi buyurtma","Ауызішілік сканерлеу нәтижелері / STL файлдары бойынша тапсырыс","طلب بناءً على مسح داخل الفم / ملفات STL"],
'Аналоговый':['Անալոգային','Analog','Аналогтық','تقليدي'],
'Заказ по традиционным оттискам (слепкам)':["Պատվեր՝ ըստ ավանդական ատամնային դրոշմների","An’anaviy tish qoliplari asosidagi buyurtma","Дәстүрлі тіс қалыптары бойынша тапсырыс","طلب بناءً على طبعات الأسنان التقليدية"],
'Фамилия пациента · обязательно':['Հիվանդի ազգանուն · պարտադիր','Bemor familiyasi · majburiy','Пациенттің тегі · міндетті','اسم عائلة المريض · مطلوب'],
'Имя пациента · обязательно':['Հիվանդի անուն · պարտադիր','Bemor ismi · majburiy','Пациенттің аты · міндетті','اسم المريض · مطلوب'],
'Врач · обязательно':['Բժիշկ · պարտադիր','Shifokor · majburiy','Дәрігер · міндетті','الطبيب · مطلوب'],
'Дата рождения · необязательно':['Ծննդյան ամսաթիվ · պարտադիր չէ','Tug‘ilgan sana · ixtiyoriy','Туған күні · міндетті емес','تاريخ الميلاد · اختياري'],
'Фамилия':['Ազգանուն','Familiya','Тегі','اسم العائلة'],
'Отчество пациента · необязательно':['Հիվանդի հայրանուն · պարտադիր չէ','Bemor otasining ismi · ixtiyoriy','Пациенттің әкесінің аты · міндетті емес','اسم والد المريض · اختياري'],
'Имя':['Անուն','Ism','Аты','الاسم'],
'Отчество':['Հայրանուն','Otasining ismi','Әкесінің аты','اسم الأب'],
'Имя · отчество по желанию':['Անուն · հայրանունը՝ ըստ ցանկության','Ism · otasining ismi ixtiyoriy','Аты · әкесінің аты қалауыңызша','الاسم · اسم الأب اختياري'],
'Фамилия и имя обязательны. Отчество можно указать по желанию.':['Ազգանունն ու անունը պարտադիր են։ Հայրանունը կարելի է նշել ըստ ցանկության։','Familiya va ism majburiy. Otasining ismini ixtiyoriy kiritish mumkin.','Тегі мен аты міндетті. Әкесінің атын қалауыңызша көрсетуге болады.','اسم العائلة والاسم مطلوبان. يمكن إدخال اسم الأب اختياريًا.'],
'← Все виды работ':['← Աշխատանքի բոլոր տեսակները','← Barcha ish turlari','← Барлық жұмыс түрлері','→ كل أنواع العمل'],
'Категория выбрана':['Կատեգորիան ընտրված է','Turkum tanlandi','Санат таңдалды','تم اختيار الفئة'],
'Выберите вариант исполнения':['Ընտրեք կատարման տարբերակը','Bajarish variantini tanlang','Орындау нұсқасын таңдаңыз','اختر خيار التنفيذ'],
'Услуга {…}':['Ծառայություն {…}','Xizmat {…}','Қызмет {…}','الخدمة {…}'],
'Количество':['Քանակ','Soni','Саны','الكمية'],
'Предварительно':['Նախնական','Dastlabki','Алдын ала','مبدئي'],
'Ваш заказ':['Ձեր պատվերը','Buyurtmangiz','Тапсырысыңыз','طلبك'],
'Выберите нужные зубы и работу':['Ընտրեք անհրաժեշտ ատամներն ու աշխատանքը','Kerakli tishlar va ishni tanlang','Қажетті тістер мен жұмысты таңдаңыз','اختر الأسنان والعمل المطلوب'],
'Чтобы добавить услугу, нажмите корзинку справа от цены.':['Ծառայությունն ավելացնելու համար սեղմեք գնի աջ կողմում գտնվող զամբյուղը։','Xizmatni qo‘shish uchun narxning o‘ng tomonidagi savatni bosing.','Қызметті қосу үшін бағаның оң жағындағы себетті басыңыз.','لإضافة الخدمة، اضغط على السلة بجوار السعر.'],
'＋ Заказать ещё':['＋ Ավելացնել պատվեր','＋ Yana buyurtma berish','＋ Тағы тапсырыс беру','＋ إضافة طلب آخر'],
'Итого предварительно':['Նախնական ընդհանուր գումար','Dastlabki jami','Алдын ала барлығы','الإجمالي المبدئي'],
'Зубы':['Ատամներ','Tishlar','Тістер','الأسنان'],
'Для этой услуги номера зубов не выбираются.':['Այս ծառայության համար ատամների համարներ չեն ընտրվում։','Bu xizmat uchun tish raqamlari tanlanmaydi.','Бұл қызмет үшін тіс нөмірлері таңдалмайды.','لا يتم تحديد أرقام الأسنان لهذه الخدمة.'],
'Выберите челюсть':['Ընտրեք ծնոտը','Jag‘ni tanlang','Жақты таңдаңыз','اختر الفك'],
'Выберите зубы':['Ընտրեք ատամ(ներ)','Tish(lar)ni tanlang','Тіс(терді) таңдаңыз','اختر السن/الأسنان'],
'Верхняя челюсть':['Վերին ծնոտ','Yuqori jag‘','Жоғарғы жақ','الفك العلوي'],
'Нижняя челюсть':['Ստորին ծնոտ','Pastki jag‘','Төменгі жақ','الفك السفلي'],
'Одиночка':['Առանձին ատամ','Yakka tish','Жеке тіс','سن منفرد'],
'Мост':['Կամուրջ','Ko‘prik','Көпір','جسر'],
'Челюсть':['Ծնոտ','Jag‘','Жақ','الفك'],
'Что нужно сделать?':['Ի՞նչ է պետք անել։','Nima qilish kerak?','Не істеу керек?','ما المطلوب؟'],
'Добавить':['Ավելացնել','Qo‘shish','Қосу','إضافة'],
'Дополнительная информация':['Լրացուցիչ տեղեկություններ','Qo‘shimcha ma’lumot','Қосымша ақпарат','معلومات إضافية'],
'Файлы заказа — сканы, КТ и фото':['Պատվերի ֆայլեր՝ սկաներ, ԿՏ և լուսանկարներ','Buyurtma fayllari — skanerlar, KT va rasmlar','Тапсырыс файлдары — скан, КТ және фотосуреттер','ملفات الطلب — المسح والأشعة المقطعية والصور'],
'Выберите файлы внутри папки.':['Ընտրեք պանակի ներսում գտնվող ֆայլերը։','Jild ichidagi fayllarni tanlang.','Қалта ішіндегі файлдарды таңдаңыз.','اختر الملفات الموجودة داخل المجلد.'],
'Добавить ещё файлы':['Ավելացնել այլ ֆայլեր','Yana fayl qo‘shish','Тағы файл қосу','إضافة ملفات أخرى'],
'Или перетащите сюда несколько файлов':['Կամ մի քանի ֆայլ քաշեք այստեղ','Yoki bir nechta faylni shu yerga torting','Немесе бірнеше файлды осында сүйреңіз','أو اسحب عدة ملفات إلى هنا'],
'Сканы, фотографии и архивы можно добавлять в несколько приёмов.':['Սկաները, լուսանկարները և արխիվները կարող եք ավելացնել մի քանի փուլով։', 'Skanlar, rasmlar va arxivlarni bir necha marta qo‘shish mumkin.', 'Скандарды, фотосуреттер мен архивтерді бірнеше рет қосуға болады.', 'يمكن إضافة المسوحات والصور والأرشيفات على دفعات.'],
'Перетащите файлы сюда':['Քաշեք ֆայլերն այստեղ','Fayllarni shu yerga torting','Файлдарды осында сүйреңіз','اسحب الملفات إلى هنا'],
'или нажмите, чтобы выбрать':['կամ սեղմեք՝ ընտրելու համար','yoki tanlash uchun bosing','немесе таңдау үшін басыңыз','أو انقر للاختيار'],
'Изображения, PDF, 3D-файлы, архивы и документы — до 200 МБ на файл. Файлы прикрепятся к заказу.':['Պատկերներ, PDF, 3D ֆայլեր, արխիվներ և փաստաթղթեր՝ մինչև 200 ՄԲ յուրաքանչյուր ֆայլի համար։ Ֆայլերը կկցվեն պատվերին։','Rasm, PDF, 3D fayl, arxiv va hujjatlar — har bir fayl 200 MB gacha. Fayllar buyurtmaga biriktiriladi.','Суреттер, PDF, 3D файлдар, архивтер мен құжаттар — әр файл 200 МБ дейін. Файлдар тапсырысқа тіркеледі.','صور وPDF وملفات ثلاثية الأبعاد وأرشيفات ومستندات — حتى 200 ميغابايت للملف. ستُرفق الملفات بالطلب.'],
'Комментарий врача':['Բժշկի մեկնաբանություն','Shifokor izohi','Дәрігердің түсініктемесі','تعليق الطبيب'],
'Комментарий к заказу':['Մեկնաբանություն պատվերի վերաբերյալ','Buyurtma izohi','Тапсырысқа түсініктеме','تعليق على الطلب'],
'Напишите пожелания, особенности, дополнительные инструкции...':['Նշեք նախընտրությունները, առանձնահատկությունները կամ լրացուցիչ հրահանգները...','Istaklar, xususiyatlar va qo‘shimcha ko‘rsatmalarni yozing...','Тілектерді, ерекшеліктерді немесе қосымша нұсқауларды жазыңыз...','اكتب التفضيلات أو التفاصيل أو التعليمات الإضافية...'],
'Проверьте данные заказа':['Ստուգեք պատվերի տվյալները','Buyurtma ma’lumotlarini tekshiring','Тапсырыс деректерін тексеріңіз','تحقق من بيانات الطلب'],
'Номера зубов не требуются':['Ատամների համարներ պետք չեն','Tish raqamlari talab qilinmaydi','Тіс нөмірлері қажет емес','أرقام الأسنان غير مطلوبة'],
'Заказы':['Պատվերներ','Buyurtmalar','Тапсырыстар','الطلبات'],
'Услуги':['Ծառայություններ','Xizmatlar','Қызметтер','الخدمات'],
'Желаемый срок':['Ցանկալի ժամկետ','Istalgan muddat','Қалаған мерзім','الموعد المطلوب'],
'Предварительная сумма':['Նախնական գումար','Taxminiy summa','Алдын ала сома','المبلغ التقديري'],
'Цвет':['Գույն','Rang','Түс','اللون'],
'Комментарий':['Մեկնաբանություն','Izoh','Түсініктеме','تعليق'],
'Файлы':['Ֆայլեր','Fayllar','Файлдар','الملفات'],
'Корзина заказов':['Պատվերների զամբյուղ','Buyurtmalar savati','Тапсырыстар себеті','سلة الطلبات'],
'Назад':['Հետ','Orqaga','Артқа','رجوع'],
'Далее →':['Հաջորդը →','Keyingi →','Келесі →','التالي →'],
'Создать заказ':['Ստեղծել պատվեր','Buyurtma yaratish','Тапсырыс жасау','إنشاء الطلب'],
'Заказ отменится после подтверждения главным техником.':['Պատվերը կչեղարկվի գլխավոր տեխնիկի հաստատումից հետո։','Buyurtma bosh texnik tasdiqlagandan keyin bekor qilinadi.','Тапсырыс бас техник растағаннан кейін тоқтатылады.','سيتم إلغاء الطلب بعد موافقة كبير الفنيين.'],
'Причина отмены':['Չեղարկման պատճառը','Bekor qilish sababi','Бас тарту себебі','سبب الإلغاء'],
'Отправить запрос':['Ուղարկել հարցումը','So‘rov yuborish','Сұрау жіберу','إرسال الطلب'],
'Запросить правку':['Պահանջել փոփոխություն','Tuzatish so‘rash','Түзету сұрау','طلب تعديل'],
'Что изменить':['Ինչ փոխել','Nimani o‘zgartirish kerak','Нені өзгерту керек','ما الذي تريد تغييره'],
'Сумма заказа':['Պատվերի գումարը','Buyurtma summasi','Тапсырыс сомасы','مبلغ الطلب'],
'Исполнитель заказа':['Պատվերի կատարողը','Buyurtma ijrochisi','Тапсырысты орындаушы','منفذ الطلب'],
'Исполнитель назначен':['Կատարողը նշանակված է','Ijrochi tayinlandi','Орындаушы тағайындалды','تم تعيين المنفذ'],
'Пока не назначен':['Դեռ նշանակված չէ','Hali tayinlanmagan','Әзірге тағайындалмаған','لم يتم التعيين بعد'],
'Услуги заказа':['Պատվերի ծառայությունները','Buyurtma xizmatlari','Тапсырыс қызметтері','خدمات الطلب'],
'Режим':['Ռեժիմ','Rejim','Режим','الوضع'],
'Мосты':['Կամուրջներ','Ko‘priklar','Көпірлер','الجسور'],
'Исполнение':['Կատարում','Bajarilishi','Орындау','التنفيذ'],
'Папка заказа на Яндекс Диске':['Պատվերի պանակը Yandex Disk-ում','Buyurtma papkasi Yandex Disk’da','Тапсырыс қалтасы Yandex Disk ішінде','مجلد الطلب على Yandex Disk'],
'Все файлы хранятся только на Яндекс Диске':['Բոլոր ֆայլերը պահվում են միայն Yandex Disk-ում','Barcha fayllar faqat Yandex Disk’da saqlanadi','Барлық файлдар тек Yandex Disk ішінде сақталады','تُحفظ جميع الملفات على Yandex Disk فقط'],
'Открыть папку':['Բացել պանակը','Papkani ochish','Қалтаны ашу','فتح المجلد'],
'Папка создаётся…':['Պանակը ստեղծվում է…','Papka yaratilmoqda…','Қалта жасалуда…','جارٍ إنشاء المجلد…'],
'Файлы заказа':['Պատվերի ֆայլերը','Buyurtma fayllari','Тапсырыс файлдары','ملفات الطلب'],
'Загрузить файлы':['Վերբեռնել ֆայլեր','Fayllarni yuklash','Файлдарды жүктеу','رفع الملفات'],
'Добавьте файлы в папку заказа на Яндекс Диске':['Ավելացրեք ֆայլերը պատվերի պանակում Յանդեքս Դիսկում', 'Fayllarni Yandex Diskdagi buyurtma jildiga qo‘shing', 'Файлдарды Яндекс Дискідегі тапсырыс қалтасына қосыңыз', 'أضف الملفات إلى مجلد الطلب على ياندكس ديسك'],
'Выбрать файлы':['Ընտրել ֆայլեր','Fayllarni tanlash','Файлдарды таңдау','اختيار الملفات'],
'Согласование CAD':['CAD-ի հաստատում','CAD tasdig‘i','CAD келісімі','موافقة CAD'],
'Открыть CAD':['Բացել CAD-ը','CAD’ni ochish','CAD ашу','فتح CAD'],
'Вернуть':['Վերադարձնել','Qaytarish','Қайтару','إرجاع'],
'Подтвердить':['Հաստատել','Tasdiqlash','Растау','تأكيد'],
'История появится после первого действия с заказом.':['Պատմությունը կհայտնվի պատվերի առաջին գործողությունից հետո։','Buyurtma bilan birinchi amal bajarilgandan so‘ng tarix ko‘rinadi.','Тапсырыспен алғашқы әрекеттен кейін тарих көрсетіледі.','سيظهر السجل بعد أول إجراء على الطلب.'],
'←  Назад к заказам':['← Վերադառնալ պատվերներին','← Buyurtmalarga qaytish','← Тапсырыстарға оралу','→ العودة إلى الطلبات'],
'Создан {…}':['Ստեղծվել է՝ {…}','Yaratilgan: {…}','Құрылған: {…}','تاريخ الإنشاء {…}'],
'Распечатать наряд':['Տպել պատվերի թերթիկը','Buyurtma varag‘ini chop etish','Тапсырыс парағын басып шығару','طباعة أمر العمل'],
'Сообщение':['Հաղորդագրություն','Xabar','Хабарлама','رسالة'],
'Общая информация':['Ընդհանուր տեղեկություններ','Umumiy ma’lumot','Жалпы ақпарат','معلومات عامة'],
'Статус заказа':['Պատվերի կարգավիճակը','Buyurtma holati','Тапсырыс мәртебесі','حالة الطلب'],
'Прогресс заказа':['Պատվերի ընթացքը','Buyurtma jarayoni','Тапсырыс барысы','تقدم الطلب'],
'Принять работу':['Ընդունել աշխատանքը','Ishni qabul qilish','Жұмысты қабылдау','قبول العمل'],
'Отправить на доработку':['Ուղարկել վերամշակման','Qayta ishlashga yuborish','Қайта өңдеуге жіберу','إرسال لإعادة العمل'],
'Комментарии к заказу пока отсутствуют.':['Պատվերի վերաբերյալ մեկնաբանություններ դեռ չկան։','Buyurtma bo‘yicha izohlar hozircha yo‘q.','Тапсырысқа қатысты әзірге пікір жоқ.','لا توجد تعليقات على الطلب حتى الآن.'],
'Опишите, что нужно исправить. Запрос появится в истории заказа и кабинете исполнителя.':['Նկարագրեք, թե ինչն է պետք ուղղել։ Հարցումը կհայտնվի պատվերի պատմության և կատարողի էջում։','Nimani tuzatish kerakligini yozing. So‘rov buyurtma tarixi va ijrochi kabinetida ko‘rinadi.','Нені түзету керегін сипаттаңыз. Сұрау тапсырыс тарихында және орындаушы кабинетінде көрінеді.','صف ما يجب تصحيحه. سيظهر الطلب في سجل الطلب وحساب المنفذ.'],
'Отмена':['Չեղարկել','Bekor qilish','Болдырмау','إلغاء'],
'Отправить в лабораторию':['Ուղարկել լաբորատորիա','Laboratoriyaga yuborish','Зертханаға жіберу','إرسال إلى المختبر'],
'Вернуть CAD моделировщику':['Վերադարձնել CAD-ը մոդելավորողին','CAD’ni modelchiga qaytarish','CAD-ты модельдеушіге қайтару','إعادة CAD إلى المصمم'],
'Укажите конкретно, что нужно изменить.':['Հստակ նշեք, թե ինչն է պետք փոխել։','Nimani o‘zgartirish kerakligini aniq yozing.','Нені өзгерту керегін нақты көрсетіңіз.','حدد بدقة ما الذي يجب تغييره.'],
'Добавить скриншоты или файлы':['Ավելացնել սքրինշոթեր կամ ֆայլեր','Skrinshot yoki fayllarni qo‘shish','Скриншоттар немесе файлдар қосу','إضافة لقطات شاشة أو ملفات'],
'Вернуть на исправление':['Ուղարկել ուղղման','Tuzatishga qaytarish','Түзетуге қайтару','إعادة للتصحيح'],
'Файлы':['Ֆայլեր','Fayllar','Файлдар','الملفات'],
'Откройте нужный заказ, чтобы загрузить файлы прямо в его папку на Яндекс Диске.':['Բացեք անհրաժեշտ պատվերը՝ ֆայլերը անմիջապես դրա Yandex Disk պանակում վերբեռնելու համար։','Fayllarni to‘g‘ridan-to‘g‘ri Yandex Disk papkasiga yuklash uchun kerakli buyurtmani oching.','Файлдарды Yandex Disk қалтасына тікелей жүктеу үшін қажетті тапсырысты ашыңыз.','افتح الطلب المطلوب لرفع الملفات مباشرة إلى مجلده على Yandex Disk.'],
'Все файлы':['Բոլոր ֆայլերը','Barcha fayllar','Барлық файлдар','كل الملفات'],
'КТ/Рентген':['ԿՏ/Ռենտգեն','KT/Rentgen','КТ/Рентген','الأشعة المقطعية/السينية'],
'Фото':['Լուսանկարներ','Rasmlar','Фотосуреттер','الصور'],
'3D модели':['3D մոդելներ','3D modellar','3D модельдер','نماذج ثلاثية الأبعاد'],
'Документы':['Փաստաթղթեր','Hujjatlar','Құжаттар','المستندات'],
'Ваш диалог со службой поддержки':['Ձեր զրույցը աջակցության ծառայության հետ','Yordam xizmati bilan suhbatingiz','Қолдау қызметімен диалогыңыз','محادثتك مع الدعم'],
'Служба поддержки онлайн · отвечаем 10:00–21:00 МСК':['Աջակցման ծառայությունը առցանց է · պատասխանում ենք 10:00–21:00 Մոսկվայի ժամանակով','Yordam xizmati onlayn · javob vaqti 10:00–21:00 Moskva vaqti','Қолдау қызметі желіде · жауап беру уақыты 10:00–21:00 Мәскеу уақыты','الدعم متصل · نرد من 10:00 إلى 21:00 بتوقيت موسكو'],
'Напишите сообщение, и оператор увидит его в своей панели.':['Գրեք հաղորդագրություն, և օպերատորը կտեսնի այն իր վահանակում։','Xabar yozing, operator uni o‘z panelida ko‘radi.','Хабарлама жазыңыз, оператор оны өз панелінен көреді.','اكتب رسالة وسيظهر للمشغل في لوحته.'],
'Напишите сообщение...':['Գրեք հաղորդագրություն...','Xabar yozing...','Хабарлама жазыңыз...','اكتب رسالة...'],
'Отправить сообщение':['Ուղարկել հաղորդագրությունը','Xabar yuborish','Хабарлама жіберу','إرسال الرسالة'],
'КЛИНИКА':['ԿԼԻՆԻԿԱ','KLINIKA','КЛИНИКА','العيادة'],
'Логотип клиники':['Կլինիկայի լոգոն','Klinika logotipi','Клиника логотипі','شعار العيادة'],
'Изменить логотип':['Փոխել լոգոն','Logotipni o‘zgartirish','Логотипті өзгерту','تغيير الشعار'],
'Сохранить изменения':['Պահպանել փոփոխությունները','O‘zgarishlarni saqlash','Өзгерістерді сақтау','حفظ التغييرات'],
'Основная информация':['Հիմնական տեղեկություններ','Asosiy ma’lumot','Негізгі ақпарат','المعلومات الأساسية'],
'Контактные лица':['Կոնտակտային անձինք','Aloqa shaxslari','Байланыс тұлғалары','جهات الاتصال'],
'Настройки':['Կարգավորումներ','Sozlamalar','Баптаулар','الإعدادات'],
'Безопасность':['Անվտանգություն','Xavfsizlik','Қауіпсіздік','الأمان'],
'Название клиники':['Կլինիկայի անվանումը','Klinika nomi','Клиника атауы','اسم العيادة'],
'Страна':['Երկիր','Mamlakat','Ел','الدولة'],
'Россия':['Ռուսաստան','Rossiya','Ресей','روسيا'],
'Беларусь':['Բելառուս','Belarus','Беларусь','بيلاروس'],
'Армения':['Հայաստան','Armaniston','Армения','أرمينيا'],
'Казахстан':['Ղազախստան','Qozog‘iston','Қазақстан','كازاخستان'],
'Узбекистан':['Ուզբեկստան','O‘zbekiston','Өзбекстан','أوزبكستان'],
'ОАЭ':['ԱՄԷ','BAA','БАӘ','الإمارات'],
'ИНН':['ՀՎՀՀ','STIR','БСН','الرقم الضريبي'],
'Город':['Քաղաք','Shahar','Қала','المدينة'],
'Адрес':['Հասցե','Manzil','Мекенжай','العنوان'],
'Телефон':['Հեռախոս','Telefon','Телефон','الهاتف'],
'Email':['Էլ․ փոստ','Email','Email','البريد الإلكتروني'],
'Контактное лицо':['Կոնտակտային անձ','Aloqa shaxsi','Байланыс тұлғасы','جهة الاتصال'],
'Должность':['Պաշտոն','Lavozim','Лауазымы','المنصب'],
'Телефон контакта':['Կոնտակտային հեռախոս','Aloqa telefoni','Байланыс телефоны','هاتف جهة الاتصال'],
'Email контакта':['Կոնտակտային էլ․ փոստ','Aloqa emaili','Байланыс email-ы','بريد جهة الاتصال'],
'График работы':['Աշխատանքային ժամեր','Ish vaqti','Жұмыс кестесі','ساعات العمل'],
'Предпочтительный способ доставки':['Նախընտրելի առաքման եղանակը','Afzal yetkazib berish usuli','Қалаулы жеткізу тәсілі','طريقة التسليم المفضلة'],
'Условия оплаты':['Վճարման պայմաններ','To‘lov shartlari','Төлем шарттары','شروط الدفع'],
'Комментарий для лаборатории':['Մեկնաբանություն լաբորատորիային','Laboratoriya uchun izoh','Зертханаға түсініктеме','ملاحظة للمختبر'],
'Email для входа':['Մուտքի էլ․ փոստ','Kirish uchun email','Кіру email-ы','بريد تسجيل الدخول'],
'Ответственный за доступ':['Մուտքի համար պատասխանատու','Kirish uchun mas’ul','Қолжетімділікке жауапты','المسؤول عن الوصول'],
'Телефон для подтверждений':['Հաստատումների հեռախոսահամար','Tasdiqlash uchun telefon','Растау телефоны','هاتف التأكيدات'],
'Заметка по доступу':['Մուտքի նշում','Kirish bo‘yicha eslatma','Қолжетімділік туралы ескертпе','ملاحظة الوصول'],
'Введите город':['Մուտքագրեք քաղաքը','Shaharni kiriting','Қаланы енгізіңіз','أدخل المدينة'],
'Введите адрес':['Մուտքագրите հասցեն','Manzilni kiriting','Мекенжайды енгізіңіз','أدخل العنوان'],
'Информация о конструкциях, материалах и оформлении заказов.':['Տեղեկություններ կոնստրուկցիաների, նյութերի և պատվերների ձևակերպման մասին։','Konstruksiyalar, materiallar va buyurtma berish haqida ma’lumot.','Құрылымдар, материалдар және тапсырысты рәсімдеу туралы ақпарат.','معلومات عن التركيبات والمواد وتقديم الطلبات.'],
'Эстетичные цельнокерамические реставрации.':['Էսթետիկ ամբողջական կերամիկական վերականգնումներ։','Estetik to‘liq keramik restavratsiyalar.','Эстетикалық тұтас керамикалық қалпына келтірулер.','ترميمات خزفية كاملة ذات مظهر جمالي.'],
'Тонкие накладки для восстановления улыбки.':['Ժպիտը վերականգնելու բարակ ծածկույթներ։','Tabassumni tiklash uchun yupqa qoplamalar.','Күлкіні қалпына келтіруге арналған жұқа жапсырмалар.','قشور رقيقة لاستعادة الابتسامة.'],
'Конструкции для замещения отсутствующих зубов.':['Բացակայող ատամները փոխարինող կոնստրուկցիաներ։','Yo‘qolgan tishlar o‘rnini bosuvchi konstruksiyalar.','Жоқ тістердің орнын толтыратын құрылымдар.','تركيبات لتعويض الأسنان المفقودة.'],
'Цифровые слепки для точной работы.':['Թվային սկանավորումներ՝ ճշգրիտ աշխատանքի համար։','Aniq ish uchun raqamli qoliplar.','Дәл жұмысқа арналған цифрлық қалыптар.','مسح رقمي لعمل دقيق.'],
'Коронки E.max':['E.max պսակներ','E.max qoplamalar','E.max сауыттары','تيجان E.max'],
'Виниры':['Վինիրներ','Vinirlar','Винирлер','قشور تجميلية'],
'Мостовидные протезы':['Կամրջաձև պրոթեզներ','Ko‘priksimon protezlar','Көпір тәрізді протездер','جسور سنية'],
'3D сканирование':['3D սկանավորում','3D skanerlash','3D сканерлеу','المسح ثلاثي الأبعاد'],
'Изменение заказа':['Պատվերի փոփոխություն','Buyurtmani o‘zgartirish','Тапсырысты өзгерту','تعديل الطلب'],
'В пути к вам':['Ձեզ է ուղարկվել','Sizga yo‘lda','Сізге жеткізілуде','في الطريق إليك'],
'На согласовании':['Հաստատման փուլում','Tasdiqlashda','Келісуде','بانتظار الموافقة'],
'На доработке':['Վերամշակման փուլում','Qayta ishlashda','Қайта өңдеуде','قيد إعادة العمل'],
'Новый':['Նոր','Yangi','Жаңа','جديد'],
'Принято врачом':['Բժշկի կողմից ընդունված','Shifokor qabul qildi','Дәрігер қабылдады','قبله الطبيب'],
'Принято доктором':['Բժշկի կողմից ընդունված','Shifokor qabul qildi','Дәрігер қабылдады','قبله الطبيب'],
'Доставка в клинику':['Առաքում կլինիկա','Klinikaga yetkazish','Клиникаға жеткізу','التوصيل إلى العيادة'],
'Приняты':['Ընդունված','Qabul qilingan','Қабылданған','مقبول'],
'Новые':['Նոր','Yangi','Жаңа','جديد'],
'Все заказы →':['Բոլոր պատվերները →','Barcha buyurtmalar →','Барлық тапсырыс →','كل الطلبات ←'],
'Все ({…}) →':['Բոլորը ({…}) →','Barchasi ({…}) →','Барлығы ({…}) →','الكل ({…}) ←'],
'Клиника не найдена':['Կլինիկան չի գտնվել','Klinika topilmadi','Клиника табылмады','لم يتم العثور على العيادة'],
'Укажите название клиники':['Նշեք կլինիկայի անվանումը','Klinika nomini kiriting','Клиника атауын енгізіңіз','أدخل اسم العيادة'],
'Данные клиники сохранены':['Կլինիկայի տվյալները պահպանվել են','Klinika ma’lumotlari saqlandi','Клиника деректері сақталды','تم حفظ بيانات العيادة'],
'Справочник':['Տեղեկատու','Ma’lumotnoma','Анықтамалық','الدليل'],
'Загрузка кабинета...':['Անձնական էջի բեռնում...','Kabinet yuklanmoqda...','Кабинет жүктелуде...','جارٍ تحميل الحساب...'],
'Не удалось открыть изображение':['Չհաջողվեց բացել պատկերը','Rasmni ochib bo‘lmadi','Суретті ашу мүмкін болмады','تعذر فتح الصورة'],
'Файл должен быть не больше 200 МБ':['Ֆայլի չափը չպետք է գերազանցի 200 ՄԲ-ը','Fayl hajmi 200 MB dan oshmasligi kerak','Файл өлшемі 200 МБ-тан аспауы керек','يجب ألا يتجاوز حجم الملف 200 ميغابايت'],
'Выберите изображение, PDF, 3D-файл, архив, Word, Excel или текстовый документ':['Ընտրեք պատկեր, PDF, 3D ֆայլ, արխիվ, Word, Excel կամ տեքստային փաստաթուղթ','Rasm, PDF, 3D fayl, arxiv, Word, Excel yoki matnli hujjatni tanlang','Сурет, PDF, 3D файл, архив, Word, Excel немесе мәтіндік құжат таңдаңыз','اختر صورة أو PDF أو ملفًا ثلاثي الأبعاد أو أرشيفًا أو مستند Word أو Excel أو نصيًا'],
'Выберите зуб или челюсть':['Ընտրեք ատամը կամ ծնոտը','Tish yoki jag‘ni tanlang','Тісті немесе жақты таңдаңыз','اختر السن أو الفك'],
'Выберите вид работы':['Ընտրեք աշխատանքի տեսակը','Ish turini tanlang','Жұмыс түрін таңдаңыз','اختر نوع العمل'],
'Выберите вариант услуги':['Ընտրեք ծառայության տարբերակը','Xizmat variantini tanlang','Қызмет нұсқасын таңдаңыз','اختر خيار الخدمة'],
'Укажите желаемый срок готовности':['Նշեք պատրաստ լինելու ցանկալի ժամկետը','Tayyor bo‘lish muddatini kiriting','Дайын болу мерзімін көрсетіңіз','حدد الموعد المطلوب للإنجاز'],
'Срок сдачи должен приходиться на рабочий день':['Հանձնման օրը պետք է աշխատանքային օր լինի','Topshirish sanasi ish kuniga to‘g‘ri kelishi kerak','Тапсыру күні жұмыс күні болуы керек','يجب أن يكون موعد التسليم يوم عمل'],
'Введите сообщение, чтобы отправить его':['Հաղորդագրություն մուտքագրեք՝ ուղարկելու համար','Yuborish uchun xabar kiriting','Жіберу үшін хабарлама енгізіңіз','أدخل رسالة لإرسالها'],
'Не удалось отправить сообщение':['Չհաջողվեց ուղարկել հաղորդագրությունը','Xabarni yuborib bo‘lmadi','Хабарламаны жіберу мүмкін болмады','تعذر إرسال الرسالة'],
'Запрос отмены отправлен':['Չեղարկման հարցումն ուղարկվել է','Bekor qilish so‘rovi yuborildi','Бас тарту сұрауы жіберілді','تم إرسال طلب الإلغاء'],
'Запрос на доработку отправлен':['Վերամշակման հարցումն ուղարկվել է','Qayta ishlash so‘rovi yuborildi','Қайта өңдеу сұрауы жіберілді','تم إرسال طلب إعادة العمل'],
'Загрузка файлов заказа':['Պատվերի ֆայլերի վերբեռնում','Buyurtma fayllari yuklanmoqda','Тапсырыс файлдары жүктелуде','رفع ملفات الطلب'],
'Перетащите файлы сюда или выберите их. Загрузка начнётся сразу.':['Քաշեք ֆայլերն այստեղ կամ ընտրեք դրանք։ Վերբեռնումը կսկսվի անմիջապես։', 'Fayllarni shu yerga tashlang yoki tanlang. Yuklash darhol boshlanadi.', 'Файлдарды осында сүйреңіз немесе таңдаңыз. Жүктеу бірден басталады.', 'اسحب الملفات إلى هنا أو اخترها. سيبدأ الرفع فورًا.'],
'Общий прогресс':['Ընդհանուր առաջընթաց','Umumiy jarayon','Жалпы барысы','التقدم الإجمالي'],
'Отправить на согласование':['Ուղարկել հաստատման','Tasdiqlash uchun yuborish','Келісуге жіберу','إرسال للموافقة'],
'Новая клиника':['Նոր կլինիկա','Yangi klinika','Жаңа клиника','عيادة جديدة'],
'Клиника':['Կլինիկա','Klinika','Клиника','عيادة'],
'Открыть меню':['Բացել ընտրացանկը','Menyuni ochish','Мәзірді ашу','فتح القائمة'],
'Включить ночную тему':['Միացնել գիշերային թեման','Tungi mavzuni yoqish','Түнгі режимді қосу','تفعيل الوضع الليلي'],
'Включить дневную тему':['Միացնել ցերեկային թեման','Kunduzgi mavzuni yoqish','Күндізгі режимді қосу','تفعيل الوضع النهاري'],
'Ночная тема':['Գիշերային թեմա','Tungi mavzu','Түнгі режим','الوضع الليلي'],
'Дневная тема':['Ցերեկային թեմա','Kunduzgi mavzu','Күндізгі режим','الوضع النهاري'],
'Добавить файлы':['Ավելացնել ֆայլեր','Fayllarni qo‘shish','Файлдарды қосу','إضافة ملفات'],
'Логотип клиники':['Կլինիկայի լոգոն','Klinika logotipi','Клиника логотипі','شعار العيادة'],
'Открыть папку заказа':['Բացել պատվերի պանակը','Buyurtma papkasini ochish','Тапсырыс қалтасын ашу','فتح مجلد الطلب'],
'Перейти на главную':['Անցնել գլխավոր էջ','Bosh sahifaga o‘tish','Басты бетке өту','الانتقال إلى الرئيسية'],
'Свернуть боковое меню':['Փակել կողային ընտրացանկը','Yon menyuni yig‘ish','Бүйірлік мәзірді жинау','طي القائمة الجانبية'],
'Развернуть боковое меню':['Բացել կողային ընտրացանկը','Yon menyuni yoyish','Бүйірлік мәзірді ашу','توسيع القائمة الجانبية'],
'Имя клиники':['Կլինիկայի անունը','Klinika nomi','Клиника атауы','اسم العيادة'],
'Введите пожелания, особенности или инструкции':['Մուտքագրեք ցանկությունները, առանձնահատկությունները կամ հրահանգները','Istaklar, xususiyatlar yoki ko‘rsatmalarni kiriting','Тілектерді, ерекшеліктерді немесе нұсқауларды енгізіңіз','أدخل التفضيلات أو التفاصيل أو التعليمات'],
'Принято':['Ընդունված է','Qabul qilindi','Қабылданды','مقبول'],
'Готово':['Պատրաստ է','Tayyor','Дайын','جاهز'],
'В доставке':['Առաքման մեջ է','Yetkazilmoqda','Жеткізілуде','قيد التوصيل'],
'Выполнено':['Կատարված է','Bajarildi','Орындалды','مكتمل'],
'Работа принята':['Աշխատանքն ընդունված է','Ish qabul qilindi','Жұмыс қабылданды','تم قبول العمل'],
'Согласование врача':['Բժշկի հաստատում','Shifokor tasdig‘i','Дәрігердің келісімі','موافقة الطبيب'],
'Доставка':['Առաքում','Yetkazib berish','Жеткізу','التوصيل'],
'Доработка и эстетика':['Վերամշակում և էսթետիկա','Qayta ishlash va estetika','Қайта өңдеу және эстетика','إعادة العمل والجماليات'],
'Срок сдачи':['Հանձնման ժամկետ','Topshirish muddati','Тапсыру мерзімі','موعد التسليم'],
'Файлы не найдены':['Ֆայլեր չեն գտնվել','Fayllar topilmadi','Файлдар табылмады','لم يتم العثور على ملفات'],
'Работа':['Աշխատանք','Ish','Жұмыс','العمل'],
'Пока нет заказов':['Պատվերներ դեռ չկան','Hozircha buyurtmalar yo‘q','Әзірге тапсырыс жоқ','لا توجد طلبات بعد'],
'Выберите нужный заказ':['Ընտրեք անհրաժեշտ պատվերը','Kerakli buyurtmani tanlang','Қажетті тапсырысты таңдаңыз','اختر الطلب المطلوب'],
'Лаборатория':['Լաբորատորիա','Laboratoriya','Зертхана','المختبر'],
'Загрузить':['Վերբեռնել','Yuklash','Жүктеу','رفع'],
'Удалить':['Ջնջել','O‘chirish','Жою','حذف'],
'Отправить':['Ուղարկել','Yuborish','Жіберу','إرسال'],
'Сохранить':['Պահպանել','Saqlash','Сақтау','حفظ'],
'Выберите врача':['Ընտրեք բժշկին','Shifokorni tanlang','Дәрігерді таңдаңыз','اختر الطبيب'],
'Проверьте обязательные поля':['Ստուգեք պարտադիր դաշտերը','Majburiy maydonlarni tekshiring','Міндетті өрістерді тексеріңіз','تحقق من الحقول المطلوبة'],
'Зубы и работа':['Ատամներ և աշխատանք','Tishlar va ish','Тістер мен жұмыс','الأسنان والعمل'],
'Дополнительно':['Լրացուցիչ','Qo‘shimcha','Қосымша','إضافات'],
'Подтверждение':['Հաստատում','Tasdiqlash','Растау','التأكيد'],
'Все заказы':['Բոլոր պատվերները','Barcha buyurtmalar','Барлық тапсырыстар','كل الطلبات'],
'Работа принята':['Աշխատանքն ընդունված է','Ish qabul qilindi','Жұмыс қабылданды','تم قبول العمل'],
'На согласовании':['Հաստատման փուլում','Tasdiqlashda','Келісуде','بانتظار الموافقة'],
'Согласование врача':['Բժշկի հաստատում','Shifokor tasdig‘i','Дәрігердің келісімі','موافقة الطبيب'],
'Доставка в клинику':['Առաքում կլինիկա','Klinikaga yetkazish','Клиникаға жеткізу','التوصيل إلى العيادة'],
'Запросить отмену заказа':['Պահանջել պատվերի չեղարկում','Buyurtmani bekor qilishni so‘rash','Тапсырысты тоқтатуды сұрау','طلب إلغاء الطلب'],
'Отмена заказа':['Պատվերի չեղարկում','Buyurtmani bekor qilish','Тапсырыстан бас тарту','إلغاء الطلب'],
'Услуга добавлена':['Ծառայությունն ավելացվել է','Xizmat qo‘shildi','Қызмет қосылды','تمت إضافة الخدمة'],
'Предварительная стоимость':['Նախնական արժեք','Taxminiy narx','Алдын ала құны','التكلفة التقديرية'],
'Стоимость уточняется':['Արժեքը կհստակեցվի','Narxi aniqlanadi','Құны нақтыланады','سيتم تحديد التكلفة'],
'Выберите вариант исполнения':['Ընտրեք կատարման տարբերակը','Bajarish variantini tanlang','Орындау нұсқасын таңдаңыз','اختر خيار التنفيذ'],
'Желаемый срок готовности':['Ցանկալի պատրաստման ժամկետ','Istalgan tayyor bo‘lish muddati','Қалаған дайын болу мерзімі','موعد الإنجاز المطلوب'],
'Цвет/оттенок (например, Vita)':['Գույն/երանգ (օրինակ՝ Vita)','Rang/ton (masalan, Vita)','Түс/реңк (мысалы, Vita)','اللون/الدرجة (مثل Vita)'],
'Нажмите на нужные зубы':['Սեղմեք անհրաժեշտ ատամների վրա','Kerakli tishlarni bosing','Қажетті тістерді басыңыз','انقر على الأسنان المطلوبة'],
'Выберите первый и последний зуб моста':['Ընտրեք կամրջի առաջին և վերջին ատամները','Ko‘prikning birinchi va oxirgi tishini tanlang','Көпірдің бірінші және соңғы тісін таңдаңыз','اختر أول وآخر سن في الجسر'],
'Выберите последний зуб на этой челюсти':['Ընտրեք այս ծնոտի վերջին ատամը','Bu jag‘dagi oxirgi tishni tanlang','Осы жақтағы соңғы тісті таңдаңыз','اختر آخر سن في هذا الفك'],
'Выберите верхнюю или нижнюю челюсть':['Ընտրեք վերին կամ ստորին ծնոտը','Yuqori yoki pastki jag‘ni tanlang','Жоғарғы немесе төменгі жақты таңдаңыз','اختر الفك العلوي أو السفلي'],
'Верхняя челюсть выбрана автоматически':['Վերին ծնոտն ընտրվել է ավտոմատ կերպով','Yuqori jag‘ avtomatik tanlandi','Жоғарғы жақ автоматты түрде таңдалды','تم اختيار الفك العلوي تلقائيًا'],
'Нижняя челюсть':['Ստորին ծնոտ','Pastki jag‘','Төменгі жақ','الفك السفلي'],
'Выбраны верхняя и нижняя челюсти':['Ընտրված են վերին և ստորին ծնոտները','Yuqori va pastki jag‘lar tanlandi','Жоғарғы және төменгі жақтар таңдалды','تم اختيار الفكين العلوي والسفلي'],
'Очистить выбор':['Մաքրել ընտրությունը','Tanlovni tozalash','Таңдауды тазалау','مسح الاختيار'],
'Файлы заказа добавлены':['Պատվերի ֆայլերն ավելացվել են','Buyurtma fayllari qo‘shildi','Тапсырыс файлдары қосылды','تمت إضافة ملفات الطلب'],
'Открыть заказ':['Բացել պատվերը','Buyurtmani ochish','Тапсырысты ашу','فتح الطلب'],
'Передан в доставку':['Հանձնվել է առաքման','Yetkazib berishga topshirildi','Жеткізуге берілді','سُلّم للتوصيل'],
'Переданы в доставку':['Հանձնվել են առաքման','Yetkazib berishga topshirildi','Жеткізуге берілді','سُلّمت للتوصيل'],
'Если работа уже у вас, подтвердите получение.':['Եթե աշխատանքն արդեն ձեզ մոտ է, հաստատեք ստացումը։','Ishni olgan bo‘lsangiz, qabul qilganingizni tasdiqlang.','Жұмысты алсаңыз, алғаныңызды растаңыз.','إذا استلمت العمل، يرجى تأكيد الاستلام.'],
'Заказы переданы в доставку два дня назад или раньше.':['Առաքման հանձնելուց անցել է առնվազն երկու օր։','Yetkazib berishga topshirilganiga kamida ikki kun bo‘ldi.','Жеткізуге берілгеніне кемінде екі күн өтті.','مرّ يومان أو أكثر منذ إرسال العمل للتوصيل.'],
'Ожидает приёмки':['Սպասում է ընդունմանը','Qabul qilinishini kutmoqda','Қабылдауды күтуде','بانتظار تأكيد الاستلام'],
'Ждут приёмки':['Սպասում են ընդունմանը','Qabul qilinishi kutilmoqda','Қабылдауды күтуде','بانتظار تأكيد الاستلام'],
'Посмотреть заказы':['Դիտել պատվերները','Buyurtmalarni ko‘rish','Тапсырыстарды көру','عرض الطلبات'],
'Подтвердите получение работы':['Հաստատեք աշխատանքի ստացումը','Ish qabul qilinganini tasdiqlang','Жұмысты алғаныңызды растаңыз','أكد استلام العمل'],
'Пожалуйста, опишите, что нужно исправить':['Նկարագրեք, խնդրում ենք, թե ինչն է պետք ուղղել','Nimani tuzatish kerakligini yozing','Нені түзету керегін сипаттаңыз','يرجى وصف ما يجب تصحيحه'],
'Номер заказа':['Պատվերի համար','Buyurtma raqami','Тапсырыс нөмірі','رقم الطلب'],
'Общая информация':['Ընդհանուր տեղեկություններ','Umumiy ma’lumot','Жалпы ақпарат','معلومات عامة'],
'Основная информация':['Հիմնական տեղեկություններ','Asosiy ma’lumot','Негізгі ақпарат','المعلومات الأساسية'],
'Контакты':['Կոնտակտներ','Aloqalar','Байланыс','جهات الاتصال'],
'Комментарии':['Մեկնաբանություններ','Izohlar','Пікірлер','التعليقات'],
'Обзор':['Տեսություն','Ko‘rib chiqish','Шолу','نظرة عامة'],
'Текущая стадия производства':['Արտադրության ընթացիկ փուլը','Joriy ishlab chiqarish bosqichi','Өндірістің ағымдағы кезеңі','مرحلة الإنتاج الحالية'],
'Данные заказа':['Պատվերի տվյալներ','Buyurtma ma’lumotlari','Тапсырыс деректері','بيانات الطلب'],
'Отправлено на согласование':['Ուղարկվել է հաստատման','Tasdiqlash uchun yuborildi','Келісуге жіберілді','أُرسل للموافقة'],
'Ожидает вашего решения':['Սպասում է ձեր որոշմանը','Qaroringizni kutmoqda','Сіздің шешіміңізді күтуде','بانتظار قرارك'],
'CAD подтверждён':['CAD-ը հաստատված է','CAD tasdiqlandi','CAD расталды','تمت الموافقة على CAD'],
'CAD возвращён моделировщику':['CAD-ը վերադարձվել է մոդելավորողին','CAD modelchiga qaytarildi','CAD модельдеушіге қайтарылды','أُعيد CAD إلى المصمم'],
'Нужно внести изменения':['Պետք է փոփոխություններ կատարել','O‘zgartirishlar kiritish kerak','Өзгерістер енгізу керек','يجب إجراء تعديلات'],
'Исполнитель пока не назначен':['Կատարողը դեռ նշանակված չէ','Ijrochi hali tayinlanmagan','Орындаушы әлі тағайындалмаған','لم يتم تعيين المنفذ بعد'],
'Открыть файл':['Բացել ֆայլը','Faylni ochish','Файлды ашу','فتح الملف'],
'Добавить комментарий':['Ավելացնել մեկնաբանություն','Izoh qo‘shish','Пікір қосу','إضافة تعليق'],
'ИСТОРИЯ ЗАКАЗА':['ՊԱՏՎԵՐԻ ՊԱՏՄՈՒԹՅՈՒՆ','BUYURTMA TARIXI','ТАПСЫРЫС ТАРИХЫ','سجل الطلب'],
'Все этапы':['Բոլոր փուլերը','Barcha bosqichlar','Барлық кезеңдер','كل المراحل'],
'Предыдущий месяц':['Նախորդ ամիս','O‘tgan oy','Алдыңғы ай','الشهر السابق'],
'Следующий месяц':['Հաջորդ ամիս','Keyingi oy','Келесі ай','الشهر التالي'],
'Все файлы заказа':['Պատվերի բոլոր ֆայլերը','Buyurtmaning barcha fayllari','Тапсырыстың барлық файлдары','كل ملفات الطلب'],
'Получить консультацию':['Ստանալ խորհրդատվություն','Maslahat olish','Кеңес алу','طلب استشارة'],
'Скачать файл':['Ներբեռնել ֆայլը','Faylni yuklab olish','Файлды жүктеп алу','تنزيل الملف'],
'Открыть изображение':['Բացել պատկերը','Rasmni ochish','Суретті ашу','فتح الصورة'],
'Уведомления':['Ծանուցումներ','Bildirishnomalar','Хабарландырулар','الإشعارات'],
'Пока нет новых событий':['Նոր իրադարձություններ դեռ չկան','Hozircha yangi hodisalar yo‘q','Әзірге жаңа оқиғалар жоқ','لا توجد أحداث جديدة'],
'Новое':['Նոր','Yangi','Жаңа','جديد'],
'Закрыть':['Փակել','Yopish','Жабу','إغلاق'],
'Уведомления, непрочитанных: {…}':['Ծանուցումներ, չկարդացված՝ {…}','Bildirishnomalar, o‘qilmagan: {…}','Хабарландырулар, оқылмаған: {…}','الإشعارات، غير المقروءة: {…}'],
'Клиент':['Հաճախորդ','Mijoz','Клиент','العميل'],
'Ответ AI':['AI-ի պատասխան','AI javobi','AI жауабы','رد الذكاء الاصطناعي'],
'Уведомление':['Ծանուցում','Bildirishnoma','Хабарландыру','إشعار'],
'Главная страница':['Գլխավոր էջ','Bosh sahifa','Басты бет','الصفحة الرئيسية'],
'Войти':['Մուտք գործել','Kirish','Кіру','دخول'],
'Дополнительно':['Լրացուցիչ','Qo‘shimcha','Қосымша','إضافات'],
'В работе':['Ընթացքում','Jarayonda','Жұмыста','قيد التنفيذ'],
'Принято доктором':['Բժշկի կողմից ընդունված','Shifokor qabul qildi','Дәрігер қабылдады','قبله الطبيب'],
'Проверка качества':['Որակի ստուգում','Sifat nazorati','Сапаны тексеру','فحص الجودة'],
'Материал':['Նյութ','Material','Материал','المادة'],
'Срок изготовления':['Պատրաստման ժամկետ','Ishlab chiqarish muddati','Өндіру мерзімі','مدة التصنيع'],
'Оформить заказ':['Տեղադրել պատվերը','Buyurtma berish','Тапсырысты рәсімдеу','تقديم الطلب'],
'Состав заказа':['Պատվերի կազմը','Buyurtma tarkibi','Тапсырыс құрамы','محتوى الطلب'],
'Отправлено на доработку':['Ուղարկվել է վերամշակման','Qayta ishlashga yuborildi','Қайта өңдеуге жіберілді','أُرسل لإعادة العمل'],
'Изготовление':['Արտադրություն','Ishlab chiqarish','Өндіру','التصنيع'],
'Моделирование':['Մոդելավորում','Modellashtirish','Модельдеу','النمذجة'],
'Эстетика':['Էսթետիկա','Estetika','Эстетика','الجماليات'],
'Контроль качества':['Որակի վերահսկում','Sifat nazorati','Сапаны бақылау','مراقبة الجودة'],
'Доставка в клинику':['Առաքում կլինիկա','Klinikaga yetkazish','Клиникаға жеткізу','التوصيل إلى العيادة'],
'Работа принята':['Աշխատանքն ընդունված է','Ish qabul qilindi','Жұмыс қабылданды','تم قبول العمل'],
'На доработке':['Վերամշակման փուլում','Qayta ishlashda','Қайта өңдеуде','قيد إعادة العمل'],
'Сумма заказа':['Պատվերի գումարը','Buyurtma summasi','Тапсырыс сомасы','مبلغ الطلب'],
'Заказ успешно создан':['Պատվերը հաջողությամբ ստեղծվել է','Buyurtma muvaffaqiyatli yaratildi','Тапсырыс сәтті жасалды','تم إنشاء الطلب بنجاح'],
'Заказы успешно созданы':['Պատվերները հաջողությամբ ստեղծվել են','Buyurtmalar muvaffaqiyatli yaratildi','Тапсырыстар сәтті жасалды','تم إنشاء الطلبات بنجاح'],
'Пожалуйста, заполните все обязательные поля':['Լրացրեք բոլոր պարտադիր դաշտերը','Barcha majburiy maydonlarni to‘ldiring','Барлық міндетті өрістерді толтырыңыз','يرجى ملء جميع الحقول المطلوبة'],
'Выберите страну':['Ընտրեք երկիրը','Mamlakatni tanlang','Елді таңдаңыз','اختر الدولة'],
'На главную':['Գլխավոր էջ','Bosh sahifa','Басты бет','الرئيسية'],
'Язык интерфейса':['Ինտերֆեյսի լեզուն','Interfeys tili','Интерфейс тілі','لغة الواجهة'],
'Выберите язык':['Ընտրեք լեզուն','Tilni tanlang','Тілді таңдаңыз','اختر اللغة'],
'Все →':['Բոլորը →','Barchasi →','Барлығы →','الكل ←'],
'+ Добавить ещё один заказ в корзину':['+ Ավելացնել ևս մեկ պատվեր զամբյուղում','+ Savatga yana bir buyurtma qo‘shish','+ Себетке тағы бір тапсырыс қосу','+ إضافة طلب آخر إلى السلة'],
'Дата рождения':['Ծննդյան ամսաթիվ','Tug‘ilgan sana','Туған күні','تاريخ الميلاد'],
'Новое ФИО':['Նոր անուն-ազգանուն','Yangi F.I.Sh.','Жаңа аты-жөні','الاسم الكامل الجديد'],
'Новая дата рождения':['Նոր ծննդյան ամսաթիվ','Yangi tug‘ilgan sana','Жаңа туған күні','تاريخ الميلاد الجديد'],
'Номера зубов':['Ատամների համարներ','Tish raqamlari','Тіс нөмірлері','أرقام الأسنان'],
'Новый режим':['Նոր ռեժիմ','Yangi rejim','Жаңа режим','الوضع الجديد'],
'Новая услуга':['Նոր ծառայություն','Yangi xizmat','Жаңа қызмет','خدمة جديدة'],
'Новый срок':['Նոր ժամկետ','Yangi muddat','Жаңа мерзім','الموعد الجديد'],
'Новый цвет':['Նոր գույն','Yangi rang','Жаңа түс','اللون الجديد'],
'Новый комментарий':['Նոր մեկնաբանություն','Yangi izoh','Жаңа түсініктеме','تعليق جديد'],
'Выберите один пункт. Изменение применится после подтверждения главным техником.':['Ընտրեք մեկ կետ։ Փոփոխությունը կկիրառվի գլխավոր տեխնիկի հաստատումից հետո։','Bitta bandni tanlang. O‘zgarish bosh texnik tasdiqlaganidan keyin qo‘llanadi.','Бір тармақты таңдаңыз. Өзгеріс бас техник растағаннан кейін қолданылады.','اختر عنصرًا واحدًا. سيُطبّق التغيير بعد موافقة كبير الفنيين.'],
'ФИО пациента':['Հիվանդի անուն-ազգանունը','Bemorning F.I.Sh.','Пациенттің аты-жөні','الاسم الكامل للمريض'],
'Режим / челюсть':['Ռեժիմ / ծնոտ','Rejim / jag‘','Режим / жақ','الوضع / الفك'],
'Услуга':['Ծառայություն','Xizmat','Қызмет','الخدمة'],
'ЯНДЕКС ДИСК':['YANDEX DISK','YANDEX DISK','YANDEX DISK','YANDEX DISK'],
'Отправить заказ на доработку':['Ուղարկել պատվերը վերամշակման','Buyurtmani qayta ishlashga yuborish','Тапсырысты қайта өңдеуге жіберу','إرسال الطلب لإعادة العمل'],
'До 10 файлов, каждый до 200 МБ':['Մինչև 10 ֆայլ, յուրաքանչյուրը մինչև 200 ՄԲ','10 tagacha fayl, har biri 200 MB gacha','10 файлға дейін, әрқайсысы 200 МБ дейін','حتى 10 ملفات، كل ملف حتى 200 ميغابايت'],
'Интерактивный предпросмотр из HTML-файла':['HTML ֆայլի ինտերակտիվ նախադիտում','HTML faylidan interaktiv ko‘rib chiqish','HTML файлынан интерактивті алдын ала қарау','معاينة تفاعلية من ملف HTML'],
'Пн':['Երկ','Du','Дс','الإثنين'],
'Вт':['Երք','Se','Сс','الثلاثاء'],
'Ср':['Չոր','Chor','Ср','الأربعاء'],
'Чт':['Հնգ','Pay','Бс','الخميس'],
'Пт':['Ուրբ','Jum','Жм','الجمعة'],
'Сб':['Շբթ','Shan','Сб','السبت'],
'Вс':['Կիր','Yak','Жс','الأحد'],
'Планирование и диагностика':['Պլանավորում և ախտորոշում','Rejalashtirish va diagnostika','Жоспарлау және диагностика','التخطيط والتشخيص'],
'Вкладки':['Ներդիրներ','Inleylar','Қоймалар','الحشوات'],
'Реставрации':['Վերականգնումներ','Restavratsiyalar','Қалпына келтірулер','الترميمات'],
'Протетика':['Պրոթեզավորում','Protezlash','Протездеу','التعويضات السنية'],
'Балочные конструкции':['Балային կոնստրուկցիաներ','Balkali konstruksiyalar','Балкалы құрылымдар','تركيبات القضبان'],
'Каппы':['Կապպաներ','Kappalar','Каппалар','الواقيات السنية'],
'Сплинты':['Սպլինտներ','Splintlar','Сплинттер','الجبائر'],
'Ложки прикуса':['Կծվածքի գդալներ','Tish qoliplari','Тістем қасықтары','قوالب العضة'],
'Хирургические шаблоны':['Վիրաբուժական ձևանմուշներ','Jarrohlik shablonlari','Хирургиялық үлгілер','قوالب جراحية'],
'Дополнительные работы':['Լրացուցիչ աշխատանքներ','Qo‘shimcha ishlar','Қосымша жұмыстар','أعمال إضافية'],
'Wax up цифровой':['Թվային Wax up','Raqamli Wax up','Цифрлық Wax up','Wax up رقمي'],
'Wax up аналоговый':['Անալոգային Wax up','Analog Wax up','Аналогтық Wax up','Wax up تقليدي'],
'Wax up по Славичеку':['Wax up՝ ըստ Սլավիչեկի','Slavichek usuli bo‘yicha Wax up','Славичек әдісімен Wax up','Wax up وفق سلافيتشيك'],
'Вкладка культевая':['Կուլտային ներդիր','Shtiftli inley','Түбірлік салма','حشوة دعامة'],
'Вкладка культевая ZrO2/Дисиликат лития':['ZrO2/լիթիումի դիսիլիկատ կուլտային ներդիր','ZrO2/litiy disilikat shtiftli inley','ZrO2/литий дисиликат түбірлік салма','حشوة دعامة من ZrO2/ثنائي سيليكات الليثيوم'],
'PMMA коронка CAD/CAM':['PMMA CAD/CAM պսակ','PMMA CAD/CAM qoplama','PMMA CAD/CAM сауыты','تاج PMMA بتقنية CAD/CAM'],
'Композитная коронка CAD/CAM':['Կոմպոզիտային CAD/CAM պսակ','Kompozit CAD/CAM qoplama','Композит CAD/CAM сауыты','تاج مركب بتقنية CAD/CAM'],
'Коронка дисиликат лития':['Լիթիումի դիսիլիկատե պսակ','Litiy disilikat qoplama','Литий дисиликат сауыты','تاج من ثنائي سيليكات الليثيوم'],
'Дисиликат лития по Славичеку':['Լիթիումի դիսիլիկատ՝ ըստ Սլավիչեկի','Slavichek usuli bo‘yicha litiy disilikat','Славичек әдісімен литий дисиликат','ثنائي سيليكات الليثيوم وفق سلافيتشيك'],
'Коронка, винир на рефракторе':['Պսակ, վինիր հրակայուն մոդելի վրա','Refraktor ustida qoplama yoki vinir','Отқа төзімді модельдегі сауыт немесе винир','تاج أو قشرة على نموذج حراري'],
'Одиночная реставрация OPTISHADE/MATISSE':['Մեկ ատամի վերականգնում OPTISHADE/MATISSE','Yakka restavratsiya OPTISHADE/MATISSE','Жеке тіс реставрациясы OPTISHADE/MATISSE','ترميم سن واحد OPTISHADE/MATISSE'],
'Индивидуальный Ti абатмент (Ti-включая вине)':['Անհատական Ti աբաթմենտ (Ti ներառյալ)','Individual Ti abutment (Ti bilan)','Жеке Ti абатменті (Ti қоса)','دعامة Ti مخصصة (تشمل Ti)'],
'Индивидуальный ZrO2 абатмент (Без Ti-Base)':['Անհատական ZrO2 աբաթմենտ (առանց Ti-Base)','Individual ZrO2 abutment (Ti-Base siz)','Жеке ZrO2 абатменті (Ti-Base жоқ)','دعامة ZrO2 مخصصة (من دون Ti-Base)'],
'Титановое основание Geo Medi':['Geo Medi տիտանե հիմք','Geo Medi titan asosi','Geo Medi титан негізі','قاعدة تيتانيوم Geo Medi'],
'Титановое основание Аналог':['Անալոգային տիտանե հիմք','Analog titan asosi','Аналогтық титан негізі','قاعدة تيتانيوم تقليدية'],
'Цельнофрезерованная балка CoCr за единицу':['Ամբողջությամբ ֆրեզավորված CoCr բալկա՝ մեկ միավորի համար','Yaxlit frezalangan CoCr balkasi — dona uchun','Тұтас фрезерленген CoCr балкасы — бір данаға','عارضة CoCr مفرزة بالكامل للوحدة'],
'Цельнофрезерованная балка Ti за единицу':['Ամբողջությամբ ֆրեզավորված Ti բալկա՝ մեկ միավորի համար','Yaxlit frezalangan Ti balkasi — dona uchun','Тұтас фрезерленген Ti балкасы — бір данаға','عارضة Ti مفرزة بالكامل للوحدة'],
'Бруксчекер':['Բրուքսչեքեր','Brukscheker','Бруксчекер','واقي صرير الأسنان'],
'Каппа для отбеливания':['Սպիտակեցման կապպա','Oqartirish kappasi','Ағартуға арналған каппа','واقي تبييض الأسنان'],
'Каппа ретенционная':['Ռետենցիոն կապպա','Retension kappasi','Ретенциялық каппа','واقي تثبيت'],
'Каппа разобщающая':['Ապաբաժանող կապպա','Ajratuvchi kappa','Ажыратқыш каппа','واقي فصل'],
'Релаксационная шина':['Ռելաքսացիոն շինա','Relaksatsion shina','Релаксациялық шина','جبيرة استرخاء'],
'Депрограмматор Койса':['Կոյսի դեփրոգրամատոր','Koys depressogrammasi','Койс депрограмматоры','جهاز كويز لإزالة البرمجة'],
'Каппа-сплинт для завышения прикуса (ORTHOTIC)':['Կապպա-սպլինտ՝ կծվածքի բարձրացման համար (ORTHOTIC)','Tishlashni ko‘tarish uchun kappa-splint (ORTHOTIC)','Тістемді көтеруге арналған каппа-сплинт (ORTHOTIC)','واقي جبيرة لرفع العضة (ORTHOTIC)'],
'Сплинт с функциональными буграми':['Սպլինտ՝ ֆունկցիոնալ թմբիկներով','Funksional do‘mboqli splint','Функционалдық төмпешіктері бар сплинт','جبيرة ذات حدبات وظيفية'],
'Индивидуальная ложка':['Անհատական գդալ','Individual qolip qoshig‘i','Жеке қасық','قالب مخصص'],
'Прикусной шаблон':['Կծվածքի ձևանմուշ','Tishlash shabloni','Тістем үлгісі','قالب العضة'],
'Прикусной шаблон на жёстком базисе':['Կծվածքի ձևանմուշ՝ կոշտ հիմքով','Qattiq asosli tishlash shabloni','Қатты негіздегі тістем үлгісі','قالب عضة بقاعدة صلبة'],
'Прикусной шаблон на жёстком базисе с фиксацией к имплантатам на магнитах':['Կծվածքի ձևանմուշ՝ կոշտ հիմքով և մագնիսական ամրացմամբ իմպլանտներին','Qattiq asosli, implantlarga magnit bilan mahkamlanadigan tishlash shabloni','Импланттарға магнитпен бекітілетін қатты негізді тістем үлгісі','قالب عضة بقاعدة صلبة مع تثبيت مغناطيسي على الزرعات'],
'Хирургический навигационный шаблон на 1 имплантант':['Վիրաբուժական ուղեցույց՝ 1 իմպլանտի համար','1 ta implant uchun jarrohlik yo‘riqnomasi','1 имплантқа арналған хирургиялық үлгі','قالب توجيه جراحي لزرعة واحدة'],
'Дополнительное гнездо под имплантант в хирургическом шаблоне':['Լրացուցիչ տեղ իմպլանտի համար վիրաբուժական ձևանմուշում','Jarrohlik shablonida implant uchun qo‘shimcha uyacha','Хирургиялық үлгіде имплантқа арналған қосымша ұяшық','موضع إضافي للزرعة في القالب الجراحي'],
'Маркировочный шаблон':['Նշագրման ձևանմուշ','Belgilash shabloni','Таңбалау үлгісі','قالب تحديد'],
'Шаблон под КТ рентгеноконтрастный':['Ռենտգենակոնտրաստ ձևանմուշ՝ ԿՏ-ի համար','KT uchun rentgen-kontrast shablon','КТ-ға арналған рентгенконтраст үлгі','قالب ظليل للأشعة للتصوير المقطعي'],
'Ожидает подтверждения':['Սպասում է հաստատման','Tasdiqni kutmoqda','Растауды күтуде','بانتظار التأكيد'],
'Ожидает распределения':['Սպասում է բաշխման','Taqsimlanishni kutmoqda','Бөлуді күтуде','بانتظار التوزيع'],
'Приём / Доставка':['Ընդունում / առաքում','Qabul / Yetkazib berish','Қабылдау / жеткізу','الاستلام / التوصيل'],
'CAD на согласовании у врача':['CAD-ը բժշկի հաստատման փուլում է','CAD shifokor tasdig‘ida','CAD дәрігердің келісуінде','CAD بانتظار موافقة الطبيب'],
'Препрод':['Նախապատրաստում','Dastlabki tayyorgarlik','Алдын ала өңдеу','التحضير الأولي'],
'Аналоговая подготовка':['Անալոգային նախապատրաստում','Analog tayyorgarlik','Аналогтық дайындау','التحضير التقليدي'],
'Изготовление':['Արտադրություն','Ishlab chiqarish','Өндіру','التصنيع'],
'Доработка и эстетика':['Վերամշակում և էսթետիկա','Qayta ishlash va estetika','Қайта өңдеу және эстетика','إعادة العمل والجماليات'],
'Контроль качества':['Որակի վերահսկում','Sifat nazorati','Сапаны бақылау','مراقبة الجودة'],
'Завершен':['Ավարտված է','Yakunlandi','Аяқталды','مكتمل'],
'Коротко укажите причину':['Հակիրճ նշեք պատճառը','Sababni qisqacha yozing','Себебін қысқаша көрсетіңіз','اذكر السبب باختصار'],
'Загружен на Яндекс Диск':['Վերբեռնվել է Yandex Disk','Yandex Disk’ka yuklandi','Yandex Disk-ке жүктелді','تم الرفع إلى Yandex Disk'],
'Не удалось загрузить':['Չհաջողվեց վերբեռնել','Yuklab bo‘lmadi','Жүктеу мүмкін болмады','تعذر الرفع'],
'Ожидает загрузки':['Սպասում է վերբեռնման','Yuklash kutilmoqda','Жүктеуді күтуде','بانتظار الرفع'],
'Загрузка':['Վերբեռնում','Yuklanmoqda','Жүктелуде','جارٍ الرفع'],
'Добавить другие файлы':['Ավելացնել այլ ֆայլեր','Boshqa fayllarni qo‘shish','Басқа файлдарды қосу','إضافة ملفات أخرى'],
'Введите новый комментарий':['Մուտքագրեք նոր մեկնաբանություն','Yangi izohni kiriting','Жаңа түсініктеме енгізіңіз','أدخل تعليقًا جديدًا'],
'Причина':['Պատճառ','Sabab','Себеп','السبب'],
'Комментарий:':['Մեկնաբանություն՝','Izoh:','Түсініктеме:','تعليق:'],
'Все события':['Բոլոր իրադարձությունները','Barcha hodisalar','Барлық оқиғалар','كل الأحداث']
};
function clinicTranslate(value){
  const locale=(()=>{try{return localStorage.getItem('create-dental-locale')||'ru'}catch{return 'ru'}})();
  if(locale==='ru')return value;
  const index=clinicLocaleOptions.indexOf(locale)-1;
  if(clinicTranslations[value])return clinicTranslations[value][index]||value;
  for(const [source,translations] of Object.entries(clinicTranslations)){
    if(!source.includes('{…}'))continue;
    const [before,after]=source.split('{…}');
    if(value.startsWith(before)&&value.endsWith(after)&&value.length>=before.length+after.length){
      const dynamic=value.slice(before.length,value.length-after.length);
      return (translations[index]||source).replace('{…}',dynamic);
    }
  }
  return value;
}
let clinicTranslationObserver=null;
function clinicTranslateDom(root=document.querySelector('#app')){
  if(!root)return;
  const locale=(()=>{try{return localStorage.getItem('create-dental-locale')||'ru'}catch{return 'ru'}})();
  if(locale==='am')root.lang='hy';else root.lang=locale;
  root.dir=locale==='ar'?'rtl':'ltr';
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  for(const node of nodes){
    const parent=node.parentElement;if(!parent||parent.closest('.bubble,.file-card strong,.recent-message small,[data-user-content]'))continue;
    const raw=node.nodeValue,trimmed=raw.trim();if(!trimmed)continue;
    const translated=clinicTranslate(trimmed);
    if(translated!==trimmed)node.nodeValue=raw.replace(trimmed,translated);
    else {
      const prefix=trimmed.match(/^(Услуга|Файл|Создан|Сдачи на|Загрузка)\s+(.+)$/);
      if(prefix){const label=clinicTranslate(prefix[1]);if(label!==prefix[1])node.nodeValue=raw.replace(trimmed,`${label} ${prefix[2]}`)}
      const welcome=trimmed.match(/^Добро пожаловать,\s*(.+)!$/);if(welcome&&locale!=='ru'){const labels={am:'Բարի գալուստ,',uz:'Xush kelibsiz,',kk:'Қош келдіңіз,',ar:'مرحبًا،'};node.nodeValue=raw.replace(trimmed,`${labels[locale]||'Welcome,'} ${welcome[1]}!`)}
    }
  }
  root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(element=>{
    for(const attribute of ['placeholder','title','aria-label']){
      const value=element.getAttribute(attribute);if(!value)continue;const translated=clinicTranslate(value);if(translated!==value)element.setAttribute(attribute,translated);
    }
  });
  root.querySelectorAll('select option').forEach(option=>{
    const raw=option.textContent.trim();const translated=clinicTranslate(raw);if(translated!==raw){if(!option.hasAttribute('value'))option.value=raw;option.textContent=translated}
  });
  root.querySelectorAll('[alt]').forEach(element=>{const value=element.getAttribute('alt');if(value){const translated=clinicTranslate(value);if(translated!==value)element.setAttribute('alt',translated)}});
  if(!clinicTranslationObserver){clinicTranslationObserver=new MutationObserver(()=>{if(portalUser?.role==='clinic')clinicTranslateDom(root)});clinicTranslationObserver.observe(root,{subtree:true,childList:true,characterData:true,attributes:false})}
}

function portalFooter(){return `<footer class="portal-footer"><span class="portal-footer-copy">© 2019–2026 Create Dental</span><span class="portal-footer-tagline">Для клиник, которым важен результат</span><a class="portal-footer-email" href="mailto:orders@createdental.io">orders@createdental.io</a><nav class="portal-footer-legal" aria-label="Правовые документы"><a href="/assets/legal/privacy.html?v=read-2">Политика конфиденциальности</a><a href="/assets/legal/consent-data.html?v=consent-2">Согласие на обработку персональных данных</a></nav></footer>`}
function chiefVisitBar(){
  if(!portalUser?.chiefVisit)return '';
  const worker=portalUser.role==='worker';
  return `<div class="chief-visit-bar"><span>Главный техник · <strong>${escapeHtml(worker?portalUser.displayName:clinicRecord()?.name||'Клиника')}</strong></span><button type="button" class="btn outline" data-return-to-chief>${icon('back',16)} Вернуться к ${worker?'сотрудникам':'заказчикам'}</button></div>`;
}
function shell(content){$('#app').innerHTML=`${sidebar()}<button type="button" class="mobile-drawer-backdrop" data-action="menu-close" aria-label="Закрыть меню"></button><div class="shell ${sidebarCollapsed()?'sidebar-shell-collapsed':''}">${header(state.page==='home'&&window.createDentalOrderAssistant===true)}<main class="content">${chiefVisitBar()}${content}</main>${portalFooter()}</div>${mobileBottomNav()}<div class="toast ${state.toast?'visible':''}">${escapeHtml(state.toast)}</div>`;if(portalUser?.role==='clinic')clinicTranslateDom($('#app'));}
function title(text,sub='',right=''){return `<div class="page-title"><div><h1>${text}</h1>${sub?`<p>${sub}</p>`:''}</div>${right}</div>`}
function tabs(items,selected,action='filter',className=''){return `<div class="tabs ${className}">${items.map(([label,count,key=label])=>`<button class="tab ${selected===key?'active':''}" data-action="${action}" data-value="${key}">${label}${count!==undefined?` <span class="count">${count}</span>`:''}</button>`).join('')}</div>`}
const clinicServiceNames=new Set(workCatalog.flatMap(section=>(section.options||[]).map(option=>typeof option==='string'?option:option?.name).filter(Boolean)));
function clinicHasMultipleServices(order){
  const variants=Array.isArray(order?.variants)?order.variants:[];
  if(variants.length>1)return true;
  const work=String(order?.work||'').trim();
  const material=String(order?.material||'').trim();
  if(/^Несколько услуг(?:\s*\(\d+\))?$/i.test(work)||/^Несколько услуг(?:\s*\(\d+\))?$/i.test(material))return true;
  if(material.includes(' · '))return true;
  if(clinicServiceNames.has(work)||clinicServiceNames.has(material))return false;
  const text=[work,material].filter(Boolean).join(', ');
  const catalogMatches=[...clinicServiceNames].filter(name=>text.includes(name));
  if(catalogMatches.length>=2)return true;
  // Legacy records often kept the concrete services in one comma-separated
  // field. Keep a single catalog option such as “Коронка, винир на
  // рефракторе” intact, but treat a comma in any other service field as a
  // multi-service order. A comma in material is unambiguous because material
  // itself is never a category label.
  if(material.includes(','))return true;
  return work.includes(',')&&!clinicServiceNames.has(work);
}
function clinicOrderServiceCount(order){
  const workIds=Array.isArray(order?.labWorkIds)?new Set(order.labWorkIds.filter(Boolean)):null;
  if(workIds?.size)return workIds.size;
  if(Array.isArray(order?.serviceWorks)&&order.serviceWorks.length)return order.serviceWorks.length;
  const variants=Array.isArray(order?.variants)?order.variants:[];
  if(variants.length)return new Set(variants.map((variant,index)=>{
    const work=String(variant.workId||variant.work||'').trim(),service=String(variant.serviceId||variant.workOption||variant.material||'').trim();
    return service?`${work}|||${service}`:`unknown-${index}`;
  })).size;
  const work=String(order?.work||'').trim(),material=String(order?.material||'').trim();
  const explicit=[work,material].map(value=>value.match(/^Несколько услуг\s*\((\d+)\)$/i)).find(Boolean);
  if(explicit)return Number(explicit[1]);
  if(clinicServiceNames.has(work)||clinicServiceNames.has(material))return 1;
  const parts=material.split(' · ').filter(Boolean);if(parts.length>1)return parts.length;
  const matches=[...clinicServiceNames].filter(name=>material.includes(name));
  const specific=matches.filter(name=>!matches.some(other=>other!==name&&other.includes(name)));
  if(specific.length>1)return specific.length;
  const types=orderWorkTypes(order).filter(type=>!/^Несколько услуг/i.test(type));
  if(types.length>1)return types.length;
  if(work.includes(','))return work.split(',').map(value=>value.trim()).filter(Boolean).length;
  if(material.includes(','))return material.split(',').map(value=>value.trim()).filter(Boolean).length;
  return clinicHasMultipleServices(order)?null:1;
}
function clinicOrderWorkLabel(order){
  const count=clinicOrderServiceCount(order);
  if(count>1)return `Несколько услуг (${count})`;
  if(count===null)return 'Несколько услуг';
  const types=[...new Set(orderWorkTypes(order).filter(type=>type&&!/^Несколько услуг(?:\s*\(\d+\))?$/i.test(type)))];
  if(types.length)return types.join(', ');
  const work=String(order?.work||'').trim();
  return work&&!/^Несколько услуг(?:\s*\(\d+\))?$/i.test(work)?work:orderWorkLabel(order);
}
function clinicOrderServiceSummary(order){
  const count=clinicOrderServiceCount(order);
  if(!count)return 'Несколько услуг';
  const last=count%10,ending=count%100;
  return `${count} ${last===1&&ending!==11?'услуга':last>=2&&last<=4&&(ending<12||ending>14)?'услуги':'услуг'}`;
}
function orderTable(list,{compact=false}={}){
  const heading=(key,label)=>`<th aria-sort="${state.sortKey===key?(state.sortDirection==='asc'?'ascending':'descending'):'none'}"><button class="order-sort" data-order-sort="${key}">${label}<span aria-hidden="true">${state.sortKey===key?(state.sortDirection==='asc'?'↑':'↓'):'↕'}</span></button></th>`;
  return `<div class="table-wrap" data-order-deadlines><table class="orders-table ${compact?'clinic-dashboard-order-table':'clinic-order-list-table'}"><thead><tr><th>ID заказа</th><th>Пациент</th>${compact?'':heading('work','Тип работы')+heading('createdAt','Создан')}${heading('date','Срок')}${heading('status','Статус')}${heading('sum','Сумма')}</tr></thead><tbody>${list.map(o=>`<tr data-order="${escapeHtml(o.id)}" tabindex="0"><td><strong>${escapeHtml(displayOrderId(o.id))}</strong></td><td>${compact?`<div class="clinic-dashboard-patient"><span>${escapeHtml(o.patient)}</span><small>${escapeHtml(clinicOrderServiceSummary(o))}</small></div>`:escapeHtml(o.patient)}</td>${compact?'':`<td>${escapeHtml(clinicOrderWorkLabel(o))}</td><td>${o.createdAt?new Date(o.createdAt).toLocaleDateString(clinicIntlLocale()):'—'}</td>`}<td>${orderDeadline(orderDateLabel(o.date))}</td><td>${badge(o.receiptOverdue?'Ожидает приёмки':escapeHtml(displayClientStatus(o.status)),o.needsDoctor)}</td><td><strong>${escapeHtml(o.sum)}</strong></td></tr>`).join('')||`<tr><td colspan="${compact?5:7}" class="empty">Заказы не найдены</td></tr>`}</tbody></table></div>`;
}
function orderDate(order){if(!/^\d{2}\.\d{2}\.\d{4}$/.test(String(order.date||'')))return new Date(Number.NaN);const [day,month,year]=order.date.split('.').map(Number);return new Date(year,month-1,day)}
function deadlineCalendar(){
  const month=state.calendarMonth;
  const year=month.getFullYear(),monthNumber=month.getMonth();
  const daysInMonth=new Date(year,monthNumber+1,0).getDate();
  const leading=(new Date(year,monthNumber,1).getDay()+6)%7;
  const monthName=new Intl.DateTimeFormat(clinicIntlLocale(),{month:'long'}).format(month);
  const label=monthName.charAt(0).toUpperCase()+monthName.slice(1)+' '+year;
  const due=currentOrders().filter(order=>{const date=orderDate(order);return date.getFullYear()===year&&date.getMonth()===monthNumber});
  const cells=Array.from({length:leading},()=>'<span class="calendar-blank"></span>');
  for(let day=1;day<=daysInMonth;day++){
    const statuses=due.filter(order=>orderDate(order).getDate()===day).map(order=>statusClass(order.status));
    const dayLabel=new Intl.DateTimeFormat(clinicIntlLocale(),{day:'numeric',month:'long'}).format(new Date(year,monthNumber,day));
    cells.push(`<button class="calendar-day ${state.calendarDay===day?'selected':''}" data-action="calendar-day" data-value="${day}" aria-label="${dayLabel}, заказов: ${statuses.length}"><span>${day}</span><i class="calendar-markers">${statuses.length?'<b></b>':''}</i></button>`);
  }
  const selected=Number.isInteger(state.calendarDay)?due.filter(order=>orderDate(order).getDate()===state.calendarDay):[];
  const selectedDate=Number.isInteger(state.calendarDay)?`${String(state.calendarDay).padStart(2,'0')}.${String(monthNumber+1).padStart(2,'0')}.${year}`:'';
  const selectedTitle=Number.isInteger(state.calendarDay)?`Сдачи на ${new Intl.DateTimeFormat(clinicIntlLocale(),{day:'numeric',month:'long'}).format(new Date(year,monthNumber,state.calendarDay))}`:'Выберите дату';
  return `<section class="dashboard-card deadline-card"><h2>Календарь сроков</h2><div class="calendar-head"><strong>${label}</strong><div><button data-action="calendar-prev" aria-label="Предыдущий месяц">‹</button><button data-action="calendar-next" aria-label="Следующий месяц">›</button></div></div><div class="calendar-grid">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>`<span class="calendar-weekday">${day}</span>`).join('')}${cells.join('')}</div><div class="dashboard-card-heading"><h3>${selectedTitle}</h3>${selected.length?`<button data-action="calendar-show-all" data-value="${selectedDate}">Все (${selected.length}) →</button>`:''}</div><div class="upcoming-list">${selected.length?selected.slice(0,3).map(order=>`<button class="upcoming-order" data-order="${escapeHtml(order.id)}"><i class="deadline-status ${statusClass(order.status)}"></i><span><strong>${escapeHtml(order.id)}</strong></span></button>`).join(''):'<p class="dashboard-empty">В этот день нет сдачи</p>'}</div></section>`;
}
function messageAttachmentLabel(attachment){
  if(!attachment)return '';
  const name=String(attachment.name||'').trim(),extension=(name.match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase();
  if(extension==='pdf'||String(attachment.type||'').toLowerCase()==='application/pdf')return 'Отправлен PDF-файл';
  if(['jpg','jpeg','png','webp','gif'].includes(extension)||String(attachment.type||'').toLowerCase().startsWith('image/'))return 'Отправлено изображение';
  if(['stl','ply','constructioninfo','dentalcad'].includes(extension))return 'Отправлен 3D-файл';
  return 'Отправлен файл';
}
function messagePreviewText(message){
  const text=String(message?.text||'').trim();
  if(text)return text;
  return messageAttachmentLabel(message?.attachment)||'Сообщение без текста';
}
function recentMessagesMarkup(){
  const recent=state.messages.slice(-3).reverse();
  return recent.length?recent.map(message=>{const bot=message.from==='bot',support=message.from==='support',clientName=message.source==='telegram'&&message.sender?'Клиент':'Вы',supportName='Create Dental Team';return `<button class="recent-message" data-page="messages"><span class="recent-avatar ${support||bot?'support':''}">${bot?'AI':support?'CD':'Я'}</span><span><strong>${bot?'Ответ AI':support?escapeHtml(supportName):escapeHtml(clientName)}</strong><small>${escapeHtml(messagePreviewText(message))}</small></span><time ${Number.isFinite(new Date(message.time??'').getTime())?`datetime="${new Date(message.time).toISOString()}" title="${escapeHtml(new Date(message.time).toLocaleString(clinicIntlLocale()))}"`:''}>${Number.isFinite(new Date(message.time??'').getTime())?new Date(message.time).toLocaleTimeString(clinicIntlLocale(),{hour:'2-digit',minute:'2-digit'}):'—'}</time></button>`}).join(''):'<div class="dashboard-empty">Сообщений пока нет. <button data-page="messages">Написать в поддержку →</button></div>';
}
function recentMessagesCard(){return `<section class="dashboard-card recent-card"><div class="dashboard-card-heading"><h2>Последние сообщения</h2><button data-page="messages">Все →</button></div><div id="recent-messages">${recentMessagesMarkup()}</div></section>`}
function currentOrders(){
  let overrides={};
  try {overrides=JSON.parse(localStorage.getItem('create-dental-tech-orders')||'{}')||{}} catch {overrides={}}
  return orders.filter(order=>order.clinicId===portalUser?.subjectId)
    .map(order=>{
      const detail=overrides[order.id]||{};
      const status=clinicOrderStatus(order,detail);
      const pendingCad=detail.cadReview?.status==='pending'&&clinicStatusPhase(status)!=='Отменён';
      const needsDoctor=!portalUser?.chiefVisit&&pendingCad;
      if(status!=='В пути к вам'||detail.doctorAcceptedAt)return {...order,status,needsDoctor};
      const latestDelivery=detail.groupDeliveryAt?'':portalHistory.filter(event=>event.orderId===order.id&&event.action==='stage_changed'&&event.to==='В доставке').map(event=>event.at).sort().at(-1);
      const receiptSentAt=detail.groupDeliveryAt||latestDelivery;
      const sent=receiptSentAt||detail.finalQualityApprovedAt||detail.completedAt;
      const receiptOverdue=Date.now()-Date.parse(sent)>=2*86400000;
      return {...order,status,receiptOverdue,receiptSentAt,needsDoctor:needsDoctor||(!portalUser?.chiefVisit&&receiptOverdue)};
    });
}
function clinicVisibleProductionStages(order){
  const labels={intake:'Приём / Доставка',preprod:'Аналоговая подготовка',cad:'Моделирование',doctor:'CAD на согласовании у врача',cam:'Изготовление',category1:'Техник первой категории',esthetic:'Доработка и эстетика',quality:'Контроль качества',delivery:'Доставка в клинику',done:'Принято врачом'};
  const route=routeForOrder(order).flow;
  const stages=[productionStages[0],...route.map(role=>productionStages.find(item=>item.label===labels[role])).filter(Boolean)];
  // Keep the actual stage visible on orders started before their catalogue route changed.
  const current=productionStages.find(item=>item.matches.includes(order.stage));
  if(current&&!stages.includes(current))stages.splice(stages.findIndex(item=>item.label==='Контроль качества'),0,current);
  return stages;
}
function clinicOrderProgress(index,length){return Math.round(Math.max(0,index)/Math.max(1,length-1)*100)}
function clinicSuborderStatusMarkup(details,phone=false){
  const works=Array.isArray(details.serviceWorks)?details.serviceWorks:[];
  if(!works.length)return '';
  const rows=works.map((work,index)=>{
    const progress=Math.max(0,Math.min(100,Number(work.progress)||0));
    const service=[work.work,work.service].filter(Boolean).join(' · ')||'Подзаказ';
    const status=String(work.label||'Новый').trim();
    const stageNames={new:'Новый',intake:'Прием заказа',preprod:'Препрод',cad:'CAD',doctor:'Согласование врача',cam:'CAM',category1:'Техник первой категории',esthetic:'Эстетика',quality:'ОТК',delivery:'Доставка',done:'Готово'};
    const baseSteps=Array.isArray(work.steps)?work.steps:[];
    const hasCad=Boolean(work.cadReview||work.doctorApproval)||work.step==='doctor';
    const steps=hasCad&&baseSteps.includes('cad')&&!baseSteps.includes('doctor')
      ? [...baseSteps.slice(0,baseSteps.indexOf('cad')+1),'doctor',...baseSteps.slice(baseSteps.indexOf('cad')+1)]
      : baseSteps;
    const doctorApproved=work.doctorApproval?.status==='approved'||details.cadReview?.status==='approved';
    const currentIndex=steps.indexOf(work.step),finished=work.step==='done'||progress===100;
    const stages=steps.map((step,stepIndex)=>{
      const done=finished||stepIndex<currentIndex||(step==='doctor'&&doctorApproved),current=!finished&&stepIndex===currentIndex&&(step!=='doctor'||!doctorApproved);
      const label=step==='doctor'&&doctorApproved?'Согласование врача пройдено':stageNames[step]||step;
      return timelineStageMarkup(label,done?'done':current?'current':'upcoming');
    }).join('');
    if(phone)return `<details class="cp-work" name="clinic-suborder-status">
      <summary><span class="cp-work-head">Подзаказ ${index+1} <b>${progress}%</b>${icon('chevron-down',18)}</span>
        <strong>${escapeHtml(service)}</strong><span class="cp-work-status">${escapeHtml(status)}</span>
        <progress aria-label="Прогресс подзаказа ${index+1}" value="${progress}" max="100"></progress>
      </summary><ol class="tech-timeline production-timeline" aria-label="Этапы подзаказа ${index+1}">${stages}</ol>
    </details>`;
    return `<details class="clinic-suborder-status clinic-suborder-accordion" name="clinic-suborder-status"><summary><span class="clinic-suborder-status-main"><span>Подзаказ ${index+1}</span><strong>${escapeHtml(service)}</strong></span><strong class="clinic-suborder-status-current">${escapeHtml(status)}</strong><span class="clinic-suborder-chevron" aria-hidden="true">${icon('chevron-down',18)}</span></summary><div class="clinic-suborder-expanded"><ol class="tech-timeline production-timeline" aria-label="Этапы подзаказа ${index+1}">${stages}</ol><div class="clinic-suborder-progress-row"><div class="clinic-suborder-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="Прогресс подзаказа ${index+1}"><i style="width:${progress}%"></i></div><b class="clinic-suborder-progress-value">${progress}%</b></div></div></details>`;
  }).join('');
  if(phone)return `<div class="cp-works">${rows}</div>`;
  return `<div class="clinic-suborder-statuses clinic-suborder-statuses-inline"><div class="clinic-suborder-status-list">${rows}</div></div>`;
}
function orderTabs(){
  const list=currentOrders(),tabs=clinicStatusTabs(list);
  if(['Активные заказы','После приемки'].includes(state.filter)){
    tabs.splice(1,0,[state.filter,list.filter(order=>clinicMatchesQuickStatus(order,state.filter)).length,state.filter]);
  }
  return tabs;
}
function dashboard(){
  if(clinicMobileUI.mobileClinic)return clinicPhone.home();
  const list=currentOrders();
  const stats=[
    ['orders','Активные заказы','Активные заказы'],
    ['clock','CAD на согласовании у врача','На согласовании'],
    ['clinicLayers','В работе','В работе'],
    ['clinicReceived','После приемки','После приемки']
  ];
  const summary=stats.map(([ico,label,key])=>{
    const count=list.filter(order=>clinicMatchesQuickStatus(order,key)).length;
    return `<button type="button" data-action="clinic-summary" data-value="${key}">${icon(ico,21)}<span>${label}</span><strong>${count}</strong></button>`;
  }).join('');
  const overdue=list.filter(order=>order.receiptOverdue);
  const reminder=clinicReceiptReminder(overdue);
  shell(`${title('Добро пожаловать, '+escapeHtml(clinicRecord()?.name||'клиника')+'!','',button(`${icon('plus',16)} Создать новый заказ`,'new'))}<div class="clinic-summary"><div>${summary}</div>${reminder}</div><div class="dashboard-grid"><div class="dashboard-main"><section class="hero"><div><h2>Качество в каждой детали</h2><p>Современные технологии.<br>Индивидуальный подход.<br>Надежные сроки.</p></div><img src="${assets}banner-restoration.webp" alt="Керамические зубные конструкции"></section><div class="section-heading"><h2>Мои заказы</h2><button class="text-link" data-page="orders">Все заказы →</button></div>${orderTable(filteredOrders({applyFilters:false}).slice(0,4),{compact:true})}</div><aside class="dashboard-aside">${deadlineCalendar()}${recentMessagesCard()}</aside></div>`);
}
function clinicReceiptReminder(overdue){
  const n=overdue.length;
  if(!n)return '';
  const single=n===1;
  const form=new Intl.PluralRules('ru').select(n);
  const noun=form==='one'?'заказ':form==='few'?'заказа':'заказов';
  const heading=clinicIntlLocale()==='ru-RU'
    ?`${n} ${noun} ${form==='one'?'ждёт':'ждут'} приёмки`
    :`<span>Ждут приёмки</span> · ${n}`;
  const target=single?`data-order="${escapeHtml(overdue[0].id)}"`:'data-action="show-overdue-receipts"';
  const label=single?'Открыть заказ':clinicIntlLocale()==='ru-RU'?`Все ${n} ${noun}`:'Посмотреть заказы';
  const dates=overdue.map(order=>Date.parse(order.receiptSentAt));
  let detail='';
  if(dates.every(Number.isFinite)){
    const first=Math.min(...dates),last=Math.max(...dates);
    const year=new Intl.DateTimeFormat('ru-RU',{year:'numeric',timeZone:'Europe/Moscow'});
    const format=new Intl.DateTimeFormat(clinicIntlLocale(),{
      timeZone:'Europe/Moscow',day:'numeric',month:'long',
      ...(year.format(first)!==year.format(Date.now())?{year:'numeric'}:{})
    });
    const date=format.formatRange(first,last);
    detail=`<span class="receipt-date"><span>${single?'Передан в доставку':'Переданы в доставку'}</span> ${escapeHtml(date)}</span>`;
  }
  return `<button type="button" class="clinic-receipt-open" ${target}>
    <b>${heading}</b>${detail}
    <span class="receipt-link"><span>${label}</span><span aria-hidden="true">→</span></span>
  </button>`;
}
function clinicOrderMonthKey(order){const date=new Date(order.createdAt||0);return Number.isNaN(date.getTime())?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`}
function clinicOrderMonthLabel(key){const [year,month]=key.split('-').map(Number),name=new Intl.DateTimeFormat(clinicIntlLocale(),{month:'long'}).format(new Date(year,month-1,1));return `${name.charAt(0).toUpperCase()+name.slice(1)} ${year}`}
function clinicOrderWorkTypes(order){const types=[...new Set(orderWorkTypes(order).filter(type=>type&&!/^Несколько услуг(?:\s*\(\d+\))?$/i.test(type)))];return types.length?types:(clinicHasMultipleServices(order)?['Несколько услуг']:[])}
function clinicMatchesQuickStatus(order,key){
  if(key==='Ждут приёмки')return Boolean(order.receiptOverdue);
  if(!key||key==='Все')return true;
  const phase=clinicStatusPhase(order.status);
  if(key==='Активные заказы')return phase!=='Принято'&&phase!=='Отменён';
  if(key==='После приемки')return ['Приняты','В пути к вам','Принято'].includes(phase);
  return phase===key;
}
function clinicMobileSnapshot(draft){
  const all=currentOrders(),status=state.orderStatusFilter?`exact:${state.orderStatusFilter}`:state.filter==='Ждут приёмки'?'В пути к вам':state.filter;
  const statuses=orderTabs().map(([label,count,key])=>({label:key==='Все'?'Все заказы':label,count,value:key}));
  const extra=all.filter(order=>!statuses.slice(1).some(item=>clinicMatchesQuickStatus(order,item.value)));
  for(const label of [...new Set(extra.map(order=>displayClientStatus(order.status)))])statuses.push({label,value:`exact:${label}`,count:all.filter(order=>displayClientStatus(order.status)===label).length});
  if(!statuses.some(item=>item.value===status))statuses.push({label:state.orderStatusFilter||state.filter,value:status,count:all.filter(order=>displayClientStatus(order.status)===state.orderStatusFilter).length});
  const works=[{label:'Все типы работ',value:''},...[...new Set(all.flatMap(clinicOrderWorkTypes))].sort((a,b)=>a.localeCompare(b,'ru')).map(value=>({label:value,value}))];
  const months=[{label:'За всё время',value:''},...[...new Set(all.map(clinicOrderMonthKey).filter(Boolean))].sort().reverse().map(value=>({label:clinicOrderMonthLabel(value),value}))];
  const sorts=[['','По умолчанию'],['date:asc','Сначала ближайший срок'],['sum:desc','Сначала дороже'],['createdAt:desc','Сначала новые']];
  const sort=state.sortKey?state.sortKey+':'+state.sortDirection:'';
  if(!sorts.some(([v])=>v===sort))sorts.push([sort,({work:'Тип работы',date:'Срок',createdAt:'Создан',sum:'Сумма',status:'Статус'})[state.sortKey]+(state.sortDirection==='asc'?' ↑':' ↓')]);
  const filters={status,work:state.orderWorkFilter,month:state.orderMonthFilter,sort};
  const selected=draft||filters;
  const counts={work:new Map(),month:new Map()};
  const increment=(map,key)=>map.set(key,(map.get(key)||0)+1);
  const subtotal=[];
  let total=0;
  for(const order of all){
    if(!clinicMatchesSearch(order))continue;
    const types=new Set(clinicOrderWorkTypes(order)),month=clinicOrderMonthKey(order);
    const byWork=!selected.work||types.has(selected.work),byMonth=!selected.month||month===selected.month;
    if(byWork&&byMonth)subtotal.push(order);
    const byStatus=selected.status.startsWith('exact:')?displayClientStatus(order.status)===selected.status.slice(6):clinicMatchesQuickStatus(order,selected.status);
    if(!byStatus)continue;
    if(byWork&&byMonth)total++;
    if(byWork){increment(counts.month,'');if(month)increment(counts.month,month)}
    if(byMonth){increment(counts.work,'');for(const type of types)if(type)increment(counts.work,type)}
  }
  for(const item of statuses)item.count=subtotal.filter(o=>item.value.startsWith('exact:')?displayClientStatus(o.status)===item.value.slice(6):clinicMatchesQuickStatus(o,item.value)).length;
  for(const item of works)item.count=counts.work.get(item.value)||0;
  for(const item of months)item.count=counts.month.get(item.value)||0;
  return {statuses,works,months,filters,total:!draft&&state.filter==='Ждут приёмки'?filteredOrders().length:total,options:{sort:sorts.map(([value,label])=>({value,label}))}};
}
function setClinicMobileStatus(value){
  if(state.page==='orders'&&(value==='Ждут приёмки'||state.filter==='Ждут приёмки')){
    navigate(pathFor('clinic','orders')+(value==='Ждут приёмки'?'?receipts=overdue':''),{replace:true});
  }
  state.filter=value.startsWith('exact:')?'Все':value;
  state.orderStatusFilter=value.startsWith('exact:')?value.slice(6):'';
}
function rememberClinicForm(){
  const form=document.getElementById('clinic-form');if(!form||form.closest('dialog:not([open])'))return;
  state.clinicDrafts[state.clinicTab]=Object.fromEntries([...new FormData(form)].filter(([name])=>name!=='logoFile'));
}
const clinicPhone=createClinicPhone({state,escapeHtml,icon,clinicRecord,currentOrders,filteredOrders,displayOrderId,displayClientStatus,clinicMatchesQuickStatus,clinicOrderWorkLabel,clinicReceiptReminder,recentMessagesMarkup,shell,controls:()=>clinicMobileUI.controlsMarkup(),orderDateLabel});
clinicPhone.screen.addEventListener('change',()=>{
  if(portalReady&&portalUser?.role==='clinic'&&['orders','home','detail','new'].includes(state.page))render();
});
document.addEventListener('click',event=>{
  const day=event.target.closest('.cp-home [data-phone-date]');
  if(day&&portalUser?.role==='clinic')clinicPhone.selectDay(day.dataset.phoneDate);
});
function clinicMenu(mode){
  const row=(attrs,label,symbol)=>`<button type="button" ${attrs}>${icon(symbol,21)}<span>${label}</span>${icon('chevron',16)}</button>`;
  if(mode==='order-actions')return {
    title:'Действия с заказом',
    rows:row('data-action="print-order"','Распечатать наряд','file')
      +row('data-action="request-edit"','Запросить правку','note')
      +row('data-action="request-cancel"','Запросить отмену','x')
  };
  return {
    title:'Ещё',
    rows:row('data-page="clinic"','Моя клиника','clinic')
      +row('data-page="messages"','Написать в поддержку','message')
      +row('data-auth-logout','Выйти из кабинета','logout')+portalFooter()
  };
}
const clinicMobileUI=createClinicMobileUI({
  phone:clinicPhone,icon,menu:clinicMenu,translate:clinicTranslateDom,filterFields:['work','status','month','sort'],fieldTitles:{sort:'Сортировка'},
  getSnapshot:clinicMobileSnapshot,
  enabled:()=>portalUser?.role==='clinic',
  chooseStatus(value){setClinicMobileStatus(value);render()},
  applyFilters(filters){setClinicMobileStatus(filters.status);state.orderMonthFilter=filters.month;state.orderWorkFilter=filters.work;[state.sortKey,state.sortDirection='asc']=filters.sort.split(':');render()},
  chooseClinicSection(section){rememberClinicForm();state.clinicMobileSection=section;if(section)state.clinicTab=section==='Рабочие настройки'?'Настройки':section;render();window.scrollTo(0,0)},
});
function filteredOrders({applyFilters=true}={}){let list=currentOrders();if(applyFilters){list=list.filter(order=>clinicMatchesQuickStatus(order,state.filter));if(state.orderMonthFilter)list=list.filter(o=>clinicOrderMonthKey(o)===state.orderMonthFilter);if(state.orderWorkFilter)list=list.filter(o=>clinicOrderWorkTypes(o).includes(state.orderWorkFilter));if(state.orderStatusFilter)list=list.filter(o=>displayClientStatus(o.status)===state.orderStatusFilter);if(state.query||state.dueDateFilter)list=list.filter(clinicMatchesSearch);}if(['work','createdAt','date','status','sum'].includes(state.sortKey)&&(applyFilters||['date','status','sum'].includes(state.sortKey))){const key=state.sortKey,sign=state.sortDirection==='asc'?1:-1;list.sort((a,b)=>{let x=a[key]??'',y=b[key]??'';if(key==='sum'){x=Number(String(x).replace(/\D/g,''));y=Number(String(y).replace(/\D/g,''));return (x-y)*sign}if(key==='date'){x=String(x).split('.').reverse().join('-');y=String(y).split('.').reverse().join('-')}return String(x).localeCompare(String(y),'ru',{numeric:true})*sign})}return list}
function clinicMatchesSearch(o){
  return (!state.dueDateFilter||o.date===state.dueDateFilter)&&(!state.query||Object.values(o).some(v=>String(v).toLowerCase().includes(state.query.toLowerCase())));
}
function clinicOrderFilter(){const all=currentOrders(),months=[...new Set(all.map(clinicOrderMonthKey).filter(Boolean))].sort().reverse(),works=[...new Set(all.flatMap(clinicOrderWorkTypes))].sort((a,b)=>a.localeCompare(b,'ru')),statuses=[...new Set(all.map(o=>displayClientStatus(o.status)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')),active=[state.orderMonthFilter,state.orderWorkFilter,state.orderStatusFilter].filter(Boolean).length;return `<div class="clinic-filter-wrap"><button class="btn outline ${active?'active':''}" data-action="filters">${icon('filter',15)}<span>Фильтр</span>${active?`<b>${active}</b>`:''}</button>${state.orderFilterOpen?`<div class="clinic-order-filter"><label>Тип работы<select id="clinic-order-work"><option value="">Все типы работ</option>${works.map(work=>`<option value="${escapeHtml(work)}" ${state.orderWorkFilter===work?'selected':''}>${escapeHtml(work)}</option>`).join('')}</select></label><label>Статус<select id="clinic-order-status"><option value="">Все статусы</option>${statuses.map(status=>`<option value="${escapeHtml(status)}" ${state.orderStatusFilter===status?'selected':''}>${escapeHtml(status)}</option>`).join('')}</select></label><label>Месяц заказа<select id="clinic-order-month"><option value="">Все месяцы</option>${months.map(month=>`<option value="${month}" ${state.orderMonthFilter===month?'selected':''}>${clinicOrderMonthLabel(month)}</option>`).join('')}</select></label><div><button class="btn outline" data-action="filter-reset">Сбросить</button><button class="btn primary" data-action="filter-close">Готово</button></div></div>`:''}</div>`}
function ordersPage(){
  if(clinicMobileUI.mobileClinic)return clinicPhone.ordersPage();
  const receiptsOnly=state.filter==='Ждут приёмки';
  const activeTab=receiptsOnly?'В пути к вам':state.filter;
  const receiptFilter=receiptsOnly?`<div class="active-date-filter"><span>Ждут приёмки</span><button type="button" data-action="filter" data-value="В пути к вам" aria-label="Показать всю доставку">×</button></div>`:'';
  const statusTabs=`<clinic-order-tabs class="tech-segment clinic-status-segment">
    ${orderTabs().map(([label,,key=label])=>`<button type="button" data-action="filter" data-value="${escapeHtml(key)}" class="${activeTab===key?'active':''}">${escapeHtml(key==='На согласовании'?'Согласование CAD':label)}</button>`).join('')}
    <button type="button" popovertarget="clinic-more-statuses" hidden><span>Ещё</span> ${icon('chevron-down',14)}</button>
    <div id="clinic-more-statuses" popover="auto"></div>
  </clinic-order-tabs>`;
  shell(`<div class="tech-heading clinic-orders-heading"><div><h1>Мои заказы</h1></div><button type="button" class="btn outline" data-clinic-download-price>${icon('download',16)} Скачать прайс-лист</button></div><section class="clinic-orders-panel">${clinicMobileUI.controlsMarkup()}${statusTabs}${state.dueDateFilter?`<div class="active-date-filter"><span>Срок сдачи: <strong>${escapeHtml(state.dueDateFilter)}</strong></span><button data-action="clear-date-filter" aria-label="Сбросить фильтр по дате">×</button></div>`:''}<div class="toolbar"><label class="search">${icon('search',17)}<input id="order-search" value="${escapeHtml(state.query)}" placeholder="Поиск заказов" aria-label="Поиск по номеру заказа, пациенту или типу работы" title="Поиск по номеру заказа, пациенту или типу работы"></label>${clinicOrderFilter()}</div>${receiptFilter}${orderTable(filteredOrders())}</section>`)}
function toothChart(interactive=true, selectedTeeth=state.selectedTeeth, bridgeRanges=[]){
  const teeth=[
    [11,211,29,55,59,206.856,24.813,63.288,67.184],[21,268,29,55,59,263.870,24.813,63.072,67.184],
    [12,170,41,43,53,165.922,36.865,50.970,61.082],[22,321,41,44,53,316.828,36.865,52.155,61.082],
    [13,130,63,54,59,125.875,58.840,62.063,67.131],[23,350,63,54,59,345.875,59.029,62.063,67.131],
    [14,106,105,50,49,101.911,100.885,57.993,57.042],[24,378,105,50,49,373.911,101.073,57.993,56.855],
    [15,89,149,56,45,84.852,144.926,64.296,52.963],[25,389,149,56,45,384.852,144.926,64.108,52.963],
    [16,73,192,70,69,68.815,187.841,78.179,77.129],[26,391,192,70,69,386.815,187.841,78.179,77.129],
    [17,69,260,65,64,64.879,255.859,73.055,72.094],[27,400,260,66,64,395.816,255.859,74.179,72.094],
    [18,70,324,60,59,65.849,319.799,68.113,67.210],[28,405,324,60,59,400.849,319.799,68.113,67.210],
    [48,74,402,60,62,70.025,398.030,67.950,70.128],[38,400,402,60,62,395.823,397.829,68.354,70.153],
    [47,74,464,71,66,69.801,459.863,79.207,74.085],[37,389,464,71,66,384.801,460.063,79.207,73.875],
    [46,84,529,72,74,79.989,524.793,80.021,82.222],[36,378,529,72,74,373.787,524.793,80.234,82.222],
    [45,106,599,57,51,101.834,594.890,65.143,59.033],[35,371,599,56,51,366.907,594.875,64.000,59.063],
    [44,127,645,51,50,122.860,640.849,59.280,58.113],[34,356,645,51,50,351.860,640.849,59.092,58.113],
    [43,156,681,46,51,151.869,676.813,54.073,59.183],[33,332,681,46,51,327.869,676.813,54.073,59.183],
    [42,188,703,40,43,183.907,698.974,48.186,50.868],[32,306,703,40,43,301.926,699.157,47.963,50.868],
    [41,228,707,38,45,223.922,702.858,45.971,53.096],[31,268,708,38,44,263.922,703.950,45.971,51.916]
  ];
  const selectedSet=new Set((Array.isArray(selectedTeeth)?selectedTeeth:[]).map(value=>Number(value)).filter(Number.isFinite));
  const chartKey=`tooth-view-${toothChart.sequence=(toothChart.sequence||0)+1}`;
  const centers=new Map(teeth.map(([number,x,y,width,height])=>[number,[x+width/2,y+height/2]]));
  const bridgeMarkup=[];
  for(const range of Array.isArray(bridgeRanges)?bridgeRanges:[]){
    if(!Array.isArray(range))continue;
    const members=new Set(range.map(Number));
    for(const arch of [upperTeeth,lowerTeeth]){
      const points=arch.filter(number=>members.has(number)).map(number=>centers.get(number));
      if(points.length<2)continue;
      bridgeMarkup.push(`<polyline class="tooth-bridge-line" points="${points.map(point=>point.join(',')).join(' ')}"/>`);
      for(const [x,y] of points)bridgeMarkup.push(`<circle class="tooth-bridge-point" cx="${x}" cy="${y}" r="5"/>`);
    }
  }
  return `<div class="tooth-chart"><svg viewBox="0 0 509 772" role="img" aria-label="Схема зубов верхней и нижней челюсти">
    ${teeth.map(([n,x,y,width,height,imageX,imageY,imageWidth,imageHeight])=>{
      const selected=selectedSet.has(n);
      return `<g class="tooth ${selected?'selected':''}" ${interactive?`data-tooth="${n}" role="button" tabindex="0" aria-label="Зуб ${n}" aria-pressed="${selected}"`:''}>
        <rect class="tooth-hitbox" x="${x}" y="${y}" width="${width}" height="${height}" rx="10"/>
        <image class="tooth-image" href="${assets}teeth/${n}.png?v=3" x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" preserveAspectRatio="none"/>
        ${selected?`<rect class="tooth-selection-overlay" x="${x+2}" y="${y+2}" width="${Math.max(1,width-4)}" height="${Math.max(1,height-4)}" rx="${Math.min(14,Math.round(Math.min(width,height)*.24))}" aria-hidden="true"/>`:''}
        ${selected&&!interactive?`<defs><mask id="${chartKey}-${n}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" style="mask-type:alpha"><image href="${assets}teeth/${n}.png?v=3" x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" preserveAspectRatio="none"/></mask></defs><rect class="tooth-mobile-highlight" x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" mask="url(#${chartKey}-${n})" aria-hidden="true"/>`:''}
        <text x="${x+width/2}" y="${y+height/2}" text-anchor="middle" dominant-baseline="middle">${n}</text>
      </g>`;
    }).join('')}${bridgeMarkup.join('')}</svg></div>`;
}
function stepper(){return `<div class="stepper" aria-label="Шаг ${state.step+1} из ${steps.length}">${steps.map((s,i)=>`<button class="step ${state.step===i?'active':''} ${state.step>i?'done':''}" data-step="${i}" ${state.step===i?'aria-current="step"':''}><b>${state.step>i?icon('check',13):i+1}</b><span class="step-label">${s}</span></button>${i<steps.length-1?'<span class="step-line" aria-hidden="true"></span>':''}`).join('')}</div>`}
function field(label,control){return `<label class="field"><span>${label}</span>${control}</label>`}
function dateValueParts(value){const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!match)return null;const date=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));return Number.isNaN(date.getTime())?null:date}
function restoreBirthFocus(){
  document.querySelector('.date-picker-trigger[data-value="birth"]')?.focus({preventScroll:true});
}
function handleBirthDateAction(action,value){
  const today=new Date(),todayIso=isoDateLocal(today);
  if(action==='date-open'){
    if(value!=='birth')return false;
    const selected=dateValueParts(state.form.birth),view=selected&&isoDateLocal(selected)<=todayIso?selected:today;
    state.datePickerField='birth';state.datePickerMonth=isoDateLocal(view).slice(0,7);
    state.datePickerOpen=true;state.datePickerYearOpen=true;state.datePickerMonthOpen=false;
    return true;
  }
  if(!state.datePickerOpen||state.datePickerField!=='birth')return false;
  const [year,month]=state.datePickerMonth.split('-').map(Number);
  if(action==='date-year-toggle'){state.datePickerYearOpen=!state.datePickerYearOpen;state.datePickerMonthOpen=false;}
  else if(action==='date-year-nav'){state.datePickerMonth=`${Math.min(today.getFullYear(),year+Number(value))}-${String(month).padStart(2,'0')}`;}
  else if(action==='date-year-select'){
    if(Number(value)>today.getFullYear())return true;
    state.datePickerMonth=`${Number(value)}-${String(month).padStart(2,'0')}`;
    state.datePickerYearOpen=false;state.datePickerMonthOpen=true;
  }else if(action==='date-month-select'){
    const next=new Date(year,Number(value)-1,1);
    if(next>today)return true;
    state.datePickerMonth=isoDateLocal(next).slice(0,7);state.datePickerMonthOpen=false;
  }else if(action==='date-month-toggle'){state.datePickerMonthOpen=true;}
  else if(action==='date-nav'){
    const next=new Date(year,month-1+Number(value),1);
    if(next<=today)state.datePickerMonth=isoDateLocal(next).slice(0,7);
  }else if(action==='date-select'){
    if(!dateValueParts(value)||value>todayIso)return true;
    state.form.birth=value;state.datePickerOpen=false;
  }else if(action==='date-clear'){state.form.birth='';state.datePickerOpen=false;}
  else if(action==='date-today')return true;
  else return false;
  return true;
}
document.addEventListener('click',event=>{
  const control=event.target.closest('[data-action^="date-"]');
  if(!control||control.disabled||!handleBirthDateAction(control.dataset.action,control.dataset.value))return;
  event.preventDefault();event.stopImmediatePropagation();render();
  if(!state.datePickerOpen)restoreBirthFocus();
});
function datePickerControl(field='due'){
  const today=new Date(),todayIso=isoDateLocal(today),birth=field==='birth',urgentDate=field==='urgentDue'||field==='due'&&state.form.urgent;
  const value=state.form[field]||'',selected=dateValueParts(value)||today;
  const requestedView=state.datePickerMonth||isoDateLocal(selected).slice(0,7),viewKey=urgentDate&&requestedView<todayIso.slice(0,7)?todayIso.slice(0,7):requestedView,[year,monthNumber]=viewKey.split('-').map(Number),month=monthNumber-1,view=new Date(year,month,1);
  const monthName=new Intl.DateTimeFormat(clinicIntlLocale(),{month:'long'}).format(view),display=value?`${String(selected.getDate()).padStart(2,'0')}.${String(selected.getMonth()+1).padStart(2,'0')}.${selected.getFullYear()}`:'ДД.ММ.ГГГГ';
  const minimumDue=field==='due'&&!state.form.urgent?currentEarliestDueIso():'',days=new Date(year,month+1,0).getDate(),leading=(view.getDay()+6)%7;
  const cells=Array.from({length:leading},()=>'<span class="date-picker-empty"></span>');
  for(let day=1;day<=days;day++){
    const dateKey=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const blocked=birth?dateKey>todayIso:dateKey<todayIso||(minimumDue&&dateKey<minimumDue);
    cells.push(`<button type="button" class="date-picker-day ${dateKey===value?'selected':''} ${dateKey===todayIso?'today':''} ${blocked?'disabled':''}" ${blocked?`disabled title="${birth?'Дата рождения не может быть в будущем':urgentDate?'Дата не может быть в прошлом':'Недоступно для выбранной услуги'}"`:`data-action="date-select" data-value="${dateKey}"`}>${day}</button>`);
  }
  const open=state.datePickerOpen&&state.datePickerField===field,yearOpen=open&&state.datePickerYearOpen,monthOpen=open&&birth&&!yearOpen&&state.datePickerMonthOpen;
  const yearRangeEnd=birth?Math.min(year+6,today.getFullYear()):year+6,yearRangeStart=yearRangeEnd-11;
  const years=Array.from({length:12},(_,index)=>yearRangeStart+index).map(item=>`<button type="button" class="date-picker-year ${item===year?'selected':''}" data-action="date-year-select" data-value="${item}" ${urgentDate&&item<today.getFullYear()?'disabled':''}>${item}</button>`).join('');
  const months=Array.from({length:12},(_,index)=>{const date=new Date(year,index,1),name=new Intl.DateTimeFormat(clinicIntlLocale(),{month:'long'}).format(date);return `<button type="button" class="date-picker-year ${index===month?'selected':''}" data-action="date-month-select" data-value="${index+1}" ${date>today?'disabled':''}>${name.charAt(0).toUpperCase()+name.slice(1)}</button>`}).join('');
  const yearButton=`<button type="button" class="date-picker-year-trigger" data-action="date-year-toggle" data-value="${field}">Год: ${year}</button>`;
  const heading=yearOpen?`<div class="date-picker-year-mode-head"><strong class="date-picker-year-mode-title">Выберите год</strong><div class="date-picker-year-nav"><button type="button" data-action="date-year-nav" data-value="-12" aria-label="Предыдущие годы" ${urgentDate&&yearRangeStart<=today.getFullYear()?'disabled':''}>‹ Раньше</button><button type="button" data-action="date-year-nav" data-value="12" aria-label="Следующие годы" ${birth&&yearRangeEnd>=today.getFullYear()?'disabled':''}>Позже ›</button></div></div>`:`<div class="date-picker-title">${monthOpen?'<strong>Выберите месяц</strong>':birth?`<button type="button" class="date-picker-year-trigger" data-action="date-month-toggle">${monthName.charAt(0).toUpperCase()+monthName.slice(1)}</button>`:`<strong>${monthName.charAt(0).toUpperCase()+monthName.slice(1)}</strong>`}${yearButton}</div>`;
  const navigation=yearOpen||monthOpen?'':`<div class="date-picker-month-nav"><button type="button" data-action="date-nav" data-value="-1" aria-label="Предыдущий месяц" ${urgentDate&&viewKey<=todayIso.slice(0,7)?'disabled':''}>‹</button><button type="button" data-action="date-nav" data-value="1" aria-label="Следующий месяц" ${birth&&new Date(year,month+1,1)>today?'disabled':''}>›</button></div>`;
  const calendar=yearOpen?`<div class="date-picker-years">${years}</div>${birth?'':`<button type="button" class="date-picker-back" data-action="date-year-toggle" data-value="${field}">← Вернуться к календарю</button>`}`:monthOpen?`<div class="date-picker-years date-picker-months">${months}</div>`:`<div class="date-picker-weekdays">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>`<span>${day}</span>`).join('')}</div><div class="date-picker-days">${cells.join('')}</div>`;
  const dueHint=field==='due'&&minimumDue?`<small class="date-picker-hint">Минимальная дата для выбранных услуг: ${displayIsoDate(minimumDue)}</small>`:'';
  const modal=birth&&typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function';
  const panel=open?`<div class="date-picker-popover"><div class="date-picker-head">${heading}${navigation}</div>${calendar}<div class="date-picker-foot"><button type="button" data-action="date-clear" data-value="${field}">Очистить</button>${birth?'':`<button type="button" data-action="date-today" data-value="${field}">Сегодня</button>`}${dueHint}</div></div>`:'';
  const popup=open&&modal?`<dialog class="birth-dialog" aria-labelledby="birth-heading"><div class="birth-body"><div class="birth-header"><h2 id="birth-heading" tabindex="-1" autofocus>Дата рождения</h2><button type="button" aria-label="Закрыть" data-close-birth>×</button></div>${panel}</div></dialog>`:panel;
  return `<div class="date-picker"><button type="button" class="date-picker-trigger ${value?'has-value':''}" ${modal?'aria-haspopup="dialog"':''} data-action="date-open" data-value="${field}"><span>${display}</span><span class="date-picker-icon" aria-hidden="true"></span></button>${popup}</div>`;
}
function positionDatePicker(){
  const pop=document.querySelector('.date-picker-popover'),trigger=pop?.closest('.date-picker')?.querySelector('.date-picker-trigger');
  if(pop?.closest('.urgent-work-dialog'))return;
  if(!pop||!trigger)return;
  pop.classList.remove('above');
  pop.style.maxHeight='';
  if(trigger.dataset?.value==='birth'){
    const dialog=pop.closest('dialog.birth-dialog');
    if(!dialog||dialog.open)return;
    const dismiss=()=>{
      state.datePickerOpen=false;
      state.datePickerYearOpen=false;
      state.datePickerMonthOpen=false;
      render();
      restoreBirthFocus();
    };
    dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
    dialog.addEventListener('click',event=>{
      if(event.target.closest('[data-action^="date-"]'))return;
      event.preventDefault();
      event.stopPropagation();
      if(event.target===dialog||event.target.closest('[data-close-birth]'))dismiss();
    });
    dialog.showModal();
    return;
  }
  let rect=trigger.getBoundingClientRect();
  if(window.innerHeight-rect.bottom<Math.min(pop.scrollHeight,320)+24){
    trigger.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    rect=trigger.getBoundingClientRect();
  }
  pop.style.maxHeight=Math.max(80,window.innerHeight-rect.bottom-21)+'px';
}

function textInput(value='',placeholder='',key=''){return `<input ${key?`data-field="${key}"`:''} value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}">`}
function selectInput(options,key=''){const choices=key&&state.form[key]&&!options.includes(state.form[key])?[state.form[key],...options]:options;return `<select ${key?`data-field="${key}"`:''}>${choices.map(o=>`<option ${state.form[key]===o?'selected':''}>${o}</option>`).join('')}</select>`}
function shadeRows(shades,choice){
 const groups=new Map();
 for(const shade of shades){
  const prefix=shade.match(/^[A-Z]+/)?.[0]||'';
  if(!groups.has(prefix))groups.set(prefix,[]);
  groups.get(prefix).push(choice(shade))
 }
 return [...groups.values()].map(row=>'<div class="shade-row">'+row.join('')+'</div>').join('')
}

function shadeSelectInput(){
  const value=state.form.shade;
  const label=value||'Выберите цвет / оттенок';
  const choice=o=>`<button type="button" class="vita-picker-option${value===o?' selected':''}" data-action="shade-option" data-value="${escapeHtml(o)}" aria-pressed="${value===o}">${escapeHtml(o)}</button>`;
  const customValue=value&&value!=='Не требуется'&&!restorationShadeGroups.some(([,shades])=>shades.includes(value));
  return `<div class="shade-select" data-shade-select data-field="shade"><button type="button" class="shade-select-trigger" data-action="shade-toggle" aria-haspopup="dialog" aria-expanded="false" aria-label="${escapeHtml(value?`Цвет реставрации: ${value}`:label)}"><span>${escapeHtml(label)}</span>${icon('chevron-down',18)}</button><dialog class="vita-picker" aria-labelledby="vita-picker-title"><header class="vita-picker-header"><h3 id="vita-picker-title" tabindex="-1" autofocus>Цвет реставрации</h3><button type="button" class="vita-picker-close" data-action="shade-close" aria-label="Закрыть выбор оттенка">${icon('x',20)}</button></header><div class="vita-picker-body">${restorationShadeGroups.map(([name,shades])=>`<section class="vita-picker-group" aria-label="${name}"><h4>${name}</h4><div class="vita-picker-grid">${shadeRows(shades,choice)}</div></section>`).join('')}${customValue?`<section class="vita-picker-group"><h4>Текущий оттенок</h4>${choice(value)}</section>`:''}</div></dialog></div>`;
}
const activeClinicDoctors=()=> (clinicRecord()?.doctors||[]).filter(item=>item.active!==false);
function doctorChoice(){
  const doctors=activeClinicDoctors();
  const options=doctors.map(item=>{
    const parts=item.name.trim().split(/\s+/);
    const initials=[parts[1],parts[0]].map(part=>part?.[0]||'').join('').toLocaleUpperCase();
    return `<option value="${escapeHtml(item.id)}" data-initials="${escapeHtml(initials)}" data-name="${escapeHtml(item.name)}" data-specialty="${escapeHtml(item.specialty||'')}" ${state.form.doctorId===item.id?'selected':''}>${escapeHtml(item.name)}${item.specialty?` · ${escapeHtml(item.specialty)}`:''}</option>`;
  }).join('');
  const select=`<select data-field="doctorId" ${doctors.length?'required':'disabled'}><option value="" hidden>${doctors.length?'Выберите врача':'Врачи пока не добавлены'}</option>${options}</select>`;
  const gear='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4l.6 2.6 2 .9 2.3-1.3 2.9 2.9-1.3 2.3.9 2L24 12v3l-2.6.6-.9 2 1.3 2.3-2.9 2.9-2.3-1.3-2 .9L14 25h-4l-.6-2.6-2-.9-2.3 1.3-2.9-2.9 1.3-2.3-.9-2L0 15v-3l2.6-.6.9-2-1.3-2.3 2.9-2.9 2.3 1.3 2-.9Z" transform="translate(2 1) scale(.83)"/><circle cx="12" cy="12" r="3.3"/></svg>';
  const hint=doctors.length?'':'<small class="doctor-field-hint">Добавьте врачей вашей клиники, чтобы выбирать их в заказах.</small>';
  return `<div class="doctor-choice-field">${field(doctors.length?'Врач · обязательно':'Врач',select+hint)}<button type="button" class="text-link doctor-manage-link" data-action="doctor-manage">${doctors.length?gear+'<span>Управление врачами</span>':'Добавить врача'}</button></div>`;
}
function patientFullName(form){
  return [form.surname, form.initials, form.patronymic].map(part => (part || '').trim()).filter(Boolean).join(' ');
}
function patientStep(){const note=clinicAssistantSession.owner===portalToken()&&clinicAssistantSession.homeNote;
  return `<h2>Данные пациента</h2>${note?`<aside class="garry-patient-note"><strong>Ваш черновик заказа</strong><p>${escapeHtml(note)}</p></aside>`:''}<div class="order-type-choice"><div><h3>Тип работы</h3><p>Выберите, по какому маршруту пойдёт заказ.</p></div><div class="order-type-options"><button type="button" class="${state.form.orderType==='digital'?'selected':''}" data-action="order-type" aria-pressed="${state.form.orderType==='digital'}" data-value="digital"><strong>Цифровой</strong><small><span class="full-type">Интраоральные сканы / STL-файлы</span><span class="short-type">Сканы / STL</span></small></button><button type="button" class="${state.form.orderType==='analog'?'selected':''}" data-action="order-type" aria-pressed="${state.form.orderType==='analog'}" data-value="analog"><strong>Аналоговый</strong><small><span class="full-type">Традиционные оттиски (слепки)</span><span class="short-type">Оттиски (слепки)</span></small></button></div></div><div class="form-grid patient-fields patient-name-fields">${field('Фамилия пациента · обязательно',textInput(state.form.surname,'Фамилия','surname'))}${field('Имя пациента · обязательно',textInput(state.form.initials,'Имя','initials'))}${field('Отчество пациента · необязательно',textInput(state.form.patronymic,'Отчество','patronymic'))}</div><div class="form-grid patient-fields">${doctorChoice()}${field('Дата рождения · необязательно',datePickerControl('birth'))}</div><div class="info-note">Фамилия и имя обязательны. Отчество можно указать по желанию.</div>`}
function workChooser(){
  const cartButton=(name,added=false,needsMaterial=false)=>{
    const label=needsMaterial?'Сначала выберите материал для каждого зуба':added?'Уже в заказе':('Добавить в заказ · '+(name||state.work));
    return `<button type="button" class="work-cart-button" data-action="work-cart-add" data-value="${escapeHtml(name)}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" ${added||needsMaterial?'disabled':''}>${icon(added?'check':'cart',added?17:26)}</button>`;
  };
  const work=selectedWork();
  const prostheticCategory=workCatalog.find(item=>item.name==='Протетика');
  if(!work){
    const categories=workCatalog.filter(item=>item!==prostheticCategory).map(item=>`<button type="button" data-action="work" data-value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</button>`).join('');
    return `<div class="order-work-grid">${categories}</div>`;
  }
  if(!work.options.length)return `<div class="work-detail"><button type="button" class="work-back" data-action="work-back">← Все виды работ</button><div class="work-current"><strong>${escapeHtml(work.name)}</strong><small>Категория выбрана</small>${cartButton('',currentVariantSaved())}</div></div>`;
  const extraCategory=workCatalog.find(item=>item.name==='Дополнительные работы');
  const planningAddonNames=new Set(['Силиконовый ключ','Прозрачный силиконовый ключ']);
  const planningAddonOptions=(extraCategory?.options||[]).filter(option=>planningAddonNames.has(workOptionName(option)));
  const showProstheticAddons=allowsProstheticAddons(currentVariant())&&prostheticCategory?.options.length;
  const showPlanningAddons=work.name==='Планирование и диагностика'&&Boolean(state.workOption)&&planningAddonOptions.length;
  const showSurgicalSocketAddon=isSurgicalTemplate(currentVariant());
  const currentServiceReady=variantIsComplete(currentVariant())&&(currentVariantSaved()||currentSurgicalGuideIncluded()),savedServiceCount=orderServiceCount(state.orderVariants||[]),prostheticLimitReached=orderServiceCount(allVariants().filter(variantIsComplete))+1>10,prostheticAddonsReady=currentServiceReady&&!prostheticLimitReached,planningLimitReached=savedServiceCount+1>10,planningAddonsReady=currentServiceReady&&!planningLimitReached;
  const currentTemplateNeedsSaving=isSurgicalTemplate(currentVariant())&&['upper','lower'].some(jaw=>hasSurgicalJaw(currentVariant(),jaw)&&!(state.orderVariants||[]).some(variant=>isSurgicalTemplate(variant)&&hasSurgicalJaw(variant,jaw)));
  const surgicalSocketLimitReached=savedServiceCount+(currentTemplateNeedsSaving?1:0)>10,surgicalSocketReady=currentServiceReady&&!surgicalSocketLimitReached;
  const prostheticAddonsNote=prostheticLimitReached?'В одном заказе можно добавить не больше 10 услуг.':currentServiceReady?'':'Сначала добавьте основную услугу в корзину.';
  let prostheticAddons=showProstheticAddons?`<section class="prosthetic-addons"><div class="prosthetic-addons-heading"><h3>Дополните выбранную коронку</h3><p>Выберите комплектующие и зубы, для которых они необходимы</p></div><div class="prosthetic-addon-list">${prostheticCategory.options.map((option,index)=>{const optionName=workOptionName(option),special=promoPriceFor(prostheticCategory.name,optionName),price=Number.isFinite(special)?special:option.price;return `<button type="button" data-action="add-prosthetic-addon" data-value="${escapeHtml(optionName)}" aria-expanded="${activeProstheticAddon()?.optionName===optionName}" aria-controls="prosthetic-addon-editor-${index}" ${prostheticAddonsReady||activeProstheticAddon()?.optionName===optionName?'':'disabled'}><span class="prosthetic-addon-name"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg><span>${escapeHtml(optionName.replace('Индивидуальный Ti абатмент (Ti-включая вине)','Индивидуальный Ti-абатмент с винтом'))}</span></span><span class="prosthetic-addon-cta"><b>${promoPriceMarkup(option.price,price)}</b><small>${activeProstheticAddon()?.optionName===optionName?'Свернуть':'Выбрать зубы'}</small></span></button>${prostheticAddonEditor(optionName,index,price)}`}).join('')}</div>${prostheticAddonsNote?`<small class="prosthetic-addons-note">${prostheticAddonsNote}</small>`:''}</section>`:'';
  const planningAddons=showPlanningAddons?`<section class="prosthetic-addons planning-addons"><div class="prosthetic-addons-heading"><h3>Дополните выбранную услугу</h3><p>Добавьте ключ — он сразу попадёт в заказ отдельной услугой.</p></div><div class="prosthetic-addon-list">${planningAddonOptions.map(option=>{const optionName=workOptionName(option),special=promoPriceFor(extraCategory.name,optionName),price=Number.isFinite(special)?special:option.price;return `<button type="button" data-action="add-planning-addon" data-value="${escapeHtml(optionName)}" ${planningAddonsReady?'':'disabled'}><span class="prosthetic-addon-name"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg><span>${escapeHtml(optionName)}</span></span><span class="prosthetic-addon-cta"><b>${promoPriceMarkup(option.price,price)}</b><small>Добавить</small></span></button>`}).join('')}</div>${!currentServiceReady?'<small class="prosthetic-addons-note">Сначала добавьте основную услугу в корзину.</small>':''}${planningLimitReached?'<small class="prosthetic-addons-note">В одном заказе можно добавить не больше 10 услуг.</small>':''}</section>`:'';
  prostheticAddons=planningAddons+prostheticAddons;
  const selectedJawCount=variantJawCount(currentVariant()),socketMax=selectedJawCount*SURGICAL_SOCKETS_PER_JAW;
  const selectedJaws=['upper','lower'].filter(jaw=>hasSurgicalJaw(currentVariant(),jaw));
  const surgicalSocketBase=workCatalog.find(item=>item.name===SURGICAL_TEMPLATE_CATEGORY)?.options.find(option=>workOptionName(option)===SURGICAL_SOCKET_OPTION),surgicalSocketPrice=promoPriceFor(SURGICAL_TEMPLATE_CATEGORY,SURGICAL_SOCKET_OPTION),surgicalSocketAddon=showSurgicalSocketAddon?`<section class="prosthetic-addons surgical-socket-upsell"><div class="prosthetic-addons-heading"><h3>Добавьте гнёзда под импланты</h3><p>Шаблонов: ${selectedJawCount}. Можно указать до ${socketMax} гнёзд — до 16 на челюсть.</p></div><div class="prosthetic-addon-list">${selectedJaws.map(jaw=>`<button type="button" data-action="add-surgical-socket" data-value="${jaw}" ${surgicalSocketReady?'':'disabled'}><span class="prosthetic-addon-name"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg><span>Добавить гнездо · ${jaw==='upper'?'верхняя':'нижняя'} челюсть</span></span><span class="prosthetic-addon-cta"><b>${promoPriceMarkup(surgicalSocketBase?.price||0,Number.isFinite(surgicalSocketPrice)?surgicalSocketPrice:surgicalSocketBase?.price||0)}</b><small>Добавить</small></span></button>`).join('')}</div>${!currentServiceReady?'<small class="prosthetic-addons-note">Сначала добавьте шаблон в корзину.</small>':''}${surgicalSocketLimitReached?'<small class="prosthetic-addons-note">В одном заказе можно добавить не больше 10 услуг.</small>':''}</section>`:'';
  const visibleOptions=work.options.filter(option=>!(work.name===SURGICAL_TEMPLATE_CATEGORY&&workOptionName(option)===SURGICAL_SOCKET_OPTION));
  return `<div class="work-detail"><button type="button" class="work-back" data-action="work-back">← Все виды работ</button><div class="work-current work-category-heading"><strong>${escapeHtml(work.name)}</strong>${activePromoCode?`<small>Промокод <b>${escapeHtml(activePromoCode)}</b></small>`:''}</div><div class="work-option-list">${visibleOptions.map(option=>{const name=workOptionName(option),special=promoPriceFor(work.name,name),base=typeof option==='object'&&Number.isFinite(option.price)?option.price:null,price=Number.isFinite(special)?special:base;const selected=state.workOption===name,expanded=selected&&!state.workOptionCollapsed;
    const needsMaterial=requiresRestorationMaterial({work:work.name,workOption:name});
    const materialIncomplete=needsMaterial&&(!selected||!state.selectedTeeth.length||Boolean(restorationMaterialError([currentVariant()])));
    const supportsAddons=allowsProstheticAddons({work:work.name,workOption:name})||work.name==='Планирование и диагностика'||isSurgicalTemplate({work:work.name,workOption:name});
    return `<div class="work-price-row${selected?' selected':''}"><button type="button" class="work-price-option" ${supportsAddons?`aria-expanded="${expanded}"`:`aria-pressed="${selected}"`} data-action="work-option" data-value="${escapeHtml(name)}"><span>${escapeHtml(name)}</span><b>${Number.isFinite(price)?promoPriceMarkup(base,price):'По запросу'}</b></button>${cartButton(name,selected&&currentServiceReady,materialIncomplete)}</div>${expanded?`${needsMaterial?restorationFields():''}${prostheticAddons}${surgicalSocketAddon}`:''}`
  }).join('')}</div></div>`;
}
function variantCard(variant,index,removable=true,sockets=[],displayIndex=index){
  const pricing=estimateWithPromo(variant),estimate=pricing.amount,standardEstimate=pricing.baseAmount;
  const teethLabel=variantNeedsNoTeeth(variant)&&!variant.selectedTeeth?.length?'Не требуется':variantUsesJawSplit(variant)?(variantJawCount(variant)>1?'Верхняя и нижняя челюсти':variant.selectedTeeth?.some(tooth=>tooth<30)?'Верхняя челюсть':'Нижняя челюсть'):(variant.selectedTeeth||[]).join(', ');
  const quantity=variantQuantityOnly(variant)&&!variant.selectedTeeth?.length?`<div class="cart-quantity" role="group" aria-label="Количество: ${escapeHtml(variant.workOption)}"><button type="button" data-cart-quantity="-1" data-index="${index}" aria-label="Уменьшить количество" ${variantUnits(variant)<=1?'disabled':''}>${icon('minus',16)}</button><output aria-live="polite">${variantUnits(variant)}</output><button type="button" data-cart-quantity="1" data-index="${index}" aria-label="Увеличить количество" ${variantUnits(variant)>=99?'disabled':''}>${icon('plus',16)}</button></div>`:isSurgicalSocket(variant)?`<div class="surgical-socket-quantity" aria-label="Количество гнёзд"><button type="button" data-action="surgical-socket-quantity" data-value="-1" data-index="${index}" aria-label="Уменьшить количество гнёзд" ${variantUnits(variant)<=1?'disabled':''}>−</button><strong>${variantUnits(variant)} / ${maxSurgicalSockets(variant)}</strong><button type="button" data-action="surgical-socket-quantity" data-value="1" data-index="${index}" aria-label="Увеличить количество гнёзд" ${variantUnits(variant)>=maxSurgicalSockets(variant)?'disabled':''}>+</button></div>`:'';
  const quantityLabel=isSurgicalSocket(variant)?'Гнёзда под имплант':isSurgicalTemplate(variant)?'Количество шаблонов':'Количество';
  const priceLabel=isSurgicalTemplate(variant)&&sockets.length?'Стоимость шаблона':'Предварительно';
  const socketLines=sockets.map(({variant:socket,index:socketIndex})=>{const socketPricing=estimateWithPromo(socket),socketJaw=hasSurgicalJaw(socket,'upper')?'верхняя':'нижняя',socketEstimate=socketPricing.amount;return `<div class="surgical-socket-order-addon"><div class="surgical-socket-order-heading"><span>Дополнительные гнёзда · ${socketJaw} челюсть</span><div class="surgical-socket-quantity" aria-label="Количество гнёзд"><button type="button" data-action="surgical-socket-quantity" data-value="-1" data-index="${socketIndex}" aria-label="Уменьшить количество гнёзд" ${variantUnits(socket)<=1?'disabled':''}>−</button><strong>${variantUnits(socket)} / ${maxSurgicalSockets(socket)}</strong><button type="button" data-action="surgical-socket-quantity" data-value="1" data-index="${socketIndex}" aria-label="Увеличить количество гнёзд" ${variantUnits(socket)>=maxSurgicalSockets(socket)?'disabled':''}>+</button></div></div><div class="surgical-socket-order-price"><span>Стоимость гнёзд</span><strong>${promoPriceMarkup(socketPricing.baseAmount,socketEstimate)}</strong></div></div>`}).join('');
  const modeLabel=variantQuantityOnly(variant)?'Количество':variant.toothMode||'Одиночка';
  return `<article class="order-variant-card"><div class="order-variant-head"><span>Услуга ${displayIndex+1}</span>${removable?`<button class="order-variant-remove" data-action="remove-variant" data-value="${index}" aria-label="Удалить услугу">${icon('x',14)}</button>`:''}</div>${variantQuantityOnly(variant)&&!variant.selectedTeeth?.length?'':`<div class="order-variant-mode">${escapeHtml(modeLabel)}</div><strong>${variantNeedsNoTeeth(variant)&&!variant.selectedTeeth?.length?'Зубы не выбираются':variantUsesJawSplit(variant)?'Челюсть':'Зубы'}: ${escapeHtml(teethLabel)}</strong>`}<h3>${escapeHtml(variant.work||'')}</h3>${variant.workOption?`<p>${escapeHtml(variant.workOption.replace('Индивидуальный Ti абатмент (Ti-включая вине)','Индивидуальный Ti-абатмент с винтом'))}</p>`:''}${socketLines}<dl>${restorationMaterialLabel(variant)?`<div><dt>Материал</dt><dd>${escapeHtml(restorationMaterialLabel(variant))}</dd></div>`:''}${variant.implantSystem?`<div><dt>Система</dt><dd>${escapeHtml(variant.implantSystem)}</dd></div>`:''}<div><dt>${quantityLabel}</dt><dd>${quantity||variantUnits(variant)}</dd></div><div><dt>${priceLabel}</dt><dd>${promoPriceMarkup(standardEstimate,estimate)}</dd></div></dl></article>`;
}
function orderDraft(){
  const current=currentVariant(),complete=variantIsComplete(current),currentIncluded=currentSurgicalGuideIncluded(),cards=allVariants().filter(variantIsComplete);
  if(!cards.length)return `<aside class="order-draft"><button type="button" class="mobile-order-summary" data-action="mobile-cart-toggle" aria-expanded="false"><span><strong>Ваш заказ</strong><small>Пока пусто</small></span><strong>＋</strong></button><h2>Ваш заказ</h2><div class="order-draft-empty">${icon('orders',24)}<strong>Выберите нужные зубы и работу</strong><span>Чтобы добавить услугу, нажмите корзинку справа от цены.</span></div></aside>`;
  const groupedCards=groupSurgicalSockets(cards),serviceCount=groupedCards.length;
  const threshold=Number.isFinite(Number(deliverySettings.freeThreshold))?Number(deliverySettings.freeThreshold):4000,fee=Number.isFinite(Number(deliverySettings.fee))?Number(deliverySettings.fee):500;
  return `<aside class="order-draft"><button type="button" class="mobile-order-summary" data-action="mobile-cart-toggle" aria-expanded="false"><span><strong>Ваш заказ</strong><small>${serviceCount} ${serviceCount===1?'услуга':'услуги'}</small></span><strong>${totalOrderEstimateText()}</strong><span class="mobile-cart-chevron" aria-hidden="true">⌃</span></button><div class="order-draft-title"><h2>Ваш заказ</h2><span>${serviceCount}/10 услуг</span></div><div class="order-variants">${groupedCards.map(({variant,index,sockets},serviceIndex)=>variantCard(variant,index,true,sockets,serviceIndex)).join('')}</div>${complete&&currentVariantSaved()&&!currentIncluded&&serviceCount<10?`<button class="order-variant-add" data-action="add-variant">＋ Заказать ещё</button>`:''}${promoSummaryMarkup()}<div class="order-delivery-row"><span>Доставка</span><strong>${deliveryFeeText()}</strong></div>${urgencySummaryMarkup()}<div class="order-total"><span>Итого с доставкой</span><strong>${totalOrderEstimateText()}</strong></div><small class="order-total-note">Доставка ${rubles(fee)} при сумме услуг меньше ${rubles(threshold)}. От ${rubles(threshold)} — бесплатно.</small></aside>`;
}
function bridgeSelectionText(){if(state.toothMode!=='Мост')return state.selectedTeeth.length?`Выбрано: ${state.selectedTeeth.join(', ')}`:'Нажмите на нужные зубы';if(state.bridgeStart)return `Начало моста: ${state.bridgeStart}. Выберите последний зуб на этой челюсти`;if(state.bridgeRanges.length)return `Мосты: ${state.bridgeRanges.map(range=>`${range[0]}–${range.at(-1)}`).join(', ')}`;return 'Выберите первый и последний зуб моста'}
function jawSelectionText(){const teeth=currentVariant().selectedTeeth,upper=upperTeeth.every(tooth=>teeth.includes(tooth)),lower=lowerTeeth.every(tooth=>teeth.includes(tooth));return upper&&lower?'Выбраны верхняя и нижняя челюсти':upper?'Верхняя челюсть':lower?'Нижняя челюсть':'Выберите челюсть'}
function mobileToothPicker(){return '';}
function teethStep(){const work=selectedWork(),noTeeth=currentNeedsNoTeeth(),jawWork=currentUsesJawSplit();let toothPicker;
  if(noTeeth)toothPicker=`<section class="tooth-picker tooth-picker-no-teeth"><h2>Зубы</h2><div class="no-teeth-note">Для этой услуги номера зубов не выбираются.</div></section>`;
  else toothPicker=`<section class="tooth-picker"><h2>${jawWork?'Выберите челюсть':'Выберите зубы'}</h2>${jawWork?`<div class="jaw-choice"><button type="button" class="${upperTeeth.every(tooth=>state.selectedTeeth.includes(tooth))?'selected':''}" data-action="jaw-toggle" data-value="upper">Верхняя челюсть</button><button type="button" class="${lowerTeeth.every(tooth=>state.selectedTeeth.includes(tooth))?'selected':''}" data-action="jaw-toggle" data-value="lower">Нижняя челюсть</button></div>`:`<div class="tooth-mode">${['Одиночка','Мост','Челюсть'].map(mode=>`<button type="button" aria-pressed="${state.toothMode===mode}" class="${state.toothMode===mode?'selected':''}" data-action="tooth-mode" data-value="${mode}">${mode}</button>`).join('')}</div><div class="desktop-tooth-chart">${toothChart(true,state.selectedTeeth,state.bridgeRanges)}</div>${mobileToothPicker()}`}<div class="selected-teeth"><strong>${jawWork?jawSelectionText():bridgeSelectionText()}</strong>${state.selectedTeeth.length?'<button class="clear" data-action="clear-teeth">Очистить</button>':''}</div></section>`;
  if(jawWork)toothPicker=`<section class="tooth-picker jaw-picker"><h2>Выберите челюсть</h2><div class="tooth-mode jaw-mode"><span>Челюсть</span></div><div class="desktop-tooth-chart">${toothChart(true,currentVariant().selectedTeeth)}</div><div class="selected-teeth"><strong>${state.selectedTeeth.length?jawSelectionText():'Нажмите на любой зуб нужной челюсти'}</strong>${state.selectedTeeth.length?'<button class="clear" data-action="clear-teeth">Очистить</button>':''}</div></section>`;
  return `<div class="order-builder">${toothPicker}<section class="work-picker"><div class="work-picker-title"><div><h2>Что нужно сделать?</h2><p>${work?.options.length?'Уточните вариант исполнения':state.work?'Категория выбрана':'Выберите вид работы из списка'}</p></div></div>${workChooser()}</section>${orderDraft()}</div>`}
const uploadPreviewUrls=new WeakMap();
function uploadPreview(file){
  if(!/\.(?:jpg|jpeg|png|webp)$/i.test(file?.name||''))return '';
  if(!uploadPreviewUrls.has(file))uploadPreviewUrls.set(file,URL.createObjectURL(file));
  return uploadPreviewUrls.get(file);
}
function releaseUploadPreview(file){const url=uploadPreviewUrls.get(file);if(url)URL.revokeObjectURL(url);uploadPreviewUrls.delete(file)}
function draftFileStatus(item){
  if(item.status==='success')return 'Загружен';
  if(item.status==='error')return item.error;
  if(item.status==='waiting')return 'В очереди';
  if(item.progress===99)return 'Проверяем файл…';
  return `${item.progress}%`;
}
function draftFileStateMarkup(item){
  const loading=item.status==='uploading'||item.status==='waiting';
  return `<span data-draft-file-label>${escapeHtml(draftFileStatus(item))}</span>${loading?`<progress max="100" value="${item.progress}" aria-label="Загрузка ${escapeHtml(item.file.name)}"></progress>`:''}${item.status==='error'?`<button type="button" data-action="retry-draft-file" data-value="${item.id}">Повторить</button>`:''}`;
}
function attachmentTiles({includeAdd=true}={}){
  const tiles=state.uploaded.map(item=>{
    const {file}=item,preview=uploadPreview(file);
    const extension=(file.name.split('.').pop()||'FILE').toUpperCase().slice(0,5);
    const size=file.size>=1024*1024?`${(file.size/1024/1024).toFixed(1)} МБ`:`${Math.max(1,Math.ceil(file.size/1024))} КБ`;
    const media=preview?`<img src="${preview}" loading="lazy" decoding="async" alt="">`:`<span class="attachment-file-icon" aria-hidden="true">${escapeHtml(extension)}</span>`;
    return `<div class="attachment draft-attachment" data-draft-file="${item.id}">${media}<div class="draft-attachment-meta"><span class="attachment-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span><small>${size}</small><div class="draft-attachment-state" data-status="${item.status}">${draftFileStateMarkup(item)}</div></div><button type="button" aria-label="Удалить файл ${escapeHtml(file.name)}" data-action="remove-file" data-value="${item.id}">×</button></div>`;
  }).join('');
  return `<div class="attachment-grid draft-attachments">${tiles}${includeAdd?`<label class="attachment-add" title="Добавить файлы">${icon('plus',20)}<span>Добавить файлы</span><input type="file" id="upload-input" accept="*/*" multiple hidden></label>`:''}</div>`;
}
function draftSubmitMessage(){
  if(state.uploaded.some(item=>item.status==='error'))return 'Повторите загрузку файлов с ошибкой или удалите их.';
  if(state.uploaded.some(item=>item.status!=='success'))return 'Оформление будет доступно после загрузки всех файлов.';
  return '';
}
function draftTotals(){
  const files=state.uploaded;
  const done=files.filter(item=>item.status==='success').length;
  const size=files.reduce((sum,item)=>sum+item.file.size,0);
  const sent=files.reduce((sum,item)=>sum+item.file.size*(item.status==='error'?0:item.progress),0);
  const percent=done===files.length?100:Math.min(99,Math.floor(sent/(size||1)));
  const label=done===files.length?'Файлы загружены':files.some(item=>['waiting','uploading'].includes(item.status))?'Загрузка файлов…':'Ошибка загрузки';
  return {percent,label,count:done+' из '+files.length};
}
function draftUploadSummary(){
  const {percent,label}=draftTotals();
  return `<div class="draft-summary">
    <div class="draft-art" aria-hidden="true"></div>
    <strong>${label}</strong>
    <div><progress max="100" value="${percent}" aria-label="Общая загрузка файлов"></progress><b>${percent}%</b></div>
  </div>`;
}
function syncClinicDraftFile(item,progressOnly=false){
  const summary=document.querySelector('.draft-summary');
  if(summary){
    const {percent,label,count}=draftTotals();
    summary.querySelector('progress').value=percent;
    summary.querySelector('b').textContent=percent+'%';
    summary.querySelector('strong').textContent=label;
    document.querySelector('[data-upload-count]').textContent=count;
  }
  const control=document.querySelector(`[data-draft-file="${item.id}"] .draft-attachment-state`);
  if(progressOnly){
    if(control){control.querySelector('[data-draft-file-label]').textContent=draftFileStatus(item);control.querySelector('progress').value=item.progress}
    return;
  }
  if(control){control.dataset.status=item.status;control.innerHTML=draftFileStateMarkup(item)}
  const button=document.querySelector('[data-clinic-draft-submit]'),hint=document.querySelector('[data-clinic-draft-hint]');
  if(button&&hint){const message=draftSubmitMessage();button.disabled=Boolean(message);hint.textContent=message}
}
function queueClinicDraftFiles(files){
  const rejected=[],before=state.uploaded.length;
  const fileKey=file=>JSON.stringify([file.name,file.size,file.lastModified]);
  const known=new Set(state.uploaded.map(item=>fileKey(item.file)));
  for(const file of files){
    if(!isClinicDraftFileAllowed(file)){rejected.push(file.name);continue}
    const key=fileKey(file);
    if(known.has(key))continue;
    known.add(key);
    state.uploaded.push({id:crypto.randomUUID(),file,progress:0,status:'waiting',error:''});
  }
  render();
  if(rejected.length)notify(`Пропущено файлов: ${rejected.length} (${rejected.slice(0,3).join(', ')}${rejected.length>3?'…':''}). Проверьте формат файлов. Пустые файлы загрузить нельзя.`);
  if(files.length&&!rejected.length&&state.uploaded.length===before)notify('Эти файлы уже в списке заказа.');
  pumpClinicDraftUploads();
}
let activeClinicDraftUploads=0;
function pumpClinicDraftUploads(){
  for(const item of state.uploaded.filter(file=>file.status==='waiting').slice(0,Math.max(0,3-activeClinicDraftUploads)))void startClinicDraftUpload(item);
}
async function startClinicDraftUpload(item){
  const controller=new AbortController();
  item.controller=controller;item.status='uploading';item.progress=0;activeClinicDraftUploads++;
  syncClinicDraftFile(item);
  try{
    const {file,expiresAt,alreadyRecorded}=await uploadClinicDraftFile(item.file,{signal:controller.signal,pendingId:item.pendingId,onPrepared:id=>{item.pendingId=id},onProgress:progress=>{
      if(controller.signal.aborted||item.progress===progress)return;
      item.progress=progress;syncClinicDraftFile(item,true);
    }});
    if(controller.signal.aborted){void discardClinicDraftFile(file.id).catch(()=>{});return}
    item.alreadyRecorded=Boolean(alreadyRecorded);
    delete item.pendingId;item.uploadId=file.id;item.expiresAt=Date.parse(expiresAt);item.status='success';item.progress=100;
  }catch(error){
    if(!controller.signal.aborted){item.status='error';item.error=error.message||'Не удалось загрузить файл'}
  }finally{
    delete item.controller;activeClinicDraftUploads--;
    if(!controller.signal.aborted)syncClinicDraftFile(item);
    pumpClinicDraftUploads();
    if(!controller.signal.aborted&&state.uploaded.includes(item)&&!state.uploaded.some(file=>['waiting','uploading'].includes(file.status)))notify(uploadSummary(state.uploaded));
  }
}
function releaseClinicDraftFile(item,{attached=false}={}){
  item.controller?.abort();
  const discardId=item.uploadId||item.pendingId;
  if(discardId&&!attached)void discardClinicDraftFile(discardId).catch(()=>{});
  releaseUploadPreview(item.file);
}
function draftNeedsShade(){
  return allVariants().filter(variantIsComplete).some(requiresRestorationShade);
}
function syncDraftShade(){
  state.form.shade=normalizeOrderShade(allVariants().filter(variantIsComplete),state.form.shade);
  return state.form.shade;
}
function restorationFields(){
  const current=currentVariant();
  const materials=current.restorationMaterialsByTooth||{};
  const hint=current.selectedTeeth.length?'Отметьте зубы под нужным материалом.':state.selectedTeeth.length?'Для выбранных зубов уже указана реставрация. Выберите свободные зубы.':'Выберите зубы на зубной формуле.';
  const cards=current.selectedTeeth.length?restorationMaterials.map(name=>{
    const teeth=current.selectedTeeth.map(tooth=>{
      const checked=(materials[tooth]||current.restorationMaterial)===name;
      return `<label class="material-tooth"><input type="radio" name="material-tooth-${tooth}" data-restoration-tooth="${tooth}" value="${escapeHtml(name)}" aria-label="Зуб ${tooth} · ${escapeHtml(name)}" ${checked?'checked':''}><span>${tooth}</span></label>`;
    }).join('');
    return `<div class="restoration-material-card"><strong>${escapeHtml(name)}</strong><div class="prosthetic-tooth-options">${teeth}</div></div>`;
  }).join(''):'';
  return `<section class="prosthetic-addons"><div class="prosthetic-addons-heading"><h3>Материал реставрации</h3><p>${hint}</p></div>${cards?`<div class="prosthetic-addon-list">${cards}</div>`:''}</section>`;
}
function extraStep(){
  const picker=`<label class="btn outline"><span>${state.uploaded?.length?'+ Добавить ещё файлы':'Выбрать файлы'}</span><input type="file" id="upload-input" aria-describedby="order-file-limit" multiple></label>`;
  syncDraftShade();
  const deadline=field('Желаемый срок готовности',`<div class="order-deadline-choice">${datePickerControl('due')}
    <button type="button" class="btn outline urgency-choice ${state.form.urgent?'selected':''}" data-action="urgent-open">${state.form.urgent?'Срочная работа +'+currentUrgencyPercent()+'%':'Срочная работа'}</button>
    </div>${state.form.urgent?'<small class="hint">Срок будет подтверждён главным техником.</small>':''}`);
  const comment=field('Комментарий к заказу',`<textarea rows="4" data-field="comment" placeholder="Напишите пожелания, особенности, дополнительные инструкции...">${escapeHtml(state.form.comment)}</textarea>`);
  return `<h2>Дополнительная информация</h2>
    <div class="extra-fields order-extra-layout">
      ${deadline}
      <div class="order-extra-column order-shade-material">${field(draftNeedsShade()?'Цвет / оттенок · обязательно':'Цвет / оттенок',draftNeedsShade()?shadeSelectInput():`<span class="shade-locked"><input value="Не требуется" aria-label="Цвет / оттенок" readonly disabled>${icon('lock',17)}</span>`)}</div>
      <div class="field"><span>Файлы заказа — сканы, КТ и фото</span>
        <div class="upload-zone clinic-scan-picker">
          ${state.uploaded?.length?draftUploadSummary():`${icon('upload',24)}<div class="clinic-scan-actions">${picker}</div>
          <small>Или перетащите сюда несколько файлов</small>`}
        </div>
      </div>
      ${state.uploaded?.length?`<div class="field draft-file-list">
        <span>Загружено файлов <b data-upload-count>${draftTotals().count}</b></span>
        ${attachmentTiles({includeAdd:false})}
        <div class="clinic-scan-actions">${picker}</div>
      </div>`:''}
      <small id="order-file-limit" class="hint">Сканы, фотографии и архивы можно добавлять в несколько приёмов.</small>
      <div class="draft-comment">${comment}</div>
    </div>${urgentWorkDialog()}`;
}
function urgentWorkDialog(){
  if(!state.urgentDialog)return '';
  return `<div class="urgent-work-backdrop"><section class="urgent-work-dialog" role="dialog" aria-modal="true" aria-labelledby="urgent-work-title" aria-describedby="urgent-work-hint"><header><h2 id="urgent-work-title">Срочная работа</h2><button type="button" class="urgent-work-close" data-action="urgent-cancel" aria-label="Закрыть">${icon('x',20)}</button></header><div class="urgent-work-body"><p id="urgent-work-hint">Выберите желаемый срок. Главный техник подтвердит его или предложит другую дату.</p><div class="urgent-work-price"><span>Наценка за срочность</span><strong>+${currentUrgencyPercent()}%</strong></div>${datePickerControl('urgentDue')}</div><div class="urgent-work-actions">${state.form.urgent?'<button type="button" class="btn outline" data-action="urgent-remove">Обычный срок</button>':'<button type="button" class="btn outline" data-action="urgent-cancel">Отмена</button>'}<button type="button" class="btn primary" data-action="urgent-apply" ${dateValueParts(state.form.urgentDue)&&state.form.urgentDue>=isoDateLocal(new Date())?'':'disabled'}>Применить</button></div></section></div>`;
}
document.addEventListener('keydown',event=>{if(!state.urgentDialog)return;if(event.key==='Escape'){state.urgentDialog=false;state.datePickerOpen=false;render()}if(event.key==='Tab'){const controls=[...document.querySelectorAll('.urgent-work-dialog button:not([disabled]),.urgent-work-dialog input')],first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}}});
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action^="urgent-"]');
  const backdrop=state.urgentDialog&&event.target.matches?.('.urgent-work-backdrop');
  if(!target&&!backdrop)return;
  event.preventDefault();event.stopImmediatePropagation();
  const action=backdrop?'urgent-cancel':target.dataset.action;
  if(action==='urgent-open'){state.form.urgentDue=state.form.due>=isoDateLocal(new Date())?state.form.due:'';state.urgentDialog=true;state.datePickerField='urgentDue';state.datePickerOpen=true;state.datePickerYearOpen=false;state.datePickerMonth=state.form.due?.slice(0,7)||isoDateLocal(new Date()).slice(0,7)}
  if(action==='urgent-cancel')state.urgentDialog=false;
  if(action==='urgent-apply'){if(!dateValueParts(state.form.urgentDue)||state.form.urgentDue<isoDateLocal(new Date()))return;state.form.due=state.form.urgentDue;state.form.urgent=true;state.urgentDialog=false}
  if(action==='urgent-remove'){state.form.urgent=false;state.form.due='';state.urgentDialog=false}
  if(!state.urgentDialog)state.datePickerOpen=false;
  render();
  if(typeof queueMicrotask==='function')queueMicrotask(()=>document.querySelector(state.urgentDialog?'.urgent-work-dialog .date-picker-trigger':'[data-action="urgent-open"]')?.focus());
});
function confirmStep(){
  const variants=allVariants().filter(variantIsComplete),groups=groupSurgicalSockets(variants),teeth=[...new Set(variants.flatMap(variant=>variant.selectedTeeth||[]))].sort((a,b)=>a-b),orderCount=1;
  const serviceRows=groups.map(({variant,sockets},index)=>{
    const serviceTeeth=variant.selectedTeeth||[],socketDetails=sockets.map(({variant:socket})=>`${variantUnits(socket)} доп. гнёзд · ${hasSurgicalJaw(socket,'upper')?'верхняя':'нижняя'} челюсть · ${rubles(variantEstimate(socket))}`).join('; ');
    const serviceItems=[variant,...sockets.map(item=>item.variant)],serviceTotal=serviceItems.reduce((sum,item)=>sum+(variantEstimate(item)||0),0),serviceStandardTotal=serviceItems.reduce((sum,item)=>sum+(standardVariantEstimate(item)||0),0);
    const target=variantNeedsNoTeeth(variant)&&!serviceTeeth.length?'Без выбора зубов':variantUsesJawSplit(variant)?(variantJawCount(variant)>1?'Верхняя и нижняя челюсти':serviceTeeth.some(tooth=>tooth<30)?'Верхняя челюсть':'Нижняя челюсть'):'';
    const teethLabel=serviceTeeth.length?'Зубы: '+serviceTeeth.join(', '):target?'':'Зубы не выбраны';
    return `<div class="confirmation-service-row"><span>Услуга ${index+1} · ${escapeHtml(variant.work)}</span><strong>${escapeHtml(variant.workOption||variant.work)}</strong><b class="service-price">${promoPriceMarkup(serviceStandardTotal,serviceTotal)}</b><small>${escapeHtml([target,teethLabel,socketDetails].filter(Boolean).join(' · '))}</small>${variant.implantSystem?`<small>Система: ${escapeHtml(variant.implantSystem)}</small>`:''}${restorationMaterialLabel(variant)?`<small>Материал: ${escapeHtml(restorationMaterialLabel(variant))}</small>`:''}</div>`;
  }).join('');
  const allTeeth=[...new Set(variants.flatMap(variant=>variant.selectedTeeth||[]))].sort((a,b)=>a-b);
  return `<h2>Проверьте данные заказа</h2><div class="confirmation"><div>${allTeeth.length?toothChart(false,allTeeth,[]):`<div class="no-teeth-confirmation">Номера зубов не требуются</div>`}</div><div class="summary-list"><div><span>Пациент</span><strong>${escapeHtml(patientFullName(state.form))}</strong></div><div><span>Врач</span><strong>${escapeHtml(activeClinicDoctors().find(item=>item.id===state.form.doctorId)?.name||'Не указан')}</strong></div>${state.form.birth?`<div><span>Дата рождения</span><strong>${escapeHtml(state.form.birth.split('-').reverse().join('.'))}</strong></div>`:''}<div><span>Тип работы</span><strong>${state.form.orderType==='analog'?'Аналоговый':'Цифровой'}</strong></div><div><span>Заказы</span><strong>${orderCount}</strong></div><div><span>Услуги</span><strong>${groups.length}</strong></div><div><span>Зубы</span><strong>${escapeHtml(allTeeth.join(', ')||'Не выбираются')}</strong></div>${serviceRows}${activePromoCode?`<div><span>Промокод</span><strong>${escapeHtml(activePromoCode)}</strong></div>`:''}<div><span>Желаемый срок</span><strong>${escapeHtml(state.form.due?state.form.due.split('-').reverse().join('.'):orderDateLabel(''))}</strong></div>${promoSummaryMarkup()}<div><span>Услуги без доставки</span><strong>${escapeHtml(serviceSubtotalText())}</strong></div><div><span>Доставка</span><strong>${escapeHtml(deliveryFeeText())}</strong></div>${urgencySummaryMarkup()}<div class="review-total"><span>Итого с доставкой</span><strong>${escapeHtml(totalOrderEstimateText())}</strong></div><div><span>Цвет</span><strong>${escapeHtml(normalizeOrderShade(variants,state.form.shade))}</strong></div><div><span>Комментарий</span><strong>${escapeHtml(state.form.comment||'—')}</strong></div><div><span>Файлы</span><strong>${state.uploaded.length}</strong></div>${attachmentTiles()}</div></div>`;
}
function phoneStepper(){
  const labels=['Пациент','Работа','Детали','Проверка'];
  return `<nav class="cp-steps" aria-label="Шаг ${state.step+1} из ${steps.length}">${labels.map((label,i)=>
    `<button type="button" data-step="${i}" ${state.step===i?'aria-current="step"':state.step<i?'disabled':''}>${label}</button>`).join('')}</nav>`;
}
function newOrder(){
  syncDraftShade();
  clinicPricingMarkupPending=false;
  const phone=clinicMobileUI.mobileClinic;
  const previousStep=document.querySelector('.cp-new')?.dataset.wizardStep;
  if(phone&&previousStep!==String(state.step))state.toast='';
  const previousBuilder=state.step===1?document.querySelector('.order-builder-wizard'):null;
  const scrollPosition=previousBuilder?{left:window.scrollX,top:window.scrollY}:null;
  // Keep enough page height to preserve the viewport when a long service list closes.
  const builderHeight=previousBuilder?previousBuilder.getBoundingClientRect().height:0;
  const body=[patientStep,teethStep,extraStep,confirmStep][state.step](),final=state.step===3;
  shell(`${phone?`<div class="cp-new" data-wizard-step="${state.step}">`:''}<div class="order-flow-heading">${title(state.step===1?'Зубы и работа':state.step===2?'Дополнительные параметры':state.step===3?'Подтверждение':'Новый заказ')}</div>${phone?phoneStepper():stepper()}<section class="wizard order-flow ${state.step===1?'order-builder-wizard':''}" ${builderHeight?`style="min-height:${builderHeight}px"`:''}>${body}<div class="wizard-actions">${state.step>0?button('Назад','previous','outline'):''}${final?`<div class="draft-submit"><span class="hint" aria-live="polite" data-clinic-draft-hint>${draftSubmitMessage()}</span>${button('Создать заказ','next','primary',`type="button" data-clinic-draft-submit ${draftSubmitMessage()?'disabled':''}`)}</div>`:button('Далее →','next')}</div></section>${phone?'</div>':''}`);
  if(phone&&previousStep!==String(state.step))window.scrollTo({top:0,behavior:'instant'});
  else if(scrollPosition)window.scrollTo({...scrollPosition,behavior:'instant'});
  refreshClinicPricing();
}
function isoDate(value){const match=String(value||'').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);return match?`${match[3]}-${match[2]}-${match[1]}`:''}
function clientRequestControl(order,field){
  if(field==='patient')return `<label>Новое ФИО<input name="value" required value="${escapeHtml(order.patient||'')}" placeholder="Фамилия Имя Отчество"></label>`;
  if(field==='birth')return `<label>Новая дата рождения<input name="value" type="date" max="${isoDateLocal(new Date())}" required value="${escapeHtml(order.birth||'')}"></label>`;
  if(field==='teeth')return `<label>Номера зубов<input name="value" required value="${escapeHtml((order.teeth||[]).join(', '))}" placeholder="Например: 11, 12, 21"></label>`;
  if(field==='mode')return `<label>Новый режим<select name="value" required><option value="single" ${order.toothMode==='Одиночка'?'selected':''}>Одиночка</option><option value="bridge" ${order.toothMode==='Мост'?'selected':''}>Мост</option><option value="upper" ${order.toothMode==='Челюсть'&&(order.teeth||[]).some(tooth=>tooth<30)?'selected':''}>Верхняя челюсть</option><option value="lower" ${order.toothMode==='Челюсть'&&(order.teeth||[]).some(tooth=>tooth>30)?'selected':''}>Нижняя челюсть</option></select></label>`;
  if(field==='service')return `<label>Новая услуга<select name="value" required>${workCatalog.filter(category=>category.options.length).map(category=>`<optgroup label="${escapeHtml(category.name)}">${category.options.map(option=>`<option value="${escapeHtml(`${category.name}|||${option.name}`)}" ${order.work===category.name&&order.material===option.name?'selected':''}>${escapeHtml(option.name)} · ${rubles(option.price)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  if(field==='date')return `<label>Новый срок<input name="value" type="date" required value="${escapeHtml(isoDate(order.date))}"></label>`;
  if(field==='shade')return `<label>Новый цвет<input name="value" required value="${escapeHtml(order.shade||'')}" placeholder="Например: A2"></label>`;
  return `<label>Новый комментарий<textarea name="value" required minlength="3" rows="4" placeholder="Введите новый комментарий">${escapeHtml(order.comment||'')}</textarea></label>`;
}
function clientRequestDialog(order){
  if(state.clientRequest?.orderId!==order.id)return '';
  if(state.clientRequest.type==='cancel')return `<div class="tech-dialog-backdrop"><section class="tech-dialog client-request-dialog" role="dialog" aria-modal="true"><h2>Запросить отмену заказа</h2><p>Заказ отменится после подтверждения главным техником.</p><form id="clinic-client-request-form"><input type="hidden" name="type" value="cancel"><label>Причина отмены<textarea name="reason" required minlength="3" rows="4" placeholder="Коротко укажите причину"></textarea></label><div class="order-rework-actions"><button type="button" class="btn outline" data-action="client-request-close">Назад</button><button type="submit" class="btn primary">Отправить запрос</button></div></form></section></div>`;
  return `<div class="tech-dialog-backdrop"><section class="tech-dialog client-request-dialog" role="dialog" aria-modal="true"><h2>Запросить правку</h2><p>Главный техник рассмотрит запрос и согласует изменения.</p><form id="clinic-client-request-form"><input type="hidden" name="type" value="edit"><label>Что нужно изменить<textarea name="reason" required minlength="3" maxlength="1900" rows="4" placeholder="Опишите, что нужно изменить в заказе"></textarea></label><div class="order-rework-actions"><button type="button" class="btn outline" data-action="client-request-close">Назад</button><button type="submit" class="btn primary">Отправить запрос</button></div></form></section></div>`;
}
const orderUploadAccept='*/*';
function orderUploadDialog(){
  const dialog=state.orderUpload;
  if(!dialog||dialog.orderId!==state.orderId)return '';
  const rows=dialog.files.map((item,index)=>`<article class="upload-progress-file ${item.status}" data-upload-row="${index}"><div><strong>${escapeHtml(item.file.name)}</strong><small data-upload-label>${item.status==='success'?uploadedFileLabel(item):item.status==='error'?escapeHtml(item.error||'Не удалось загрузить'):item.status==='uploading'?`Загрузка · ${item.progress}%`:'Ожидает загрузки'}</small></div>${!dialog.uploading&&item.status!=='success'?`<button type="button" class="upload-queue-remove" data-action="order-upload-remove" data-index="${index}" aria-label="Убрать файл ${escapeHtml(item.file.name)}">${icon('x',16)}</button>`:''}<div class="upload-progress-track"><i data-upload-bar style="width:${item.progress}%"></i></div></article>`).join('');
  const total=dialog.files.length?Math.floor(dialog.files.reduce((sum,item)=>sum+item.progress,0)/dialog.files.length):0;
  const finished=dialog.files.length&&dialog.files.every(item=>['success','error'].includes(item.status));
  return `<div class="tech-dialog-backdrop order-upload-backdrop"><section class="tech-dialog order-upload-dialog" role="dialog" aria-modal="true" aria-labelledby="order-upload-title"><button class="tech-dialog-close" data-action="order-upload-close" aria-label="Закрыть">×</button><span class="upload-dialog-eyebrow">ЯНДЕКС ДИСК</span><h2 id="order-upload-title">Загрузка файлов заказа</h2><p>Перетащите файлы сюда или выберите их. Загрузка начнётся сразу.</p><label class="upload-dialog-picker ">${icon('upload',22)}<span>${dialog.files.length?'Добавить другие файлы':'Выбрать файлы'}</span><input type="file" id="order-upload-dialog-input" accept="${orderUploadAccept}" multiple hidden ></label>${dialog.message&&!dialog.uploading?`<p class="order-upload-result" role="status">${escapeHtml(dialog.message)}</p>`:''}${!dialog.uploading&&dialog.files.some(item=>item.status==='error')?`<button type="button" class="btn outline" data-action="order-upload-start">Повторить файлы с ошибкой</button>`:''}${dialog.files.length?`<div class="upload-overall"><span>Общий прогресс</span><strong data-upload-total>${total}%</strong><div class="upload-progress-track"><i data-upload-total-bar style="width:${total}%"></i></div></div><div class="upload-progress-list">${rows}</div>`:''}${finished&&!dialog.uploading?'<button type="button" class="btn outline upload-dialog-done" data-action="order-upload-close">Готово</button>':''}</section></div>`;
}
function syncOrderUploadProgress(index){
  const dialog=state.orderUpload,row=document.querySelector(`[data-upload-row="${index}"]`);
  if(!dialog||!row)return;
  const item=dialog.files[index],label=row.querySelector('[data-upload-label]'),bar=row.querySelector('[data-upload-bar]');
  row.className=`upload-progress-file ${item.status}`;
  if(label)label.textContent=item.status==='success'?uploadedFileLabel(item):item.status==='error'?(item.error||'Не удалось загрузить'):item.status==='uploading'?`Загрузка · ${item.progress}%`:'Ожидает загрузки';
  if(bar)bar.style.width=`${item.progress}%`;
  const total=Math.floor(dialog.files.reduce((sum,file)=>sum+file.progress,0)/dialog.files.length);
  const totalLabel=document.querySelector('[data-upload-total]'),totalBar=document.querySelector('[data-upload-total-bar]');
  if(totalLabel)totalLabel.textContent=`${total}%`;
  if(totalBar)totalBar.style.width=`${total}%`;
}
function queueOrderUpload(selected){
  const dialog=state.orderUpload??={orderId:state.orderId,files:[]};
  if(appendUploadQueue(dialog,selected))notify('Проверьте формат файлов. Пустые файлы загрузить нельзя.');
  render();
  return startOrderUpload(false);
}
async function startOrderUpload(retry=true){
  const dialog=state.orderUpload;if(!dialog)return;

  const row=index=>{if(state.orderUpload===dialog)syncOrderUploadProgress(index)};
  const processed=await drainOrderUploads(dialog,{retry,render,row,
    transfer:(item,index)=>uploadOrderFile(dialog.orderId,item.file,{onProgress:progress=>{item.progress=progress;row(index)}}),
    refresh:async()=>{
      const result=await loadOrderFiles(dialog.orderId).catch(()=>null);
      if(result&&state.orderId===dialog.orderId){state.orderFiles=result.files||[];state.orderFolderUrl=result.folderUrl||''}
    }
  });
  if(!processed)return;
  dialog.message=uploadSummary(dialog.files);

  notify(dialog.message);
}
function createdOrderHistoryMarkup(order,event){
  if(event.action!=='order_created')return '';
  const summary=orderEventSummary(order,event),separator=summary.lastIndexOf(' · ');
  const patient=separator>=0?summary.slice(separator+3).trim():'';
  const savedWork=separator>=0?summary.slice(0,separator).trim():summary;
  const variants=Array.isArray(order.variants)?order.variants:[];
  const services=savedWork===orderWorkLabel(order)&&variants.length
    ?variants.map(variant=>String(variant.workOption||variant.material||variant.work||'').trim()).filter(Boolean)
    :[savedWork].filter(Boolean);
  return `<div class="order-history-content"><strong>Заказ создан</strong>${patient?`<p class="order-history-patient">Пациент: ${escapeHtml(patient)}</p>`:''}${services.length?`<ul class="order-history-services">${services.map(service=>`<li>${escapeHtml(service)}</li>`).join('')}</ul>`:''}</div>`;
}
function animateCadCrown(canvas){
  const paint=createCrownRenderer(canvas);
  function draw(now){
    if(!document.hidden)paint(now);
  }
  runCrownAnimation(canvas,draw);
}
function mountAnar(loading){
  mountCadArtwork(loading,animateCadCrown);
}
function mountClinicCadPreview(){
  const stage=document.querySelector('.cad-preview-dialog .cad-stage');
  const loading=stage?.querySelector('.cad-loading');
  if(!loading)return;
  mountAnar(loading);
  const preview=state.cadPreview;
  if(preview?.url)stage.closest('section').querySelector('#cad-preview-title').textContent=preview.name;
  showCadFrame(stage,preview?.url,'cad-preview-frame');
}
function phoneService({variant,sockets},index){
  const teeth=variant.selectedTeeth,ranges=variant.bridgeRanges;
  const prices=[variant,...sockets.map(item=>item.variant)].map(variantEstimate);
  const amount=prices.every(Number.isFinite)?rubles(prices.reduce((a,b)=>a+b,0)):'Уточняется';
  const row=(name,value)=>value?`<div><dt>${name}</dt><dd>${escapeHtml(value)}</dd></div>`:'';
  const work=variant.work||'Работа';
  return `<article class="cp-service">
    <div class="cp-service-title"><span>Услуга ${index+1}</span><strong>${escapeHtml(amount)}</strong></div>
    <h4>${escapeHtml(work)}</h4>
    ${variant.workOption&&variant.workOption!==work?`<p>${escapeHtml(variant.workOption)}</p>`:''}
    <dl>
      ${row('Материал',restorationMaterialLabel(variant))}
      ${row('Система',variant.implantSystem)}
      ${row('Режим',variantQuantityOnly(variant)?'Количество':variant.toothMode||'Одиночка')}
      ${row('Мосты',ranges.map(range=>`${range[0]}–${range.at(-1)}`).join(', '))}
      ${sockets.map(({variant:item})=>row('Дополнительные гнёзда',`${variantUnits(item)} · ${hasSurgicalJaw(item,'upper')?'верхняя':'нижняя'} челюсть · ${rubles(variantEstimate(item))}`)).join('')}
      ${row(isSurgicalTemplate(variant)?'Количество шаблонов':'Количество',String(variantUnits(variant)))}
    </dl>
    ${teeth.length||ranges.length?`<details class="cp-teeth">
      <summary><span>Схема зубов</span><b>${escapeHtml(teeth.join(', '))}</b>${icon('chevron-down',17)}</summary>
      ${toothChart(false,teeth,ranges)}
    </details>`:''}
  </article>`;
}

function phoneHistory(order,history){
  if(!history.length)return '<p class="info-note">История появится после первого действия с заказом.</p>';
  const locale=clinicIntlLocale();
  const date=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',year:'numeric'});
  const time=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const days=new Map();
  for(const event of history){
    const at=new Date(event.at??NaN),valid=Number.isFinite(at.getTime());
    const day=valid?date.format(at):'Дата не указана';
    if(!days.has(day))days.set(day,[]);
    const entries=days.get(day),last=entries.at(-1);
    // Keep distinct actors, reasons and suborders separate even when the clock matches.
    const key=valid&&event.action==='stage_changed'?JSON.stringify([
      Math.floor(at.getTime()/1000),event.actorRole,event.actor,event.from,event.to,event.reason||'',
      event.summary,event.serviceWorkId,event.suborderId
    ]):null;
    const moment=key&&JSON.stringify([Math.floor(at.getTime()/1000),event.actorRole,event.actor]);
    const group=moment&&last?.moment===moment?last:{event,moment,clock:valid?time.format(at):'',changes:[]};
    if(group!==last)entries.push(group);
    const same=key&&group.changes.find(change=>change.key===key);
    if(same)same.count++;
    else group.changes.push({event,key,count:1});
  }
  const change=({event,count})=>{
    let message;
    if(event.action==='stage_changed'){
      message=`<div class="cp-change"><span>${escapeHtml(event.from||'Новый')}</span><b>${icon('arrowRight',15)}${escapeHtml(event.to||'—')}${count>1?`<small aria-label="Записей: ${count}">×${count}</small>`:''}</b></div>`;
      if(event.reason)message+=`<p>${escapeHtml(event.reason)}</p>`;
    }else if(event.action==='rework_requested'){
      message=`<b>Запрошена доработка</b><p>${escapeHtml(event.reason||'')}</p>`;
    }else message=createdOrderHistoryMarkup(order,event)||escapeHtml(orderEventSummary(order,event)||'Изменение заказа');
    return message;
  };
  const entry=({event,clock,changes})=>`<li><div class="cp-event-meta"><time>${clock}</time><span>${escapeHtml(displayActor(event))}</span></div>${changes.map(change).join('')}</li>`;
  return `<div class="cp-log">${[...days].map(([day,entries])=>`<section><h3>${day}</h3><ol>${entries.map(entry).join('')}</ol></section>`).join('')}</div>`;
}

function phoneOrderFiles(){
  const folder=/^https:\/\//i.test(state.orderFolderUrl)?state.orderFolderUrl:'';
  const files=state.orderFiles||[];
  const format=new Intl.NumberFormat(clinicIntlLocale(),{maximumFractionDigits:1});
  const fileRow=file=>{
    const name=file.name||'Файл',size=Number(file.size);
    const sizeText=size>0?(size<1024*1024?format.format(Math.ceil(size/1024))+' КБ':format.format(size/1024/1024)+' МБ'):'';
    const when=new Date(file.uploadedAt||NaN);
    const meta=[sizeText,Number.isFinite(+when)?when.toLocaleDateString(clinicIntlLocale()):''].filter(Boolean);
    return `<li>${icon('file',21)}<div><b dir="auto" data-user-content>${escapeHtml(name)}</b><small>${meta.join(' · ')}</small></div>
      <button type="button" data-cp-download="${escapeHtml(file.id)}" aria-label="Скачать ${escapeHtml(name)}">${icon('download',20)}</button></li>`;
  };
  return `<div class="cp-files">
    <h3>Файлы заказа</h3>
    <p>Файлы хранятся в папке заказа на Яндекс Диске.</p>
    <div class="cp-file-actions">
      <button type="button" data-action="add-order-file">${icon('upload',19)} Выбрать файлы</button>
      ${folder?`<a href="${escapeHtml(folder)}" target="_blank" rel="noopener noreferrer">${icon('folder',19)} Открыть папку</a>`
        :state.folderLoading?'<span role="status">Загружаем папку…</span>'
        :'<button type="button" data-refresh-folder>Обновить ссылку на папку</button>'}
    </div>
    ${files.length?`<ul>${files.map(fileRow).join('')}</ul>`:''}
  </div>`;
}
let orderFolderRequest=0;
async function refreshOrderFolder(id){
  const requestId=++orderFolderRequest;
  state.folderLoading=true;
  try{
    const result=await loadOrderFiles(id);
    if(state.orderId!==id||requestId!==orderFolderRequest)return;
    state.orderFiles=result.files||[];
    state.orderFolderUrl=result.folderUrl||'';
  }catch{
    if(state.orderId!==id||requestId!==orderFolderRequest)return;
    state.orderFolderUrl='';
  }
  state.folderLoading=false;
  if(state.page!=='detail')return;
  if(!clinicMobileUI.mobileClinic)render();
  else if(state.detailTab==='Файлы'){
    const panel=document.querySelector('.cp-detail .cp-files');
    if(panel){
      panel.outerHTML=phoneOrderFiles();
      clinicTranslateDom(document.querySelector('.cp-detail .cp-files'));
    }
  }
}

function phoneOrderView({o,created,facts,overviewStatus,serviceGroups,history}){
  const status=o.receiptOverdue?'Ожидает приёмки':displayClientStatus(o.status);
  const otherFacts=facts.filter(([k])=>!['Пациент','Желаемый срок','Сумма заказа'].includes(k));
  const field=([k,v])=>`<div><dt>${k}</dt><dd>${escapeHtml(v??'—')}</dd></div>`;
  const chat=`<button type="button" data-action="open-messages">${icon('message',19)} Написать по заказу</button>`;
  const doctorNote=orderDoctorCommentMarkup(o.comment);
  let content;
  switch(state.detailTab){
    case 'Файлы':content=phoneOrderFiles();break;
    case 'Комментарии':content=`<div class="cp-notes">${doctorNote||'<h3>Комментариев пока нет</h3>'}<p>Обсудить заказ с лабораторией можно в чате.</p>${chat}</div>`;break;
    case 'История':content=phoneHistory(o,history);break;
    default:content=`<div class="cp-overview">
      <section class="cp-tracking"><h3>Статус заказа</h3>${overviewStatus}</section>
      <section class="cp-data"><h3>Общая информация</h3><dl>${otherFacts.map(field).join('')}</dl>${doctorNote}</section>
      <section class="cp-services"><h3>Услуги заказа <span class="cp-service-count">${serviceGroups.length}</span></h3>${serviceGroups.map(phoneService).join('')}</section>
    </div>`;
  }
  return `<div class="cp-detail">
    <div class="cp-order-nav">
      <button class="back-link" data-page="orders">${icon('back',20)} Заказы</button>
      <button data-action="open-messages" aria-label="Написать по заказу" title="Написать по заказу">${icon('message',22)}</button>
      <button data-mobile-ui="order-actions" aria-label="Действия с заказом" aria-haspopup="dialog">${icon('more',21)}</button>
    </div>
    <header class="cp-overview-head">
      <div><span>Заказ ${escapeHtml(o.id)}</span><b>${escapeHtml(status)}</b></div>
      <h1 data-user-content>${escapeHtml(o.patient||'Пациент не указан')}</h1>
      <dl>${[['Создан',created],['Желаемый срок',orderDateLabel(o.date)],['Сумма',String(o.sum??'—').replace(/\s+₽$/,'\u00a0₽')]].map(field).join('')}</dl>
    </header>
    ${tabs([['Обзор'],['Файлы'],['Комментарии'],['История']],state.detailTab,'detail-tab','cp-order-tabs')}
    ${content}
  </div>`;
}
function detail(){
  const o=currentOrders().find(item=>item.id===state.orderId);
  if(!o){state.page='orders';ordersPage();return}
  const phone=clinicMobileUI.mobileClinic;
  if(state.filesFor!==o.id){
    if(phone){state.detailTab='Обзор';window.scrollTo({top:0,behavior:'instant'})}
    state.filesFor=o.id;state.orderFiles=[];state.orderFolderUrl='';
    void refreshOrderFolder(o.id);
  }
  let overrides={};try{overrides=JSON.parse(localStorage.getItem('create-dental-tech-orders')||'{}')||{}}catch{}
  const details={...(overrides[o.id]||{})};
  const teeth=Array.isArray(o.teeth)?o.teeth:details.teeth||[];
  const bridgeRanges=Array.isArray(o.bridgeRanges)?o.bridgeRanges:[];
  const rawVariants=Array.isArray(o.variants)&&o.variants.length?o.variants:[{toothMode:o.toothMode||'Одиночка',bridgeRanges,selectedTeeth:teeth,work:o.work,workOption:o.material}];
  const variants=rawVariants.map(variant=>({...variant,selectedTeeth:Array.isArray(variant.selectedTeeth)?variant.selectedTeeth:Array.isArray(variant.teeth)?variant.teeth:[],bridgeRanges:Array.isArray(variant.bridgeRanges)?variant.bridgeRanges:Array.isArray(variant.bridgeRangesTooth)?variant.bridgeRangesTooth:[]}));
  const facts=[['Тип работы',o.productionType==='analog'?'Аналоговый':'Цифровой'],['Пациент',o.patient],['Врач',o.doctor||o.dentist||'Не указан'],...(o.birth?[['Дата рождения',String(o.birth).split('-').reverse().join('.')]]:[]),['Желаемый срок',orderDateLabel(o.date)],...(o.urgent?[['Срочная работа',details.urgencyDecision?.status==='approved'?'Срок подтверждён: '+o.date:'Ожидает подтверждения срока'],['Наценка за срочность','+'+(o.urgency?.percent??30)+'%']]:[]),['Сумма заказа',o.sum],['Цвет',o.shade||'—']];
  const serviceGroups=groupSurgicalSockets(variants);
  const serviceMarkup=phone?'':`<section class="order-services"><h3>Услуги заказа</h3><div class="order-service-list">${serviceGroups.map(({variant,sockets},index)=>{const serviceTeeth=Array.isArray(variant.selectedTeeth)?variant.selectedTeeth:[],serviceRanges=Array.isArray(variant.bridgeRanges)?variant.bridgeRanges:[],serviceAmount=[variant,...sockets.map(item=>item.variant)].reduce((sum,item)=>sum+(variantEstimate(item)||0),0),socketRows=sockets.map(({variant:socket})=>`<div><dt>Дополнительные гнёзда</dt><dd>${variantUnits(socket)} · ${hasSurgicalJaw(socket,'upper')?'верхняя':'нижняя'} челюсть · ${rubles(variantEstimate(socket))}</dd></div>`).join('');return `<article class="order-service-card"><header><span>Услуга ${index+1}</span><strong>${escapeHtml(variant.work||'Работа')}</strong></header><div class="order-service-body"><div class="order-service-chart">${toothChart(false,serviceTeeth,serviceRanges)}</div><dl><div><dt>Зубы</dt><dd>${escapeHtml(serviceTeeth.join(', ')||'—')}</dd></div><div><dt>Режим</dt><dd>${escapeHtml(variantQuantityOnly(variant)?'Количество':variant.toothMode||'Одиночка')}</dd></div>${serviceRanges.length?`<div><dt>Мосты</dt><dd>${escapeHtml(serviceRanges.map(range=>`${range[0]}–${range.at(-1)}`).join(', '))}</dd></div>`:''}${variant.workOption?`<div><dt>Исполнение</dt><dd>${escapeHtml(variant.workOption)}</dd></div>`:''}${variant.implantSystem?`<div><dt>Система</dt><dd>${escapeHtml(variant.implantSystem)}</dd></div>`:''}${restorationMaterialLabel(variant)?`<div><dt>Материал</dt><dd>${escapeHtml(restorationMaterialLabel(variant))}</dd></div>`:''}${socketRows}<div><dt>${isSurgicalTemplate(variant)?'Количество шаблонов':'Количество'}</dt><dd>${variantUnits(variant)}</dd></div><div><dt>Сумма</dt><dd>${escapeHtml(rubles(serviceAmount))}</dd></div></dl></div></article>`}).join('')}</div></section>`;
  const created=o.createdAt?new Date(o.createdAt).toLocaleDateString(clinicIntlLocale()):'—';
  const history=portalHistory.filter(isVisibleOrderHistoryEvent).filter(event=>event.orderId===o.id).slice().reverse();
  const folderCard=`<div class="order-folder-link"><div><strong>Папка заказа на Яндекс Диске</strong><small>Все файлы хранятся только на Яндекс Диске</small></div><div class="order-folder-actions">${state.orderFolderUrl?`<a class="btn outline" href="${escapeHtml(state.orderFolderUrl)}" target="_blank" rel="noopener noreferrer">Открыть папку</a>`:'<span class="muted">Папка создаётся…</span>'}</div></div>`;
  const fileMarkup=`<section class="order-files-panel"><div class="order-file-toolbar"><h3>Файлы заказа</h3></div><div class="order-files-layout"><div class="order-upload-card"><strong>Загрузить файлы</strong><small>Добавьте файлы в папку заказа на Яндекс Диске</small><button class="btn primary" data-action="add-order-file">Выбрать файлы</button></div>${folderCard}</div></section>`;

  const cad=details.cadReview||{},cadReviewTargetId=details.cadReviewOrderId||o.id;
  const cadReviewMarkup=cad.status?`<div class="cad-review-card compact ${escapeHtml(cad.status)}"><div><span class="cad-review-label">Согласование CAD · версия ${Number(cad.revision)||1}</span><h3>${cad.status==='pending'?(portalUser?.chiefVisit?'CAD ожидает решения врача':'CAD ожидает вашего решения'):cad.status==='approved'?'CAD подтверждён':'CAD возвращён моделировщику'}</h3><p>${cad.status==='pending'?(cad.sentAt?`Отправлено ${new Date(cad.sentAt).toLocaleString(clinicIntlLocale())}`:'Отправлено на согласование'):cad.status==='approved'?`Подтвердил ${escapeHtml(cad.reviewedBy||'врач')}`:`Комментарий: ${escapeHtml(cad.comment||'Нужно внести изменения')}`}</p></div><div class="cad-review-actions"><button class="btn outline" data-action="cad-open-page" data-value="${escapeHtml(cad.fileId||'')}">Открыть CAD</button>${!portalUser?.chiefVisit&&cad.status==='pending'?`<button class="btn outline" data-action="cad-return" data-file-id="${escapeHtml(cad.fileId)}" data-revision="${Number(cad.revision)}" data-value="${escapeHtml(o.id)}" data-cad-target="${escapeHtml(cadReviewTargetId)}">Вернуть</button><button class="btn primary" data-action="cad-approve" data-file-id="${escapeHtml(cad.fileId)}" data-revision="${Number(cad.revision)}" data-value="${escapeHtml(cadReviewTargetId)}">Подтвердить</button>`:''}</div></div>`:'';
  const historyMarkup=phone?'':history.length?`<ol class="order-history">${history.map(event=>`<li><time>${new Date(event.at).toLocaleString(clinicIntlLocale())}</time><strong>${escapeHtml(displayActor(event))}</strong><div class="order-history-description">${event.action==='stage_changed'?`${escapeHtml(event.from)} → ${escapeHtml(event.to)}${event.reason?`: ${escapeHtml(event.reason)}`:''}`:event.action==='assignee_changed'?(event.assigned?'Исполнитель назначен':'Исполнитель пока не назначен'):event.action==='rework_requested'?`Запрошена доработка: ${escapeHtml(event.reason)}`:createdOrderHistoryMarkup(o,event)||escapeHtml(orderEventSummary(o,event)||'Изменение заказа')}</div></li>`).join('')}</ol>`:'<div class="info-note">История появится после первого действия с заказом.</div>';
  const stage=details.stage||o.stage||o.status;
  const clinicTimelineStages=clinicVisibleProductionStages({...o,...details,stage});
  const phase=clinicStatusPhase(o.status);
  const reviewedRole=stage==='Контроль качества'&&details.qualityRequest?.kind;
  const inspectionLabel={preprod:'Аналоговая подготовка',cad:'Моделирование',cam:'Изготовление',category1:'Техник первой категории',esthetic:'Доработка и эстетика'}[reviewedRole];
  const phaseStage={'Новые':'Ожидает подтверждения','На согласовании':'CAD на согласовании у врача','Приняты':'Контроль качества','В пути к вам':'Доставка в клинику','Принято':'Принято врачом'};
  const label=inspectionLabel||phaseStage[phase];
  const clinicTimelineCurrent=clinicTimelineStages.findIndex(item=>label?item.label===label:item.matches.includes(stage));
  const storedProgress=details.progress==null?NaN:Number(details.progress);
  const progress=phase==='Принято'?100:Number.isFinite(storedProgress)?Math.max(0,Math.min(100,Math.round(storedProgress))):clinicOrderProgress(clinicTimelineCurrent,clinicTimelineStages.length);
  const clinicTimeline=clinicTimelineStages.map((item,index)=>{
    const current=index===clinicTimelineCurrent;
    const done=phase==='Принято'||index<clinicTimelineCurrent||(phase==='Приняты'&&current);
    const stageLabel=current&&stage==='Изготовление'?'Изготовление':current&&phase==='На доработке'?'На доработке':compactStageLabel(item.label);
    return timelineStageMarkup(stageLabel,done?'done':current?'current':'upcoming',
      {status:current&&inspectionLabel?'На ОТК':undefined});
  }).join('');
  const hasWorks=Boolean(details.serviceWorks?.length);
  const tracking=hasWorks?clinicSuborderStatusMarkup(details,phone):`<ol class="tech-timeline production-timeline" aria-label="Этапы заказа">${clinicTimeline}</ol>`;
  const progressBar=`<div class="tech-stage-progress clinic-stage-progress" aria-label="Прогресс заказа ${progress}%"><div class="tech-progress-head"><span>Прогресс заказа</span><b>${progress}%</b></div><div class="tech-progress-track"><i style="width:${progress}%"></i></div></div>`;
  const followUp=`${phase==='В пути к вам'?`<div class="clinic-accept-actions"><button class="btn primary" data-action="doctor-accept" data-value="${escapeHtml(o.id)}">Принять работу</button>${portalUser?.chiefVisit?'':`<button class="btn outline" data-action="doctor-rework" data-value="${escapeHtml(o.id)}">Отправить на доработку</button>`}</div>`:''}${cadReviewMarkup?`<div class="order-side-stack">${cadReviewMarkup}</div>`:''}`;
  const statusPanel=tracking+progressBar+followUp;
  const overviewStatus=!phone?'':phase==='Отменён'?'<p>Заказ отменён</p>':followUp+(hasWorks?tracking+progressBar:`<details class="cp-work"><summary><span class="cp-work-head">Этапы заказа <b>${progress}%</b>${icon('chevron-down',18)}</span><strong>${escapeHtml(label||stage)}</strong><progress aria-label="Прогресс заказа" value="${progress}" max="100"></progress></summary>${tracking}</details>`);
  const view=phone?phoneOrderView({o,created,facts,overviewStatus,serviceGroups,history}):`<button class="back-link" data-page="orders">← &nbsp; Назад к заказам</button><div class="detail-heading">${title(`Заказ ${escapeHtml(o.id)}`,badge(o.receiptOverdue?'Ожидает приёмки':escapeHtml(displayClientStatus(o.status)))+` <span class="muted">Создан ${created}</span>`,`<div class="detail-actions"><button type="button" class="btn outline" data-action="print-order">Распечатать наряд</button>${button(`${icon('message',16)} Написать по заказу`,'open-messages','outline')}${button('Запросить правку','request-edit','outline')}${button('Запросить отмену','request-cancel','outline')}</div>`)}</div>${tabs([['Обзор'],['Файлы'],['Комментарии'],['История']],state.detailTab,'detail-tab','segmented-tabs clinic-detail-tabs')}${state.detailTab==='Обзор'?`<div class="detail-grid"><div class="detail-main-column"><section><h3>Общая информация</h3><div class="facts">${facts.map(([k,v])=>`<div><span>${k}</span><strong>${escapeHtml(v)}</strong></div>`).join('')}</div>${orderDoctorCommentMarkup(o.comment)}</section>${serviceMarkup}</div><aside class="detail-side-column"><section><h3>Статус заказа</h3>${phase==='Отменён'?'<p>Заказ отменён</p>':statusPanel}</section></aside></div>`:state.detailTab==='Файлы'?fileMarkup:state.detailTab==='Комментарии'?'<div class="info-note">Комментарии к заказу пока отсутствуют.</div>':historyMarkup}`;
  shell(`${view}${clientRequestDialog(o)}${state.reworkOrderId===o.id?`<div class="tech-dialog-backdrop" data-action="cancel-rework"><section class="tech-dialog" role="dialog" aria-modal="true" aria-labelledby="rework-title"><h2 id="rework-title">Отправить заказ на доработку</h2><p>Опишите, что нужно исправить. Запрос появится в истории заказа и кабинете исполнителя.</p><form id="order-rework-form"><textarea name="reason" minlength="5" maxlength="2000" rows="5" required placeholder="Что нужно поправить в работе?" aria-label="Причина доработки"></textarea><div class="order-rework-actions"><button type="button" class="btn outline" data-action="cancel-rework">Отмена</button><button type="submit" class="btn primary">Отправить в лабораторию</button></div></form></section></div>`:''}${state.cadReturnOrderId===o.id?`<div class="tech-dialog-backdrop cad-return-backdrop"><section class="tech-dialog cad-return-dialog" role="dialog" aria-modal="true" aria-labelledby="cad-return-title"><h2 id="cad-return-title">Вернуть CAD моделировщику</h2><p>Укажите конкретно, что нужно изменить.</p><form id="cad-return-form"><textarea name="comment" minlength="5" maxlength="2000" rows="5" required placeholder="Комментарий для моделировщика">${escapeHtml(state.cadReturnComment||'')}</textarea><div class="cad-return-files">${cadReturnAttachmentMarkup()}</div><label class="chat-attach-button cad-return-file-picker" title="Прикрепить скриншоты или файлы">${icon('paperclip',18)}<span>Добавить скриншоты или файлы</span><input id="cad-return-files" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.stl,.dentalCAD,.3fr,.arq,.arw,.bay,.bmq,.cap,.cr2,.cr3,.crw,.cs1,.dc2,.dcr,.dcs,.dng,.drf,.dsc,.dxo,.eip,.erf,.fff,.gpr,.hdr,.ia,.iiq,.k25,.kc2,.kdc,.lfp,.lfr,.mdc,.mef,.mfw,.mos,.mrw,.nef,.nrw,.orf,.ori,.pef,.ptx,.pxn,.qtk,.raf,.raw,.rdc,.rw2,.rwl,.rwz,.sr2,.srf,.srw,.sti,.tif,.tiff,.x3f,.cip,.crn,.ply,.constructionInfo,.zip,.rar,.7z,.doc,.docx,.xls,.xlsx,.txt,.rtf,.html" multiple hidden></label><small class="cad-return-file-hint">До 10 файлов, каждый до 200 МБ</small><div class="order-rework-actions"><button type="button" class="btn outline" data-action="cad-return-cancel">Отмена</button><button type="submit" class="btn primary">Вернуть на исправление</button></div></form></section></div>`:''}${orderUploadDialog()}${state.cadPreview?.orderId===o.id?`<div class="cad-preview-backdrop"><section class="cad-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="cad-preview-title"><header><div><h2 id="cad-preview-title">${escapeHtml(state.cadPreview.name||'CAD')}</h2><p>Интерактивный предпросмотр из HTML-файла</p></div><button data-action="cad-close" aria-label="Закрыть">×</button></header>${cadStageMarkup}</section></div>`:''}`);
  // WebKit needs a listener on the backdrop to dispatch a tap after text input.
  document.querySelector('.client-request-dialog')?.parentElement.addEventListener('click',event=>{
    if(event.target!==event.currentTarget)return;
    event.preventDefault();
    event.stopPropagation();
    state.clientRequest=null;
    render();
  });
  if(cad.status&&!state.cadPreview){
    const warmup=new Image();
    warmup.fetchPriority='low';
    warmup.src=clinicCadArtwork;
  }
  mountClinicCadPreview();
}
function filesPage(){const files=[['xray.png','КТ_верхняя.jpg','12.03.2024','КТ/Рентген'],['tooth.png','Фото_16.jpg','12.03.2024','Фото'],['scan.png','Скан_верхняя.stl','10.03.2024','3D модели'],['smile.png','Прикус.jpg','10.03.2024','Фото'],['tooth.png','Фото_26.jpg','06.03.2024','Фото'],['file.png','План_лечения.pdf','08.03.2024','Документы'],['scan.png','Скан_нижняя.stl','05.03.2024','3D модели'],['xray.png','КТ_панорама.jpg','05.03.2024','КТ/Рентген'],['smile.png','Фото_улыбка.jpg','04.03.2024','Фото'],['tooth.png','Другое.jpg','04.03.2024','Фото']];shell(`${title('Файлы','Откройте нужный заказ, чтобы загрузить файлы прямо в его папку на Яндекс Диске.')}${tabs([['Все файлы'],['КТ/Рентген'],['Фото'],['3D модели'],['Документы']],state.fileTab,'file-tab','segmented-tabs')}<div class="file-grid">${files.filter(f=>state.fileTab==='Все файлы'||f[3]===state.fileTab).map(([src,name,date])=>`<button class="file-card" data-action="file-preview" data-value="${name}"><img src="${assets+src}" loading="lazy" decoding="async" alt=""><strong>${name}</strong><small>${date}</small></button>`).join('')}</div>`)}
const chatFileSize=size=>size>=1024*1024?`${(size/1024/1024).toFixed(1)} МБ`:`${Math.max(1,Math.ceil(size/1024))} КБ`;
function chatAttachmentMarkup(attachment,pending=false){if(!attachment)return '';const preview=attachment.preview?`<img src="${escapeHtml(attachment.preview)}" loading="lazy" decoding="async" alt="">`:`<span class="chat-file-icon">📄</span>`;return `<${pending?'div':'button'} class="chat-attachment ${pending?'pending':''}" ${pending?'':`type="button" ${isPreviewImage(attachment)||attachment.preview?photoAttributes('clinic',attachment):`data-chat-file="${escapeHtml(attachment.id)}"`}`}>${preview}<span><strong>${escapeHtml(attachment.name)}</strong><small>${chatFileSize(attachment.size)}</small></span>${pending?'<button type="button" data-action="remove-chat-attachment" aria-label="Убрать файл">×</button>':''}</${pending?'div':'button'}>`}
function cadReturnAttachmentMarkup(){return (state.cadReturnAttachments||[]).map((attachment,index)=>`<div class="cad-return-file"><div>${attachment.preview?`<img src="${escapeHtml(attachment.preview)}" alt="">`:'<span class="chat-file-icon">📄</span>'}<span><strong>${escapeHtml(attachment.name)}</strong><small>${chatFileSize(attachment.size)}</small></span></div><button type="button" data-action="remove-cad-return-attachment" data-value="${index}" aria-label="Убрать файл">×</button></div>`).join('')}
function formattedChatText(value){return escapeHtml(value).replace(/\s+(?=(?:Клиника|Заказ|Пациент|Работа|Исполнение|Зубы|Режим|Челюсть|Срок|Цвет|Причина|Содержание|Запросил|Выполнить это действие в CRM)\s*:)/g,'\n')}
function chatMessageMarkup(message){const date=new Date(message.time??''),validDate=Number.isFinite(date.getTime()),bot=message.from==='bot',author=bot?'Ответ AI':message.source==='telegram'&&message.from==='support'?'Create Dental Team':message.source==='telegram'&&message.sender?'Клиент':'';return `<div class="bubble ${message.from==='client'?'me':'them'} ${bot?'bot':''}">${clinicMessageOrderContext(message)}${author?`<small class="message-author">${escapeHtml(author)}</small>`:''}${message.text?`<p>${formattedChatText(message.text)}</p>`:''}${chatAttachmentMarkup(message.attachment)}<time ${validDate?`datetime="${date.toISOString()}" title="${escapeHtml(date.toLocaleString(clinicIntlLocale()))}"`:''}>${validDate?date.toLocaleTimeString(clinicIntlLocale(),{hour:'2-digit',minute:'2-digit'}):'—'}</time></div>`}
function clinicMessagesMarkup(messages,now=new Date()){
  const key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const today=key(now),yesterday=key(new Date(now.getFullYear(),now.getMonth(),now.getDate()-1));
  let previous='';
  return messages.map(message=>{
    const date=new Date(message.time??''),valid=Number.isFinite(date.getTime()),day=valid?key(date):'unknown';
    const full=valid?date.toLocaleDateString(clinicIntlLocale(),{day:'numeric',month:'long',year:'numeric'}):'Дата не указана';
    const label=day===today?'Сегодня':day===yesterday?'Вчера':full;
    const divider=day!==previous?`<div class="chat-date-divider"><time ${valid?`datetime="${day}"`:''} title="${escapeHtml(full)}">${escapeHtml(label)}</time></div>`:'';
    previous=day;
    return divider+chatMessageMarkup(message);
  }).join('');
}
function clinicChatOrder(){
  const id=new URLSearchParams(location.search).get('order');
  return id?currentOrders().find(order=>order.id===id||String(order.id).replace(/^CD-/i,'')===id):null;
}
function clinicChatOrderContext(){
  const order=clinicChatOrder();
  if(!order)return '';
  return `<div class="clinic-chat-order-context"><div><span>Сообщение по заказу</span><strong>${escapeHtml(String(order.id).replace(/^CD-/i,''))}</strong><small>${escapeHtml(order.patient||'')}</small></div><button type="button" data-action="chat-order-clear" aria-label="Убрать привязку к заказу">${icon('x',18)}</button></div>`;
}
function clinicMessageOrderContext(message){
  if(!message.orderId)return '';
  return orderMessageReference(message);
}
function clinicChatScrollElement(){return $('#chat-bubbles')}
function scrollClinicChatToEnd(){
  const bubbles=clinicChatScrollElement();
  restoreChatPosition(bubbles);
}
function clinicChatNearEnd(){
  const bubbles=clinicChatScrollElement();
  return Boolean(bubbles&&chatReadingPosition(bubbles)===null);
}
function messagesPage(){const scrollTop=chatReadingPosition(clinicChatScrollElement());shell(`${title('Сообщения')}<div class="messages-layout clinic-messages-layout"><div class="conversation"><div class="conversation-head"><button type="button" class="cp-chat-back" data-page="orders" aria-label="К заказам"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m15 5-7 7 7 7"/></svg></button><span class="contact-avatar">CD</span><span><strong>Поддержка Create Dental</strong><small id="chat-status">${escapeHtml(state.chatStatus)}</small></span><button type="button" class="cp-chat-more" data-action="menu" data-mobile-ui="more" aria-haspopup="dialog" aria-label="Меню">•••</button></div><div class="chat-bubbles" id="chat-bubbles" role="log" aria-label="Переписка с лабораторией" tabindex="0">${state.messages.length?clinicMessagesMarkup(state.messages):'<p class="chat-empty">Напишите сообщение, и оператор увидит его в своей панели.</p>'}</div><form id="chat-form" class="chat-compose chat-compose-files">${clinicChatOrderContext()}${state.chatAttachment?`<div class="chat-pending-file">${chatAttachmentMarkup(state.chatAttachment,true)}</div>`:''}<label class="chat-attach-button" title="Прикрепить файл" aria-label="Прикрепить файл">📎<input id="clinic-chat-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.stl,.dentalCAD,.3fr,.arq,.arw,.bay,.bmq,.cap,.cr2,.cr3,.crw,.cs1,.dc2,.dcr,.dcs,.dng,.drf,.dsc,.dxo,.eip,.erf,.fff,.gpr,.hdr,.ia,.iiq,.k25,.kc2,.kdc,.lfp,.lfr,.mdc,.mef,.mfw,.mos,.mrw,.nef,.nrw,.orf,.ori,.pef,.ptx,.pxn,.qtk,.raf,.raw,.rdc,.rw2,.rwl,.rwz,.sr2,.srf,.srw,.sti,.tif,.tiff,.x3f,.cip,.crn,.ply,.constructionInfo,.zip,.rar,.7z,.doc,.docx,.xls,.xlsx,.txt,.rtf,.html" hidden></label><input id="chat-input" aria-label="Сообщение в лабораторию" maxlength="2000" placeholder="${clinicChatOrder()?'Сообщение по этому заказу...':'Напишите сообщение...'}" value="${escapeHtml(state.chatText)}" autocomplete="off"><button class="send-btn" aria-label="Отправить сообщение">➤</button></form></div></div>`);restoreChatPosition(clinicChatScrollElement(),scrollTop)}
function imageChatPreview(file){return new Promise((resolve,reject)=>{if(!/\.(jpg|jpeg|png|webp)$/i.test(file.name))return resolve('');const image=new Image(),url=URL.createObjectURL(file);image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Не удалось открыть изображение'))};image.onload=()=>{const scale=Math.min(1,240/image.width,180/image.height),canvas=document.createElement('canvas'),context=canvas.getContext('2d');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));context.drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/jpeg',.72))};image.src=url})}
async function selectChatAttachment(file){if(!file)return;const allowed=/\.(jpg|jpeg|png|webp|pdf|stl|dentalCAD|3fr|arq|arw|bay|bmq|cap|cr2|cr3|crw|cs1|dc2|dcr|dcs|dng|drf|dsc|dxo|eip|erf|fff|gpr|hdr|ia|iiq|k25|kc2|kdc|lfp|lfr|mdc|mef|mfw|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|qtk|raf|raw|rdc|rw2|rwl|rwz|sr2|srf|srw|sti|tif|tiff|x3f|cip|crn|ply|constructionInfo|zip|rar|7z|doc|docx|xls|xlsx|txt|rtf|html)$/i;if(!allowed.test(file.name))return notify('Выберите изображение, PDF, 3D-файл, архив, Word, Excel или текстовый документ');if(file.size>200*1024*1024)return notify('Файл должен быть не больше 200 МБ');try{state.chatAttachment={file,name:file.name,size:file.size,type:file.type||'application/octet-stream',preview:await imageChatPreview(file)};messagesPage()}catch(error){notify(error.message)}}
async function loadMessages(){
  if(!portalReady||state.role!=='clinic') return;
  if(state.page!=='messages'&&state.page!=='home') return;
  const subjectId=portalUser?.subjectId;
  messagesRequestController?.abort();
  const controller=new AbortController();
  messagesRequestController=controller;
  try{
    const response=await fetch('/api/clinic-messages',{cache:'no-store',headers:{'X-Portal-Token':portalToken()},signal:controller.signal});
    if(!response.ok) throw new Error('Чат временно недоступен');
    const data=await response.json();
    if(portalUser?.subjectId!==subjectId)return;
    state.chatStatus='Отвечаем 10:00–21:00 МСК';
    if($('#chat-status'))$('#chat-status').textContent=state.chatStatus;
    if(JSON.stringify(data.messages)!==JSON.stringify(state.messages)){
      state.messages=data.messages;
      const bubbles=$('#chat-bubbles');
      if(bubbles){
        const follow=clinicChatNearEnd()||!bubbles.children.length,scroller=clinicChatScrollElement(),scrollTop=scroller?.scrollTop||0;
        bubbles.innerHTML=state.messages.length?clinicMessagesMarkup(state.messages):'<p class="chat-empty">Напишите сообщение, и оператор увидит его в своей панели.</p>';
        if(follow)scrollClinicChatToEnd();else restoreChatPosition(scroller,scrollTop);
      }
      if($('#recent-messages'))$('#recent-messages').innerHTML=recentMessagesMarkup();
    }
  }catch(error){if(error?.name==='AbortError')return;state.chatStatus=error.message; if($('#chat-status'))$('#chat-status').textContent=state.chatStatus}
  finally{if(messagesRequestController===controller)messagesRequestController=null}
}
function clinicRecord(){try{return JSON.parse(localStorage.getItem('create-dental-tech-clients')||'[]').find(client=>client.id===portalUser?.subjectId)}catch{return null}}
function prepareClinicLogo(file){
  return new Promise((resolve,reject)=>{
    const source=URL.createObjectURL(file),image=new Image();
    const finish=(error,value)=>{URL.revokeObjectURL(source);error?reject(error):resolve(value)};
    image.onerror=()=>finish(new Error('Не удалось открыть изображение'));
    image.onload=()=>{
      try{
        const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
        if(!context)throw new Error('Не удалось обработать изображение');
        let scale=Math.min(1,1000/Math.max(image.naturalWidth,image.naturalHeight));
        const format=canvas.toDataURL('image/webp').startsWith('data:image/webp')?'image/webp':'image/jpeg';
        for(let sizePass=0;sizePass<8;sizePass++){
          canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
          canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
          context.clearRect(0,0,canvas.width,canvas.height);
          if(format==='image/jpeg'){context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height)}
          context.drawImage(image,0,0,canvas.width,canvas.height);
          for(let quality=.88;quality>=.48;quality-=.1){
            const result=canvas.toDataURL(format,quality);
            if(result.length<350000)return finish(null,result);
          }
          scale*=.78;
        }
        finish(new Error('Не удалось уменьшить файл логотипа'));
      }catch(error){finish(error)}
    };
    image.src=source;
  });
}
const profileMobile=matchMedia('(max-width:900px), (pointer:coarse) and (hover:none) and (orientation:landscape) and (max-height:560px)');
let showArchivedDoctors=false;
profileMobile.addEventListener('change',()=>{
  if(!document.querySelector('.clinic-page-heading,.cp-profile'))return;
  if(document.querySelector('.cp-profile'))clinicDoctorEditId='';
  if($('#clinic-form')?.closest('dialog[open]')||!profileMobile.matches)rememberClinicForm();
  if(profileMobile.matches)state.clinicMobileSection=state.clinicTab==='Настройки'?'Рабочие настройки':state.clinicTab;
  render();
});

function profileError(form,message){
  const area=form.closest?.('.profile-editor')?.querySelector('[role=alert]');
  if(!area)return notify(message);
  area.textContent=message;
  area.scrollIntoView({block:'nearest'});
}
function prepareProfileEditor(form,title,photo){
  const dialog=document.createElement('dialog');
  dialog.className='profile-editor';
  dialog.setAttribute('aria-labelledby','profile-editor-title');
  dialog.innerHTML=`<header><h2 id="profile-editor-title">${escapeHtml(title)}</h2><button type="button" aria-label="Закрыть">×</button></header><div role="alert"></div>`;
  form.classList.remove('clinic-form');
  photo?.classList.replace('clinic-photo','profile-logo');
  const rule=form.querySelector('select[name=cadApprovalRule]');
  if(rule){
    const help=rule.parentElement.querySelector('small');
    const explain=()=>{
      help.textContent=rule.value==='skip'?'Все заказы проходят только ОТК лаборатории.':
        rule.value==='required'?'Все заказы проходят ОТК и согласование с врачом.':
        'Если единиц в заказе меньше указанного числа, достаточно ОТК лаборатории.';
      clinicTranslateDom(help.parentElement);
    };
    rule.addEventListener('change',explain);
    explain();
  }
  const actions=form.querySelector('.save-field,.clinic-doctor-form-actions');
  actions.className='profile-actions';
  actions.querySelector('[data-action="doctor-cancel"]')?.remove();
  actions.insertAdjacentHTML('afterbegin','<button class="btn outline" type="button">Отмена</button>');
  const close=()=>{if(!clinicProfileSaving&&!clinicDoctorBusy)dialog.close()};
  dialog.querySelector('button').onclick=actions.firstElementChild.onclick=close;
  dialog.oncancel=e=>{
    const suggestions=dialog.querySelector('.location-options');
    if(suggestions){suggestions.remove();e.preventDefault()}
    if(clinicProfileSaving||clinicDoctorBusy)e.preventDefault();
  };
  if(photo)dialog.append(photo);
  dialog.append(form);
  dialog.onclose=()=>{
    if(!dialog.isConnected)return;
    clinicDoctorEditId='';
    delete state.clinicDrafts[state.clinicTab];
    render();
  };
  return dialog;
}
function profileDoctors(panel,form){
  const doctors=clinicRecord()?.doctors||[];
  const archived=doctors.filter(d=>d.active===false).length;
  const editing=doctors.find(d=>d.id===clinicDoctorEditId);
  const dialog=prepareProfileEditor(form,editing?'Изменить врача':'Добавить врача');
  const back=panel.querySelector('[data-action="doctor-return"]');
  const rows=[...panel.querySelectorAll('.clinic-doctor-row')];
  panel.innerHTML=`<div class="profile-intro"><h2>Врачи клиники</h2><p>Врача можно выбрать при создании заказа.</p>
    <button class="btn primary" type="button" data-add>${icon('plus',15)} Добавить врача</button>
    <button type="button" data-archive>${showArchivedDoctors?'Все врачи':'Архив'} · ${showArchivedDoctors?doctors.length-archived:archived}</button></div><div class="profile-team"></div>`;
  if(back)panel.firstElementChild.append(back);
  panel.querySelector('[data-add]').onclick=()=>{showArchivedDoctors=false;dialog.showModal()};
  panel.querySelector('[data-archive]').onclick=()=>{showArchivedDoctors=!showArchivedDoctors;render()};
  const team=panel.querySelector('.profile-team');
  rows.forEach((row,i)=>{
    const doctor=doctors[i];
    if((doctor.active===false)!==showArchivedDoctors)return;
    const initials=doctor.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('');
    const rule=form.elements.cadApproval.querySelectorAll('option');
    const label=Array.from(rule).find(opt=>opt.value===(doctor.cadApproval||'clinic'))?.textContent||rule[0].textContent;
    const person=document.createElement('article');
    person.innerHTML=`<div class="profile-person"><b aria-hidden="true">${escapeHtml(initials)}</b><div data-user-content><strong>${escapeHtml(doctor.name)}</strong><small>${escapeHtml(doctor.specialty||'')}</small></div></div>
      <div class="profile-cad"><small>Согласование CAD</small>${escapeHtml(label)}</div>`;
    const telegram=row.querySelector('.doctor-telegram');
    const actions=row.querySelector('.clinic-doctor-actions');
    actions.querySelectorAll('button').forEach(b=>b.className='');
    person.append(actions);
    if(telegram)person.append(telegram);
    team.append(person);
  });
  if(!team.childElementCount)team.textContent=showArchivedDoctors?'В архиве пока нет врачей':'Добавьте первого врача';
  return dialog;
}
function renderClinicSettings(){
  clinicPage();
  if(profileMobile.matches)return;
  const panel=$('.clinic-settings-content'),form=panel.querySelector('form');
  const tab=panel.dataset.section;
  let dialog;
  if(tab==='Врачи'){
    dialog=profileDoctors(panel,form);
  }else{
    const photo=panel.querySelector('.clinic-photo'),password=form.querySelector('[data-password-change]');
    const value=name=>{
      const control=form.elements.namedItem(name);
      return control?.selectedOptions?.[0]?.textContent||control?.value||'';
    };
    const [title,description,keys]={
      'Основная информация':[value('name'),'', ['city','address','phone','email','workHours','country','inn']],
      'Контактные лица':[value('contact')||'Контактное лицо',value('contactPosition'),['contactPhone','contactEmail']],
      'Настройки':['Настройки заказов','Правила согласования CAD, доставки и оплаты для новых заказов.',['cadApprovalRule','promoCode','deliveryPreference','paymentTerms','labNotes']],
      'Безопасность':['Управление доступом','Почта для входа и контакты сотрудника, который отвечает за доступ.',['loginEmail','accessManager','securityPhone','securityNotes']]
    }[tab];
    const labels={cadApprovalRule:'Согласование CAD',deliveryPreference:'Способ доставки',contactPhone:'Телефон',contactEmail:'Email'};
    const details=keys.map(key=>{
      const label=labels[key]||form.elements.namedItem(key).closest('label').querySelector('span').textContent;
      return `<div><dt>${escapeHtml(label)}</dt><dd data-user-content>${escapeHtml(value(key)||'—')}</dd></div>`;
    }).join('');
    dialog=prepareProfileEditor(form,tab,photo);
    panel.innerHTML=`<div class="profile-intro"><h2 data-user-content>${escapeHtml(title)}</h2>${description?`<p>${escapeHtml(description)}</p>`:''}
      <button type="button" class="btn outline" data-modify><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4"/></svg>Изменить</button></div><div><dl>${details}</dl></div>`;
    if(photo){
      const logo=photo.querySelector('img').cloneNode();
      logo.removeAttribute('id');
      panel.firstElementChild.prepend(logo);
    }
    if(password){password.className='profile-password';panel.lastElementChild.append(password)}
    panel.querySelector('[data-modify]').onclick=()=>dialog.showModal();
  }
  panel.className='profile-overview';
  panel.after(dialog);
  clinicTranslateDom(panel);
  clinicTranslateDom(dialog);
  if(tab==='Врачи'&&clinicDoctorEditId)dialog.showModal();
}

let clinicDoctorEditId='',clinicDoctorBusy=false,doctorReturnToOrder=false;
const cadRuleLabel='Когда отправлять CAD врачу на согласование?';
const cadRuleHelp='Считаем единицы в одном заказе. Например, если выбрано «От 3 единиц», заказ на 2 коронки проходит только ОТК, а на 3 и больше — ещё и согласование с врачом.';
function cadRuleOptions(selected,inherit=false){
  const options=[['required','От 1 единицы'],...['2','3','4','5','6'].map(n=>[n,'От '+n+' единиц']),['skip','Только ОТК лаборатории']];
  if(inherit)options.unshift(['clinic','По настройке клиники']);
  return options.map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
}
function clinicDoctorsMarkup(){
  const doctors=clinicRecord()?.doctors||[],editing=doctors.find(item=>item.id===clinicDoctorEditId);
  return `<section class="clinic-doctors"><header><div><h2>Врачи клиники</h2><p>Добавьте врачей, чтобы указывать их в заказах и печатных нарядах.</p></div>${doctorReturnToOrder?'<button type="button" class="btn outline" data-action="doctor-return">Вернуться к заказу</button>':''}</header><form id="clinic-doctor-form"><label class="field"><span>ФИО врача</span><input name="doctorName" autocomplete="off" maxlength="120" minlength="2" required value="${escapeHtml(editing?.name||'')}" placeholder="Фамилия Имя Отчество"></label><label class="field"><span>Специальность · необязательно</span><input name="doctorSpecialty" autocomplete="off" maxlength="80" value="${escapeHtml(editing?.specialty||'')}" placeholder="Например, ортопед"></label><label class="field"><span>${cadRuleLabel}</span><select name="cadApproval">${cadRuleOptions(editing?.cadApproval||'clinic',true)}</select></label><div class="clinic-doctor-form-actions">${editing?'<button class="btn outline" type="button" data-action="doctor-cancel">Отмена</button>':''}<button class="btn primary" type="submit">${editing?'Сохранить врача':'Добавить врача'}</button></div></form><div class="clinic-doctor-list">${doctors.length?doctors.map(item=>`<article class="clinic-doctor-row"><div><strong>${escapeHtml(item.name)}</strong>${item.specialty?`<span class="clinic-doctor-specialty">${escapeHtml(item.specialty)}</span>`:''}<span>${item.active!==false?'Доступен при создании заказа':'В архиве — сохранён в прежних заказах'}</span>${item.active!==false?doctorTelegramMarkup(item.id,Boolean(portalUser?.chiefVisit)):''}</div><div class="clinic-doctor-actions"><button type="button" class="btn outline" data-action="doctor-edit" data-value="${escapeHtml(item.id)}" aria-label="Изменить врача ${escapeHtml(item.name)}">Изменить</button><button type="button" class="btn outline" data-action="doctor-status" data-value="${escapeHtml(item.id)}" aria-label="${item.active!==false?'Архивировать':'Вернуть'} врача ${escapeHtml(item.name)}">${item.active!==false?'В архив':'Вернуть'}</button></div></article>`).join(''):'<p class="info-note">Врачей пока нет. Добавьте первого врача — он появится в списке при создании заказа.</p>'}</div></section>`;
}
async function persistClinicDoctors(doctors){
  const subjectId=portalUser?.subjectId,token=portalToken();
  let clients=JSON.parse(localStorage.getItem('create-dental-tech-clients')||'[]');
  const clinic=clients.find(item=>item.id===portalUser?.subjectId);
  if(!clinic)throw new Error('Клиника не найдена');
  const next=clients.map(item=>item.id===clinic.id?{...item,doctors,doctorsRevision:clinic.doctorsRevision||0}:item);
  await savePortal('clients',next);
  if(portalUser?.subjectId!==subjectId||portalToken()!==token)throw new Error('Сеанс изменился. Откройте список врачей заново.');
  const data=await loadPortalSection('clients');
  if(portalUser?.subjectId!==subjectId||portalToken()!==token)throw new Error('Сеанс изменился. Откройте список врачей заново.');
  localStorage.setItem('create-dental-tech-clients',JSON.stringify(data.clients));
}
async function changeClinicDoctor(id){
  if(clinicDoctorBusy)return;
  const doctors=clinicRecord()?.doctors||[],doctor=doctors.find(item=>item.id===id);if(!doctor)return;
  clinicDoctorBusy=true;
  try{await persistClinicDoctors(doctors.map(item=>item.id===id?{...item,active:item.active===false}:item));clinicDoctorEditId='';render();notify(doctor.active!==false?'Врач убран из выбора. В старых заказах имя сохранено.':'Врач снова доступен для выбора')}
  catch(error){notify(error.message)}finally{clinicDoctorBusy=false}
}
document.addEventListener('submit',async event=>{
  if(event.target.id!=='clinic-doctor-form')return;
  event.preventDefault();if(clinicDoctorBusy)return;
  const form=event.target;if(!form.reportValidity())return;
  const name=form.elements.doctorName.value.trim().replace(/\s+/g,' '),specialty=form.elements.doctorSpecialty.value.trim().replace(/\s+/g,' '),doctors=clinicRecord()?.doctors||[];
  if(name.length<2||name.length>120||/[<>]/.test(name))return profileError(form,'Укажите ФИО врача: от 2 до 120 символов');
  if(specialty.length>80||/[<>]/.test(specialty))return profileError(form,'Специальность: до 80 символов, без угловых скобок');
  if(doctors.some(item=>item.id!==clinicDoctorEditId&&item.active!==false&&item.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')))return profileError(form,'Врач с таким ФИО уже добавлен');
  const cadApproval=form.elements.cadApproval.value;
  const next=clinicDoctorEditId?doctors.map(item=>item.id===clinicDoctorEditId?{...item,name,specialty,cadApproval}:item):[...doctors,{id:crypto.randomUUID(),name,specialty,cadApproval,active:true}];
  clinicDoctorBusy=true;const button=form.closest('.cp-panel')?.querySelector('[type=submit]')||form.querySelector('[type="submit"]');button.disabled=true;
  try{await persistClinicDoctors(next);clinicDoctorEditId='';render();notify('Врач сохранён')}
  catch(error){profileError(form,error.message);button.disabled=false}finally{clinicDoctorBusy=false}
});

let clinicProfileSaving=false;
function clinicPage(){
  const clinic={...(clinicRecord()||{name:'Клиника',inn:'',city:'',address:'',phone:'',email:''}),...(state.clinicDrafts[state.clinicTab]||{})};
  const input=(name,value,type='text',placeholder='')=>`<input name="${name}" type="${type}" value="${escapeHtml(value||'')}" ${placeholder?`placeholder="${escapeHtml(placeholder)}"`:''}>`;
  const area=(name,value,placeholder='')=>`<textarea name="${name}" rows="4" ${placeholder?`placeholder="${escapeHtml(placeholder)}"`:''}>${escapeHtml(value||'')}</textarea>`;
  const tabsList=[['Основная информация'],['Контактные лица'],['Врачи'],['Настройки'],['Безопасность']];
  const fields={
    'Основная информация':`${field('Название клиники',input('name',clinic.name))}${field('Страна',`<select name="country" required>${[['RU','Россия'],['BY','Беларусь'],['AM','Армения'],['KZ','Казахстан'],['UZ','Узбекистан'],['AE','ОАЭ']].map(([code,name])=>`<option value="${code}" ${(clinic.country||'RU')===code?'selected':''}>${name}</option>`).join('')}</select>`)}${field('ИНН',input('inn',clinic.inn))}${field('Город',input('city',clinic.city))}${field('Адрес',input('address',clinic.address))}${field('График работы',input('workHours',clinic.workHours||'','text','Пн-Пт 09:00–18:00'))}${field('Телефон',input('phone',clinic.phone,'tel','+7 (___) ___-__-__'))}${field('Email',input('email',clinic.email,'email'))}`,
    'Контактные лица':`${field('Контактное лицо',input('contact',clinic.contact||''))}${field('Должность',input('contactPosition',clinic.contactPosition||''))}${field('Телефон контакта',input('contactPhone',clinic.contactPhone||clinic.phone||'','tel','+7 (___) ___-__-__'))}${field('Email контакта',input('contactEmail',clinic.contactEmail||clinic.email||'','email'))}`,
    'Настройки':`${field(cadRuleLabel,`<select name="cadApprovalRule">${cadRuleOptions(clinic.cadApprovalRule??(clinic.doctorCadApproval===false?'skip':Number(clinic.cadApprovalMinUnits)>1?String(clinic.cadApprovalMinUnits):'required'))}</select><small>${cadRuleHelp}</small>`)}${field('Промокод',`<input name="promoCode" value="${escapeHtml(clinic.promoCode||'')}" maxlength="40" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Введите промокод">`)}${field('Предпочтительный способ доставки',input('deliveryPreference',clinic.deliveryPreference||''))}${field('Условия оплаты',input('paymentTerms',clinic.paymentTerms||''))}${field('Комментарий для лаборатории',area('labNotes',clinic.labNotes||''))}`,
    'Безопасность':`${field('Email для входа',input('loginEmail',clinic.loginEmail||clinic.email||'','email'))}${field('Ответственный за доступ',input('accessManager',clinic.accessManager||clinic.contact||''))}${field('Телефон для подтверждений',input('securityPhone',clinic.securityPhone||clinic.phone||'','tel'))}${field('Заметка по доступу',area('securityNotes',clinic.securityNotes||''))}${portalUser?.chiefVisit?'':'<button type="button" class="btn outline" data-password-change>Сменить пароль</button>'}`
  };
  if(clinicMobileUI.mobileClinic){
    return renderPhoneProfile({
      shell,icon,escapeHtml,clinic,fields,state,portalUser,portalToken,doctorReturnToOrder,
      doctorTelegramMarkup,clinicTranslateDom,cadRuleOptions,render,
      busy:()=>clinicDoctorBusy||clinicProfileSaving,
      editDoctor:id=>{clinicDoctorEditId=id},changeClinicDoctor
    });
  }
  const active=state.clinicTab==='Врачи'?'Врачи':fields[state.clinicTab]?state.clinicTab:'Основная информация';
  const mainTab=active==='Основная информация';
  const logoPanel=mainTab?`<div class="clinic-photo"><strong>Логотип клиники</strong><img id="clinic-logo-preview" src="${escapeHtml(clinic.logo||assets+'clinic.png')}" alt="Логотип клиники"><button type="button" data-action="change-logo">Изменить логотип</button><input id="clinic-logo-input" name="logoFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></div>`:'';
  const logoValue=mainTab?`<input type="hidden" name="logo" value="${escapeHtml(clinic.logo||'')}">`:'';
  const clinicTabs=`<div class="tech-segment clinic-page-segment">${tabsList.map(([label])=>`<button data-action="clinic-tab" data-value="${escapeHtml(label)}" class="${active===label?'active':''}">${escapeHtml(label)}</button>`).join('')}</div>`;
  const sectionLabel=clinicSections.find(section=>section.key===state.clinicMobileSection)?.label;
  shell(`${sectionLabel?`<button type="button" class="clinic-mobile-back" data-mobile-ui="clinic-back">${icon('back',18)} Моя клиника</button>`:''}<div class="tech-heading clinic-page-heading"><div><h1><span class="clinic-desktop-title">Моя клиника</span><span class="clinic-mobile-title">${escapeHtml(sectionLabel||'Моя клиника')}</span></h1></div></div>${clinicTabs}${clinicMobileUI.sectionsMarkup(state.clinicMobileSection)}<div class="clinic-content clinic-settings-content${sectionLabel?' section-open':''}" data-section="${escapeHtml(active)}">${active==='Врачи'?clinicDoctorsMarkup():`${logoPanel}<form id="clinic-form" class="clinic-form">${logoValue}<div class="form-grid">${fields[active]}<div class="save-field"><button class="btn primary" type="submit" ${clinicProfileSaving?'disabled':''}>${clinicProfileSaving?'Сохранение…':'Сохранить изменения'}</button></div></div></form>`}</div>`);
}
function referencePage(){shell(`${title('Справочник','Информация о конструкциях, материалах и оформлении заказов.')}<div class="reference-grid">${[['Коронки E.max','Эстетичные цельнокерамические реставрации.'],['Виниры','Тонкие накладки для восстановления улыбки.'],['Мостовидные протезы','Конструкции для замещения отсутствующих зубов.'],['3D сканирование','Цифровые слепки для точной работы.']].map(([h,p])=>`<article class="reference-card">${icon('book',25)}<h3>${h}</h3><p>${p}</p></article>`).join('')}</div>`)}
let technicianCabinet=null;
let workerCabinet=null;
let portalReady=false;
let portalUser=null;
let authMode=initialRoute.mode||'login';
let portalError='';
let authNotice='';
let authDraft={name:'',phone:'',email:'',country:'RU',city:'',address:'',password:'',promoCode:String(oldLink.get('promo')||oldLink.get('promoCode')||'').trim().toUpperCase()};
const authTranslations={
  ru:{login:'Личный кабинет',register:'Регистрация клиники',subtitle:'Заказы, производство и связь с лабораторией.',clinic:'Название клиники',phone:'Телефон',email:'Email',country:'Страна',city:'Город',address:'Адрес',password:'Пароль от 8 символов',emailLogin:'Email или логин',loginButton:'Войти',registerButton:'Зарегистрироваться',registerLink:'Регистрация',forgot:'Забыли пароль?',back:'← Вернуться ко входу',recover:'Восстановление пароля',recoverText:'Напишите нам, чтобы получить новый пароль:',countries:['Россия','Беларусь','Армения','Казахстан','Узбекистан','ОАЭ']},
  am:{login:'Create Dental-ի անձնական էջ',register:'Կլինիկայի գրանցում',subtitle:'Պատվերներ, արտադրություն և կապ լաբորատորիայի հետ։',clinic:'Կլինիկայի անվանումը',phone:'Հեռախոս',email:'Էլ․ փոստ',country:'Երկիր',city:'Քաղաք',address:'Հասցե',password:'Գաղտնաբառ՝ առնվազն 8 նիշ',emailLogin:'Էլ․ փոստ կամ մուտքանուն',loginButton:'Մուտք գործել',registerButton:'Գրանցել կլինիկան',registerLink:'Գրանցում',forgot:'Մոռացե՞լ եք գաղտնաբառը',back:'← Վերադառնալ մուտքին',recover:'Գաղտնաբառի վերականգնում',recoverText:'Նոր գաղտնաբառ ստանալու համար գրեք մեզ՝',countries:['Ռուսաստան','Բելառուս','Հայաստան','Ղազախստան','Ուզբեկստան','ԱՄԷ']},
  uz:{login:'Create Dental shaxsiy kabineti',register:'Klinikani ro‘yxatdan o‘tkazish',subtitle:'Buyurtmalar, ishlab chiqarish va laboratoriya bilan aloqa.',clinic:'Klinika nomi',phone:'Telefon',email:'Email',country:'Mamlakat',city:'Shahar',address:'Manzil',password:'Parol — kamida 8 belgi',emailLogin:'Email yoki login',loginButton:'Kirish',registerButton:'Klinikani ro‘yxatdan o‘tkazish',registerLink:'Ro‘yxatdan o‘tish',forgot:'Parolni unutdingizmi?',back:'← Kirishga qaytish',recover:'Parolni tiklash',recoverText:'Yangi parol olish uchun bizga yozing:',countries:['Rossiya','Belarus','Armaniston','Qozog‘iston','O‘zbekiston','BAA']},
  kk:{login:'Create Dental жеке кабинеті',register:'Клиниканы тіркеу',subtitle:'Тапсырыстар, өндіріс және зертханамен байланыс.',clinic:'Клиника атауы',phone:'Телефон',email:'Email',country:'Ел',city:'Қала',address:'Мекенжай',password:'Құпиясөз — кемінде 8 таңба',emailLogin:'Email немесе логин',loginButton:'Кіру',registerButton:'Клиниканы тіркеу',registerLink:'Тіркелу',forgot:'Құпиясөзді ұмыттыңыз ба?',back:'← Кіруге оралу',recover:'Құпиясөзді қалпына келтіру',recoverText:'Жаңа құпиясөз алу үшін бізге жазыңыз:',countries:['Ресей','Беларусь','Армения','Қазақстан','Өзбекстан','БАӘ']},
  ar:{login:'الحساب الشخصي — Create Dental',register:'تسجيل العيادة',subtitle:'الطلبات والإنتاج والتواصل مع المختبر.',clinic:'اسم العيادة',phone:'الهاتف',email:'البريد الإلكتروني',country:'الدولة',city:'المدينة',address:'العنوان',password:'كلمة المرور — 8 أحرف على الأقل',emailLogin:'البريد الإلكتروني أو اسم المستخدم',loginButton:'دخول',registerButton:'تسجيل العيادة',registerLink:'التسجيل',forgot:'هل نسيت كلمة المرور؟',back:'العودة إلى تسجيل الدخول ←',recover:'استعادة كلمة المرور',recoverText:'راسلنا للحصول على كلمة مرور جديدة:',countries:['روسيا','بيلاروس','أرمينيا','كازاخستان','أوزبكستان','الإمارات']}
};
function localizeAuth(){
  const page=document.querySelector('.portal-login');if(!page)return;
  const route=routeFromPath(location.pathname);let locale=route.locale||document.documentElement.dataset.locale||'ru';try{if(!route.locale)locale=localStorage.getItem('create-dental-locale')||locale}catch{}
  if(locale==='hy')locale='am';const t=authTranslations[locale]||authTranslations.ru;page.dir=locale==='ar'?'rtl':'ltr';page.lang=locale==='am'?'hy':locale==='kk'?'kk':locale;
  const title=page.querySelector('h1');if(title)title.textContent=authMode==='register'?t.register:authMode==='recover'?t.recover:t.login;
  const subtitle=page.querySelector(':scope > section > p:not([class])');if(subtitle)subtitle.textContent=locale==='ru'&&authMode==='register'?'Создайте кабинет для работы с лабораторией.':authMode==='recover'?t.recoverText:t.subtitle;
  const labels=[t.clinic,t.phone,t.email,t.city,t.address,t.password];
  page.querySelectorAll('#portal-login-form label').forEach(label=>{if(label.dataset.authField==='country'){const country=label.querySelector('input[name=country]')?.value||'RU',index=['RU','BY','AM','KZ','UZ','AE'].indexOf(country);label.querySelector('[data-auth-label]').textContent=t.country;label.querySelector('[data-auth-country]').textContent=t.countries[index]||country;return}if(label.querySelector('select')){label.childNodes[0].textContent=t.country;label.querySelectorAll('option').forEach((option,i)=>{option.textContent=t.countries[i]||option.textContent});return}if(label.htmlFor==='portal-login-password')return;if(label.firstChild?.nodeType===Node.TEXT_NODE){const name=label.querySelector('input')?.name;const byName={name:t.clinic,phone:t.phone,email:authMode==='login'?t.emailLogin:t.email,city:t.city,address:t.address,password:t.password,promoCode:'Промокод'};label.firstChild.textContent=byName[name]||t.emailLogin}});
  const submit=page.querySelector('#portal-login-form .btn.primary');if(submit)submit.textContent=authMode==='register'?t.registerButton:t.loginButton;
  const links=page.querySelectorAll('.auth-links button');links.forEach(button=>{if(button.dataset.authMode==='register')button.textContent=t.registerLink;else if(button.dataset.authMode==='recover')button.textContent=t.forgot;else button.textContent=t.back});
  const recovery=page.querySelector('.auth-recovery h2');if(recovery)recovery.textContent=t.recover;
}
document.addEventListener('create-dental:locale-changed',()=>{if(portalReady&&portalUser?.role==='clinic'){render();return}localizeAuth()});
function currentAuthLocale(){return 'ru'}
const authLocaleMeta={ru:{slug:'ru',country:'RU'},am:{slug:'am',country:'AM'},uz:{slug:'uz',country:'UZ'},kk:{slug:'kz',country:'KZ'},ar:{slug:'uae',country:'AE'}};
function loginView(){
  const locale='ru',meta=authLocaleMeta.ru;
  if(authMode==='register'){
    const canonical=pathFor(null,'register');
    if(location.pathname!==canonical)navigate(canonical,{replace:true});
  }
  const field=(label,name,type='text',minimum='',value='')=>{
    const locationAttrs=name==='city'||name==='address'
      ?'autocomplete="off" spellcheck="false" data-1p-ignore="true" role="combobox" aria-autocomplete="list" aria-expanded="false"'
      :'';
    return `<label>${label}<input name="${name}" type="${type}" value="${escapeHtml(value)}" ${minimum?`minlength="${minimum}"`:''} ${locationAttrs} required></label>`;
  };
  const labels=authTranslations[locale]||authTranslations.ru;
  const countryIndex=['RU','BY','AM','KZ','UZ','AE'].indexOf(meta.country);
  const countryCodes=['RU','BY','AM','KZ','UZ','AE'];
  const fixedCountry=`<label><span>${labels.country}</span><select name="country" required>${countryCodes.map((code,index)=>`<option value="${code}" ${authDraft.country===code?'selected':''}>${escapeHtml(labels.countries[index])}</option>`).join('')}</select></label>`;
  const loginEmail=$('#portal-login-form[data-mode="login"] input[name="email"]')?.value||authDraft.recoveryLogin||'';
  const form=authMode==='register'
    ?`${field(labels.clinic,'name','text','',authDraft.name)}${field(labels.phone,'phone','tel','',authDraft.phone)}${field(labels.email,'email','email','',authDraft.email)}${fixedCountry}${field(labels.city,'city','text','',authDraft.city)}${field(labels.address,'address','text','',authDraft.address)}${field(labels.password,'password','password',8,authDraft.password)}<label class="auth-consent"><input type="checkbox" name="personalDataConsentVersion" value="1.0" required><span>Даю отдельное согласие на обработку персональных данных для регистрации и работы в кабинете клиники. <a href="/assets/legal/consent-data.html?v=consent-2" target="_blank" rel="noopener">Текст согласия</a></span></label><button class="btn primary">${labels.registerButton}</button>`
    :`${field(labels.emailLogin,'email','text','',loginEmail)}<div class="login-password-field"><label for="portal-login-password">Пароль</label><input id="portal-login-password" name="password" autocomplete="current-password" type="password" required></div><button class="btn primary">${labels.loginButton}</button>`;
  const links=authMode==='login'
    ?'<div class="auth-links"><button type="button" data-auth-mode="register">Регистрация</button><button type="button" data-auth-mode="recover">Забыли пароль?</button></div>'
    :'<div class="auth-links"><button type="button" data-auth-mode="login">← Вернуться ко входу</button></div>';
  const content=authMode==='recover'
    ?`<cd-password-recovery data-login="${escapeHtml(loginEmail)}"></cd-password-recovery>`
    :`<form id="portal-login-form" data-mode="${authMode}">${form}</form>`;
  $('#app').innerHTML=`<main class="portal-login auth-story"><div class="portal-login-tools"><a class="auth-home" href="/" aria-label="Create Dental — на главную"><img class="portal-logo" src="${logo}" alt="Create Dental"></a>${languageSwitcherMarkup()}</div><section><h1>${authMode==='register'?labels.register:authMode==='recover'?labels.recover:labels.login}</h1>${authMode==='recover'?'<p class="auth-description">Новый пароль нужно подтвердить в Telegram.</p>':`<p>${labels.subtitle}</p>`}${content}${authMode==='recover'?'':links}${authNotice?`<p class="portal-login-success">${escapeHtml(authNotice)}</p>`:''}${portalError?`<p class="portal-login-error">${escapeHtml(portalError)}</p>`:''}</section><div class="auth-scene" aria-hidden="true"></div>${portalFooter()}</main>`;
  localizeAuth();
}
function setClinicAppearance(enabled){
  const root=document.documentElement;
  const worker=portalUser?.role==='worker'&&!enabled;
  if(enabled===root.hasAttribute('data-clinic-ui')&&worker===root.hasAttribute('data-worker-ui'))return;
  root.toggleAttribute('data-worker-ui',worker);
  root.toggleAttribute('data-clinic-ui',enabled);
}
function render(){if(!portalReady){if(portalToken()){
  const startup=$('#app').querySelector?.('.startup-notice');
  if(!portalError && startup?.querySelector('artem-loader[data-action="cabinet"]')){
    startup.removeAttribute('id');
    return;
  }
  $('#app').innerHTML=portalError?`<div class="startup-notice"><div role="alert"><h2>Не удалось загрузить кабинет</h2><p>${escapeHtml(portalError)}</p><button type="button" class="btn primary" data-startup-retry>Повторить загрузку</button></div></div>`:'<div class="startup-notice"><div role="status"><artem-loader data-action="cabinet"></artem-loader>Загрузка кабинета...</div></div>';return}setClinicAppearance(false);loginView();return}state.role=portalUser.role;setClinicAppearance(state.role==='clinic');if(state.role==='technician'){technicianCabinet.render();return}if(state.role==='worker'){workerCabinet.render();return}const page=state.page;({home:dashboard,new:newOrder,orders:ordersPage,detail,files:filesPage,messages:messagesPage,clinic:renderClinicSettings,reference:referencePage}[page]||dashboard)();if(state.datePickerOpen)queueMicrotask(positionDatePicker);if(page==='messages'||page==='home')queueMicrotask(loadMessages)}
function syncRoute(){
  const route=routeFromPath(location.pathname);
  if(!portalReady){authMode=route.mode||'login';render();return}
  if(route.role!==portalUser.role){navigate(pathFor(portalUser.role,portalUser.role==='clinic'?'home':'overview'),{replace:true});state.page='home'}
  else if(portalUser.role==='clinic'){state.page=route.page;
    if(route.page==='orders'){
      if(new URLSearchParams(location.search).get('receipts')==='overdue')state.filter='Ждут приёмки';
      else if(state.filter==='Ждут приёмки')state.filter='Все';
    }
    state.orderId=route.orderId?resolveOrderId(route.orderId,currentOrders()):state.orderId}
  render();
  refreshClinicPricing();
}
function applyPortalData(data){
  clinicPricingGeneration++;clinicPricingUpdatedAt=0;
  if(portalUser?.subjectId!==data.user.subjectId){showArchivedDoctors=false;state.profileArchive=false;state.messages=[];clinicDoctorEditId='';doctorReturnToOrder=false;}
  portalUser=data.user;
  activePromoCode=promoPricingEnabled?String(data.promoCode||'').toUpperCase():'';
  promoPrices=promoPricingEnabled&&data.promoPrices&&typeof data.promoPrices==='object'?data.promoPrices:{};
  if(data.deliverySettings&&typeof data.deliverySettings==='object'){const freeThreshold=Number(data.deliverySettings.freeThreshold),fee=Number(data.deliverySettings.fee);deliverySettings={...data.deliverySettings,freeThreshold:Number.isFinite(freeThreshold)&&freeThreshold>=0?freeThreshold:defaultDeliverySettings.freeThreshold,fee:Number.isFinite(fee)&&fee>=0?fee:defaultDeliverySettings.fee};}
  portalPromoCodes=Array.isArray(data.promoCodes)?structuredClone(data.promoCodes):portalPromoCodes;
  if(Array.isArray(data.workCatalog))workCatalog.splice(0,workCatalog.length,...structuredClone(data.workCatalog));
  orders.splice(0,orders.length,...data.orders);
  portalHistory=data.orderHistory||[];
  portalClientRequests=data.clientRequests||[];
  portalTasks.splice(0,portalTasks.length,...(data.tasks||[]));
  localStorage.setItem('create-dental-tech-orders',JSON.stringify(data.orderOverrides));
  localStorage.setItem('create-dental-tech-clients',JSON.stringify(data.clients));
  localStorage.setItem('create-dental-employees',JSON.stringify(data.employees));
}
function refreshClinicPricingMarkup(){
  if(!clinicPricingMarkupPending||state.page!=='new'||orderCreationInFlight)return;
  // Never rebuild patient/file forms or interrupt an input in the basket.
  if(state.step!==1&&state.step!==3)return;
  const editing=document.activeElement;
  if(editing?.matches('input,textarea,select'))return;
  if(hasCabinetEditor(document))return;
  clinicPricingMarkupPending=false;
  if(state.step===3){newOrder();return;}
  const choices=document.querySelector('.work-picker > .work-detail,.work-picker > .order-work-grid'),cart=document.querySelector('.order-draft');
  const focused=editing?.closest('.work-picker,.order-draft')?{action:editing.dataset.action,value:editing.dataset.value}:null;
  const expanded=cart?.classList.contains('expanded'),scroll={left:window.scrollX,top:window.scrollY};
  if(choices)choices.outerHTML=workChooser();
  if(cart){cart.outerHTML=orderDraft();if(expanded){document.querySelector('.order-draft')?.classList.add('expanded');document.querySelector('.mobile-order-summary')?.setAttribute('aria-expanded','true');}}
  if(focused?.action)Array.from(document.querySelectorAll('.work-picker [data-action],.order-draft [data-action]')).find(node=>node.dataset.action===focused.action&&node.dataset.value===focused.value)?.focus({preventScroll:true});
  window.scrollTo({...scroll,behavior:'instant'});
}
async function refreshClinicPricing(){
  if(!portalReady||portalUser?.role!=='clinic'||document.visibilityState!=='visible')return;
  const token=portalToken(),clinicId=portalUser.subjectId,generation=clinicPricingGeneration;
  if(clinicPricingRequest?.token===token)return clinicPricingRequest.promise;
  if(Date.now()-clinicPricingUpdatedAt<10000){refreshClinicPricingMarkup();return;}
  const request={token,promise:null};clinicPricingRequest=request;
  request.promise=(async()=>{
    try{
      const data=await loadPortalSection('clinic-pricing');
      if(generation!==clinicPricingGeneration||portalToken()!==token||!portalReady||portalUser?.role!=='clinic'||portalUser.subjectId!==clinicId||data.clinicId!==clinicId)return;
      if(!Array.isArray(data.workCatalog)||!data.promoPrices||typeof data.promoPrices!=='object'||!data.deliverySettings)return;
      clinicPricingUpdatedAt=Date.now();
      const code=promoPricingEnabled?String(data.promoCode||'').toUpperCase():'',prices=promoPricingEnabled?data.promoPrices:{};
      const changed=JSON.stringify([activePromoCode,promoPrices,workCatalog,deliverySettings])!==JSON.stringify([code,prices,data.workCatalog,data.deliverySettings]);
      if(!changed)return;
      activePromoCode=code;promoPrices=prices;
      workCatalog.splice(0,workCatalog.length,...structuredClone(data.workCatalog));deliverySettings=structuredClone(data.deliverySettings);
      clinicPricingMarkupPending=true;refreshClinicPricingMarkup();
    }catch{/* Keep the current draft and prices on a temporary connection failure. */}
    finally{if(clinicPricingRequest===request)clinicPricingRequest=null;}
  })();
  return request.promise;
}
async function downloadClinicPrice(button){
  if(clinicPriceDownloadInFlight||portalUser?.role!=='clinic')return;
  clinicPriceDownloadInFlight=true;const token=portalToken(),clinicId=portalUser.subjectId,label=button.innerHTML;
  button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='Готовим прайс…';
  try{
    const data=await loadPortalSection('clinic-pricing');
    if(portalToken()!==token||portalUser?.role!=='clinic'||portalUser.subjectId!==clinicId||data.clinicId!==clinicId)return;
    openPricePrint({catalog:buildClinicPriceCatalog(data),logo:`${assets}create-dental-logo-print.png`,onError:()=>notify('Не удалось подготовить прайс. Повторите попытку.')});
  }catch(error){notify(error.message||'Не удалось загрузить актуальный прайс');}
  finally{clinicPriceDownloadInFlight=false;if(button.isConnected){button.disabled=false;button.removeAttribute('aria-busy');button.innerHTML=label;}}
}
async function hydratePortal(){
  return loadPortalView(false);
}
function refreshWouldInterruptEditor(){
  return (portalUser?.role==='clinic'&&state.page==='new')||hasCabinetEditor(document,{protectForms:true});
}
let deferredPortalRefresh=false,portalRefreshRunning=false;
async function refreshVisiblePortal(){
  if(portalRefreshRunning||!portalReady||document.visibilityState!=='visible')return;
  portalRefreshRunning=true;
  deferredPortalRefresh=false;
  try{await loadPortalView(true)}
  catch(error){portalError=error.message;notify('Не удалось обновить данные: '+error.message)}
  finally{portalRefreshRunning=false}
}
function refreshClinicNotices(){
  const center=document.querySelector('.notification-center');
  if(!center||!['worker','technician','clinic'].includes(portalUser?.role))return;
  const list=center.querySelector('.notification-list');
  const expanded=new Set(Array.from(center.querySelectorAll('.notice-toggle[aria-expanded=true]'),el=>el.dataset.historyOrder));
  const top=list?.scrollTop||0;
  const template=document.createElement('template');
  template.innerHTML=notificationCenterMarkup(portalUser.role==='clinic'?{clinic:true}:{staff:true});
  const next=template.content.firstElementChild;
  for(const button of next.querySelectorAll('.notice-toggle')){
    if(expanded.has(button.dataset.historyOrder)){
      button.setAttribute('aria-expanded','true');
      button.nextElementSibling.hidden=false;
    }
  }
  if(center.isEqualNode(next))return;
  center.replaceWith(next);
  const updated=next.querySelector('.notification-list');
  if(updated)updated.scrollTop=top;
}
async function loadPortalView(background){
  const token=background?portalToken():null;
  const path=background?location.pathname:null;
  function pauseBackgroundRefresh(){
    if(!background)return false;
    if(!portalReady||portalToken()!==token||location.pathname!==path||document.visibilityState!=='visible')return true;
    if(!refreshWouldInterruptEditor())return false;
    deferredPortalRefresh=true;
    return true;
  }
  if(pauseBackgroundRefresh())return;
  // Start the technician cabinet from a compact response. The complete
  // history and logo payload is fetched in the background for detail pages.
  const data=await loadPortal('compact');
  if(pauseBackgroundRefresh())return;
  if(data.user.role==='technician'&&!technicianCabinet){
    const {createTechnicianCabinet}=await import('./technician.js?v=chief-rail-1217');
    technicianCabinet=createTechnicianCabinet({root:()=>$('#app'),orders,assets,logo,icon,toothChart,jaws:{upper:upperTeeth,lower:lowerTeeth},bridgeRange,variantUsesJawSplit,variantNeedsNoTeeth,isActive:()=>state.role==='technician',currentUser:()=>portalUser,orderHistory:()=>portalHistory,clientRequests:()=>portalClientRequests,tasks:()=>portalTasks,deliverySettings:()=>({...deliverySettings}),onDeliverySettingsUpdate:settings=>{deliverySettings={...defaultDeliverySettings,...settings}},promoCodes:()=>portalPromoCodes,onPromoCodesUpdate:items=>{portalPromoCodes=structuredClone(items)},onUserUpdate:user=>{portalUser=user}});
    // The custom selects measure their native controls once, at first render.
    const sheets=document.querySelectorAll('link[data-chief-restore],link[data-chief-mobile],link[data-chief-desktop],link[data-production-settings]');
    await Promise.all([...sheets].filter(link=>!link.sheet).map(link=>new Promise(resolve=>{
      const timer=setTimeout(finish,3000);
      function finish(){
        clearTimeout(timer);
        link.removeEventListener('load',finish);
        link.removeEventListener('error',finish);
        resolve();
      }
      link.addEventListener('load',finish);
      link.addEventListener('error',finish);
    })));
  }
  if(data.user.role==='worker'&&!workerCabinet){
    const {createWorkerCabinet}=await import('./worker.js?v=chief-lead-route-1217');
    workerCabinet=createWorkerCabinet({clinicHelpArtem,chiefVisitBar,root:()=>$('#app'),orders,assets,logo,icon,toothChart,isActive:()=>state.role==='worker',currentUser:()=>portalUser,orderHistory:()=>portalHistory,tasks:()=>portalTasks,onUserUpdate:user=>{portalUser=user}});
  }
  if(!background&&!portalReady&&data.user.role==='clinic'&&!data.user.chiefVisit){
    const loader=document.querySelector('.startup-notice artem-loader[data-action="cabinet"]');
    await loader?.finishFirstVisit?.(data.user.subjectId);
  }
  applyPortalData(data);
  portalReady=true;
  portalError='';
  refreshNotificationCenter().then(refreshClinicNotices).catch(()=>{});
  syncRoute();
  if(data.user.role==='technician'){
    // Keep the first paint compact and hydrate the two heavy collections in
    // parallel. Other sections already arrive in the compact snapshot.
    Promise.all([loadPortalSection('orderHistory'),loadPortalSection('clients')]).then(([historyData,clientsData])=>{
      if(!portalReady||portalUser?.subjectId!==data.user.subjectId)return;
      portalHistory=historyData.orderHistory||[];
      localStorage.setItem('create-dental-tech-clients',JSON.stringify(clientsData.clients||[]));
      if(state.role==='technician'&&!hasCabinetEditor(document))technicianCabinet?.render();
    }).catch(()=>{});
  }
}
function currentOrderDraft(){syncDraftShade();return {form:{...state.form},variants:allVariants().filter(variantIsComplete).map(variant=>({...variant,bridgeRanges:variant.bridgeRanges.map(range=>[...range]),selectedTeeth:[...variant.selectedTeeth]})),uploaded:[...state.uploaded],estimate:totalOrderEstimateText()}}
function resetCurrentVariant(keepWork=false){
  if(!keepWork){
    state.work='';state.toothMode='Одиночка';state.selectedTeeth=[];
    state.bridgeRanges=[];state.bridgeStart=null;
  }
  state.currentVariantBase=null;state.workOptionCollapsed=false;state.prostheticAddonDraft=null;state.restorationChoices=null;
  state.workOption='';state.form.construction=state.work;state.form.material='';state.form.quantity='1';
}
function resetOrderDraft({attached=false}={}){state.uploaded.forEach(item=>releaseClinicDraftFile(item,{attached}));clinicOrderIdentity=null;clinicAssistantSession={};const due=new Date(Date.now()+14*86400000).toISOString().slice(0,10);state.form={doctorId:'',surname:'',initials:'',patronymic:'',birth:'',orderType:'',construction:'',material:'',quantity:'1',due,shade:'',comment:''};state.orderVariants=[];resetCurrentVariant();state.uploaded=[];state.step=0}
function persistCurrentVariant(){
  const variant=currentVariant();
  if(!variantIsComplete(variant)||variant.toothMode==='Мост'&&state.bridgeStart)return false;
  const previousTeeth=implantAnalogRestorationTeeth(state.orderVariants||[]);
  const index=currentVariantBaseIndex();
  if(index>=0)state.orderVariants[index]=cloneVariant(variant);
  else if(!currentVariantSaved()&&!currentSurgicalGuideIncluded()){
    if(orderServiceCount(state.orderVariants||[])>=10){notify('В одном заказе можно добавить до 10 услуг');return false;}
    state.orderVariants=[...(state.orderVariants||[]),cloneVariant(variant)];
  }
  reconcileImplantAnalogTeeth(previousTeeth);
  state.currentVariantBase=cloneVariant(variant);return true;
}
function addOrderVariant(){
  if(!currentVariantSaved())return;
  resetCurrentVariant(true);render();
}
function selectWorkOption(option){
  if(option===state.workOption)return true;
  state.restorationChoices=null;
  state.currentVariantBase=null;
  if(state.orderVariants?.length&&requiresRestorationShade({work:state.work,workOption:option})){
    const occupied=occupiedRestorationTeeth();
    if(state.selectedTeeth.every(tooth=>occupied.has(tooth))){
      const saved=state.orderVariants.find(line=>line.work===state.work&&line.workOption===option&&line.toothMode===state.toothMode&&line.selectedTeeth?.length&&line.selectedTeeth.every(tooth=>state.selectedTeeth.includes(tooth)));
      if(saved){
        state.currentVariantBase=cloneVariant(saved);
        if(requiresRestorationMaterial(saved))state.restorationChoices={option,byTooth:Object.fromEntries(saved.selectedTeeth.map(tooth=>[tooth,saved.restorationMaterialsByTooth?.[tooth]||saved.restorationMaterial||'']))};
      }
    }
  }
  state.prostheticAddonDraft=null;
  state.workOptionCollapsed=false;
  state.workOption=option;state.form.construction=state.work;state.form.material=option;state.form.quantity='1';
  return true;
}
// A saved line keeps its own teeth when the user browses another category.
function preserveCurrentOrderVariant(){
  state.currentVariantBase=null;
  state.prostheticAddonDraft=null;
  state.workOptionCollapsed=false;
  return true;
}
function chooseOrderWork(work){
  preserveCurrentOrderVariant();
  state.work=work;state.workOption='';state.form.construction=work;state.form.material='';
  return true;
}
function chooseOrderWorkOption(option){
  if(option===state.workOption)state.workOptionCollapsed=!state.workOptionCollapsed;
  else selectWorkOption(option);
  return true;
}
function addPriceOptionToCart(option){
  selectWorkOption(option);
  state.workOptionCollapsed=false;
  const variant=currentVariant();
  if(variant.toothMode==='Мост'&&state.bridgeStart)return notify('Выберите последний зуб моста');
  if(state.selectedTeeth.length&&!variant.selectedTeeth.length&&requiresRestorationShade(variant))return notify('На выбранные зубы уже добавлена реставрация. Выберите свободные зубы.');
  if(!variantIsComplete(variant))return notify('Выберите зубы или челюсть, затем нажмите корзинку');
  if(variant.toothMode==='Мост'&&requiresRestorationShade(variant)&&variant.selectedTeeth.some(tooth=>!variant.bridgeRanges.some(range=>range.includes(tooth))))return notify('В мост входит зуб с другой реставрацией. Выберите мост из свободных зубов.');
  const materialIssue=restorationMaterialError([variant]);
  if(materialIssue)return notify(materialIssue);
  if(currentVariantSaved()||currentSurgicalGuideIncluded())return notify('Эта позиция уже в заказе');
  if(persistCurrentVariant())notify('Услуга добавлена в корзину');
}
function activeProstheticAddon(){
  const draft=state.prostheticAddonDraft;
  const current=currentVariant();
  if(!draft||draft.sourceSignature!==variantSignature(current))return null;
  return allowsProstheticAddons(current)?draft:null;
}
function allowsProstheticAddons(variant){
  return variant.work==='Реставрации'&&Boolean(variant.workOption)&&!/рефрактор/iu.test(variant.workOption);
}
function prostheticAddonTeeth(optionName){
  const current=currentVariant();
  if(!isLabImplantAnalog(optionName))return current.selectedTeeth;
  const restorations=current.work?[current]:[];
  return [...new Set(restorations.filter(allowsProstheticAddons).flatMap(variant=>variant.selectedTeeth||[]))].sort((a,b)=>a-b);
}
function prostheticOccupiedTeeth(optionName){
  const analog=isLabImplantAnalog(optionName);
  return new Set(allVariants().filter(variant=>variant.work==='Протетика'&&isLabImplantAnalog(variant.serviceId||variant.workOption)===analog).flatMap(variant=>variant.selectedTeeth||[]));
}
function inheritedProstheticSystem(tooth){
  const systems=new Set(allVariants().filter(variant=>variant.work==='Протетика'&&!isLabImplantAnalog(variant.serviceId||variant.workOption)&&variant.selectedTeeth?.includes(tooth)&&implantSystems.includes(variant.implantSystem)).map(variant=>variant.implantSystem));
  return systems.size===1?[...systems][0]:'';
}
function prostheticAddonSystem(draft,tooth){
  return isLabImplantAnalog(draft.optionName)?draft.implantSystemsByTooth?.[tooth]??inheritedProstheticSystem(tooth):draft.implantSystem;
}
function setProstheticAddonSystem(value,tooth){
  const draft=activeProstheticAddon();
  if(!draft)return;
  const system=implantSystems.includes(value)?value:'';
  if(isLabImplantAnalog(draft.optionName)){
    tooth=Number(tooth);
    if(!draft.selectedTeeth.includes(tooth))return;
    draft.implantSystemsByTooth||={};
    draft.implantSystemsByTooth[tooth]=system;
  }else draft.implantSystem=system;
}
function prostheticAddonSelectedTeeth(draft){
  const occupied=prostheticOccupiedTeeth(draft.optionName),available=prostheticAddonTeeth(draft.optionName);
  return draft.selectedTeeth.filter(tooth=>available.includes(tooth)&&!occupied.has(tooth));
}
function prostheticAddonGroups(draft,teeth){
  const groups=new Map();
  for(const tooth of teeth){
    const system=prostheticAddonSystem(draft,tooth);
    if(!groups.has(system))groups.set(system,[]);
    groups.get(system).push(tooth);
  }
  return [...groups].map(([implantSystem,selectedTeeth])=>({work:'Протетика',workOption:draft.optionName,toothMode:'Одиночка',bridgeRanges:[],selectedTeeth,implantSystem,...(isQuantityOnlySelection('Протетика',draft.optionName)?{units:selectedTeeth.length}:{})}));
}
function prostheticAddonCanConfirm(draft){
  const teeth=prostheticAddonSelectedTeeth(draft);
  return teeth.length>0&&teeth.every(tooth=>implantSystems.includes(prostheticAddonSystem(draft,tooth)))&&orderServiceCount(allVariants().filter(variantIsComplete))+prostheticAddonGroups(draft,teeth).length<=10;
}
function addProstheticAddon(optionName){
  const category=workCatalog.find(item=>item.name==='Протетика'),option=category?.options.find(item=>workOptionName(item)===optionName),current=currentVariant();
  if(!allowsProstheticAddons(current)||!currentVariantSaved())return;
  if(activeProstheticAddon()?.optionName===optionName){state.prostheticAddonDraft=null;return}
  if(!option)return notify('Не удалось найти выбранную позицию протетики');
  if(!variantIsComplete(current))return notify('Сначала выберите зубы и исполнение текущей услуги');
  if(orderServiceCount(allVariants().filter(variantIsComplete))+1>10)return notify('В одном заказе можно добавить до 10 услуг');
  state.prostheticAddonDraft={optionName,implantSystem:'',implantSystemsByTooth:{},sourceSignature:variantSignature(current),selectedTeeth:[]};
}
function toggleProstheticAddonTooth(tooth){
  const draft=activeProstheticAddon();
  if(!draft||!prostheticAddonTeeth(draft.optionName).includes(tooth)||prostheticOccupiedTeeth(draft.optionName).has(tooth))return;
  draft.selectedTeeth=draft.selectedTeeth.includes(tooth)?draft.selectedTeeth.filter(value=>value!==tooth):[...draft.selectedTeeth,tooth].sort((a,b)=>a-b);
}
function confirmProstheticAddon(){
  const draft=activeProstheticAddon(),current=currentVariant();
  if(!draft||(current.work&&!currentVariantSaved()))return notify('Выберите комплектующую заново');
  const teeth=prostheticAddonSelectedTeeth(draft);
  if(!teeth.length)return notify('Выберите зубы для комплектующей');
  if(!teeth.every(tooth=>implantSystems.includes(prostheticAddonSystem(draft,tooth))))return notify('Выберите систему имплантатов для каждого зуба');
  const addons=prostheticAddonGroups(draft,teeth);
  if(orderServiceCount(allVariants().filter(variantIsComplete))+addons.length>10)return notify('В одном заказе можно добавить до 10 услуг');
  state.orderVariants=[...(state.orderVariants||[]),...addons];
  draft.selectedTeeth=[];
  draft.implantSystem='';
  draft.implantSystemsByTooth={};
  notify(addons.length===1?'Комплектующая добавлена в заказ':'Комплектующие добавлены в заказ');
}
function pendingAddonLine(price,teeth){
 if(!teeth.length||!Number.isFinite(price))return '';
 return `<div class="estimate-extra" aria-live="polite"><span>К добавлению · ${teeth.length} × ${rubles(price)}</span><strong>+ ${rubles(price*teeth.length)}</strong></div>`;
}
function prostheticAddonEditor(optionName,index,price){
  const draft=activeProstheticAddon();
  if(!draft||draft.optionName!==optionName)return '';
  const occupied=prostheticOccupiedTeeth(optionName),teeth=[...prostheticAddonTeeth(optionName)].sort((a,b)=>a-b),selected=prostheticAddonSelectedTeeth(draft),analog=isLabImplantAnalog(optionName);
  const alreadyAdded=analog?'Для этого зуба уже добавлен аналог имплантата':'Для этого зуба уже добавлена комплектующая';
  const limitReached=selected.length>0&&orderServiceCount(allVariants().filter(variantIsComplete))+prostheticAddonGroups(draft,selected).length>10;
  const systemField=tooth=>{
    const system=prostheticAddonSystem(draft,tooth),label=analog?`Система имплантатов · зуб ${tooth}`:'Система имплантатов';
    return `<label class="prosthetic-field"><span class="prosthetic-label">${label}</span><select class="implant-system-select" ${analog?`data-prosthetic-tooth="${tooth}"`:''} aria-label="${label}" required ${selected.length?'':'disabled'}><option value="" disabled hidden ${system?'':'selected'}>Выберите систему</option>${implantSystems.map(name=>`<option value="${escapeHtml(name)}" ${name===system?'selected':''}>${escapeHtml(name)}</option>`).join('')}</select></label>`;
  };
  return `<div class="prosthetic-tooth-editor" id="prosthetic-addon-editor-${index}">
    <div class="prosthetic-fields">
      <div class="prosthetic-field"><span class="prosthetic-label">Зубы для комплектующей</span><div class="prosthetic-tooth-options" role="group" aria-label="Зубы для комплектующей">${teeth.map(tooth=>`<button type="button" class="${selected.includes(tooth)?'selected':''}" data-action="prosthetic-addon-tooth" data-value="${tooth}" aria-label="Зуб ${tooth} для комплектующей" aria-pressed="${selected.includes(tooth)}" ${occupied.has(tooth)?`disabled title="${alreadyAdded}"`:''}>${tooth}</button>`).join('')}</div>${!teeth.length?'<small>Сначала отметьте зубы и добавьте реставрацию.</small>':''}${teeth.some(tooth=>occupied.has(tooth))? `<small>${analog?'На зачёркнутые зубы уже добавлен аналог имплантата.':'Зачёркнутые зубы уже имеют комплектующую.'}</small>`:''}</div>
      ${analog?`<div class="prosthetic-field">${selected.length?selected.map(systemField).join(''):'<span class="prosthetic-label">Система имплантатов</span><small>Выберите зубы для аналога.</small>'}</div>`:systemField()}
    </div>
    ${pendingAddonLine(price,selected)}<div class="prosthetic-tooth-actions">
      <button type="button" data-action="prosthetic-addon-cancel">Отмена</button>
      <button type="button" data-action="prosthetic-addon-confirm" ${prostheticAddonCanConfirm(draft)?'':'disabled'}>Добавить в заказ</button>
    </div>
    ${limitReached?'<small>В одном заказе можно добавить до 10 услуг. Аналоги разных систем добавляются отдельными позициями.</small>':''}
  </div>`;
}
function addPlanningAddon(optionName){
  const category=workCatalog.find(item=>item.name==='Дополнительные работы'),option=category?.options.find(item=>workOptionName(item)===optionName),current=currentVariant();
  if(!option||!currentVariantSaved()||!variantIsComplete(current))return;
  if(orderServiceCount(allVariants().filter(variantIsComplete))+1>10)return notify('В одном заказе можно добавить до 10 услуг');
  const addon={...cloneVariant(current),work:category.name,workOption:optionName,toothMode:'Челюсть',bridgeRanges:[],selectedTeeth:[upperTeeth,lowerTeeth].filter(arch=>arch.some(tooth=>current.selectedTeeth.includes(tooth))).flatMap(arch=>[...arch])};
  delete addon.units;
  const issue=siliconeKeySelectionError([...allVariants().filter(variantIsComplete),addon]);
  if(issue)return notify(issue);
  state.orderVariants.push(addon);resetCurrentVariant(true);
  notify('Позиция добавлена в заказ · выберите следующую услугу');
}
function addSurgicalSocket(jaw){
  const current=currentVariant(),category=workCatalog.find(item=>item.name===SURGICAL_TEMPLATE_CATEGORY),option=category?.options.find(item=>workOptionName(item)===SURGICAL_SOCKET_OPTION);
  if(!option)return notify('Не удалось найти услугу дополнительного гнезда');
  if(!isSurgicalTemplate(current)||!variantIsComplete(current))return notify('Сначала выберите хирургический шаблон и челюсть');
  if(!currentVariantSaved()&&!currentSurgicalGuideIncluded())return notify('Сначала добавьте шаблон в корзину');
  if(!hasSurgicalJaw(current,jaw))return notify('Сначала выберите эту челюсть для шаблона');
  const arch=jaw==='upper'?upperTeeth:lowerTeeth,saved=state.orderVariants||[],existing=saved.find(variant=>isSurgicalSocket(variant)&&hasSurgicalJaw(variant,jaw));
  const guideTeeth=current.selectedTeeth.filter(tooth=>!saved.some(variant=>isSurgicalTemplate(variant)&&hasSurgicalJaw(variant,tooth<30?'upper':'lower')));
  let guide=guideTeeth.length?{...current,selectedTeeth:guideTeeth,bridgeRanges:current.bridgeRanges.map(range=>[...range])}:null;
  if(guide&&orderServiceCount(saved)>=10)return notify('В одном заказе можно добавить до 10 услуг');
  if(existing){
    if((Number(existing.units)||1)>=SURGICAL_SOCKETS_PER_JAW)return notify(`Достигнут предел: ${SURGICAL_SOCKETS_PER_JAW} гнёзд на челюсть`);
    existing.units=(Number(existing.units)||1)+1;
  }else if(orderServiceCount(saved)+(guide?1:0)>10)return notify('В одном заказе можно добавить до 10 услуг');
  else{
    state.orderVariants=[...saved,...(guide?[guide]:[]),{...current,work:SURGICAL_TEMPLATE_CATEGORY,workOption:SURGICAL_SOCKET_OPTION,selectedTeeth:[...arch],toothMode:'Челюсть',bridgeRanges:[],units:1}];guide=null;
  }
  if(guide)state.orderVariants=[...(state.orderVariants||[]),guide];
  // Keep the selected guide and jaw visible while its sockets are added.
  notify(`Добавлено гнездо · ${jaw==='upper'?'верхняя':'нижняя'} челюсть`);
}
function changeSurgicalSocketQuantity(index,delta){
  const variant=state.orderVariants?.[index];
  if(!isSurgicalSocket(variant))return;
  const next=adjustSurgicalSockets(variant,delta);
  if(next===(Number(variant.units)||1))return;
  variant.units=next;render();
}
function changeCartQuantity(index,delta){
  const saved=state.orderVariants||[],variant=saved[index]||currentVariant();
  if(!Number.isInteger(index)||index<0||index>saved.length||!variantQuantityOnly(variant)||variant.selectedTeeth?.length)return;
  const editsCurrent=index===currentVariantBaseIndex()||index===saved.length||variantSignature(variant)===variantSignature(currentVariant());
  const next=Math.max(1,Math.min(99,variantUnits(variant)+delta));
  if(editsCurrent){state.form.quantity=String(next);persistCurrentVariant()}
  else saved[index]={...variant,units:next};
  render();
}
function reconcileImplantAnalogTeeth(previousTeeth){
  const available=implantAnalogRestorationTeeth(state.orderVariants||[]);
  const removed=new Set([...previousTeeth].filter(tooth=>!available.has(tooth)));
  if(!removed.size)return;
  state.orderVariants=state.orderVariants.flatMap(variant=>{
    if(!isLabImplantAnalog(variant.serviceId||variant.workOption))return [variant];
    const selectedTeeth=(variant.selectedTeeth||[]).filter(tooth=>!removed.has(Number(tooth)));
    if(selectedTeeth.length===(variant.selectedTeeth||[]).length)return [variant];
    if(!selectedTeeth.length)return [];
    return [{...variant,selectedTeeth,...(variant.units!==undefined?{units:selectedTeeth.length}:{}),...(Number.isFinite(variant.unitPrice)&&variant.amount!==undefined?{amount:Math.round(variant.unitPrice*selectedTeeth.length*100)/100}:{})}];
  });
}
function removeOrderVariant(index){
  if(index===(state.orderVariants||[]).length&&variantIsComplete(currentVariant())&&!currentSurgicalGuideIncluded()){
    resetCurrentVariant();return;
  }
  const variant=state.orderVariants?.[index];
  if(!variant)return;
  const previousTeeth=implantAnalogRestorationTeeth(state.orderVariants);
  const clearsCurrent=state.currentVariantBase?variantSignature(variant)===variantSignature(state.currentVariantBase):currentVariantSaved()&&variantSignature(variant)===variantSignature(currentVariant());
  if(isSurgicalTemplate(variant)){
    const jaws=['upper','lower'].filter(jaw=>hasSurgicalJaw(variant,jaw));
    state.orderVariants=state.orderVariants.filter((item,itemIndex)=>itemIndex!==index&&!(isSurgicalSocket(item)&&jaws.some(jaw=>hasSurgicalJaw(item,jaw))));
  }else state.orderVariants.splice(index,1);
  reconcileImplantAnalogTeeth(previousTeeth);
  if(clearsCurrent)resetCurrentVariant(true);
}
function addCurrentOrderToCart(){if(state.cart.length>=19)return notify('За один раз можно оформить до 20 заказов');state.cart.push(currentOrderDraft());resetOrderDraft();notify('Заказ добавлен в корзину. Заполните следующий заказ.')}
function startAnotherCartOrder(){
  if(state.step!==0||state.selectedTeeth.length||state.work||state.form.surname||state.form.initials||state.form.patronymic||state.uploaded.length)return notify('Сначала завершите текущий заказ или добавьте его в корзину');
  state.step=0;render();
}
let clinicOrderIdentity=null;
let clinicAssistantSession={};
function orderFromDraft(draft){
  clinicOrderIdentity??={id:createOrderId(),createdAt:new Date().toISOString()};
  const variants=draft.variants?.length?draft.variants:[{toothMode:draft.toothMode,bridgeRanges:draft.bridgeRanges||[],selectedTeeth:draft.selectedTeeth||[],work:draft.form.construction,workOption:draft.form.material}],groups=groupSurgicalSockets(variants),teeth=[...new Set(variants.flatMap(variant=>variant.selectedTeeth||[]))].sort((a,b)=>a-b),estimate=variants.map(variant=>variantEstimate(variant)).every(Number.isFinite)?variants.reduce((sum,variant)=>sum+(variantEstimate(variant)||0),0):null,deliveryFee=deliveryFeeForSubtotal(estimate),grandTotal=Number.isFinite(estimate)&&Number.isFinite(deliveryFee)?estimate+deliveryFee+(draft.form.urgent?urgencyAmount(estimate+deliveryFee,currentUrgencyPercent()):0):null,quantity=variants.filter(variant=>!isSurgicalSocket(variant)).reduce((sum,variant)=>sum+variantUnits(variant),0),serviceLabels=groups.map(({variant,sockets})=>`${variant.workOption||variant.work}${sockets.length?` + ${sockets.map(({variant:socket})=>`${variantUnits(socket)} доп. гнёзд`).join(', ')}`:''}`),primary=groups[0]?.variant;
  return {...clinicOrderIdentity,doctorId:draft.form.doctorId||'',doctor:activeClinicDoctors().find(item=>item.id===draft.form.doctorId)?.name||'',patient:patientFullName(draft.form),birth:draft.form.birth||'',work:groups.length>1?`Несколько услуг (${groups.length})`:primary?.work||draft.form.construction,material:groups.length>1?serviceLabels.join(' · '):serviceLabels[0]||draft.form.material,toothMode:groups.length>1?'Несколько услуг':primary?.toothMode||'Одиночка',bridgeRanges:variants.flatMap(variant=>variant.bridgeRanges||[]).map(range=>[...range]),quantity:Math.max(1,quantity),date:draft.form.due.split('-').reverse().join('.'),urgent:draft.form.urgent===true,status:'Новый',productionType:draft.form.orderType==='analog'?'analog':'digital',servicesTotal:estimate,deliveryFee:deliveryFee,promoCode:activePromoCode,sum:grandTotal===null?'Стоимость уточняется':rubles(grandTotal),image:'tooth.png',clinicId:portalUser.subjectId,clinic:clinicRecord()?.name||'Клиника',teeth,shade:normalizeOrderShade(variants,draft.form.shade),comment:draft.form.comment,variants,draftUploadIds:draft.uploaded.map(file=>file.uploadId)};
}
function showOrderCreationLoading(){
  const app=document.querySelector('#app'),previousFocus=document.activeElement,wasInert=app?.inert||false,previousBusy=app?.getAttribute('aria-busy')??null,previousOverflow=document.body.style.overflow;
  const overlay=document.createElement('div');
  overlay.className='order-creation-loading';
  overlay.innerHTML='<div class="order-creation-loading-panel" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"><artem-loader data-action="order"></artem-loader><strong>Создаём заказ…</strong></div>';
  document.body.append(overlay);
  document.body.style.overflow='hidden';
  if(app){app.inert=true;app.setAttribute('aria-busy','true')}
  overlay.querySelector('[role="status"]').focus({preventScroll:true});
  return ()=>{
    overlay.remove();document.body.style.overflow=previousOverflow;
    if(app){app.inert=wasInert;if(previousBusy===null)app.removeAttribute('aria-busy');else app.setAttribute('aria-busy',previousBusy)}
    const target=previousFocus?.isConnected?previousFocus:app?.querySelector('.wizard-actions [data-action="next"],main h1');
    if(target?.tagName==='H1')target.tabIndex=-1;
    target?.focus({preventScroll:true});
  };
}
function requireRestorationMaterials(){
  const variants=allVariants().filter(variantIsComplete);
  const conflict=restorationToothConflict(variants);
  if(conflict){state.step=1;notify(conflict);return false}
  const issue=restorationMaterialError(variants);
  if(!issue)return true;
  const line=allVariants().find(variant=>restorationMaterialError([variant]));
  state.step=1;state.work=line.work;state.workOption=line.workOption;state.selectedTeeth=[...(line.selectedTeeth||[])];
  state.toothMode=line.toothMode||'Одиночка';state.bridgeRanges=(line.bridgeRanges||[]).map(range=>[...range]);state.bridgeStart=null;
  state.currentVariantBase=cloneVariant(line);state.workOptionCollapsed=false;state.prostheticAddonDraft=null;
  state.restorationChoices={option:line.workOption,byTooth:{...line.restorationMaterialsByTooth}};
  notify(issue);
  document.querySelector('.restoration-tooth-row input')?.focus();
  return false;
}
function requireOrderShade(){
  syncDraftShade();
  const issue=restorationShadeError(allVariants().filter(variantIsComplete),state.form.shade);
  if(!issue)return true;
  state.step=2;
  notify(issue);
  document.querySelector('.shade-select-trigger')?.focus();
  return false;
}
async function createOrder(){
  if(orderCreationInFlight||!requireOrderShade()||!requireRestorationMaterials())return;
  for(const item of state.uploaded)if(item.status==='success'&&item.expiresAt<=Date.now()){
    item.status='error';item.error='Срок хранения файла истёк';syncClinicDraftFile(item);
  }
  const uploadMessage=draftSubmitMessage();
  if(uploadMessage)return notify(uploadMessage);
  if(activeClinicDoctors().length&&!activeClinicDoctors().some(item=>item.id===state.form.doctorId)){notify('Выберите действующего врача для заказа');state.step=0;render();return;}
  orderCreationInFlight=true;
  let dismissLoading=()=>{};
  try {
    dismissLoading=showOrderCreationLoading();
    const order=orderFromDraft(currentOrderDraft()),submitted=[order,...orders];
    let saved;
    try{
      const result=await savePortal('orders',submitted);
      const {draftUploadIds,...localOrder}=order;
      saved=result?.saved?.find(item=>item.id===order.id)||localOrder;
    }catch(error){
      // The server may have saved the order before the connection was interrupted.
      if(!error.status||[403,409,500,502,503,504].includes(error.status)){
        const latest=await loadPortalSection('orders').catch(()=>null);
        if(Array.isArray(latest?.orders)){
          orders.splice(0,orders.length,...latest.orders);
          saved=orders.find(item=>item.id===order.id);
        }
      }
      if(!saved)throw error;
    }
    const existing=orders.findIndex(item=>item.id===saved.id);
    if(existing===-1)orders.unshift(saved);else orders[existing]=saved;
    state.cart=[];resetOrderDraft({attached:true});state.page='detail';state.orderId=saved.id;
    state.filesFor='';state.orderFiles=[];
    navigate(pathFor('clinic','detail',saved.id));
    notify('Заказ создан и доступен лаборатории');
    const app=document.querySelector('#app');
    if(app){
      app.classList.add('order-sent');
      setTimeout(()=>app.classList.remove('order-sent'),1000);
    }
  } catch(error){notify('Не удалось создать заказ: '+error.message)}
  finally{orderCreationInFlight=false;dismissLoading()}
}

function repeatOrder(orderId){
  const order=currentOrders().find(item=>item.id===orderId);
  if(!order)return;
  const due=new Date();due.setDate(due.getDate()+14);
  state.orderVariants=[];state.currentVariantBase=null;state.restorationChoices=null;state.form={...state.form,surname:'',initials:'',patronymic:'',birth:'',orderType:order.productionType==='analog'?'analog':'digital',construction:order.work||'',material:order.material||'',quantity:String(order.quantity||Math.max(1,order.teeth?.length||1)),due:due.toISOString().slice(0,10),shade:'',comment:order.comment||''};
  state.work=order.work||'';state.workOption=order.material||'';state.toothMode=order.toothMode||'Одиночка';
  state.bridgeRanges=state.toothMode==='Мост'?(Array.isArray(order.bridgeRanges)&&order.bridgeRanges.length?order.bridgeRanges.map(range=>[...range]):Array.isArray(order.teeth)&&order.teeth.length?[[...order.teeth]]:[]):[];
  state.bridgeStart=null;
  state.form.doctorId=activeClinicDoctors().some(item=>item.id===order.doctorId)?order.doctorId:'';
  state.selectedTeeth=Array.isArray(order.teeth)?[...order.teeth]:[];
  state.workOptionCollapsed=false;state.prostheticAddonDraft=null;
  if(order.variants?.length)state.orderVariants=order.variants.map(cloneVariant);
  else if(variantIsComplete(currentVariant()))persistCurrentVariant();
  if(currentVariantSaved())state.currentVariantBase=cloneVariant(currentVariant());
  else if(state.orderVariants.length)resetCurrentVariant();
  state.uploaded.forEach(item=>releaseClinicDraftFile(item));state.uploaded=[];clinicOrderIdentity=null;clinicAssistantSession={};state.step=0;state.page='new';state.detailTab='Обзор';navigate(pathFor('clinic','new'));render();
  notify('Данные заказа перенесены. Укажите нового пациента и прикрепите актуальные файлы.');
}

function syncBridgeSelection(){
  state.selectedTeeth=[...new Set([...state.bridgeRanges.flat(),...(state.bridgeStart?[state.bridgeStart]:[])])].sort((a,b)=>a-b);
}

function bridgeRange(start,end){
  if((start<30)!==(end<30))return null;
  const arch=start<30?upperTeeth:lowerTeeth;
  const first=arch.indexOf(start),last=arch.indexOf(end);
  if(first<0||last<0)return null;
  const range=arch.slice(Math.min(first,last),Math.max(first,last)+1);
  return first<=last?range:range.reverse();
}

function toggleOrderJaw(jaw){
  const arch=jaw==='upper'?upperTeeth:lowerTeeth;
  const formula=currentVariant().selectedTeeth;
  const selected=arch.every(tooth=>formula.includes(tooth));
  state.toothMode='Челюсть';
  state.selectedTeeth=selected?state.selectedTeeth.filter(tooth=>!arch.includes(tooth)):[...new Set([...state.selectedTeeth,...arch])].sort((a,b)=>a-b);
  state.bridgeRanges=[];
  state.bridgeStart=null;
}

function selectOrderTooth(number){
  if(currentUsesJawSplit()||state.toothMode==='Челюсть'){
    toggleOrderJaw(number<30?'upper':'lower');
    return;
  }
  if(state.toothMode==='Мост'){
    if(!state.bridgeStart){
      const existing=state.bridgeRanges.findIndex(range=>range.includes(number));
      if(existing>=0)state.bridgeRanges.splice(existing,1);
      else state.bridgeStart=number;
      syncBridgeSelection();
      return;
    }
    if(state.bridgeStart===number){state.bridgeStart=null;syncBridgeSelection();return}
    if((state.bridgeStart<30)!==(number<30)){
      state.bridgeStart=number;
      syncBridgeSelection();
      return;
    }
    const range=bridgeRange(state.bridgeStart,number);
    state.bridgeRanges=state.bridgeRanges.filter(saved=>!saved.some(tooth=>range.includes(tooth)));
    state.bridgeRanges.push(range);
    state.bridgeStart=null;
    syncBridgeSelection();
    return;
  }
  state.selectedTeeth=state.selectedTeeth.includes(number)?state.selectedTeeth.filter(tooth=>tooth!==number):[...state.selectedTeeth,number].sort((a,b)=>a-b);
}

function advanceOrderStep(){
  if(state.form.birth&&(!dateValueParts(state.form.birth)||state.form.birth>isoDateLocal(new Date()))){notify('Дата рождения не может быть в будущем');return false}
  if(state.step===0&&activeClinicDoctors().length&&!activeClinicDoctors().some(item=>item.id===state.form.doctorId)){notify('Выберите врача для этого заказа');return false}
  if(state.step===0&&(!state.form.surname.trim()||!state.form.initials.trim())){notify('Укажите фамилию и имя пациента. Отчество — по желанию');return false}
  if(state.step===0&&!state.form.orderType){notify('Выберите тип работы: цифровой или аналоговый');return false}
  if(state.step===1){
    if(!requireRestorationMaterials())return false;
    const issue=prostheticSelectionError(state.orderVariants,{requireSystem:true,requireRestoration:true});
    if(issue){notify(issue+' Удалите эту комплектующую и добавьте её заново.');return false}
  }
  if(state.step===1&&currentQuantityOnly()){const value=Math.floor(Number(state.form.quantity));state.form.quantity=String(Number.isFinite(value)?Math.max(1,Math.min(99,value)):1)}
  const noTeeth=currentNeedsNoTeeth(),currentComplete=variantIsComplete(currentVariant()),hasSavedVariants=Boolean(state.orderVariants?.length),currentBlank=!state.workOption&&(!state.work||selectedWork()?.options.length);
  if(state.step===1&&currentComplete&&!currentVariantSaved()&&!currentSurgicalGuideIncluded()){notify('Добавьте выбранную услугу в заказ кнопкой с корзинкой');return false}
  if(state.step===1&&!currentComplete&&!hasSavedVariants){notify(noTeeth?'Выберите вариант услуги':'Выберите зуб или челюсть');return false}
  if(state.step===1&&!currentComplete&&hasSavedVariants&&currentBlank){state.step=2;return true}
  if(state.step===1&&currentVariant().toothMode==='Мост'&&state.bridgeStart){notify('Выберите последний зуб моста');return false}
  if(state.step===1&&currentVariant().toothMode==='Мост'&&!state.bridgeRanges.length){notify('Выберите первый и последний зуб моста');return false}
  if(state.step===1&&!noTeeth&&!state.selectedTeeth.length){notify('Выберите зуб или челюсть');return false}
  if(state.step===1&&!state.work){notify('Выберите вид работы');return false}
  if(state.step===1&&selectedWork()?.options.length&&!state.workOption){notify('Выберите вариант исполнения');return false}
  if(state.step===2){
    const due=dateValueParts(state.form.due),dueIso=isoDateLocal(due),minimumDue=currentEarliestDueIso();
    if(!due&&(minimumDue||state.form.urgent)){notify('Укажите желаемый срок готовности');return false}
    if(due&&dueIso<isoDateLocal(new Date())){notify('Желаемый срок не может быть в прошлом');return false}
    if(!state.form.urgent&&minimumDue&&dueIso<minimumDue){notify(`Для выбранных услуг минимальный срок — ${displayIsoDate(minimumDue)}`);return false}
  }
  if(state.step===2&&(!requireOrderShade()||!requireRestorationMaterials()))return false;
  if(state.step<steps.length-1){
    state.step++;
    if(state.step===1&&clinicAssistantSession.fromHome){
      const session=clinicAssistantSession;delete session.fromHome;
      queueMicrotask(()=>{if(session===clinicAssistantSession)window.dispatchEvent(new Event('clinic-open-order-assistant'));});
    }
    return true;
  }
  createOrder();return false;
}

async function updateClinicStage(orderId){
  try{await acceptDelivery(orderId)}
  catch(error){notify('Не удалось принять работу: '+error.message);return}
  try{await hydratePortal();notify('Заказ принят')}
  catch{notify('Заказ принят. Обновите страницу, чтобы увидеть новый статус.')}
}
function notify(message){state.toast=message;render();clearTimeout(notify.timer);notify.timer=setTimeout(()=>{state.toast='';$('.toast')?.classList.remove('visible')},3000)}
document.addEventListener('recovery-back',event=>{
  if(authMode!=='recover')return;
  authDraft.recoveryLogin=event.detail;authMode='login';portalError='';authNotice='';
  navigate(pathFor(null,'login',null,currentAuthLocale()));loginView();
  $('#portal-login-password')?.focus();
});
document.addEventListener('click',event=>{const button=event.target.closest('[data-auth-mode]');if(!button)return;if(button.dataset.authMode==='recover')authDraft.recoveryLogin=$('#portal-login-form input[name=email]')?.value||'';authMode=button.dataset.authMode;portalError='';authNotice='';navigate(pathFor(null,authMode,null,currentAuthLocale()));loginView();if(authMode==='register')import('./location-assist.js?v=register-locations-2').catch(()=>{})});
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-return-to-chief]');
  if(!button||!portalUser?.chiefVisit)return;
  button.disabled=true;
  try{
    const worker=portalUser.role==='worker';
    await authRequest(worker?'worker-access':'clinic-access',{action:'return'});
    location.replace(worker?'/technician/team':'/technician/clients');
  }catch(error){button.disabled=false;notify(error.message)}
});
window.addEventListener('storage',event=>{
  if(event.key==='create-dental-portal-token'&&event.oldValue!==event.newValue)location.reload();
});
document.addEventListener('click',async event=>{if(!event.target.closest('[data-auth-logout]'))return;if(portalUser?.role==='clinic')resetOrderDraft();try{await authRequest('logout',{})}catch{}clearPortalToken();portalReady=false;portalUser=null;state.messages=[];state.chatText='';state.role='clinic';authMode='login';navigate('/login',{replace:true});render()});
document.addEventListener('click',event=>{const button=event.target.closest('[data-clinic-download-price]');if(button){event.preventDefault();void downloadClinicPrice(button);}});
document.addEventListener('click',event=>{const sort=event.target.closest('[data-order-sort]');if(!sort||state.role!=='clinic')return;const key=sort.dataset.orderSort;state.sortDirection=state.sortKey===key&&state.sortDirection==='asc'?'desc':'asc';state.sortKey=key;const table=$('.table-wrap');if(table)table.outerHTML=orderTable(filteredOrders({applyFilters:state.page!=='home'}).slice(0,state.page==='home'?4:Infinity),{compact:state.page==='home'})});
document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target:null;
  const expandedCart=document.querySelector('.order-draft.expanded');
  if(expandedCart&&target&&!target.closest('.order-draft')){
    expandedCart.classList.remove('expanded');
    expandedCart.querySelector('.mobile-order-summary')?.setAttribute('aria-expanded','false');
  }
  const shadeTarget=target?.closest('[data-shade-select]');
  if(!shadeTarget){
    document.querySelectorAll('[data-shade-select].open').forEach(node=>{
      node.classList.remove('open');
      node.querySelector('[data-action="shade-toggle"]')?.setAttribute('aria-expanded','false');
    });
  }
  const control=target?.closest('[data-action="mobile-cart-toggle"],[data-action="mobile-quadrant"]');
  if(!control)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(control.dataset.action==='mobile-cart-toggle'){
    const cart=document.querySelector('.order-draft');
    if(!cart)return;
    const expanded=cart.classList.toggle('expanded');
    control.setAttribute('aria-expanded',String(expanded));
    return;
  }
  state.mobileQuadrant=control.dataset.value;
  render();
},true);
document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target.closest('.clinic-message-order a[data-order]'):null;
  if(!target||portalUser?.role!=='clinic')return;
  event.stopImmediatePropagation();
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button>0)return;
  event.preventDefault();
  const ownOrders=currentOrders(),orderId=resolveOrderId(target.dataset.order,ownOrders);
  if(!ownOrders.some(order=>order.id===orderId)){notify('Заказ не найден или больше недоступен');return}
  state.orderId=orderId;state.page='detail';state.detailTab='Обзор';state.filesFor='';
  navigate(pathFor('clinic','detail',orderId));render();window.scrollTo(0,0);
},true);
document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target.closest('[data-action="open-messages"],[data-action="chat-order-clear"],[data-action="chat-order-reply"]'):null;
  if(!target||portalUser?.role!=='clinic')return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const action=target.dataset.action;
  const orderId=action==='open-messages'?state.orderId:action==='chat-order-reply'?target.dataset.value:'';
  state.page='messages';
  navigate(pathFor('clinic','messages')+(orderId?`?order=${encodeURIComponent(orderId)}`:''));
  render();
},true);
// The modal backdrop can be retargeted by the surrounding field label.
// Check the open dialog bounds before any field or page click handlers run.
window.addEventListener('click',event=>{
  const dialog=document.querySelector('dialog.vita-picker[open]');
  if(!dialog||event.detail===0)return;
  const rect=dialog.getBoundingClientRect();
  if(event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  dialog.close();
  dialog.closest('[data-shade-select]')?.querySelector('[data-action="shade-toggle"]')?.setAttribute('aria-expanded','false');
},true);
document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target.closest('[data-action="shade-toggle"],[data-action="shade-option"],[data-action="shade-close"]'):null;
  if(!target)return;
  event.preventDefault();
  const root=target.closest('[data-shade-select]');
  if(target.dataset.action==='shade-toggle'){
    const picker=root?.querySelector('dialog.vita-picker');
    if(picker){picker.showModal();target.setAttribute('aria-expanded','true');picker.addEventListener('close',()=>target.setAttribute('aria-expanded','false'),{once:true})}
  }else if(target.dataset.action==='shade-close'){
    root?.querySelector('dialog.vita-picker')?.close();
  }else{
    state.form.shade=target.dataset.value||'';
    root?.querySelector('dialog.vita-picker')?.close();
    root?.classList.remove('open');
    root?.querySelector('[data-action="shade-toggle"]')?.setAttribute('aria-expanded','false');
    render();
  }
  event.stopImmediatePropagation();
},true);
document.addEventListener('click',async event=>{
  if(portalUser?.role!=='clinic')return;
  if(event.target.closest('.tech-dialog-backdrop[data-action="cancel-rework"] .tech-dialog')&&!event.target.closest('button'))return;
  const cadPreviewBackdrop=event.target.closest('.cad-preview-backdrop');
  if(cadPreviewBackdrop&&event.target===cadPreviewBackdrop){cadPreviewRequest++;if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null;render();return}
  const cadBackdrop=event.target.closest('.cad-return-backdrop');
  if(cadBackdrop&&event.target===cadBackdrop){state.cadReturnOrderId='';state.cadReturnTargetId='';state.cadReturnComment='';state.cadReturnAttachments=[];render();return}
  if(document.querySelector('.notification-panel')&&!event.target.closest('.notification-center')){closeNotificationCenter();document.querySelector('.notification-panel')?.remove()}
  if(state.orderFilterOpen&&!event.target.closest('.clinic-filter-wrap,.down-select-menu')&&!event.composedPath().some(el=>el.classList?.contains('down-select-menu'))){state.orderFilterOpen=false;document.querySelector('.clinic-order-filter')?.remove()}
  if(state.datePickerOpen&&!event.target.closest('.date-picker,.urgent-work-dialog')){state.datePickerOpen=false;state.datePickerYearOpen=false;render();return}
  const historyButton=event.target.closest('.notice-toggle');
  if(historyButton){
    toggleNoticeHistory(historyButton);
    return;
  }
  const notificationToggle=event.target.closest('[data-notification-toggle]');
  if(notificationToggle){await toggleNotificationCenter();render();return}
  const notificationClose=event.target.closest('[data-notification-close]');
  if(notificationClose){closeNotificationCenter();render();return}
  const notification=event.target.closest('[data-notification-id]');
  if(notification){const orderId=notification.dataset.notificationOrder;await markNotificationCenterRead().catch(()=>{});closeNotificationCenter();if(orderId&&currentOrders().some(order=>order.id===orderId)){state.orderId=orderId;state.page='detail';state.filesFor='';navigate(pathFor('clinic','detail',orderId))}else{state.page='messages';navigate(pathFor('clinic','messages'))}render();return}
  const download=event.target.closest('.cp-files [data-cp-download]');
  if(download){
    download.disabled=true;
    try{await downloadOrderFile(download.dataset.cpDownload)}
    catch(error){notify(error.message||'Не удалось скачать файл')}
    finally{download.disabled=false}
    return;
  }
  if(event.target.closest('.cp-files [data-refresh-folder]')){
    void refreshOrderFolder(state.orderId);render();return;
  }
  const chatFile=event.target.closest('[data-chat-file]');
  if(chatFile){try{await downloadClinicMessageFile(chatFile.dataset.chatFile)}catch(error){notify(error.message)}return}
  if(event.target.closest('[data-action="remove-chat-attachment"]')){state.chatAttachment=null;messagesPage();return}
  const cadAttachment=event.target.closest('[data-action="remove-cad-return-attachment"]');
  if(cadAttachment){state.cadReturnAttachments.splice(Number(cadAttachment.dataset.value),1);render();return}
  const quantityButton=event.target.closest('[data-cart-quantity]');
  if(quantityButton){changeCartQuantity(Number(quantityButton.dataset.index),Number(quantityButton.dataset.cartQuantity));return}
  const draftFileAction=event.target.closest('[data-action="remove-file"],[data-action="retry-draft-file"]');
  if(draftFileAction){
    const item=state.uploaded.find(file=>file.id===draftFileAction.dataset.value);
    if(!item)return;
    if(draftFileAction.dataset.action==='remove-file'){
      state.uploaded=state.uploaded.filter(file=>file!==item);
      releaseClinicDraftFile(item);render();
    }else if(item.status==='error'){
      if(item.uploadId)void discardClinicDraftFile(item.uploadId).catch(()=>{});
      delete item.uploadId;
      item.status='waiting';item.progress=0;item.error='';
      syncClinicDraftFile(item);pumpClinicDraftUploads();
    }
    return;
  }
  const el=event.target.closest('[data-page],[data-order],[data-tooth],[data-step],[data-action]');if(!el)return;if(el.dataset.page){const returnToReceipts=state.page==='detail'&&el.classList.contains('back-link')&&state.filter==='Ждут приёмки';doctorReturnToOrder=false;if(el.dataset.page==='clinic')state.clinicMobileSection='';state.page=el.dataset.page;if(state.page==='orders'){state.dueDateFilter='';if(!returnToReceipts&&state.filter==='Ждут приёмки')state.filter='Все'}if(state.page==='new')resetOrderDraft();document.querySelector('#sidebar')?.classList.remove('open');navigate(pathFor('clinic',state.page)+(returnToReceipts?'?receipts=overdue':''));render();return}if(el.dataset.order){state.orderId=el.dataset.order;state.page='detail';state.filesFor='';navigate(pathFor('clinic','detail',state.orderId));render();return}if(el.dataset.tooth){selectOrderTooth(Number(el.dataset.tooth));render();return}if(el.dataset.step!==undefined){const target=Number(el.dataset.step);if(target<=state.step)state.step=target;render();return}const a=el.dataset.action,v=el.dataset.value;if(a==='home-assistant'){void openHomeGarry();return;}if(a==='clinic-summary'){
    Object.assign(state,{page:'orders',filter:v,query:'',dueDateFilter:'',orderMonthFilter:'',orderWorkFilter:'',orderStatusFilter:'',orderFilterOpen:false});
    navigate(pathFor('clinic','orders'));render();return;
  }if(a==='show-overdue-receipts'){
    Object.assign(state,{page:'orders',filter:'Ждут приёмки',query:'',dueDateFilter:'',orderMonthFilter:'',orderWorkFilter:'',orderStatusFilter:'',orderFilterOpen:false});
    navigate(pathFor('clinic','orders')+'?receipts=overdue');render();return;
  }if(a==='doctor-manage'){state.profileArchive=false;doctorReturnToOrder=true;state.page='clinic';state.clinicTab='Врачи';state.clinicMobileSection='Врачи';navigate(pathFor('clinic','clinic'));render();return}else if(a==='doctor-return'){doctorReturnToOrder=false;state.page='new';navigate(pathFor('clinic','new'));render();return}else if(a==='doctor-edit'){if(clinicDoctorBusy)return;clinicDoctorEditId=v;render();return}else if(a==='doctor-cancel'){clinicDoctorEditId='';render();return}else if(a==='doctor-status'){void changeClinicDoctor(v);return}else if(a==='print-order'){let order=currentOrders().find(item=>item.id===state.orderId);try{const overrides=JSON.parse(localStorage.getItem('create-dental-tech-orders')||'{}')||{};if(order)order={...order,...(overrides[order.id]||{})}}catch{}if(order){const {openOrderPrint}=await import('./order-print.js?v=tooth-material-1');openOrderPrint({order,toothChart,logo});}return}else if(a==='new'){state.page='new';resetOrderDraft()}else if(a==='next'){if(!advanceOrderStep())return}else if(a==='add-variant'){addOrderVariant();return}else if(a==='remove-variant'){const index=Number(v);if(Number.isInteger(index)&&index>=0&&index<=(state.orderVariants||[]).length)removeOrderVariant(index)}else if(a==='previous')state.step=Math.max(0,state.step-1);else if(a==='filter'){setClinicMobileStatus(v)}else if(a==='calendar-show-all'){state.dueDateFilter=v;state.orderMonthFilter=state.orderWorkFilter=state.orderStatusFilter='';state.filter='Все';state.query='';state.page='orders';navigate(pathFor('clinic','orders'));render();return}else if(a==='clear-date-filter'){state.dueDateFilter='';ordersPage();return}else if(a==='filter-reset'){state.orderMonthFilter='';state.orderWorkFilter='';state.orderStatusFilter='';state.orderFilterOpen=false}else if(a==='filter-close')state.orderFilterOpen=false;else if(a==='file-tab')state.fileTab=v;else if(a==='detail-tab'){state.detailTab=v;if(clinicMobileUI.mobileClinic)window.scrollTo({top:0,behavior:'instant'})}else if(a==='clinic-tab'){rememberClinicForm();state.clinicTab=v}else if(a==='dentition')state.dentition=v;else if(a==='tooth-mode'){if(state.toothMode===v)return;state.toothMode=v;state.selectedTeeth=[];state.bridgeRanges=[];state.bridgeStart=null}else if(a==='jaw-toggle'){toggleOrderJaw(v)}else if(a==='order-type'){state.form.orderType=v==='analog'?'analog':'digital'}else if(a==='work'){if(!chooseOrderWork(v))return}else if(a==='work-cart-add'){addPriceOptionToCart(v);return}else if(a==='work-option'){if(!chooseOrderWorkOption(v))return}else if(a==='add-prosthetic-addon'){addProstheticAddon(v);render();return}else if(a==='prosthetic-addon-tooth'){toggleProstheticAddonTooth(Number(v));render();return}else if(a==='prosthetic-addon-cancel'){state.prostheticAddonDraft=null;render();return}else if(a==='prosthetic-addon-confirm'){confirmProstheticAddon();return}else if(a==='add-surgical-socket'){addSurgicalSocket(v);return}else if(a==='surgical-socket-quantity'){changeSurgicalSocketQuantity(Number(el.dataset.index),Number(v));return}else if(a==='work-back'){if(!preserveCurrentOrderVariant())return;state.work='';state.workOption='';state.form.construction='';state.form.material=''}else if(a==='clear-teeth'){state.selectedTeeth=[];state.bridgeRanges=[];state.bridgeStart=null}else if(a==='date-open'){const field=v||'due',selected=dateValueParts(state.form[field]);state.datePickerField=field;state.datePickerMonth=selected?`${selected.getFullYear()}-${String(selected.getMonth()+1).padStart(2,'0')}`:`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`;state.datePickerYearOpen=false;state.datePickerOpen=true}else if(a==='date-nav'){const parts=(state.datePickerMonth||'').split('-').map(Number),month=new Date(parts[0],parts[1]-1+Number(v),1);state.datePickerMonth=`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}`}else if(a==='date-year-toggle'){state.datePickerYearOpen=!state.datePickerYearOpen}else if(a==='date-year-nav'){const parts=(state.datePickerMonth||'').split('-').map(Number),limit=state.datePickerField==='birth'?new Date().getFullYear():Infinity,nextYear=Math.min(limit,parts[0]+Number(v)),month=new Date(nextYear,parts[1]-1,1);state.datePickerMonth=`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}`}else if(a==='date-year-select'){const parts=(state.datePickerMonth||'').split('-').map(Number);state.datePickerMonth=`${Number(v)}-${String(parts[1]).padStart(2,'0')}`;state.datePickerYearOpen=false}else if(a==='date-select'){const field=state.datePickerField||'due';state.form[field]=v;state.datePickerOpen=false}else if(a==='date-clear'){state.form[v||'due']='';state.datePickerOpen=false}else if(a==='date-today'){const field=v||'due',today=new Date();state.form[field]=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;state.datePickerOpen=false}else if(a==='open-messages')state.page='messages';else if(a==='repeat-order'){repeatOrder(state.orderId);return}else if(a==='request-edit'){state.clientRequest={orderId:state.orderId,type:'edit',field:'patient'}}else if(a==='request-cancel'){state.clientRequest={orderId:state.orderId,type:'cancel'}}else if(a==='client-request-close'){state.clientRequest=null}else if(a==='cad-open-page'||a==='cad-open'){const requestId=++cadPreviewRequest,previewOrderId=state.orderId;try{state.cadPreview={orderId:previewOrderId,fileId:v,name:'Просмотр CAD',html:'',url:''};render();const file=state.orderFiles.find(item=>item.id===v),url=await loadCadPreviewSource(previewOrderId,v);if(requestId!==cadPreviewRequest||!state.cadPreview||state.cadPreview.fileId!==v)return;state.cadPreview={orderId:previewOrderId,fileId:v,name:file?.name||'CAD',html:'',url};mountClinicCadPreview()}catch(error){if(requestId!==cadPreviewRequest)return;state.cadPreview=null;render();notify(error.message||'Не удалось открыть CAD')}return}else if(a==='cad-close'){cadPreviewRequest++;if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null;render();return}else if(a==='cad-approve'){if(el.disabled)return;el.disabled=true;el.setAttribute('aria-busy','true');try{await decideCadReview(v,'approve','',[],{fileId:el.dataset.fileId,revision:Number(el.dataset.revision)});if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null;await hydratePortal();notify('CAD подтверждён и передан в изготовление')}catch(error){notify(error.message)}finally{if(el.isConnected){el.disabled=false;el.removeAttribute('aria-busy')}}return}else if(a==='cad-return'){state.cadReturnOrderId=v;state.cadReturnTargetId=el.dataset.cadTarget||v;state.cadReturnVersion={fileId:el.dataset.fileId,revision:Number(el.dataset.revision)};state.cadReturnComment='';state.cadReturnAttachments=[];render();return}else if(a==='cad-return-cancel'){state.cadReturnOrderId='';state.cadReturnTargetId='';state.cadReturnComment='';state.cadReturnAttachments=[];render();return}else if(a==='doctor-accept'){el.disabled=true;updateClinicStage(v);return}else if(a==='doctor-rework'){state.reworkOrderId=v;render();return}else if(a==='cancel-rework'){state.reworkOrderId='';render();return}else if(a==='add-order-file'){state.orderUpload={orderId:state.orderId,uploading:false,files:[]};render();return}else if(a==='order-upload-start'){startOrderUpload();return}else if(a==='order-upload-remove'){removeUploadQueueItem(state.orderUpload,Number(el.dataset.index));render();return}else if(a==='order-upload-close'){state.orderUpload=null;render();return}else if(a==='menu'){$('#sidebar').classList.toggle('open');return}else if(a==='menu-close'){$('#sidebar').classList.remove('open');return}else if(a==='sidebar-toggle'){try{localStorage.setItem('create-dental-sidebar-collapsed',sidebarCollapsed()?'0':'1')}catch{};render();return}else if(a==='save-clinic'){notify('Изменения сохранены локально');return}else if(a==='file-preview'){notify(v);return}else if(a==='filters'){state.orderFilterOpen=!state.orderFilterOpen}else if(a==='more'){notify('Дополнительные действия появятся после подключения сервера');return}else if(a==='change-logo'){$('#clinic-logo-input')?.click();return}else if(a==='attach'){notify('Прикрепление файлов доступно в разделе «Файлы»');return}else if(a==='contact'){notify('Демонстрационный диалог');return}else return;if(['new','open-messages'].includes(a))navigate(pathFor('clinic',state.page));render()});
document.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-tooth][role="button"]')){event.preventDefault();event.target.click()}});
document.addEventListener('click',event=>{
  const addon=event.target.closest('[data-action="add-planning-addon"]');
  if(!addon||addon.disabled)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  addPlanningAddon(addon.dataset.value);
});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action^="calendar-"]');
  if(!button)return;
  const action=button.dataset.action;
  if(action==='calendar-day')state.calendarDay=Number(button.dataset.value);
  else if(action==='calendar-prev'||action==='calendar-next'){
    state.calendarMonth=new Date(state.calendarMonth.getFullYear(),state.calendarMonth.getMonth()+(action==='calendar-next'?1:-1),1);
    state.calendarDay=null;
  }
  render();
});
document.addEventListener('paste',event=>{
  const input=event.target;
  if(!input.matches?.('#chat-form #chat-input, #chief-chat-form input[name="text"]')||input.disabled)return;
  const picker=input.form?.querySelector('input[type="file"]');
  const data=event.clipboardData;
  if(!picker||picker.disabled||!data)return;
  const image=Array.from(data.files).find(file=>file.type.startsWith('image/'))
    ||Array.from(data.items||[]).find(item=>item.kind==='file'&&item.type.startsWith('image/'))?.getAsFile();
  if(!image)return;
  const selection=new DataTransfer();
  selection.items.add(image);
  picker.files=selection.files;
  event.preventDefault();
  picker.dispatchEvent(new Event('change',{bubbles:true}));
});
document.addEventListener('input',event=>{if(event.target.dataset.field)state.form[event.target.dataset.field]=event.target.value;if(event.target.id==='order-search'){state.query=event.target.value;if($('.cp-list'))return clinicPhone.search();const table=$('.table-wrap');if(table)table.outerHTML=orderTable(filteredOrders(),{compact:state.page==='home'});}if(event.target.id==='chat-input')state.chatText=event.target.value;if(event.target.form?.id==='cad-return-form'&&event.target.name==='comment')state.cadReturnComment=event.target.value});
document.addEventListener('change',async event=>{
  if(event.target.matches('[data-restoration-tooth]')){
    const tooth=Number(event.target.dataset.restorationTooth),material=event.target.value;
    if(!currentVariant().selectedTeeth.includes(tooth)||!restorationMaterials.includes(material)||!requiresRestorationMaterial(currentVariant()))return;
    if(state.restorationChoices?.option!==state.workOption)state.restorationChoices={option:state.workOption,byTooth:{}};
    state.restorationChoices.byTooth[tooth]=material;
    render();
    document.querySelector(`input[data-restoration-tooth="${tooth}"]:checked`)?.focus({preventScroll:true});
    return;
  }
  if(event.target.matches('.implant-system-select')){
    const draft=activeProstheticAddon();
    if(!draft)return;
    setProstheticAddonSystem(event.target.value,event.target.dataset.prostheticTooth);
    const confirm=event.target.closest('.prosthetic-tooth-editor').querySelector('[data-action="prosthetic-addon-confirm"]');
    confirm.disabled=!prostheticAddonCanConfirm(draft);
    return;
  }
  if(event.target.dataset.field)state.form[event.target.dataset.field]=event.target.value;
  if(event.target.id==='client-request-field'){
    state.clientRequest={...state.clientRequest,field:event.target.value};
    render();
    return;
  }
  if(event.target.id==='clinic-order-month'){state.orderMonthFilter=event.target.value;ordersPage();return}
  if(event.target.id==='clinic-order-work'){state.orderWorkFilter=event.target.value;ordersPage();return}
  if(event.target.id==='clinic-order-status'){state.orderStatusFilter=event.target.value;ordersPage();return}
  if(event.target.id==='clinic-chat-file'){await selectChatAttachment(event.target.files?.[0]);event.target.value='';return}
  if(event.target.id==='cad-return-files'){
    const selected=Array.from(event.target.files||[]),allowed=/\.(jpg|jpeg|png|webp|pdf|stl|dentalCAD|3fr|arq|arw|bay|bmq|cap|cr2|cr3|crw|cs1|dc2|dcr|dcs|dng|drf|dsc|dxo|eip|erf|fff|gpr|hdr|ia|iiq|k25|kc2|kdc|lfp|lfr|mdc|mef|mfw|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|qtk|raf|raw|rdc|rw2|rwl|rwz|sr2|srf|srw|sti|tif|tiff|x3f|cip|crn|ply|constructionInfo|zip|rar|7z|doc|docx|xls|xlsx|txt|rtf|html)$/i;
    const files=selected.filter(file=>allowed.test(file.name)&&file.size<=200*1024*1024).slice(0,10-(state.cadReturnAttachments||[]).length);
    if(selected.length>files.length)notify('Можно прикрепить до 10 файлов поддерживаемых форматов, каждый до 200 МБ');
    const prepared=await Promise.all(files.map(async file=>({file,name:file.name,size:file.size,type:file.type||'application/octet-stream',preview:await imageChatPreview(file)})));
    state.cadReturnAttachments=[...(state.cadReturnAttachments||[]),...prepared];render();event.target.value='';return;
  }
  if(event.target.id==='order-upload-dialog-input'){
    const files=Array.from(event.target.files||[]);event.target.value='';queueOrderUpload(files);return;
  }
  if(event.target.id==='clinic-logo-input'){
    const file=event.target.files?.[0];
    if(!file)return;
    const profile=event.target.closest('.cp-panel');
    const logoError=message=>profile?profileError(event.target.form,message):notify(message);
    if(!file.type.startsWith('image/'))return logoError('Загрузите изображение');
    let clients=[];try{clients=JSON.parse(localStorage.getItem('create-dental-tech-clients')||'[]')}catch{}
    const clinic=clients.find(item=>item.id===portalUser?.subjectId);
    if(!clinic)return notify('Клиника не найдена');
    const previous=clinic.logo||'';
    try{
      if(profile)profile.querySelector('[type=submit]').disabled=true;
      const value=await prepareClinicLogo(file);
      if(!event.target.isConnected)return;
      const editor=event.target.closest('.profile-editor');
      if(editor){
        editor.querySelector('#clinic-logo-preview').src=value;
        editor.querySelector('input[name="logo"]').value=value;
        return;
      }
      clinic.logo=value;
      localStorage.setItem('create-dental-tech-clients',JSON.stringify(clients));
      const preview=$('#clinic-logo-preview'),hidden=document.querySelector('#clinic-form input[name="logo"]');
      if(preview)preview.src=value;
      if(hidden)hidden.value=value;
      try{await savePortal('clients',[clinic]);notify('Логотип сохранён')}
      catch(error){clinic.logo=previous;localStorage.setItem('create-dental-tech-clients',JSON.stringify(clients));if(preview)preview.src=previous||assets+'clinic.png';if(hidden)hidden.value=previous;notify('Не удалось сохранить логотип: '+error.message)}
    }catch(error){logoError(error.message||'Не удалось загрузить логотип')}
    finally{if(profile?.isConnected)profile.querySelector('[type=submit]').disabled=false}
    return;
  }
  if(event.target.id==='upload-input'){
    const files=Array.from(event.target.files||[]);
    event.target.value='';queueClinicDraftFiles(files);
  }
});
bindOrderFileDrop('.clinic-scan-picker',queueClinicDraftFiles,notify);
bindOrderFileDrop('.order-upload-backdrop:not([data-tech-modal]) .order-upload-dialog',queueOrderUpload,notify);
document.addEventListener('click',event=>{
  if(event.target.matches('.order-upload-backdrop:not([data-tech-modal])')){state.orderUpload=null;render()}
});
async function saveClinicProfile(form){
  if(clinicProfileSaving)return;
  const clinic=clinicRecord();if(!clinic)return notify('Клиника не найдена');
  const fields=Object.fromEntries([...new FormData(form)].filter(([name])=>name!=='logoFile').map(([name,value])=>[name,String(value).trim()]));
  if(Object.hasOwn(fields,'promoCode'))fields.promoCode=fields.promoCode.toUpperCase();
  if(Object.hasOwn(fields,'cadApprovalRule')){
    fields.doctorCadApproval=fields.cadApprovalRule!=='skip';
    fields.cadApprovalMinUnits=Number(fields.cadApprovalRule)||1;
    delete fields.cadApprovalRule;
  }
  const next={...clinic,...fields};
  if(!next.name)return profileError(form,'Укажите название клиники');
  const editor=form.closest?.('.profile-editor');
  const tab=state.clinicTab;state.clinicDrafts[tab]=fields;clinicProfileSaving=true;
  if(editor)editor.querySelector('[type=submit]').disabled=true;
  else render();
  let message;
  try{await savePortal('clients',[next]);delete state.clinicDrafts[tab];message='Данные клиники сохранены'}
  catch(error){message='Не удалось сохранить клинику на сервере: '+error.message}
  finally{
    clinicProfileSaving=false;
    if(editor?.isConnected&&state.clinicDrafts[tab]){
      editor.querySelector('[type=submit]').disabled=false;
      profileError(form,message);
    }else notify(message);
  }
}
document.addEventListener('submit',event=>{if(event.target.id!=='clinic-form')return;event.preventDefault();saveClinicProfile(event.target)});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='clinic-client-request-form')return;
  event.preventDefault();
  const form=event.target,data=new FormData(form),type=String(data.get('type')||''),body={type};
  body.reason=String(data.get('reason')||'').trim();
  if(type==='edit')body.field='request';
  const submit=form.querySelector('[type="submit"]');submit.disabled=true;
  try{
    const response=await fetch(`/api/orders/${encodeURIComponent(state.orderId)}/client-request`,{method:'POST',headers:{'Content-Type':'application/json','X-Portal-Token':portalToken()},body:JSON.stringify(body)});
    const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Не удалось отправить запрос');
    if(result.request)portalClientRequests.unshift(result.request);
    state.clientRequest=null;render();notify('Запрос отправлен главному технику');
  }catch(error){notify(error.message);if(submit.isConnected)submit.disabled=false}
});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='cad-return-form')return;
  event.preventDefault();
  const comment=new FormData(event.target).get('comment')?.toString().trim()||'',orderId=state.cadReturnTargetId||state.cadReturnOrderId;
  if(comment.length<5)return notify('Опишите, что нужно исправить');
  const submit=event.target.querySelector('[type="submit"]');submit.disabled=true;
  try{
    const attachments=[];
    for(const item of state.cadReturnAttachments||[]){
      const uploaded=item.uploaded||await uploadOrderFile(orderId,item.file,{purpose:'cad-review-attachment'});
      item.uploaded=uploaded;attachments.push(uploaded.id);
    }
    await decideCadReview(orderId,'return',comment,attachments,state.cadReturnVersion);
    state.cadReturnOrderId='';state.cadReturnTargetId='';state.cadReturnComment='';state.cadReturnAttachments=[];state.cadPreview=null;await hydratePortal();notify('CAD возвращён моделировщику с комментарием и файлами')
  }
  catch(error){notify(error.message);if(submit.isConnected)submit.disabled=false}
});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='order-rework-form')return;
  event.preventDefault();
  const reason=new FormData(event.target).get('reason')?.toString().trim()||'';
  if(reason.length<5)return notify('Опишите причину доработки (не менее 5 символов)');
  const submit=event.target.querySelector('[type="submit"]');submit.disabled=true;
  try{await requestOrderRework(state.reworkOrderId,reason);state.reworkOrderId='';await hydratePortal();notify('Заказ отправлен на доработку')}
  catch(error){notify(error.message);if(submit.isConnected)submit.disabled=false}
});
document.addEventListener('submit',async event=>{if(event.target.id==='chat-form'){event.preventDefault();const msg=state.chatText.trim(),pending=state.chatAttachment,orderId=clinicChatOrder()?.id||'';if(!msg&&!pending)return;const send=event.target.querySelector('.send-btn');send.disabled=true;try{const uploaded=pending?(pending.uploaded||await uploadClinicMessageFile(pending.file)):null;if(pending&&!pending.uploaded)state.chatAttachment={...pending,uploaded};const attachment=uploaded?{...uploaded,preview:pending.preview||''}:null;const response=await fetch('/api/clinic-messages',{method:'POST',headers:{'Content-Type':'application/json','X-Portal-Token':portalToken()},body:JSON.stringify({text:msg,attachment,...(orderId?{orderId}:{})})});if(!response.ok){let data={};try{data=await response.json()}catch{}throw new Error(data.error||'Не удалось отправить сообщение')}state.chatText='';state.chatAttachment=null;const input=$('#chat-input');if(input)input.value='';$('#chat-form .chat-pending-file')?.remove();scrollClinicChatToEnd();await loadMessages()}catch(error){state.chatStatus=error.message;if($('#chat-status'))$('#chat-status').textContent=state.chatStatus}finally{if(send.isConnected)send.disabled=false}}});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='portal-login-form')return;
  event.preventDefault();
  const form=event.target;
  const body=Object.fromEntries(new FormData(form));
  const action=form.dataset.mode==='register'?'register':'login';
  if(action==='register'){const promoCode=String(authDraft.promoCode||'').trim().toUpperCase();if(promoCode)body.promoCode=promoCode;authDraft={...authDraft,...body,promoCode}}
  try{const data=await authRequest(action,body);if(data.pendingApproval){clearPortalToken();authDraft={name:'',phone:'',email:'',country:'RU',city:'',address:'',password:'',promoCode:''};authNotice='Спасибо за регистрация. Мы с вами свяжемся в ближайшее время.';authMode='login';navigate(pathFor(null,'login',null,currentAuthLocale()),{replace:true});render();return}
    portalError='';
    render();
    await hydratePortal()
  }
  catch(error){clearPortalToken();portalError=error.message;render()}
});
document.addEventListener('click',event=>{if(event.target.closest('[data-startup-retry]'))location.reload()});
window.addEventListener('popstate',syncRoute);
setInterval(()=>{if(document.visibilityState!=='visible')return;refreshClinicPricing();loadMessages();technicianCabinet?.refreshMessages();technicianCabinet?.refreshClientRequests?.();technicianCabinet?.refreshProduction?.();if(deferredPortalRefresh)void refreshVisiblePortal()},3000);
setInterval(()=>{if(document.visibilityState!=='visible'||!portalReady)return;refreshNotificationCenter().then(refreshClinicNotices).catch(()=>{})},20000);
render();
if(portalToken())hydratePortal().catch(error=>{
  if(error.status===401){clearPortalToken();portalReady=false;navigate('/login',{replace:true})}
  portalError=error.message;
  render();
});
document.addEventListener('focusout',()=>queueMicrotask(refreshClinicPricingMarkup));
window.addEventListener('focus',()=>{clinicPricingUpdatedAt=0;refreshClinicPricing()});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&portalReady&&portalUser?.role==='clinic'){clinicPricingUpdatedAt=0;refreshClinicPricing();if(state.page==='new')return;}
  if(document.visibilityState==='visible'&&portalReady){
    void refreshVisiblePortal();
  }
});

function openGarrySupport(){
  state.page='messages';navigate(pathFor('clinic','messages'));render();
}
async function openHomeGarry(){
  const owner=portalToken(),clinicId=portalUser?.subjectId;
  const alive=()=>Boolean(owner&&clinicId&&portalReady&&portalToken()===owner&&portalUser?.role==='clinic'&&portalUser.subjectId===clinicId&&state.page==='home'&&window.createDentalOrderAssistant===true);
  if(!alive())return;
  try{
    const [{openOrderAssistant},{homeConversation,homeOrderDraft}]=await Promise.all([
      import('/assets/order-assistant.js?v=70-mixed1'),import('/assets/home-order-assistant.js?v=handoff1')
    ]);
    if(!alive())return;
    openOrderAssistant({home:homeConversation,alive,
      orders:async()=>{
        const data=await loadPortal('compact');
        if(!alive()||data.user?.subjectId!==clinicId||data.user?.role!=='clinic'||!Array.isArray(data.orders))throw Error('Кабинет изменился.');
        applyPortalData(data);
        return data.orders.filter(o=>o.clinicId===clinicId&&!o.parentOrderId).map(o=>{
          const detail=data.orderOverrides?.[o.id]||{};
          return {id:o.id,patient:o.patient,date:o.date,status:o.status||o.stage||detail.stage?displayClientStatus(clinicOrderStatus(o,detail)):'',
            stages:(detail.serviceWorks||[]).filter(work=>work.service&&work.label).map(work=>work.service+' · '+work.label)};
        });
      },
      detail:id=>{if(alive()){state.orderId=id;state.page='detail';state.filesFor='';navigate(pathFor('clinic','detail',id));render();}},
      support:()=>{if(alive())openGarrySupport();},
      create:(text,inputMode)=>{
        if(!alive())return;
        const handoff=homeOrderDraft(text);
        resetOrderDraft();Object.assign(state.form,handoff.patient);
        clinicAssistantSession={owner,homeNote:handoff.raw,fromHome:true,autoParse:handoff.instruction,draft:{text:handoff.instruction,entryMode:inputMode,writing:Boolean(handoff.instruction),view:'speak'}};
        state.page='new';navigate(pathFor('clinic','new'));render();
      }
    });
  }catch{if(alive())notify('Не удалось открыть Гарри ИИ. Попробуйте ещё раз.');}
}

// Only the pilot iOS bridge dispatches this action. Existing orders remain in the regular wizard.
window.addEventListener('clinic-open-order-assistant',async()=>{
  const owner=portalToken();
  if(clinicAssistantSession.owner!==owner)clinicAssistantSession={owner};
  const session=clinicAssistantSession;
  const alive=()=>session===clinicAssistantSession&&owner===portalToken()&&window.createDentalOrderAssistant===true&&portalReady&&portalUser?.role==='clinic'&&state.page==='new'&&state.step===1;
  if(!alive())return;
  if((state.workOption||state.selectedTeeth.length)&&!currentVariantSaved()){
    notify('Сначала завершите текущую позицию или очистите выбор зубов.');return;
  }
  const catalog=()=>({
    services:workCatalog.filter(c=>c.name!=='Протетика').flatMap(c=>c.options.map(workOptionName)
      .filter(name=>name&&!isJawSplitSelection(c.name,name)&&!isNoTeethSelection(c.name,name)&&!(c.name===SURGICAL_TEMPLATE_CATEGORY&&name===SURGICAL_SOCKET_OPTION))
      .map(name=>({name,category:c.name,material:requiresRestorationMaterial({work:c.name,workOption:name})}))),
    caps:workCatalog.filter(c=>c.name==='Каппы'||c.aliases?.includes('Каппы')).flatMap(c=>c.options.map(workOptionName).map(name=>({category:c.name,name}))),
    arches:{upper:upperTeeth,lower:lowerTeeth},
    parts:(workCatalog.find(c=>c.name==='Протетика')?.options||[]).map(workOptionName),
    systems:[...implantSystems],materials:[...restorationMaterials]
  });
  const fingerprint=()=>JSON.stringify([state.orderVariants,state.work,state.workOption,state.selectedTeeth,state.form.surname,state.form.initials,state.form.doctorId,state.form.orderType,workCatalog,activePromoCode,promoPrices]);
  // Reopen only the assistant's own applied lines. Manual edits invalidate its copy.
  const applied=session.applied;
  const canResume=applied&&applied.lines.every(line=>state.orderVariants.includes(line))&&JSON.stringify(applied.lines)===applied.key;
  if(applied&&!canResume){delete session.applied;delete session.draft;}
  const otherLines=()=>canResume?state.orderVariants.filter(line=>!applied.lines.includes(line)):state.orderVariants;
  const validate=(lines,saved)=>{
    if(!alive()||fingerprint()!==saved.key)throw Error('Заказ или каталог изменился. Откройте ассистента заново.');
    const combined=[...otherLines(),...lines];
    if(orderServiceCount(combined)>10)throw Error('В заказе может быть не более 10 услуг вместе с комплектующими.');
    if(combined.some(l=>!variantIsComplete(l)))throw Error('Заполните незавершённую позицию в составе заказа.');
    const issue=restorationToothConflict(combined)||restorationMaterialError(combined)||prostheticSelectionError(combined,{requireSystem:true,requireRestoration:true})||siliconeKeySelectionError(combined,{requireComplete:true});
    if(issue)throw Error(issue);
    const parts=combined.filter(l=>l.work==='Протетика');
    if(combined.some(l=>allowsProstheticAddons(l)&&!parts.some(part=>part.selectedTeeth.length&&part.selectedTeeth.every(tooth=>l.selectedTeeth.includes(tooth)))))throw Error('Для каждой реставрации, кроме рефрактора, нужна комплектующая хотя бы на один её зуб.');
  };
  try{
    const {openOrderAssistant}=await import('/assets/order-assistant.js?v=70-mixed1');
    if(!alive())return;
    openOrderAssistant({session,alive,catalog,bridgeRange,validate,support:()=>{if(alive())openGarrySupport();},
      shadeOptions:restorationShadeGroups.flatMap(([,values])=>values),
      getShade:()=>state.form.shade,
      setShade:value=>{if(alive()&&restorationShadeGroups.some(([,values])=>values.includes(value)))state.form.shade=value;},
      promoCode:activePromoCode,
      quote:line=>{
        const {amount,baseAmount}=estimateWithPromo(line);
        return {price:Number.isFinite(amount)?rubles(amount):'По запросу',previous:Number.isFinite(amount)&&Number.isFinite(baseAmount)&&baseAmount>amount?rubles(baseAmount):''};
      },
      snapshot:()=>{
        const prior=otherLines();
        return {key:fingerprint(),describe:prior.map(l=>(l.selectedTeeth||[]).join(', ')+' · '+l.workOption+(l.implantSystem?' · '+l.implantSystem:'')),
          structures:prior.map(line=>{
            const teeth=line.selectedTeeth||[];
            if(line.toothMode==='Мост'&&line.bridgeRanges?.length)return 'Мост '+line.bridgeRanges.map(range=>range[0]+'–'+range.at(-1)).join(', ')+' · '+line.workOption;
            if(line.toothMode==='Челюсть'){
              const jaws=[upperTeeth,lowerTeeth].map(arch=>arch.every(tooth=>teeth.includes(tooth)));
              if(jaws.some(Boolean))return line.workOption+' · '+(jaws.every(Boolean)?'Обе челюсти':jaws[0]?'Верхняя челюсть':'Нижняя челюсть');
            }
            return [line.workOption,teeth.join(', ')].filter(Boolean).join(' · ');
          })};
      },
      price:(lines,includeCart=false)=>{const values=(includeCart?[...otherLines(),...lines]:lines).map(variantEstimate);return values.every(Number.isFinite)?rubles(values.reduce((a,b)=>a+b,0)):'По запросу';},
      feedback:async(payload,signal)=>{
        if(!alive())throw Error('Откройте текущий заказ заново.');
        const res=await fetch('/api/clinic/order-assistant/feedback',{method:'POST',signal,headers:{'Content-Type':'application/json','X-Portal-Token':owner},body:JSON.stringify(payload)});
        const result=await res.json();
        if(!res.ok||!result.saved)throw Error(result.error||'Не удалось сохранить исправление.');
      },
      interpret:async(text,signal,context)=>{
        const res=await fetch('/api/clinic/order-assistant',{method:'POST',signal,headers:{'Content-Type':'application/json','X-Portal-Token':portalToken()},body:JSON.stringify({text,context})});
        if(!res.ok)throw Error('Сервис недоступен');return res.json();
      },
      apply:(lines,saved,notes,draftRows,caps=[])=>{
        validate(lines,saved);
        const previous={orderVariants:state.orderVariants,step:state.step,work:state.work,workOption:state.workOption,selectedTeeth:state.selectedTeeth,toothMode:state.toothMode,bridgeRanges:state.bridgeRanges,bridgeStart:state.bridgeStart,form:state.form,restorationChoices:state.restorationChoices,currentVariantBase:state.currentVariantBase,prostheticAddonDraft:state.prostheticAddonDraft,workOptionCollapsed:state.workOptionCollapsed};
        state.form={...state.form,comment:[state.form.comment,...notes].filter(Boolean).join('\n')};state.orderVariants=[...otherLines(),...lines];resetCurrentVariant();
        try{if(!advanceOrderStep())throw Error('Проверьте параметры заказа.');render();session.applied={lines,key:JSON.stringify(lines),rows:structuredClone(draftRows),caps:structuredClone(caps)};}
        catch(e){Object.assign(state,previous);render();throw e;}
      }
    });
  }catch{notify('Не удалось открыть ассистента. Попробуйте ещё раз.');}
});

// Five brief, shuffled idle gestures per minute, independent of dashboard renders.
{
const motion=matchMedia('(prefers-reduced-motion: reduce)')
function gesture(n){
 if(document.hidden||motion.matches||document.querySelector('dialog[open]'))return
 const art=document.querySelector('.sidebar .help-artem')
 if(!art||!art.offsetHeight||art.querySelector('svg:hover')||art.nextElementSibling?.matches(':hover,:focus-visible'))return
 const brow=art.querySelector('.artem-brows'),eyes=art.querySelector('.artem-blink'),smile=art.querySelector('.artem-smile')
 if(!brow||!eyes?.animate||!smile)return
 if([0,2,3,4].includes(n))eyes.animate([{opacity:0},{opacity:1,offset:.24},{opacity:1,offset:.7},{opacity:0}],{duration:n===3?520:230,iterations:n===2?2:1})
 if([1,3].includes(n))brow.animate([{transform:'translateY(0)'},{transform:'translateY(-21px)'},{transform:'translateY(0)'}],{duration:720,easing:'ease-in-out'})
 if([3,4].includes(n))smile.animate([{transform:'scale(1)'},{transform:'scale(1.12,1.35)'},{transform:'scale(1)'}],{duration:950,easing:'ease-in-out'})
}
function minute(){
 const order=[0,1,2,3,4]
 for(let i=4;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 order.forEach((g,i)=>setTimeout(()=>gesture(g),2200+12000*i+Math.random()*5800))
}
minute();setInterval(minute,60000)

}
