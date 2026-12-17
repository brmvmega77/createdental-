const {cadStageMarkup,showCadFrame}=await import(import.meta.url.startsWith('file:')?'./public/assets/cad-viewer.js':'./assets/cad-viewer.js?v=1');
const {isPreviewImage,photoAttributes,qualityPhotosMarkup}=await import(import.meta.url.startsWith('file:')?'./public/assets/photo-preview.js':'/assets/photo-preview.js?v=2');
import {workerHandoffStatus} from './lab-orders.js?v=order-production-20261213-1';
import {productionAssignmentAllowed} from './production-routes.js?v=order-production-20261213-1';
const {createStaffChat}=await import(import.meta.url.startsWith('file:')?'./public/assets/staff-chat-ui.js':'/assets/staff-chat-ui.js?v=chief-lead-route-1');
const {appendUploadQueue,removeUploadQueueItem,uploadSummary,uploadedFileLabel,bindOrderFileDrop,drainOrderUploads}=await import(import.meta.url.startsWith('file:')?'./public/assets/order-upload-queue.js':'/assets/order-upload-queue.js?v=order-file-sha-1');
import {createWorkerMobileUI} from './assets/worker-mobile-ui.js?v=sheet-1217';
import {isCategory1Employee,category1WorkerStatus,category1WorkerChange} from './assets/category1-workflow.js?v=category1-cabinet-20261113-1';
import {workerCadPreviewSource} from './assets/worker-cad-preview.js?v=1';
import {createPayrollUI} from './payroll-ui.js?v=worker-pages-3';
import {employeeRank} from './payroll.js?v=specialty-label-20261119-1';
import {camWorkflowStagesForOrder,camWorkflowStatus,camWorkflowProgress,camCanAccept,camCanSubmitQuality,camCanSendMilling,camCanCompleteMilling} from './cam-workflow.js?v=cam-operator-milling-20261118-1';
import {loadEmployees,seedDetails,stages,productionStages,productionStageIndex,productionStageLabel,manufacturingStatuses} from './technician.js?v=light-1217';
import {portalToken,savePortal,authRequest,loadPortal,previewOrderMilling,sendOrderToMilling,completeOrderMilling,loadOrderFiles,loadCadReviewHtml,uploadOrderFile,submitCadReview,downloadOrderFile} from './portal-client.js?v=task-notices-1';
import {routeFromPath,pathFor,navigate} from './routes.js?v=chief-lead-route-1';
import {toggleNoticeHistory,openTaskNotice,notificationCenterMarkup,toggleNotificationCenter,closeNotificationCenter} from './notification-center.js?v=task-notices-1';
import {workCatalog,rubles,estimateWork,priceUnitsForSelection,restorationMaterialLabel} from './work-catalog.js';
import {languageSwitcherMarkup} from './theme.js?v=light-1217';
import {compactClinicName,staffClinicName,timelineStageMarkup,orderDeadline,orderDoctorCommentMarkup,orderWorkLabel,orderEventSummary,isVisibleOrderHistoryEvent} from './order-list-utils.js?v=580e7069f94f5e86';
import {mountTaskFiles,taskFileCount,openTaskPicker,taskStatuses,taskPriorities,taskPriorityLabel,taskDateLabel,taskIsOverdue} from './tasks.js?v=9412e8d948bbfe53';

function workerCadModelFiles(order,files,cadOperator=false){
 const models=files.filter(file=>file.purpose==='cad-review'&&/\.html$/i.test(file.name));
 if(cadOperator){
  if(order.stage==='Моделирование')return models;
  const submitted=models.find(file=>file.id===order.cadReview?.fileId);
  return submitted?[submitted]:models.slice(-1);
 }
 return order.cadReview?.status==='approved'?models.filter(file=>file.id===order.cadReview.fileId).slice(0,1):[];
}
function workerCadReturnIsChief(order){
 const cad=order.cadReview||{},role=cad.returnedByRole||cad.reviewedByRole;
 if(role)return role==='technician';
 const decision=order.qualityDecision;
 return decision?.kind==='cad'&&decision.result==='rejected'&&Boolean(decision.at)&&decision.at===cad.reviewedAt;
}
const displayWorkerOrderId=value=>String(value??'').replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1');
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const tone=stage=>['Согласование CAD','Контроль качества'].includes(stage)?'review':['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(stage)?'ready':'work';
const readOrders=()=>{try{return JSON.parse(localStorage.getItem('create-dental-tech-orders')||'{}')||{}}catch{return {}}};
const initials=value=>String(value||'Т').trim().split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase()||'Т';
const shortDate=value=>value?new Date(value).toLocaleDateString('ru-RU'):'—';
const dateKey=value=>String(value||'').includes('.')?String(value).split('.').reverse().join('-'):String(value||'');
const displayActor=event=>event?.actor||(event?.actorRole==='clinic'?'Клиент':'Create Dental Team');
const isCadOperatorEmployee=employee=>/cad\s*\/?\s*cam|cadcam|cad\s*оператор|моделировщик/i.test(String(employee?.specialty||''));
const workerSpecialtyLabel=employee=>{if(isCadOperatorEmployee(employee))return 'CAD/CAM оператор';const value=String(employee?.specialty||'').trim();if(/гипсов|препрод|pre\s*prod|предпрод/i.test(value))return 'Препрод техник';if(/зубной\s+техник|каркасист|cam\s*оператор/i.test(value)||!value)return 'Каркасист';if(/красильщик|керамист|эстетист/i.test(value))return 'Красильщик';return value};
const workerSpecialtyDisplayLabel=employee=>({'Каркасист':'CAM оператор','Красильщик':'Эстетист','CAD/CAM оператор':'CAD оператор','Препрод техник':'Препрод техник','Техник первой категории':'Техник I категории'}[workerSpecialtyLabel(employee)]||workerSpecialtyLabel(employee));
const returnedForRework='Возвращено на доработку';
const workerDisplayStatus=status=>['Принял работу','Принял в работу'].includes(status)?'В работе':status==='Работа сдана'?'Передал дальше':status;
const workerQualityStageTitle=kind=>({cad:'ОТК — CAD оператор',preprod:'ОТК — препрод техник',cam:'ОТК — CAM оператор',category1:'ОТК — техник I категории',esthetic:'ОТК — эстетист',final:'Финальная ОТК'}[kind]||'ОТК');
const workerDisplayStage=(stage,order)=>stage==='Контроль качества'&&order?.qualityRequest?.kind?workerQualityStageTitle(order.qualityRequest.kind):({'Согласование CAD':'CAD на согласовании у врача','На согласовании':'CAD на согласовании у врача','Работа принята':'Принято врачом','В доставке':'Доставка в клинику','В пути к вам':'Доставка в клинику','Принято доктором':'Принято врачом','Принято':'Принято врачом','Готово к выдаче':'Принято врачом','На доработке':'Доработка и эстетика'}[stage]||stage);
const specialistProgress=status=>({'Ожидает принятия':0,'Принял работу':50,'Принял в работу':50,'В работе':50,'ОТК':75,'Согласование с врачом':90,'Работа сдана':100,'Передал дальше':100}[status]||0);
const isPreprodEmployee=employee=>workerSpecialtyLabel(employee)==='Препрод техник';
const isFrameEmployee=employee=>workerSpecialtyLabel(employee)==='Каркасист';
const isPainterEmployee=employee=>workerSpecialtyLabel(employee)==='Красильщик';
const workerCabinetLabel=employee=>isCategory1Employee(employee)?'КАБИНЕТ ТЕХНИКА I КАТЕГОРИИ':isCadOperatorEmployee(employee)?'КАБИНЕТ CAD ОПЕРАТОРА':isPreprodEmployee(employee)?'КАБИНЕТ ПРЕПРОД ТЕХНИКА':isPainterEmployee(employee)?'КАБИНЕТ ЭСТЕТИСТА':'КАБИНЕТ CAM ОПЕРАТОРА';
const cadOperatorStages=[
  {label:'Ожидает принятия',matches:['Черновик из Telegram','Ожидает распределения','Подготовка']},
  {label:'В работе',matches:['Моделирование']},
  {label:'ОТК',matches:['Контроль качества']},
  {label:'Согласование с врачом',matches:['Согласование CAD']},
  {label:'Передал дальше',matches:['Изготовление','Работа принята','В доставке','Принято доктором']}
];
export function createWorkerCabinet({clinicHelpArtem=()=>'',chiefVisitBar=()=>'',root,orders,assets,logo,icon,toothChart,isActive,currentUser,orderHistory=()=>[],tasks=()=>[],onUserUpdate=()=>{}}){
  const initialRoute=routeFromPath(location.pathname);
  const state={page:initialRoute.role==='worker'?initialRoute.page:'overview',employeeId:'',orderId:initialRoute.orderId||'',sortKey:'createdAt',sortDirection:'desc',orderStatusFilter:'Все',orderClinicFilter:'',orderMonthFilter:'',orderFilterOpen:false,orderSearch:'',profile:null,toast:'',telegramPairing:null,filesFor:'',orderFiles:[],orderFolderUrl:'',orderUpload:{orderId:'',status:'',message:''},cadUpload:{orderId:'',status:'',message:''},cadPreview:null,millingMail:null};
  const staffChat=createStaffChat({root,specialtyLabel:person=>person.role==='worker'&&person.specialty?workerSpecialtyDisplayLabel(person):person.specialty,role:'worker',isActive,isPage:()=>state.page==='staff-messages',onNavigate:()=>setPage('staff-messages'),onOpenOrder:id=>{state.orderId=id;setPage('detail')}});
  const sidebarCollapsed=()=>{try{return localStorage.getItem('create-dental-sidebar-collapsed')==='1'}catch{return false}};
  const sidebarCollapseMarkup=()=>`<button type="button" class="sidebar-collapse-toggle" data-worker-action="sidebar-toggle" aria-label="${sidebarCollapsed()?'Развернуть':'Свернуть'} боковое меню" aria-expanded="${sidebarCollapsed()?'false':'true'}" title="${sidebarCollapsed()?'Развернуть':'Свернуть'} боковое меню">${icon('chevron',16)}</button>`;
  state.orderWorkFilter='';
  const mobileUI=createWorkerMobileUI({
    root,enabled:()=>isActive()&&state.page==='orders',
    getSnapshot:draft=>{
      const all=myOrders(),options=key=>[...new Set(all.map(key).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
      return {
        total:filteredWorkerOrders(all,draft).length,
        filters:{status:state.orderStatusFilter,work:state.orderWorkFilter,clinic:state.orderClinicFilter,month:state.orderMonthFilter},
        statuses:workerOrderStatusLabels().map(value=>({label:value==='Все'?'Все заказы':value,value,count:value==='Все'?all.filter(order=>order.handoffStatus!=='Архив').length:all.filter(order=>workerOrderStatus(order)===value).length})),
        works:[{label:'Все типы работ',value:''},...options(order=>order.work).map(value=>({label:value,value}))],
        clinics:[{label:'Все клиники',value:''},...options(order=>order.clinic).map(value=>({label:value,value}))],
        months:[{label:'За всё время',value:''},...options(orderMonthKey).reverse().map(value=>({label:orderMonthLabel(value),value}))],
      };
    },
    chooseStatus:status=>{state.orderStatusFilter=status;render()},
    applyFilters:filters=>{state.orderStatusFilter=filters.status;state.orderWorkFilter=filters.work;state.orderClinicFilter=filters.clinic;state.orderMonthFilter=filters.month;state.orderFilterOpen=false;render()},
  });
  const payrollUI=createPayrollUI({root,isActive,worker:true,onSummary:()=>{if(isActive()&&state.page!=='salary')render()}});
  let cadPreviewRequest=0;
  function employees(){return loadEmployees()}
  function current(){
    state.employeeId=currentUser()?.subjectId||'';
    return employees().find(employee=>employee.id===state.employeeId&&employee.status==='active');
  }
  const isCadOperator=()=>isCadOperatorEmployee(current());
  const isPreprod=()=>isPreprodEmployee(current());
  const visibleProductionStages=order=>isCadOperator()?cadOperatorStages:
    (isFrameEmployee(current())?camWorkflowStagesForOrder(order):['Ожидает принятия','В работе','ОТК','Передал дальше']).map(label=>({label}));
  const avatarKey=()=>`create-dental-worker-avatar-${state.employeeId||currentUser()?.subjectId||'worker'}`;
  function storedAvatar(){try{return localStorage.getItem(avatarKey())||''}catch{return ''}}
  function storeAvatar(avatar){try{avatar?localStorage.setItem(avatarKey(),avatar):localStorage.removeItem(avatarKey())}catch{/* Local storage can be full or unavailable. */}}
  function workerProfile(){const employee=current()||{};const profile={...employee,...(currentUser()||{}),...(state.profile||{})};if(!profile.avatar)profile.avatar=storedAvatar();return profile}
  function avatarMarkup(profile,sizeClass=''){
    return profile.avatar?`<span class="tech-person-avatar ${sizeClass}"><img src="${safe(profile.avatar)}" alt=""></span>`:`<span class="tech-person-avatar ${sizeClass}">${safe(initials(profile.name||profile.displayName||'Техник'))}</span>`;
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
          const makeAvatar=(side,quality)=>{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=side;canvas.height=side;ctx.drawImage(image,sx,sy,size,size,0,0,side,side);return canvas.toDataURL('image/jpeg',quality)};
          let avatar=makeAvatar(180,0.7);
          for(const [side,quality] of [[150,0.66],[120,0.58],[96,0.52]]){if(avatar.length<180000)break;avatar=makeAvatar(side,quality)}
          if(avatar.length>450000)return reject(new Error('Фото слишком большое. Попробуйте другое изображение.'));
          resolve(avatar);
        };
        image.src=reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  function updateLocalEmployee(employee){
    const next=employees().map(item=>item.id===employee.id?{...item,...employee}:item);
    localStorage.setItem('create-dental-employees',JSON.stringify(next));
  }
  async function saveWorkerProfile(change,successMessage){
    const profile={...workerProfile(),...change};
    if(Object.prototype.hasOwnProperty.call(change,'avatar')){storeAvatar(profile.avatar||'');state.profile=profile;onUserUpdate({...currentUser(),avatar:profile.avatar});render()}
    try{
      const data=await authRequest('worker-profile',{name:profile.name||profile.displayName||'Техник',specialty:profile.specialty||'',phone:profile.phone||'',email:profile.email||'',avatar:profile.avatar||''});
      if(data.employee)updateLocalEmployee(data.employee);
      state.profile={...(data.employee||{}),...(data.user||{})};
      if(data.user?.avatar)storeAvatar(data.user.avatar);
      onUserUpdate(data.user||currentUser());
      render();
      if(successMessage)toast(successMessage);
      return state.profile;
    }catch(error){
      if(Object.prototype.hasOwnProperty.call(change,'avatar')){toast(profile.avatar?'Аватар сохранён локально. После перезапуска сервера сохранится и там.':'Аватар удалён локально');return profile}
      throw error;
    }
  }
  function toast(message){state.toast=message;render();clearTimeout(toast.timer);toast.timer=setTimeout(()=>{state.toast='';root().querySelector('.toast')?.classList.remove('visible')},3200)}
  function workerOrderData(order,overrides){return {...order,stage:order.stage||order.status||'Ожидает распределения',assignee:'',cadOperator:'',preprodTechnician:'',technician:'',frameTechnician:'',painter:'',ceramicist:'',manufacturingStatus:'',productionType:order.productionType||'digital',priority:'Обычный',teeth:order.teeth||[],clinic:order.clinic||'Dental Clinic',...seedDetails[order.id],...overrides[order.id],painter:overrides[order.id]?.painter||overrides[order.id]?.ceramicist||seedDetails[order.id]?.painter||seedDetails[order.id]?.ceramicist||''}}
  const orderIdKey=value=>String(value??'').trim().replace(/^CD-/i,'').replace(/_W(?=\d+$)/i,'_').toUpperCase();
  const orderMatches=(order,id)=>Boolean(order&&id)&&(order.id===id||orderIdKey(order.id)===orderIdKey(id));
  const matchesWorkerOrder=(order,id)=>orderMatches(order,id)||isCadOperator()&&order.cadGroupIds?.some(key=>orderMatches({id:key},id));
  const findMyOrder=id=>myOrders().find(order=>matchesWorkerOrder(order,id)||order.cadGroupId&&orderIdKey(order.cadGroupId)===orderIdKey(id));
  function productionAssignmentVisible(order,employee){if(isFrameEmployee(employee)&&(order.frameTechnician||order.technician)!==employee.originalName)return false;if(order.stage==='Контроль качества'&&order.qualityRequest)return order.qualityRequest.kind===workerRole(employee)||order.qualityRequest.employeeId===employee.id||order.qualityRequest.requestedBy===employee.originalName;if(order.stage==='На доработке'&&order.reworkKind)return order.reworkKind===workerRole(employee);if(isCadOperatorEmployee(employee))return true;
    if(isPreprodEmployee(employee))return ['Подготовка','Препрод','Контроль качества','На доработке'].includes(order.stage);if(order.stage!=='Изготовление')return true;if(isPainterEmployee(employee))return order.manufacturingStatus===manufacturingStatuses[1];return order.manufacturingStatus===manufacturingStatuses[0]||order.frameTechnicianStatus==='Работа сдана'}
  function workerRole(employee){
    if(isCadOperatorEmployee(employee))return 'cad';
    if(isCategory1Employee(employee))return 'category1';
    if(isPreprodEmployee(employee))return 'preprod';
    return isPainterEmployee(employee)?'esthetic':'cam';
  }
  function assignedToEmployee(order,employee){
    const fields={cad:order.cadOperator,category1:order.category1Technician,preprod:order.preprodTechnician,
      cam:order.frameTechnician||order.technician,esthetic:order.painter||order.ceramicist};
    const assigned=fields[workerRole(employee)]||order.assignee;
    return Boolean(assigned)&&assigned===employee.originalName;
  }
  function cadGroupKey(order){return order?.parentOrderId||String(order?.id||'').replace(/_(?:W)?\d+$/i,'')||order?.id||''}
  function groupCadOrders(list){
    const groups=new Map();
    for(const order of list){
      const key=cadGroupKey(order),group=groups.get(key)||{key,items:[]};
      group.items.push(order);groups.set(key,group);
    }
    return [...groups.values()].map(group=>{
      const first=group.items.find(item=>item.cadReview?.fileId&&!item.cadReview.sharedFrom&&['Моделирование','Контроль качества','Согласование CAD'].includes(item.stage))||group.items.find(item=>!item.handoffStatus&&productionAssignmentVisible(item,current()))||group.items.find(item=>!item.handoffStatus)||group.items.find(item=>item.handoffStatus!=='Архив')||group.items[0];
      return group.items.length>1||first.parentOrderId?{...first,cadGroupId:group.key,cadGroupIds:group.items.map(item=>item.id),cadGroupOrders:group.items,cadGroupCount:group.items.length}:first;
    });
  }
  function workerOrderWorkLabel(order){
    const services=order.orderServiceVariants;
    if(services?.length)return [...new Set(services.map(line=>line.work).filter(Boolean))].join(' · ');
    return orderWorkLabel(order);
  }
  function workerListOrderId(order){return isCadOperator()&&order?.cadGroupId?displayWorkerOrderId(order.cadGroupId):displayWorkerOrderId(order?.id)}
  function workerOrderTargets(order){return isCadOperator()&&Array.isArray(order?.cadGroupOrders)&&order.cadGroupOrders.length?order.cadGroupOrders.filter(item=>!item.handoffStatus&&item.stage===order.stage&&productionAssignmentVisible(item,current())):[order]}
  let savingWorkerTransition=false;
  async function persistWorkerOrderChange(order,change){
    if(savingWorkerTransition)return;
    savingWorkerTransition=true;
    const overrides=readOrders();
    for(const target of workerOrderTargets(order)){
      const existing=overrides[target.id]||{},next={...existing,...change};
      if(change.workerAcceptances)next.workerAcceptances={...(existing.workerAcceptances||target.workerAcceptances||{}),...change.workerAcceptances};
      if(isCadOperator()&&change.stage==='Подготовка')next.workerAcceptances=Object.fromEntries(Object.entries(existing.workerAcceptances||target.workerAcceptances||{}).filter(([id,item])=>id!==current()?.id&&item?.role!=='cad'));
      overrides[target.id]=next;
    }
    try{
      await savePortal('orderOverrides',overrides);
      localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
      render();
    }catch(error){toast('Не удалось сохранить статус на сервере: '+error.message)}
    finally{savingWorkerTransition=false}
  }
  function myOrders(){
    const assigned=assignedOrders();
    return isCadOperator()?groupCadOrders(assigned):assigned;
  }
  function assignedOrders(){
    const employee=current();if(!employee)return [];
    const overrides=readOrders(),role=workerRole(employee);
    return orders.map(order=>workerOrderData(order,overrides)).filter(order=>assignedToEmployee(order,employee))
      .map(order=>({...order,clinicShortName:compactClinicName(order.clinic,order.clinicShortName),handoffStatus:workerHandoffStatus(order,role)}));
  }
  function technicianStatus(order){if(order.handoffStatus)return 'Передал дальше';if(isCategory1Employee(current()))return category1WorkerStatus(order);if(isFrameEmployee(current()))return camWorkflowStatus(order);if(isCadOperator())return workerStageLabel(order);if(isPreprodEmployee(current())){if(order.stage==='Контроль качества')return 'ОТК';if(['Изготовление','Работа принята','В доставке','Принято доктором'].includes(order.stage))return 'Работа сдана';if(order.preprodTechnicianStatus)return order.preprodTechnicianStatus;return 'Ожидает принятия';} if(order.stage==='Контроль качества')return 'ОТК';if(['Работа принята','В доставке','Принято доктором','Готово к выдаче'].includes(order.stage))return 'Работа сдана';const status=isPainterEmployee(current())?(order.painterStatus||order.ceramicistStatus):order.frameTechnicianStatus;if(status)return status;if(order.technicianStatus)return order.technicianStatus;return 'Ожидает принятия'}
  function salaryItems(){return (payrollUI.summary()?.accruals||[]).map(item=>({...item,date:new Date(item.at),units:item.lines.reduce((sum,line)=>sum+line.units,0)}))}
  function salaryMonthKey(date){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).format(date).slice(0,7)}
  function salaryMonthLabel(key){const [year,month]=key.split('-').map(Number),name=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(year,month-1,1));return `${name.charAt(0).toUpperCase()+name.slice(1)} ${year}`}
  function sortedOrders(list){
    const key=state.sortKey,sign=state.sortDirection==='asc'?1:-1;
    if(!key)return list;
    return [...list].sort((a,b)=>{
      let x=a[key]??'',y=b[key]??'';
      if(key==='date'){x=dateKey(x);y=dateKey(y)}
      if(key==='createdAt'){x=Date.parse(x)||0;y=Date.parse(y)||0;return (x-y)*sign}
      if(key==='clinic'){x=`${a.clinicShortName||a.clinic} ${a.patient}`;y=`${b.clinicShortName||b.clinic} ${b.patient}`}
      if(key==='work'){x=`${a.work} ${a.patient}`;y=`${b.work} ${b.patient}`}
      return String(x).localeCompare(String(y),'ru',{numeric:true})*sign;
    });
  }
  function orderCreatedDate(order){const created=Date.parse(order.createdAt);if(created)return new Date(created);const key=dateKey(order.date);if(/^\d{4}-\d{2}-\d{2}$/.test(key))return new Date(`${key}T00:00:00`);return new Date(0)}
  function orderMonthKey(order){const date=orderCreatedDate(order);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`}
  function orderMonthLabel(key){const [year,month]=key.split('-').map(Number),name=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(year,month-1,1));return `${name.charAt(0).toUpperCase()+name.slice(1)} ${year}`}
  function filteredWorkerOrders(list=myOrders(),filters){
    const status=filters?.status??state.orderStatusFilter,work=filters?.work??state.orderWorkFilter;
    const clinic=filters?.clinic??state.orderClinicFilter,month=filters?.month??state.orderMonthFilter;
    return list.filter(order=>{
      if(status==='Все'?order.handoffStatus==='Архив':workerOrderStatus(order)!==status)return false;
      if(work&&order.work!==work)return false;
      if(clinic&&order.clinic!==clinic)return false;
      if(month&&orderMonthKey(order)!==month)return false;
      if(state.orderSearch&&!['id','clinic','clinicShortName','work','patient','date','stage','assignee'].some(key=>String(order[key]||'').toLowerCase().includes(state.orderSearch.toLowerCase())))return false;
      return true;
    });
  }
  function workerOrderFilterPanel(all){
    const clinics=[...new Set(all.map(order=>order.clinic).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    const months=[...new Set(all.map(orderMonthKey))].filter(Boolean).sort().reverse();
    const works=[...new Set(all.map(order=>order.work).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    const count=[state.orderClinicFilter,state.orderMonthFilter,state.orderWorkFilter,state.orderStatusFilter!=='Все'].filter(Boolean).length;
    const field=(key,label,empty,values,selected,display=v=>v)=>`<label>${label}<select data-worker-order-${key}-filter><option value="">${empty}</option>${values.map(value=>`<option value="${safe(value)}" ${selected===value?'selected':''}>${safe(display(value))}</option>`).join('')}</select></label>`;
    const button=`<button type="button" class="btn outline tech-filter-button ${count?'active':''}" aria-expanded="${state.orderFilterOpen}" data-worker-filter-panel="toggle">${icon('filter',15)}<span>Фильтр</span>${count?`<b>${count}</b>`:''}</button>`;
    if(!state.orderFilterOpen)return button;
    return `${button}<div class="tech-order-filter-panel clinic-order-filter">
      ${field('work','Тип работы','Все типы работ',works,state.orderWorkFilter)}
      ${field('status','Статус','Все статусы',workerOrderStatusLabels().slice(1),state.orderStatusFilter)}
      ${field('month','Месяц заказа','Все месяцы',months,state.orderMonthFilter,orderMonthLabel)}
      ${field('clinic','Клиника','Все клиники',clinics,state.orderClinicFilter)}
      <div class="tech-order-filter-actions"><button type="button" class="btn outline" data-worker-filter-panel="reset">Сбросить</button><button type="button" class="btn primary" data-worker-filter-panel="close">Готово</button></div></div>`;
  }
  function workerOrderStatusLabels(){
    return ['Все','Ожидает принятия','В работе','ОТК',...(isCadOperator()?['Согласование с врачом']:[]),returnedForRework,'Передал дальше','Архив'];
  }
  function workerOrderStatus(order){
    if(order.handoffStatus)return order.handoffStatus;
    if(!productionAssignmentVisible(order,current()))return 'Ожидает принятия';
    const status=workerDisplayStatus(workerStageLabel(order));
    if(!order.reworkKind||order.reworkNeedsAssignment)return status;
    const employee=current();
    const role=isCadOperator()?'cad':isCategory1Employee(employee)?'category1':isPreprodEmployee(employee)?'preprod':isPainterEmployee(employee)?'esthetic':'cam';
    if(order.reworkKind!==role)return status;
    const intakeStage={cad:'Подготовка',preprod:'Подготовка',cam:'Изготовление',esthetic:'Изготовление',category1:'Техник первой категории'}[role];
    if(order.stage==='На доработке'||(order.stage===intakeStage&&status==='Ожидает принятия'))return returnedForRework;
    return status;
  }
  function setPage(page){
    state.orderFilterOpen=false;
    if(page!=='detail')state.millingMail=null;
    state.page=page;
    navigate(pathFor('worker',page,state.orderId));
    render();
    if(mobileUI.isMobile)window.scrollTo({top:0,behavior:'instant'});
  }
  function sortHeading(key,label){
    const active=state.sortKey===key,arrow=active?(state.sortDirection==='asc'?'↑':'↓'):'↕';
    return `<th aria-sort="${active?(state.sortDirection==='asc'?'ascending':'descending'):'none'}"><button class="order-sort" data-worker-sort="${key}">${label}<span aria-hidden="true">${arrow}</span></button></th>`;
  }
  function workerStageLabel(order){
    if(order.handoffStatus)return 'Передал дальше';
    if(!isCadOperatorEmployee(current()))return technicianStatus(order);
    if(order.stage==='Подготовка'&&!productionAssignmentAllowed(order,'cad'))return 'Ожидает завершения препрода и ОТК';
    if(order.stage==='Моделирование'&&order.cadReview?.status==='returned')return returnedForRework;
    if(order.stage==='Контроль качества')return order.qualityRequest?.kind==='cad'?'ОТК':'Передал дальше';
    const label=cadOperatorStages.find(item=>item.matches.includes(order.stage))?.label||order.stage;
    return label;
  }
  function workerTimelineState(order){
    const stages=visibleProductionStages(order),cad=isCadOperator();
    const status=cad?workerStageLabel(order):technicianStatus(order);
    const timelineStatus=cad&&status==='Возвращено на доработку'?'В работе':workerDisplayStatus(status);
    const index=stages.findIndex(item=>item.label===timelineStatus);
    const progress=cad?Math.round(Math.max(0,index)/Math.max(1,stages.length-1)*100):isFrameEmployee(current())?camWorkflowProgress(order):specialistProgress(status);
    return {stages,status,index,progress};
  }
  function orderTeethLabel(order){
    const variants=Array.isArray(order?.variants)?order.variants:[];
    const values=[];
    if(Array.isArray(order?.teeth))values.push(...order.teeth);
    if(Array.isArray(order?.selectedTeeth))values.push(...order.selectedTeeth);
    variants.forEach(variant=>{
      if(Array.isArray(variant?.selectedTeeth))values.push(...variant.selectedTeeth);
      if(Array.isArray(variant?.teeth))values.push(...variant.teeth);
    });
    return [...new Set(values.map(value=>String(value).trim()).filter(Boolean))].join(', ');
  }
  const listPages={overview:1,orders:1,tasks:1};
  let lastOrderQuery='';
  function pagedList(list,kind){
    const pageSize=kind==='overview'?10:20;
    const total=list.length,pages=Math.ceil(total/pageSize);
    const page=listPages[kind]=Math.max(1,Math.min(pages,listPages[kind]));
    if(pages<=1)return {items:list,pager:''};
    const start=(page-1)*pageSize,items=list.slice(start,start+pageSize);
    const arrow=next=>`<button type="button" data-list-page="${page+(next?1:-1)}" aria-label="${next?'Следующая':'Предыдущая'} страница" ${(next?page===pages:page===1)?'disabled':''}><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${next?'M6 3.5 10.5 8 6 12.5':'M10 3.5 5.5 8 10 12.5'}"/></svg></button>`;
    const numbers=[];
    const first=pages<=7||page<=4?1:page>=pages-3?pages-4:page-1;
    const last=pages<=7||page>=pages-3?pages:page<=4?5:page+1;
    if(first>1)numbers.push(1,'…');
    for(let n=first;n<=last;n++)numbers.push(n);
    if(last<pages)numbers.push('…',pages);
    const links=numbers.map(n=>n==='…'?'<span aria-hidden="true">…</span>':`<button type="button" data-list-page="${n}" aria-label="Страница ${n}" ${n===page?'aria-current="page"':''}>${n}</button>`).join('');
    const pager=`<nav class="worker-pager" aria-label="${kind==='tasks'?'Страницы задач':'Страницы заказов'}">
      <span>${start+1}–${start+items.length} из ${total}</span>
      <div>${arrow(false)}<div class="worker-pager-links">${links}</div><span class="worker-pager-position">${page} / ${pages}</span>${arrow(true)}</div>
    </nav>`;
    return {items,pager};
  }
  function orderList(list){
    const overview=state.page==='overview';
    if(!overview){
      const query=JSON.stringify([state.orderSearch,state.orderStatusFilter,state.orderWorkFilter,state.orderClinicFilter,state.orderMonthFilter,state.sortKey,state.sortDirection]);
      if(query!==lastOrderQuery)listPages.orders=1;
      lastOrderQuery=query;
    }
    const {items:rows,pager}=pagedList(sortedOrders(list),overview?'overview':'orders');
    const mobileRows=rows.map(order=>{
      const teeth=orderTeethLabel(order),status=workerOrderStatus(order);
      return `<a class="worker-mobile-order-card" data-worker-order="${safe(order.id)}" href="${safe(pathFor('worker','detail',order.id))}" aria-label="Открыть заказ ${safe(workerListOrderId(order))}"><div class="worker-mobile-order-top"><strong>${safe(workerListOrderId(order))}</strong><span class="tech-stage">${safe(status)}</span></div><h3>${safe(order.patient||'Пациент не указан')}</h3><p class="worker-mobile-order-work">${safe(workerOrderWorkLabel(order)||'Работа не указана')}</p><div class="worker-mobile-order-meta">${staffClinicName(order)}${teeth?`<span>Зубы: ${safe(teeth)}</span>`:''}</div><div class="worker-mobile-order-footer"><span>Срок</span><strong>${orderDeadline(order.date,'Не указан',new Date(),{relative:true})}</strong><span class="worker-mobile-order-arrow" aria-hidden="true">→</span></div></a>`;
    }).join('');
    const emptyText=state.orderStatusFilter==='Архив'?'Принятых врачом заказов по выбранным фильтрам нет':state.page==='orders'&&state.orderStatusFilter===returnedForRework?'Нет заказов на доработку по выбранным фильтрам':'Назначенных заказов пока нет';
    const filtered=!overview&&(state.orderSearch||state.orderStatusFilter!=='Все'||state.orderClinicFilter||state.orderMonthFilter||state.orderWorkFilter);
    const mobileEmpty=filtered?'<div class="tech-empty">По этим условиям заказов нет<button type="button" data-worker-clear>Сбросить поиск и фильтры</button></div>':`<div class="tech-empty">${emptyText}</div>`;
    const now=new Date();
    const desktop=`<div class="worker-desktop-order-table"><table class="tech-table worker-table"><thead><tr>${sortHeading('id','ID заказа')}${sortHeading('clinic','Клиника')}${sortHeading('work','Работа / пациент')}${sortHeading('createdAt','Создан')}${sortHeading('date','Срок')}${sortHeading('stage','Этап')}<th></th></tr></thead><tbody>${rows.map(order=>`<tr data-worker-order="${safe(order.id)}" tabindex="0" class="tech-order-row"><td><strong>${safe(workerListOrderId(order))}</strong></td><td>${staffClinicName(order)}</td><td>${safe(workerOrderWorkLabel(order))}<small>${safe(order.patient)}</small></td><td>${shortDate(order.createdAt)}</td><td>${orderDeadline(order.date,'—',now,{relative:true})}</td><td><span class="tech-stage">${safe(workerOrderStatus(order))}</span></td><td><button class="tech-link" data-worker-order="${safe(order.id)}" aria-label="Открыть заказ ${safe(workerListOrderId(order))}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m6 4 4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></td></tr>`).join('')||`<tr><td colspan="7" class="tech-empty">${emptyText}</td></tr>`}</tbody></table></div>`;
    return `<div class="tech-table-wrap worker-orders-wrap" data-order-deadlines><div class="worker-mobile-order-list">${mobileRows||mobileEmpty}</div>${desktop}</div>${pager}`;
  }
  function overview(){
    const employee=current();
    const list=myOrders().filter(order=>order.handoffStatus!=='Архив');
    const working=list.filter(order=>['Принял работу','В работе'].includes(isCadOperator()?workerStageLabel(order):technicianStatus(order)));
    const checking=list.filter(order=>(isCadOperator()?workerStageLabel(order):technicianStatus(order))==='ОТК');
    const done=list.filter(order=>['Работа сдана','Передал дальше'].includes(isCadOperator()?workerStageLabel(order):technicianStatus(order)));
    const earnings=salaryItems(),monthKey=salaryMonthKey(new Date()),currentEarnings=earnings.filter(item=>salaryMonthKey(item.date)===monthKey).reduce((sum,item)=>sum+item.amount,0);
    const monthCount=earnings.filter(item=>salaryMonthKey(item.date)===monthKey).length;
    const entryCount=monthCount+' '+({one:'начисление',few:'начисления'}[new Intl.PluralRules('ru').select(monthCount)]||'начислений');
    const salaryCard=`<article class="worker-earnings-card"><span>${icon('wallet',16)}Доход за месяц</span><strong>${payrollUI.summary()?rubles(currentEarnings):'Загрузка…'}</strong><small>${monthCount?entryCount:'Начислений пока нет'} · <button data-worker-page="salary">Подробнее →</button></small></article>`;
    return `<div class="tech-heading"><div><span class="tech-eyebrow">МОЙ РАБОЧИЙ КАБИНЕТ</span><h1>Привет, ${safe(employee.name.split(' ')[0])}!</h1><p>Ваши задания и текущие этапы производства.</p></div><span class="tech-demo-note">Личный кабинет</span></div><div class="worker-stats"><article><span>${icon('orders',16)}В работе</span><strong>${working.length}</strong><small>Нужно выполнить</small></article><article><span>${icon('clock',16)}На проверке</span><strong>${checking.length}</strong><small>У врача или главного техника</small></article><article><span>${icon('check',16)}Готово</span><strong>${done.length}</strong><small>Передал дальше</small></article>${salaryCard}</div><section class="tech-panel"><div class="tech-panel-heading"><div><h2>Мои текущие заказы</h2><p>Откройте работу, чтобы посмотреть детали и сменить этап</p></div><button class="tech-link" data-worker-page="orders">Все мои заказы →</button></div>${orderList(list.filter(order=>!['Работа сдана','Передал дальше'].includes(isCadOperator()?workerStageLabel(order):technicianStatus(order))))}</section>`;
  }
  function salaryPage(){return payrollUI.markup()}
  let taskSource=0;
  const esc=safe;
  const paths={orders:'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H13',next:'M9 5 16 12 9 19',plus:'M4 12H20M12 4V20',date:'M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7',close:'M5 5 19 19M5 19 19 5',backlog:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12Z',progress:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM12 3V21A9 9 0 0 0 12 3Z',review:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',done:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM8 12 11 15 16 9'}
  const ic=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
  const states=taskStatuses.map(s=>s.label),levels=taskPriorities.map(p=>p.label);
  function day(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
  function date(x,full=false){return !x?'Без срока':!full&&x===day()?'Сегодня':!full&&x===day(1)?'Завтра':new Date(x+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:full?'long':'short',...(full||x.slice(0,4)!==day().slice(0,4)?{year:'numeric'}:{})}).replace(/\sг\.$/,'').replace(/\.$/,'')}

  function priority(p){let bars='';for(let i=0;i<3;i++)bars+='<rect x="'+(2+i*5)+'" width="3" rx=".8" y="'+(10-i*4)+'" height="'+(4+i*4)+'" fill="currentColor" opacity="'+(i<=p?1:.22)+'"/>'
  return '<span class="priority p'+p+'"><svg viewBox="0 0 16 16" aria-hidden="true">'+(p===3?'<path d="M8 2V9M8 13V14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>':bars)+'</svg>'+levels[p]+'</span>'}
  let taskPortraits=new Map(),portraitToken='',portraitRequest=null;
  function refreshTaskPortraits(){
    const token=portalToken();
    if(token!==portraitToken){taskPortraits.clear();portraitToken=token;portraitRequest=null}
    if(portraitRequest||!tasks().some(t=>!t.personalRole))return;
    portraitRequest=fetch('/api/portal/task-avatars',{headers:{'X-Portal-Token':token},cache:'no-store'})
      .then(response=>response.ok?response.json():null).then(data=>{
        if(!data||token!==portalToken()||!isActive())return;
        taskPortraits=new Map(data.authors.map(([id,author])=>[id,data.avatars[author]]));
        root().querySelectorAll('[data-task-portrait]').forEach(node=>{
          const id=node.dataset.taskPortrait;
          node.outerHTML=face(false,id);
        });
      }).catch(()=>{}).finally(()=>{if(token===portraitToken)portraitRequest=null});
  }
  function face(mine,id){
    if(!mine){
      const photo=taskPortraits.get(id);
      return `<span class="face chief-face" data-task-portrait="${safe(id)}"><svg aria-hidden="true" viewBox="640 195 805 805"><image href="/assets/landing-poses.webp" width="3600" height="3600" transform="translate(1930 0) scale(-1 1)"/></svg>${photo?`<img alt="" src="${safe(photo)}">`:''}</span>`;
    }
    const avatar=workerProfile().avatar;
    return `<span class="face me">${safe(initials(current().name))}${avatar?`<img src="${safe(avatar)}" alt="">`:''}</span>`;
  }
  root().addEventListener('error',event=>{
    if(event.target.matches?.('.wt .face img'))event.target.remove();
  },true);
  const who=(m,id)=>face(m,id)+(m?'Я':'Главный техник')
  const late=x=>x.d&&x.s!==3&&x.d<day()
  function card(x){return `<button class="task-card card" draggable="true" data-worker-drag="${safe(x.id)}" aria-haspopup="dialog"><span class="meta">${priority(x.p)}<span class="date ${late(x)?'late':''}">${ic('date')}${date(x.d)}</span></span><strong>${esc(x.t)}</strong>${x.order?'<span class="small">'+ic('orders')+esc(x.order)+'</span>':''}<span class="who">${who(x.m,x.id)}${taskFileCount(x.task)}${ic('next')}</span></button>`}
  const matches=(x,i)=>i===0||x.m===(i===2)

  function taskInfo(task){
   const {id,title,description:rawDescription,createdAt,orderId,priority,status,dueDate}=task;
   const description=rawDescription||'';
   const body=description.split('\n')[0].trim()===title?description.slice(description.indexOf(title)+title.length).trim():description;
   return {task,id,t:title,body:task.personalRole?description:body,order:orderId,m:task.personalRole==='worker',d:dueDate,p:taskPriorities.findIndex(p=>p.key===priority),s:taskStatuses.findIndex(s=>s.key===status),created:createdAt?.slice(0,10)};
  }
  function tasksPage(){
   refreshTaskPortraits();
   const data=tasks().filter(t=>t.assigneeId===current()?.id).map(taskInfo);
   const visible=data.filter(x=>matches(x,taskSource));
   const {items,pager}=pagedList(visible,'tasks');
   const tabs=['Все','От команды','Личные'].map((t,i)=>`<button data-task-source="${i}" aria-pressed="${taskSource===i}">${t}<em>${data.filter(x=>matches(x,i)).length}</em></button>`).join('');
   const lanes=states.map((name,i)=>{const tasks=items.filter(x=>x.s===i),count=visible.filter(x=>x.s===i).length;return `<section class="lane" data-task-column="${taskStatuses[i].key}"><header><span class="user">${ic(['backlog','progress','review','done'][i])}${name}</span><b>${count}</b></header>${tasks.map(card).join('')||(count?'':'<div class="empty">Нет задач</div>')}${i===0&&taskSource!==1?'<button class="add" data-self-create>'+ic('plus')+'Добавить себе</button>':''}</section>`}).join('');
   return `<section class="wt"><div class="row heading"><h1>Мои задачи</h1><button class="primary" data-self-create>${ic('plus')}Задача для себя</button></div>
   <div class="row toolbar"><div class="switch">${tabs}</div><span class="muted">Перетащите карточку, чтобы сменить статус</span></div>
   <div class="worker-task-board board">${lanes}</div></section>${pager}`;
  }
  const fact=(name,value)=>'<div class="fact"><span>'+name+'</span><b>'+value+'</b></div>';
  function openTask(x,edit=!x){
   const modal=document.createElement('dialog'),form=document.createElement('form');
   modal.className=edit?'wt wt-editor':'wt';
   modal.setAttribute('aria-labelledby','modalHeading');
   modal.append(form);
   root().append(modal);
   modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
   modal.onclose=()=>modal.remove();
  const info=x||{t:'',body:'',d:'',p:1,m:true}
  form.innerHTML=`<div class="row"><span id="modalHeading">${edit?(x?'Изменить личную задачу':'Задача для себя'):'Задача'}</span>${edit?`<span class="who">${face(true)}<span>${safe(current().name)}</span></span>`:''}${x?.m&&!edit?'<button type="button" class="edit" title="Изменить задачу" aria-label="Изменить задачу"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l4 4M3 21l5-1L21 7a2.83 2.83 0 0 0-4-4L4 16z"/></svg></button><button type="button" class="wt-remove" title="Удалить задачу" aria-label="Удалить задачу"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7"/></svg></button>':''}<button type="button" class="close" aria-label="Закрыть">${ic('close')}</button></div>`+
  (edit?`<div class="wt-tools">
    <input type="hidden" name="priority" value="${info.p}"><button type="button" id="priority" aria-label="Приоритет" aria-haspopup="dialog" aria-expanded="false" data-task-picker="level">${priority(info.p)}${ic('next')}</button>
    <input type="hidden" name="deadline" value="${esc(info.d)}"><button type="button" id="deadline" aria-label="Срок задачи" data-task-picker="date">${ic('date')}<span>${taskDateLabel(info.d)}</span></button>
  </div><div class="wt-layout"><div class="wt-copy">
    <input id="title" aria-label="Заголовок" name="title" required maxlength="200" placeholder="Что нужно сделать?" value="${esc(info.t)}">
    <textarea id="body" aria-label="Текст задачи" name="body" maxlength="4000" placeholder="Добавьте детали, если нужно">${esc(info.body)}</textarea>
    <div class="task-files"></div>
  </div><div class="wt-month" role="group"></div></div>`:
  `<h2>${esc(x.t)}</h2>${x.body?'<p>'+esc(x.body)+'</p>':''}`+fact('От кого','<span class="who">'+face(x.m,x.id)+(x.m?safe(current().name):safe(x.task.createdBy||'Главный техник'))+'</span>')+fact('Исполнитель','<span class="who">'+face(true)+safe(current().name)+'</span>')+fact('Приоритет',priority(x.p))+fact('Дедлайн','<span class="'+(late(x)?'late':'')+'">'+date(x.d,true)+(late(x)?' · просрочено':'')+'</span>')+(x.order?fact('Заказ',esc(x.order)):'')+fact('Создана',x.created?date(x.created,true):'—'))+
  (edit?'':'<div class="task-files"></div>')+
  `<div role="alert"></div><div class="act"><button type="button" class="quiet">Отмена</button><button type="submit" class="primary">${x?(edit?'Сохранить':'Готово'):'Создать задачу'}</button></div>`
  mountTaskFiles(form,x?.task,portalToken);
  if(edit)openTaskPicker(form.querySelector('#deadline'),form.querySelector('.wt-month'));
  form.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.taskPicker==='level')return openTaskPicker(b,null,priority);
  if(b.matches('.close,.quiet')){if(edit&&x&&b.matches('.quiet')){modal.close();openTask(x,false)}else modal.close()}
  if(b.matches('.edit')){modal.close();openTask(x,true)}
  if(b.matches('.wt-remove')&&x?.m&&!savingTask){
    const confirm=document.createElement('dialog');
    confirm.className='wt wt-confirm';
    confirm.setAttribute('aria-label','Удалить задачу');
    confirm.innerHTML='<div><h2>Удалить задачу?</h2><p></p><div class="act"><button type="button" class="quiet" autofocus>Отмена</button><button type="button" class="primary">Удалить</button></div></div>';
    confirm.querySelector('p').textContent='«'+x.t+'» исчезнет с доски. Отменить удаление нельзя.';
    modal.append(confirm);
    confirm.onclose=()=>confirm.remove();
    confirm.onclick=event=>{
      event.stopPropagation();
      if(event.target===confirm||event.target.closest('.quiet'))confirm.close();
      else if(event.target.closest('.primary')){
        confirm.close();
        void persistWorkerTask({id:x.id,_revision:x.task._revision,_delete:true},modal);
      }
    };
    confirm.showModal();
  }

  }
  form.onsubmit=e=>{e.preventDefault()
  const pending=form.pendingTaskFiles();
  if(pending.some(id=>!id))return;
  if(!pending.length&&!edit){modal.close();return}

   const task={...(x?.task||{id:'self-'+crypto.randomUUID(),assigneeId:current().id,personalRole:'worker'}),status:x?x.task.status:'backlog'};
   if(edit){
     const fields=new FormData(form);
     if(!fields.get('title').trim()){form.elements.namedItem('title').value='';form.reportValidity();return}
     Object.assign(task,{title:fields.get('title').trim(),description:fields.get('body').trim(),priority:taskPriorities[Number(fields.get('priority'))].key,dueDate:fields.get('deadline')});
   }
   if(pending.length)task.pendingFiles=pending;
   if(x&&JSON.stringify(x.task)===JSON.stringify(task)){modal.close();return}
   void persistWorkerTask(task,modal,!x);
   };
   modal.showModal();
   if(edit)form.elements.namedItem('title').focus();
  }
  function ordersPage(){const all=myOrders(),list=filteredWorkerOrders(all),statusLabels=workerOrderStatusLabels();return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОИЗВОДСТВО</span><h1>Мои заказы</h1><p>Работы, назначенные вам главным техником.</p></div></div><section class="tech-panel"><div class="tech-order-tools worker-order-tools">${mobileUI.controlsMarkup()}<clinic-order-tabs class="tech-segment">${statusLabels.map(key=>`<button data-worker-order-filter="${safe(key)}" class="${state.orderStatusFilter===key?'active':''}" aria-pressed="${state.orderStatusFilter===key}"> ${safe(key===returnedForRework?'На доработке':key==='Согласование с врачом'?'Согласование CAD':key)}</button>`).join('')}
    <button type="button" popovertarget="worker-more-statuses" hidden><span>Ещё</span>${icon('chevron-down',14)}</button>
    <div id="worker-more-statuses" popover="auto"></div>
    </clinic-order-tabs><div class="tech-order-searchbar">${workerOrderFilterPanel(all)}<label class="worker-mobile-search">${icon('search',20)}<input id="tech-search" type="search" aria-label="Поиск заказов" placeholder="Поиск заказов" value="${safe(state.orderSearch)}"></label></div></div><div data-worker-results>${orderList(list)}</div></section>`}
  function workerOrderUploadDialog(){
    const dialog=state.orderUpload;
    if(!dialog||dialog.hidden||findMyOrder(state.orderId)?.id!==dialog.orderId||!Array.isArray(dialog.files))return '';
    const cadMode=dialog.mode==='cad';
    const rows=dialog.files.map((item,index)=>`<article class="upload-progress-file ${safe(item.status||'waiting')}" data-worker-upload-row="${index}"><div><strong>${safe(item.file?.name||'Файл')}</strong><small data-worker-upload-label>${item.status==='success'?uploadedFileLabel(item):item.status==='error'?safe(item.error||'Не удалось загрузить'):item.status==='uploading'?(item.progress>=99?'Сохраняем на Яндекс Диске…':item.progress?`Загрузка · ${item.progress}%`:'Подготавливаем загрузку…'):'Ожидает загрузки'}</small></div>${!dialog.uploading&&item.status!=='success'?`<button type="button" class="upload-queue-remove" data-worker-action="remove-upload" data-index="${index}" aria-label="Убрать файл ${safe(item.file.name)}">${icon('x',16)}</button>`:''}<div class="upload-progress-track"><i data-worker-upload-bar style="width:${item.progress||0}%"></i></div></article>`).join('');
    const total=dialog.files.length?Math.floor(dialog.files.reduce((sum,item)=>sum+(item.progress||0),0)/dialog.files.length):0;
    const finished=dialog.files.length&&dialog.files.every(item=>['success','error'].includes(item.status));
    return `<div class="tech-dialog-backdrop worker-order-upload-backdrop" data-worker-modal="order-upload"><section class="tech-dialog order-upload-dialog" role="dialog" aria-modal="true" aria-labelledby="worker-order-upload-title"><button class="tech-dialog-close" data-worker-action="close-upload" aria-label="Закрыть">×</button><span class="upload-dialog-eyebrow">ЯНДЕКС ДИСК</span><h2 id="worker-order-upload-title">${cadMode?'Отправка CAD на проверку':'Загрузка файлов заказа'}</h2><p>${cadMode?'Выберите HTML-файл до 200 МБ. После загрузки подтвердите отправку на ОТК.':'Перетащите файлы сюда или выберите их. Загрузка начнётся сразу.'}</p><label class="upload-dialog-picker ${cadMode&&dialog.files.length?'disabled':''}">${icon('upload',22)}<span>${cadMode?'Выбрать HTML-файл':dialog.files.length?'Добавить другие файлы':'Выбрать файлы'}</span><input type="file" id="worker-order-upload-dialog-input" accept="${cadMode?'.html,text/html':'.dcm,.dicom,.obj,.jpg,.jpeg,.png,.webp,.pdf,.stl,.dentalCAD,.3fr,.arq,.arw,.bay,.bmq,.cap,.cr2,.cr3,.crw,.cs1,.dc2,.dcr,.dcs,.dng,.drf,.dsc,.dxo,.eip,.erf,.fff,.gpr,.hdr,.ia,.iiq,.k25,.kc2,.kdc,.lfp,.lfr,.mdc,.mef,.mfw,.mos,.mrw,.nef,.nrw,.orf,.ori,.pef,.ptx,.pxn,.qtk,.raf,.raw,.rdc,.rw2,.rwl,.rwz,.sr2,.srf,.srw,.sti,.tif,.tiff,.x3f,.cip,.crn,.ply,.constructionInfo,.zip,.rar,.7z,.doc,.docx,.xls,.xlsx,.txt,.rtf,.html'}" ${cadMode?'':'multiple'} hidden ${cadMode&&dialog.files.length?'disabled':''}></label>${dialog.message&&!dialog.uploading?`<p class="order-upload-result" role="status">${safe(dialog.message)}</p>`:''}${!dialog.uploading&&dialog.files.some(item=>item.status==='error')?`<button type="button" class="btn outline" data-worker-action="start-upload">Повторить файлы с ошибкой</button>`:''}${cadMode&&dialog.files[0]?.uploaded&&!dialog.sent?`<button type="button" class="btn primary" data-worker-action="send-uploaded-cad" ${dialog.sending?'disabled':''}>${dialog.sending?'Отправляем…':'Отправить на ОТК'}</button>`:''}${dialog.files.length?`<div class="upload-overall"><span>Общий прогресс</span><strong data-worker-upload-total>${total}%</strong><div class="upload-progress-track"><i data-worker-upload-total-bar style="width:${total}%"></i></div></div><div class="upload-progress-list">${rows}</div>`:''}${finished&&!dialog.uploading?'<button type="button" class="btn outline upload-dialog-done" data-worker-action="close-upload">Готово</button>':''}</section></div>`;
  }
  function syncWorkerOrderUploadProgress(index){
    const dialog=state.orderUpload,row=root().querySelector(`[data-worker-upload-row="${index}"]`);
    if(!dialog||!row)return;
    const item=dialog.files[index],label=row.querySelector('[data-worker-upload-label]'),bar=row.querySelector('[data-worker-upload-bar]');
    row.className=`upload-progress-file ${safe(item.status||'waiting')}`;
    if(label)label.textContent=item.status==='success'?uploadedFileLabel(item):item.status==='error'?(item.error||'Не удалось загрузить'):item.status==='uploading'?(item.progress>=99?'Сохраняем на Яндекс Диске…':item.progress?`Загрузка · ${item.progress}%`:'Подготавливаем загрузку…'):'Ожидает загрузки';
    if(bar)bar.style.width=`${item.progress||0}%`;
    const total=Math.floor(dialog.files.reduce((sum,file)=>sum+(file.progress||0),0)/dialog.files.length),totalLabel=root().querySelector('[data-worker-upload-total]'),totalBar=root().querySelector('[data-worker-upload-total-bar]');
    if(totalLabel)totalLabel.textContent=`${total}%`;
    if(totalBar)totalBar.style.width=`${total}%`;
  }
  function queueWorkerOrderUpload(selected){
    const dialog=state.orderUpload;if(!dialog)return;
    if(appendUploadQueue(dialog,selected))toast(dialog.mode==='cad'?'Выберите один HTML-файл до 200 МБ':'Проверьте формат файлов. Пустые файлы загрузить нельзя.');
    render();
    return startWorkerOrderUpload(false);
  }
  async function startWorkerOrderUpload(retry=true){
    const dialog=state.orderUpload;if(!dialog)return;
    const order=findMyOrder(dialog.orderId);if(!order)return;
    const row=index=>{if(state.orderUpload===dialog)syncWorkerOrderUploadProgress(index)};
    const processed=await drainOrderUploads(dialog,{retry,render,row,
      transfer:(item,index)=>uploadOrderFile(order.id,item.file,{purpose:/\.html$/i.test(item.file.name)?'cad-review':'order-file',onProgress:progress=>{item.progress=progress;row(index)}}),
      refresh:async()=>{
        const result=await loadOrderFiles(order.id).catch(()=>null);
        if(result&&findMyOrder(state.orderId)?.id===order.id){state.filesFor='';state.orderFiles=result.files||[];state.orderFolderUrl=result.folderUrl||''}
      }
    });
    if(!processed)return;
    dialog.message=uploadSummary(dialog.files);
    if(dialog.mode==='cad'&&dialog.files[0]?.status==='success')dialog.message='CAD загружен. Можно отправить его главному технику на ОТК.';
    toast(dialog.message);
  }
  async function sendUploadedCad(){
    const dialog=state.orderUpload,item=dialog?.files[0];
    if(dialog?.mode!=='cad'||!item?.uploaded||dialog.sending||dialog.sent)return;
    dialog.sending=true;render();
    try{
      const result=await submitCadReview(dialog.orderId,item.uploaded.id);
      if(result.orderOverride){
        const overrides=readOrders();overrides[dialog.orderId]=result.orderOverride;
        localStorage.setItem('create-dental-tech-orders',JSON.stringify(overrides));
      }
      dialog.sent=true;dialog.message='CAD отправлен главному технику на ОТК.';
    }catch(error){dialog.message=error.message||'Не удалось отправить CAD на ОТК.'}
    finally{dialog.sending=false;toast(dialog.message)}
  }
  function orderServiceCards(order){
    const serviceOrders=isCadOperator()&&Array.isArray(order.cadGroupOrders)&&order.cadGroupOrders.length?order.cadGroupOrders:[order];
    const rawVariants=order.orderServiceVariants?.length?order.orderServiceVariants:serviceOrders.flatMap(item=>Array.isArray(item.variants)&&item.variants.length?item.variants:[{toothMode:item.toothMode||'Одиночка',bridgeRanges:item.bridgeRanges||[],selectedTeeth:item.teeth||item.selectedTeeth||[],work:item.work,workOption:item.material}]);
    const assignedIds=new Set(serviceOrders.map(item=>item.id));
    const variants=rawVariants.map(variant=>({...variant,selectedTeeth:Array.isArray(variant.selectedTeeth)?variant.selectedTeeth:Array.isArray(variant.teeth)?variant.teeth:[],bridgeRanges:Array.isArray(variant.bridgeRanges)?variant.bridgeRanges:Array.isArray(variant.bridgeRangesTooth)?variant.bridgeRangesTooth:[]}));
    return `<section class="tech-order-services tech-panel"><div class="tech-panel-heading"><div><h2>Услуги заказа</h2><p><span>${variants.length}</span><span class="worker-service-caption"> ${variants.length===1?'услуга':'услуги'} в одном заказе</span></p></div></div><div class="tech-order-service-list">${variants.map((variant,index)=>{const teeth=Array.isArray(variant.selectedTeeth)?variant.selectedTeeth:[],ranges=Array.isArray(variant.bridgeRanges)?variant.bridgeRanges:[],units=priceUnitsForSelection(variant.work,teeth,variant.units);return `<article class="tech-order-service"><header><span>Услуга ${index+1}${variant.labWorkId&&assignedIds.has(variant.labWorkId)?' · Назначена вам':''}</span><strong>${safe(variant.work||'Работа')}</strong></header><div class="tech-order-service-body"><div class="tech-order-service-chart">${toothChart(false,teeth,ranges)}</div><dl><div><dt>Зубы</dt><dd>${safe(teeth.join(', ')||'Не указаны')}</dd></div><div><dt>Режим</dt><dd>${safe(variant.toothMode||'Одиночка')}</dd></div>${ranges.length?`<div><dt>Мосты</dt><dd>${safe(ranges.map(range=>`${range[0]}–${range.at(-1)}`).join(', '))}</dd></div>`:''}${variant.workOption?`<div><dt>Исполнение</dt><dd>${safe(variant.workOption)}</dd></div>`:''}${variant.implantSystem?`<div><dt>Система</dt><dd>${safe(variant.implantSystem)}</dd></div>`:''}${restorationMaterialLabel(variant)?`<div><dt>Материал</dt><dd>${safe(restorationMaterialLabel(variant))}</dd></div>`:''}<div><dt>Количество</dt><dd>${units}</dd></div></dl></div></article>`}).join('')}</div></section>`;
  }
  function millingMailDialog(){
    const dialog=state.millingMail;
    if(!dialog||state.page!=='detail'||!orderMatches({id:dialog.orderId},state.orderId))return '';
    const order=findMyOrder(dialog.orderId),receipt=order?.sharedMilling||order?.milling||{};
    const blocked=!order||!camCanSendMilling(order)||['sending','uncertain'].includes(receipt.status);
    return `<div class="tech-dialog-backdrop"><section class="tech-dialog worker-milling-mail" role="dialog" aria-modal="true" aria-labelledby="milling-mail-title" aria-describedby="milling-mail-help"><h2 id="milling-mail-title">${dialog.resend?'Повторная отправка на фрезеровку':'Письмо на фрезеровку'}</h2><p id="milling-mail-help">Проверьте тему письма. Количество указано по номерам зубов; тему можно изменить перед отправкой.</p>${dialog.loading?'<p role="status">Формируем тему…</p>':`<form id="worker-milling-mail-form" class="tech-client-form"><label>Тема письма<textarea id="worker-milling-subject" name="subject" rows="3" maxlength="500" required aria-describedby="milling-subject-help" ${dialog.sending?'disabled':''}>${safe(dialog.subject)}</textarea><small id="milling-subject-help">Одна строка, до 500 символов. Для воска оттенок не указывается.</small></label><label class="milling-paint-option"><input id="worker-milling-paint" type="checkbox" ${dialog.paintInside?'checked':''} ${dialog.sending||!dialog.canPaint?'disabled':''}><span>Красить внутри</span></label>${dialog.error?`<p class="milling-mail-error" role="alert">${safe(dialog.error)}</p>`:''}<div class="tech-client-form-actions"><button type="button" class="btn outline" data-worker-action="close-milling-mail" ${dialog.sending?'disabled':''}>Отмена</button><button type="submit" class="btn primary" ${dialog.sending||blocked||!dialog.previewToken||!dialog.subject.trim()?'disabled':''}>${dialog.sending?'Отправляем…':dialog.resend?'Отправить повторно':'Отправить письмо'}</button></div>${dialog.error?'<button type="button" class="tech-link" data-worker-action="refresh-milling-mail">Сформировать тему заново</button>':''}</form>`}${dialog.loading?'<div><button class="btn outline" data-worker-action="close-milling-mail">Отмена</button></div>':''}</section></div>`;
  }
  async function openMillingMail(order,resend=false){
    const token=portalToken(),receipt=order.sharedMilling||order.milling||{};
    const dialog={orderId:order.id,resend,previousRequestId:receipt.requestId||receipt.lastSentAt||receipt.sentAt||'',subject:'',defaultSubject:'',paintSubject:'',canPaint:false,paintInside:false,previewToken:'',loading:true,sending:false,error:''};
    state.millingMail=dialog;render();
    root().querySelector('[data-worker-action="close-milling-mail"]')?.focus();
    try{
      const preview=await previewOrderMilling(order.id);
      if(!isActive()||token!==portalToken()||state.millingMail!==dialog)return;
      dialog.subject=preview.subject;dialog.defaultSubject=preview.subject;dialog.paintSubject=preview.paintSubject;dialog.canPaint=preview.canPaint;dialog.previewToken=preview.previewToken;
    }catch(error){if(state.millingMail===dialog)dialog.error=error.message||'Не удалось сформировать тему письма'}
    finally{if(isActive()&&token===portalToken()&&state.millingMail===dialog){dialog.loading=false;render();root().querySelector('#worker-milling-subject')?.focus()}}
  }
  async function sendMillingMail(){
    const dialog=state.millingMail,token=portalToken();
    if(!dialog||dialog.loading||dialog.sending||state.millingAction)return;
    if(!dialog.subject.trim()||dialog.subject.length>500||/[\x00-\x1f\x7f]/.test(dialog.subject)){dialog.error='Укажите тему одной строкой, до 500 символов';render();root().querySelector('#worker-milling-subject')?.focus();return}
    dialog.sending=true;dialog.error='';state.millingAction='send';render();
    try{
      await sendOrderToMilling(dialog.orderId,{resend:dialog.resend,previousRequestId:dialog.previousRequestId,subject:dialog.subject,previewToken:dialog.previewToken});
      if(token!==portalToken()||!isActive())return;
      const fresh=await loadPortal('compact');if(token!==portalToken()||!isActive())return;
      orders.splice(0,orders.length,...(fresh.orders||[]));localStorage.setItem('create-dental-tech-orders',JSON.stringify(fresh.orderOverrides||{}));
      if(state.millingMail===dialog)state.millingMail=null;
      toast('Файлы заказа отправлены на фрезеровку.');
    }catch(error){
      if(token!==portalToken()||!isActive())return;
      try{const fresh=await loadPortal('compact');if(token!==portalToken()||!isActive())return;orders.splice(0,orders.length,...(fresh.orders||[]));localStorage.setItem('create-dental-tech-orders',JSON.stringify(fresh.orderOverrides||{}))}catch{}
      if(state.millingMail===dialog)dialog.error=error.message||'Не удалось отправить письмо. Повторите попытку.';
    }finally{if(token===portalToken()&&isActive()){dialog.sending=false;state.millingAction='';render();if(state.millingMail===dialog)root().querySelector('#worker-milling-subject')?.focus()}}
  }
  function detailPage(){
    const order=findMyOrder(state.orderId);
    if(!order)return ordersPage();
    if(state.filesFor!==order.id){state.filesFor=order.id;state.loadingOrderFiles=true;state.orderFiles=[];state.orderFolderUrl='';loadOrderFiles(order.id).then(result=>{if(state.filesFor===order.id&&findMyOrder(state.orderId)?.id===order.id&&isActive()){state.loadingOrderFiles=false;state.orderFiles=result.files||[];state.orderFolderUrl=result.folderUrl||'';render()}}).catch(()=>{if(state.filesFor===order.id){state.loadingOrderFiles=false;render()}})}
    // Keep the detail timeline compact and role-specific. The previous legacy
    // list exposed every internal hand-off, making the card show duplicate
    // stages that are not actionable for the current employee.
    const {stages:roleSteps,index,progress,status}=workerTimelineState(order);
    const stepRows=roleSteps.map((step,position)=>{
      const state=progress===100||position<index?'done':position===index?'current':'upcoming';
      const label=state==='current'&&status==='Возвращено на доработку'?status:step.label;
      return timelineStageMarkup(label,state);
    }).join('');
    const events=orderHistory().filter(isVisibleOrderHistoryEvent).filter(event=>event.orderId===order.id).slice().reverse();
    const employee=current(),cadWorker=isCadOperator(),preprodWorker=!cadWorker&&isPreprod(),frameWorker=!cadWorker&&!preprodWorker&&isFrameEmployee(employee),painterWorker=!cadWorker&&!preprodWorker&&isPainterEmployee(employee),category1Worker=isCategory1Employee(employee),techStatus=technicianStatus(order),handedOff=(cadWorker?workerStageLabel(order):techStatus)==='Передал дальше'||techStatus==='Работа сдана';
    const nextByStage=cadWorker?{'Ожидает распределения':'Подготовка','Подготовка':'Моделирование'}:preprodWorker?{'Подготовка':'Препрод'}:{};
    // После передачи на ОТК CAD-оператор больше не может менять этап: решение принимает главный техник.
    const previousByStage=cadWorker?{'Моделирование':'Подготовка'}:preprodWorker?{'Препрод':'Подготовка'}:{};
    const next=nextByStage[order.stage]||'',canAdvance=Boolean(next)&&!(cadWorker&&order.stage==='Подготовка'),canRollback=Boolean(previousByStage[order.stage]);
    const preprodActionAllowed=preprodWorker&&order.stage==='Препрод';
    const productionActionAllowed=category1Worker?order.stage==='Техник первой категории':!cadWorker&&!preprodWorker&&order.stage==='Изготовление'&&((frameWorker&&order.manufacturingStatus===manufacturingStatuses[0])||(painterWorker&&order.manufacturingStatus===manufacturingStatuses[1]));
    const canAccept=productionAssignmentVisible(order,employee)&&techStatus==='Ожидает принятия'&&(!frameWorker||camCanAccept(order))&&(cadWorker?order.stage==='Подготовка'&&productionAssignmentAllowed(order,'cad'):preprodWorker?order.stage==='Подготовка'||order.stage==='На доработке':productionActionAllowed||order.stage==='На доработке');
    const millingBusy=Boolean(state.millingAction);
    const millingReceipt=order.sharedMilling||order.milling||{};
    const millingActions=frameWorker&&productionActionAllowed&&!canAccept&&camCanSendMilling(order)
      ?`<div class="worker-milling-actions"><p>${['sending','uncertain'].includes(millingReceipt.status)?'Результат общей отправки проверяется. Повторная отправка временно недоступна.':millingReceipt.sentAt?'Файлы отправлены на фрезеровку. После завершения работа будет передана главному технику на ОТК.':'Отправьте производственные файлы на фрезеровку. Отправка общая для всех подзаказов.'}</p>${!millingReceipt.sentAt&&!['sending','uncertain'].includes(millingReceipt.status)?`<button type="button" class="btn primary" data-worker-action="send-milling" data-order-id="${safe(order.id)}" ${millingBusy?'disabled aria-busy="true"':''}>${state.millingAction==='send'?'Отправляем…':'Отправить на фрезеровку'}</button>`:''}${camCanCompleteMilling(order)?`<button type="button" class="btn primary" data-worker-action="complete-milling" data-order-id="${safe(order.id)}" ${millingBusy?'disabled aria-busy="true"':''}>${state.millingAction==='complete'?'Передаём на ОТК…':'Фрезеровка завершена — на ОТК'}</button><button type="button" class="btn outline" data-worker-action="resend-milling" data-order-id="${safe(order.id)}" ${millingBusy?'disabled':''}>Отправить файлы повторно</button>`:''}</div>`:'';
    const technicianActions=canAccept
      ?`<button class="btn primary" data-worker-action="accept" data-order-id="${safe(order.id)}">Принять в работу</button>`
      :preprodActionAllowed
      ?`<button class="btn primary" data-worker-action="advance" data-order-id="${safe(order.id)}">Передать в ОТК</button>`
      :productionActionAllowed&&(!frameWorker||camCanSubmitQuality(order))&&(!category1Worker||techStatus==='В работе')
      ?`<button class="btn primary" data-worker-action="advance" data-order-id="${safe(order.id)}">Отправить на ОТК</button>`
      :'';
    const cad=order.cadReview||{},cadReturned=cad.status==='returned',cadReturnFromChief=workerCadReturnIsChief(order);
    const reviewAttachments=(cadReturnFromChief?order.qualityDecision?.photos||[]:cad.attachments||[]).map(file=>`<button type="button" class="tech-review-attachment" ${isPreviewImage(file)?photoAttributes('order',file):`data-worker-file="${safe(file.id)}"`}><span>📎</span><strong>${safe(file.name)}</strong><small>${safe(file.type||'Файл')}</small></button>`).join('');
    const hasSavedModel=state.orderFiles.some(file=>file.purpose==='cad-review'&&/\.html$/i.test(file.name));
    const cadUpload=cadWorker&&!state.loadingOrderFiles&&order.stage==='Моделирование'&&!hasSavedModel?`<section class="tech-panel cad-worker-panel ${cadReturned?'returned':''}"><h3>${cadReturned?(cadReturnFromChief?'Главный техник вернул CAD':'Врач вернул CAD'):order.doctorCadApproval===false?'Проверка CAD в лаборатории':'Согласование CAD с врачом'}</h3>${cadReturned?`<p><strong>${cadReturnFromChief?'Комментарий главного техника:':'Комментарий врача:'}</strong> ${safe(cad.comment||'Нужно внести изменения')}</p>${reviewAttachments?`<div class="tech-review-attachments"><span>Прикреплённые файлы</span>${reviewAttachments}</div>`:''}`:order.doctorCadApproval===false?'<p>Загрузите HTML-файл для ОТК главного техника.</p>':'<p>Загрузите готовый HTML-файл. Сначала его проверит главный техник, затем файл уйдёт врачу.</p>'}<button type="button" class="btn primary" data-worker-action="upload-cad">${cadReturned?'Загрузить исправленный CAD':'Загрузить HTML и отправить на ОТК'}</button></section>`:'';
    const orderUploadMessage=state.orderUpload?.orderId===order.id&&state.orderUpload.message?`<small class="tech-order-upload-status ${safe(state.orderUpload.status)}">${safe(state.orderUpload.message)}</small>`:'';
    const orderFolderMarkup=`<div class="tech-order-files"><h3>Файлы заказа</h3><div class="order-folder-link"><div><strong>Папка заказа на Яндекс Диске</strong><small>Все файлы заказа собраны в одном месте</small></div><div class="order-folder-actions">${state.orderFolderUrl?`<a class="btn outline" href="${safe(state.orderFolderUrl)}" target="_blank" rel="noopener noreferrer">Открыть папку</a>`:'<span class="tech-empty">Папка создаётся…</span>'}<button type="button" class="btn outline" data-worker-action="upload-files">Загрузить файлы</button></div></div>${orderUploadMessage}</div>`;
    const cadFiles=workerCadModelFiles(order,state.orderFiles,cadWorker);
    const cadModelMarkup=cadFiles.length?`<section class="tech-panel tech-cad-model"><div class="tech-panel-heading"><div><h3>CAD-модель</h3>${cadWorker?'<p>Загруженный HTML-файл для повторного просмотра.</p>':''}</div><span class="tech-stage ${order.cadReview?.status==='approved'?'ready':order.cadReview?.status==='returned'?'review':'work'}">${order.cadReview?.status==='approved'?'Подтверждено':order.cadReview?.status==='returned'?'Возвращено на доработку':order.stage==='Контроль качества'?'На проверке главного техника':order.stage==='Согласование CAD'?'CAD на согласовании у врача':'Загружено'}</span></div>${cadFiles.map(file=>`<div class="tech-cad-file"><strong>${safe(file.name)}</strong><small>${file.uploadedAt?new Date(file.uploadedAt).toLocaleString('ru-RU'):'CAD-файл'}</small><div class="order-folder-actions"><button class="btn outline" data-worker-action="open-cad" data-order-id="${safe(order.id)}" data-file-id="${safe(file.id)}">Открыть CAD</button>${cadWorker&&order.stage==='Моделирование'&&file.submitOrderId&&!(order.cadReview?.status==='returned'&&order.cadReview.fileId===file.id)?`<button type="button" class="btn primary" data-worker-action="submit-saved-cad" data-order-id="${safe(file.submitOrderId)}" data-file-id="${safe(file.id)}">Отправить на ОТК</button>`:''}${cadWorker&&file.canDeleteCad?`<button type="button" class="btn outline" data-worker-action="remove-cad" data-order-id="${safe(order.id)}" data-file-id="${safe(file.id)}" ${state.cadRemoving?'disabled':''}>Удалить HTML</button>`:''}</div></div>`).join('')}${cadWorker&&order.stage==='Моделирование'&&order.cadReview?.status==='returned'?`<p>${safe(order.cadReview.comment||'Требуется исправленная версия CAD.')}</p><button class="btn outline" data-worker-action="upload-cad">Загрузить исправленный CAD</button>`:''}</section>`:'';
    const cadPreview=state.cadPreview&&orderMatches({id:state.cadPreview.orderId},order.id)?`<div class="cad-preview-backdrop" data-worker-modal="cad-preview"><section class="cad-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="worker-cad-preview-title"><header><div><h2 id="worker-cad-preview-title">${safe(state.cadPreview.name||'CAD')}</h2><p>Интерактивный предпросмотр из HTML-файла</p></div><button data-worker-action="close-cad" aria-label="Закрыть">×</button></header>${cadStageMarkup}</section></div>`:'';
    const removingFile=state.orderFiles.find(file=>file.id===state.cadRemovalConfirm?.fileId);
    const cadRemovalDialog=removingFile&&state.cadRemovalConfirm.orderId===order.id?`<div class="tech-dialog-backdrop" data-worker-modal="cad-remove"><section class="tech-dialog" role="dialog" aria-modal="true" aria-labelledby="worker-remove-cad-title" ${state.cadRemoving?'aria-busy="true"':''}><h2 id="worker-remove-cad-title">Удалить HTML-файл?</h2><p><strong>${safe(removingFile.name)}</strong></p><p>Проверка этого CAD будет отменена во всём заказе. После удаления можно загрузить правильный файл.</p><div class="order-folder-actions"><button type="button" class="btn outline" data-worker-action="cancel-remove-cad" ${state.cadRemoving?'disabled':''}>Отмена</button><button type="button" class="btn primary" data-worker-action="confirm-remove-cad" ${state.cadRemoving?'disabled':''}>${state.cadRemoving?'Удаляем…':'Удалить HTML'}</button></div></section></div>`:'';

    return `<div class="tech-heading worker-order-heading">
      <button type="button" class="worker-order-back" data-worker-page="orders" title="Мои заказы" aria-label="Мои заказы"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6"/></svg></button>
      <div><span class="tech-eyebrow">${safe(order.clinic)} · срок ${safe(order.date)}</span><h1>Заказ ${safe(workerListOrderId(order))}</h1><p>${safe(workerOrderWorkLabel(order))} · ${safe(order.patient)}</p></div><span class="tech-stage ${tone(order.stage)}">${safe(workerOrderStatus(order))}</span>
      <button type="button" class="worker-order-chat" data-worker-contact-chief="${safe(order.id)}">${icon('message',16)} Чат по заказу</button>
    </div><div class="tech-detail-grid worker-detail-grid"><section class="tech-panel"><h2>Данные заказа</h2><div class="tech-facts"><div><span>Клиника</span><strong>${safe(order.clinic)}</strong></div><div><span>Пациент</span><strong>${safe(order.patient)}</strong></div><div><span>Тип работы</span><strong>${order.productionType==='analog'?'Аналоговый':'Цифровой'}</strong></div><div><span>Конструкция</span><strong>${safe(workerOrderWorkLabel(order))}</strong></div><div><span>Создан</span><strong>${shortDate(order.createdAt)}</strong></div><div><span>Срок сдачи</span><strong>${safe(order.date)}</strong></div><div><span>Цвет / оттенок</span><strong>${safe(order.shade||'Не указан')}</strong></div><div><span>Приоритет</span><strong>${safe(order.priority)}</strong></div><div><span>Номера зубов</span><strong>${safe(orderTeethLabel(order)||'Не указаны')}</strong></div></div>${orderDoctorCommentMarkup(order.doctorOrderComment ?? order.comment)}${orderServiceCards(order)}</section><div class="worker-detail-side">${!cadWorker?cadModelMarkup:''}<section class="tech-panel"><h2>Ход выполнения</h2><div class="tech-stage-progress" role="progressbar" aria-label="Прогресс этапа" aria-valuenow="${progress}"><div class="tech-progress-head"><span>Прогресс этапа</span><b>${progress}%</b></div><div class="tech-progress-track"><i style="width:${progress}%"></i></div></div><ol class="tech-timeline production-timeline" aria-label="Ход выполнения">${stepRows}</ol><div class="tech-detail-actions">${canRollback?`<button class="btn outline" data-worker-action="rollback" data-order-id="${safe(order.id)}">Вернуть на предыдущий статус</button>`:''}${technicianActions}${millingActions}${order.stage==='На доработке'?`<p>${safe(order.reworkReason||'Клиника запросила доработку')}</p>${qualityPhotosMarkup(order.qualityDecision?.at===order.reworkAt?order.qualityDecision?.photos:[])}<button class="btn primary" data-worker-action="resume-rework" data-order-id="${safe(order.id)}">Принять в работу</button>`:order.stage==='Согласование CAD'?'<p>CAD отправлен врачу. Дождитесь подтверждения или комментария.</p>':canAccept?'':canAdvance?`<button class="btn primary" data-worker-action="advance" data-order-id="${safe(order.id)}">${next==='Контроль качества'?'Передать на проверку':'Перейти к этапу «'+next+'»'}</button>`:order.stage==='Моделирование'?'<p>Загрузите HTML-файл и отправьте его главному технику на ОТК. После одобрения CAD уйдёт врачу.</p>':order.stage==='Контроль качества'?'<p>Работа передана главному технику на проверку.</p>':['Работа принята','Готово к выдаче'].includes(order.stage)?'<p>Работа принята главным техником.</p>':order.stage==='В доставке'?'<p>Заказ в доставке.</p>':order.stage==='Принято доктором'?'<p class="tech-status-note">Работа принята доктором.</p>':cadWorker&&order.stage==='Подготовка'&&!productionAssignmentAllowed(order,'cad')?'<p>Дождитесь завершения препрода и его ОТК главным техником.</p>':millingActions?'':order.handoffStatus==='Архив'?'<p>Заказ принят врачом.</p>':handedOff?'<p>Работа передана дальше.</p>':'<p>Дождитесь назначения работы.</p>'}</div></section>${order.stage!=='На доработке'&&!(order.stage==='Моделирование'&&cadReturned&&cadReturnFromChief)&&order.qualityDecision?.photos?.length?`<section class="tech-panel"><h3>Комментарий ОТК</h3><p>${safe(order.qualityDecision.reason)}</p>${qualityPhotosMarkup(order.qualityDecision.photos)}</section>`:''}${orderFolderMarkup}${cadUpload}${cadWorker?cadModelMarkup:''}</div></div>${cadPreview}${cadRemovalDialog}${workerOrderUploadDialog()}${millingMailDialog()}`;
  }
  function profile(){
    const profile=workerProfile();
    const field=(label,name,value='',type='text',required=false,placeholder='',locked=false)=>`<label>${label}<input name="${name}" type="${type}" value="${safe(value)}" ${placeholder?`placeholder="${safe(placeholder)}"`:''} ${required?'required':''} ${locked?'disabled aria-disabled="true"':''}></label>`;
    const pairing=state.telegramPairing?`<div class="worker-telegram-pairing"><strong>Код: ${safe(state.telegramPairing.code)}</strong><small>Откройте бота сотрудников и отправьте ему команду <b>${safe(state.telegramPairing.command)}</b>. Код действует 10 минут.</small>${state.telegramPairing.deepLink?`<a class="btn outline" href="${safe(state.telegramPairing.deepLink)}" target="_blank" rel="noopener">Открыть бота</a>`:''}</div>`:'';
    return `<div class="tech-heading"><div><span class="tech-eyebrow">ПРОФИЛЬ</span><h1>Мой профиль</h1></div></div><section class="tech-panel tech-profile-editor"><div class="tech-profile-avatar">${avatarMarkup(profile,'large')}<div class="worker-identity"><strong>${safe(profile.name||profile.displayName)}</strong><small>${safe(workerSpecialtyDisplayLabel(profile))}</small></div><label class="btn outline">Изменить фото<input id="worker-profile-avatar" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>${profile.avatar?'<button class="tech-link" data-worker-avatar="remove">Убрать аватар</button>':''}</div><form id="worker-profile-form" class="tech-client-form"><p class="tech-profile-note">Имя, специализация, телефон и почта изменяются главным техником.</p><div class="worker-rate-note"><div class="worker-rate-copy"><span>Вознаграждение за каждую услугу задаёт главный техник. <button type="button" class="tech-link" data-worker-page="salary">Мои ставки и начисления →</button></span></div><strong>Ранг ${employeeRank(current())} из 5</strong></div>${field('Имя и фамилия','name',profile.name||profile.displayName||'','text',true,'',true)}${field('Специализация','specialty',workerSpecialtyDisplayLabel(profile),'text',false,'',true)}${field('Телефон','phone',profile.phone||'','tel',false,'',true)}${field('Электронная почта','email',profile.email||'','email',true,'',true)}${currentUser()?.chiefVisit?'':'<div class="tech-client-form-actions"><button type="button" class="btn outline" data-password-change>Сменить пароль</button></div>'}</form></section><section class="tech-panel worker-telegram-panel"><div class="tech-panel-heading"><div><h2>Telegram для работы</h2><p>Получайте назначенные заказы и принимайте их в работу прямо в новом боте сотрудников.</p></div>${currentUser()?.chiefVisit?'':'<button class="btn primary" data-worker-telegram="connect">Подключить Telegram</button>'}</div>${pairing}</section>`;
  }
  function portalFooter(){return `<footer class="portal-footer"><span class="portal-footer-copy">© 2019–2026 Create Dental</span><span class="portal-footer-tagline">Для клиник, которым важен результат</span><a class="portal-footer-email" href="mailto:orders@createdental.io">orders@createdental.io</a><nav class="portal-footer-legal" aria-label="Правовые документы"><a href="/assets/legal/privacy.html?v=read-2">Политика конфиденциальности</a><a href="/assets/legal/consent-data.html?v=consent-2">Согласие на обработку персональных данных</a></nav></footer>`}
  function shell(content){
    const employee=current();
    const profile=workerProfile();
    const cabinetLabel=workerCabinetLabel(employee);
    const avatar=profile.avatar?`<span class="avatar"><img src="${safe(profile.avatar)}" alt=""></span>`:`<span class="avatar">${safe(initials(employee?.name||'Техник'))}</span>`;
    const nav=[['overview','Главная','home'],['orders','Мои заказы','orders'],['tasks','Задачи','check',tasks().filter(task=>task.assigneeId===employee.id&&task.status!=='done').length],['salary','Зарплата','wallet'],['staff-messages','Рабочие диалоги','message'],['profile','Мой профиль','user']];
    const mobileItems=nav.slice(0,4),moreActive=!mobileItems.some(([page])=>state.page===page||state.page==='detail'&&page==='orders');
    const mobileNav=`<nav class="mobile-bottom-nav" aria-label="Основная навигация">${mobileItems.map(([page,label,ico,count])=>`<button type="button" class="mobile-bottom-item ${state.page===page||state.page==='detail'&&page==='orders'?'active':''}" data-worker-page="${page}" aria-label="${label}" ${state.page===page||state.page==='detail'&&page==='orders'?'aria-current="page"':''}>${icon(ico,20)}<span>${label==='Мои заказы'?'Заказы':label}</span>${count?`<i class="mobile-nav-count">${count>99?'99+':count}</i>`:''}</button>`).join('')}<button type="button" class="mobile-bottom-item ${moreActive?'active':''}" data-worker-action="menu" aria-label="Ещё разделы" ${moreActive?'aria-current="page"':''}>${icon('more',20)}<span>Ещё</span></button></nav>`;
    const collapsed=sidebarCollapsed();
    root().innerHTML=`<aside class="sidebar ${collapsed?'sidebar-collapsed':''}" id="worker-sidebar"><button class="brand brand-home" data-worker-page="overview" aria-label="На главную"><img class="portal-logo" src="${logo}" alt="Create Dental"></button>${sidebarCollapseMarkup()}<div class="tech-side-label">${cabinetLabel}</div><nav class="sidebar-nav">${nav.map(([page,label,ico])=>`<button class="nav-link ${state.page===page||state.page==='detail'&&page==='orders'?'active':''}" data-worker-page="${page}" data-sidebar-label="${label}" title="${label}">${icon(ico,20)}<span>${label}</span>${page==='staff-messages'?staffChat.badge():''}</button>`).join('')}</nav>${clinicHelpArtem()}<button type="button" class="worker-chief" data-worker-chief><span><strong>Главный техник</strong><small>Написать в чат</small></span><i class="help-arrow" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15 15 5M5 5h10v10"/></svg></i></button><button type="button" class="mobile-sidebar-logout" data-auth-logout>↪ <span>Выйти из кабинета</span></button></aside><button type="button" class="mobile-drawer-backdrop" data-worker-action="menu-close" aria-label="Закрыть меню"></button><div class="shell tech-shell ${collapsed?'sidebar-shell-collapsed':''}"><header class="topbar"><button type="button" class="wp-logo" data-worker-page="overview" aria-label="Главная"><img src="${logo}" alt="Create Dental"></button><button class="mobile-menu" data-worker-action="menu" aria-label="Открыть меню">☰</button><div class="topbar-spacer"></div>${languageSwitcherMarkup()}${notificationCenterMarkup({staff:true})}<button class="role-toggle" data-auth-logout>Выйти</button><button class="profile" data-worker-page="profile">${avatar}<span><strong>${safe(employee?.name||profile.displayName||'Техник')}</strong><small>${safe(workerSpecialtyLabel(employee))}</small></span>${icon('chevron',13)}</button></header><main class="content tech-content ${state.page==='staff-messages'?'staff-chat-content':''}">${chiefVisitBar()}${content}</main>${portalFooter()}</div>${mobileNav}<div class="toast ${state.toast?'visible':''}">${safe(state.toast)}</div>`;
  }
  function arrangeWorkerHistory(){
    if(state.page!=='detail')return;
    const order=findMyOrder(state.orderId);
    if(!order)return;
    const grid=root().querySelector('.tech-detail-grid');
    if(!grid)return;
    const dataPanel=Array.from(grid.children).find(node=>node.matches('section.tech-panel'));
    const side=Array.from(grid.children).find(node=>node.classList.contains('worker-detail-side'));
    if(!dataPanel||!side)return;
    const main=document.createElement('div');main.className='tech-order-main';dataPanel.replaceWith(main);main.append(dataPanel);
    const events=orderHistory().filter(isVisibleOrderHistoryEvent).filter(event=>event.orderId===order.id||orderMatches({id:event.orderId},order.id)).slice().reverse();
    const history=document.createElement('section');history.className='tech-panel worker-order-history';history.innerHTML=`<h2>История заказа</h2><ol class="order-history">${events.map(event=>`<li><time>${new Date(event.at).toLocaleString('ru-RU')}</time><strong>${safe(displayActor(event))}</strong><span>${event.action==='stage_changed'?`${safe(event.from)} → ${safe(event.to)}`:event.action==='rework_requested'?`Доработка: ${safe(event.reason)}`:safe(orderEventSummary(order,event)||event.action)}</span>${qualityPhotosMarkup(event.photos)}</li>`).join('')||'<li>Действий пока нет</li>'}</ol>`;main.append(history);
  }
  const desktop=matchMedia('(min-width:901px)');
  function arrangeWorkerPanels(){
    const profile=root().querySelector('.worker-mobile-profile .tech-profile-editor');
    const rate=root().querySelector('.worker-mobile-profile .worker-rate-note');
    if(profile&&rate){
      if(desktop.matches)profile.after(rate);
      else profile.querySelector('.tech-profile-note').after(rate);
    }
    const grid=root().querySelector('.worker-detail-grid');
    const main=grid?.querySelector('.tech-order-main');
    const services=main?.querySelector('.tech-order-services');
    if(services){
      const data=main.firstElementChild;
      if(desktop.matches)data.after(services);
      else data.append(services);
    }
  }
  desktop.addEventListener('change',()=>{if(isActive())arrangeWorkerPanels()});
  function arrangeWorkerSpecialtyUi(){
    const label=root().querySelector('.tech-side-label');
    if(label)label.textContent=workerCabinetLabel(current()).replace('КАБИНЕТ','Кабинет');
    const specialty=root().querySelector('.topbar .profile small');
    if(specialty)specialty.textContent=workerSpecialtyDisplayLabel(current());
  }
  function arrangeProductionTimeline(){
    if(state.page!=='detail')return;
    const order=findMyOrder(state.orderId);
    if(!order)return;
    if(!isCadOperator())root().querySelector('.cad-worker-panel')?.remove();
    const badge=root().querySelector('.tech-heading .tech-stage');
    if(badge)badge.textContent=workerDisplayStage(workerOrderStatus(order));
    const note=root().querySelector('.tech-detail-actions p');
    if(note&&isCategory1Employee(current())&&category1WorkerStatus(order)==='В работе')note.remove();
    if(note&&order.stage==='Моделирование')note.textContent='Моделирование работы выполняется.';
    if(note&&isCadOperator()&&order.stage==='Изготовление')note.textContent='CAD одобрен врачом и передан зубному технику.';
  }
  function render(){
    const route=routeFromPath(location.pathname);
    if(route.role==='worker'){state.page=route.page;if(route.orderId)state.orderId=route.orderId}
    const employee=current();
    if(!employee){shell(`<div class="tech-heading"><div><span class="tech-eyebrow">КАБИНЕТ ТЕХНИКА</span><h1>Доступ недоступен</h1><p>Выбранный сотрудник отключён, уволен или отсутствует.</p></div></div>`);return}
    shell(({overview,orders:ordersPage,tasks:tasksPage,detail:detailPage,'staff-messages':()=>staffChat.page(),salary:salaryPage,profile}[state.page]||overview)());
    if(state.page==='staff-messages')queueMicrotask(()=>staffChat.mount());
    if(['overview','salary'].includes(state.page))queueMicrotask(()=>payrollUI.load());
    showCadFrame(root().querySelector('.cad-preview-dialog .cad-stage'),state.cadPreview?.url,'worker-cad-preview-frame','allow-scripts allow-downloads');
    arrangeWorkerSpecialtyUi();
    arrangeWorkerHistory();
    arrangeProductionTimeline();
    mobileUI.enhance(state.page);
    arrangeWorkerPanels();
  }
  // The select closes on document pointerdown, before the outside click reaches the panel.
  let dismissSelectOnly=false;
  window.addEventListener('pointerdown',event=>{
    dismissSelectOnly=Boolean(isActive()&&state.orderFilterOpen&&
      root().querySelector('.tech-order-filter-panel .down-select-menu')&&
      !event.target.closest('.tech-order-filter-panel'));
  },true);
  window.addEventListener('click',event=>{
    if(!dismissSelectOnly)return;
    dismissSelectOnly=false;
    if(event.detail&&isActive()&&state.orderFilterOpen){
      event.preventDefault();
      event.stopPropagation();
    }
  },true);
  let dragged=null,savingTask=false;
  async function moveWorkerTask(id,status){
    const task=tasks().find(item=>item.id===id),employee=current();
    if(!employee||!task||task.assigneeId!==employee.id||task.status===status||savingTask||!taskStatuses.some(s=>s.key===status))return;

    await persistWorkerTask({...task,status});
  }
  async function persistWorkerTask(task,modal,creating=false){
    if(savingTask)return;
    savingTask=true;
    const token=portalToken(),submit=modal?.querySelector('[type=submit]');
    if(submit)submit.disabled=true;
    try{
      const {saved}=await savePortal('tasks',[task]);
      if(token!==portalToken())return;
      tasks().splice(0,tasks().length,...saved);
      if(creating){listPages.tasks=1;if(taskSource===1)taskSource=2}
      modal?.close();
      if(isActive())toast(task._delete?'Задача удалена':creating?'Личная задача создана':'Задача обновлена');
    }catch(error){
      if(!isActive()||token!==portalToken())return;
      if(modal?.open)modal.querySelector('[role=alert]').textContent=error.message;
      else toast('Не удалось сохранить задачу: '+error.message);
    }finally{savingTask=false;if(submit)submit.disabled=false}
  }
  function clearWorkerDrag(){
    dragged?.classList.remove('is-dragging');dragged=null;
    root().querySelectorAll('.worker-task-board .is-drag-over').forEach(el=>el.classList.remove('is-drag-over'));
  }
  document.addEventListener('dragstart',event=>{
    if(!isActive()||state.page!=='tasks'||savingTask)return;
    const card=event.target.closest('[data-worker-drag]');
    if(!card)return;
    dragged=card;card.classList.add('is-dragging');
    event.dataTransfer.setData('text/plain',card.dataset.workerDrag);
    event.dataTransfer.effectAllowed='move';
  });
  document.addEventListener('dragover',event=>{
    if(!dragged)return;
    const column=event.target.closest('.worker-task-board [data-task-column]');
    root().querySelectorAll('.worker-task-board [data-task-column]').forEach(el=>el.classList.toggle('is-drag-over',el===column));
    if(column){event.preventDefault();event.dataTransfer.dropEffect='move'}
  });
  document.addEventListener('drop',event=>{
    if(!dragged)return;
    const column=event.target.closest('.worker-task-board [data-task-column]'),id=dragged.dataset.workerDrag;
    clearWorkerDrag();
    if(column&&isActive()){event.preventDefault();void moveWorkerTask(id,column.dataset.taskColumn)}
  });
  document.addEventListener('dragend',()=>{if(dragged)clearWorkerDrag()});
  document.addEventListener('keydown',event=>{
    if(isActive()&&event.key==='Escape'&&state.orderFilterOpen&&!event.defaultPrevented&&!root().querySelector('.down-select-menu')){
      state.orderFilterOpen=false;render();root().querySelector('[data-worker-filter-panel]')?.focus();
    }
  });
  bindOrderFileDrop('.worker-order-upload-backdrop .order-upload-dialog',queueWorkerOrderUpload,toast);
  document.addEventListener('click',async event=>{
    if(!isActive())return;
    if(root().querySelector('.notification-panel')&&!event.target.closest('.notification-center')){closeNotificationCenter();root().querySelector('.notification-panel')?.remove()}
    if(state.page==='tasks'){
      const source=event.target.closest('[data-task-source]'),card=event.target.closest('[data-worker-drag]');
      if(source){taskSource=Number(source.dataset.taskSource);listPages.tasks=1;render();return}
      if(event.target.closest('[data-self-create]'))return openTask();
      if(card&&!dragged){
        const task=tasks().find(t=>t.id===card.dataset.workerDrag&&t.assigneeId===current()?.id);
        if(task)openTask(taskInfo(task));
        return;
      }
    }
    const pageButton=event.target.closest('.worker-pager [data-list-page]');
    if(pageButton&&Object.hasOwn(listPages,state.page)){
      if(pageButton.disabled||pageButton.hasAttribute('aria-current'))return;
      listPages[state.page]=Number(pageButton.dataset.listPage);
      render();
      const results=root().querySelector('[data-worker-results],.worker-task-board,.worker-orders-wrap');
      if(results){
        results.tabIndex=-1;
        results.focus({preventScroll:true});
        results.scrollIntoView({block:'start'});
      }
      return;
    }
    const staffOrder=event.target.closest('[data-worker-contact-chief]');if(staffOrder){const order=findMyOrder(staffOrder.dataset.workerContactChief);if(order)void staffChat.openOrder(order);return}
    const historyButton=event.target.closest('.notice-toggle');
    if(historyButton){toggleNoticeHistory(historyButton);return}
    if(event.target.closest('[data-notification-toggle]')){await toggleNotificationCenter();render();return}
    if(event.target.closest('[data-notification-close]')){closeNotificationCenter();render();return}
    const notification=event.target.closest('[data-notification-id]');
    if(notification){
      closeNotificationCenter();
      if(notification.dataset.notificationTask)return openTaskNotice(notification.dataset.notificationTask,{tasks,isActive,toast,setPage(page){
        taskSource=0;
        listPages.tasks=1+Math.floor(Math.max(0,tasks().findIndex(t=>t.id===notification.dataset.notificationTask))/20);
        setPage(page);
      }});
      const orderId=notification.dataset.notificationOrder,order=findMyOrder(orderId);
      if(notification.dataset.notificationTarget==='staff-messages'&&notification.dataset.notificationPeer){staffChat.openPeer(notification.dataset.notificationPeer);return}if(order){state.orderId=order.id;setPage('detail')}else setPage('overview');return}
    if(state.orderFilterOpen&&!event.composedPath().some(el=>el.classList?.contains('down-select-menu'))&&!event.target.closest('.tech-order-filter-panel')&&!event.target.closest('[data-worker-filter-panel]')){state.orderFilterOpen=false;render();return}
    if(event.target.closest('[data-worker-chief]')){staffChat.openPeer('@chief');return}
    if(event.target.closest('[data-worker-clear]')){
      state.orderSearch=state.orderClinicFilter=state.orderMonthFilter=state.orderWorkFilter='';
      state.orderStatusFilter='Все';render();return;
    }
    const filterAction=event.target.closest('[data-worker-filter-panel]');
    if(filterAction){const action=filterAction.dataset.workerFilterPanel;if(action==='toggle')state.orderFilterOpen=!state.orderFilterOpen;else if(action==='reset'){state.orderStatusFilter='Все';state.orderClinicFilter='';state.orderMonthFilter='';state.orderWorkFilter='';state.orderFilterOpen=false}else if(action==='close')state.orderFilterOpen=false;render();return}
    const modal=event.target.closest('[data-worker-modal]');
    if(modal&&event.target===modal){if(modal.dataset.workerModal==='cad-preview'){cadPreviewRequest++;if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null}else if(modal.dataset.workerModal==='cad-remove'&&!state.cadRemoving){state.cadRemovalConfirm=null}else if(modal.dataset.workerModal==='order-upload'&&state.orderUpload){state.orderUpload.hidden=true}render();return}
    const cadAction=event.target.closest('[data-worker-action]');
    if(cadAction?.dataset.workerAction==='open-cad'){
      const orderId=cadAction.dataset.orderId,fileId=cadAction.dataset.fileId,order=findMyOrder(orderId);
      if(!orderId||!fileId||!order)return;
      const requestId=++cadPreviewRequest;state.cadPreview={orderId,fileId,name:'Загрузка CAD…',url:''};render();
      try{const url=await workerCadPreviewSource(orderId,fileId);if(requestId!==cadPreviewRequest||!state.cadPreview||state.cadPreview.fileId!==fileId)return;state.cadPreview={orderId,fileId,name:state.orderFiles.find(file=>file.id===fileId)?.name||'CAD',url};render()}catch(error){if(requestId!==cadPreviewRequest)return;state.cadPreview=null;toast(error.message||'Не удалось открыть CAD');render()}
      return;
    }
    if(cadAction?.dataset.workerAction==='remove-cad'){
      if(state.cadRemoving)return;
      const file=state.orderFiles.find(item=>item.id===cadAction.dataset.fileId),order=findMyOrder(cadAction.dataset.orderId);
      if(!order||!file?.canDeleteCad||!isCadOperator())return;
      state.cadRemovalConfirm={orderId:order.id,fileId:file.id};render();
      queueMicrotask(()=>root().querySelector('[data-worker-action="cancel-remove-cad"]')?.focus());return;
    }
    if(cadAction?.dataset.workerAction==='cancel-remove-cad'){
      if(!state.cadRemoving){state.cadRemovalConfirm=null;render();}return;
    }
    if(cadAction?.dataset.workerAction==='confirm-remove-cad'){
      if(state.cadRemoving)return;
      const file=state.orderFiles.find(item=>item.id===state.cadRemovalConfirm?.fileId),order=findMyOrder(state.cadRemovalConfirm?.orderId);
      if(!order||!file?.canDeleteCad||!isCadOperator())return;
      state.cadRemoving=true;cadAction.disabled=true;const token=portalToken();
      try{
        const response=await fetch(`/api/order-files/${encodeURIComponent(file.id)}`,{method:'DELETE',headers:{'X-Portal-Token':token},cache:'no-store'}),data=await response.json();
        if(portalToken()!==token)return;
        if(!response.ok)throw new Error(data.error||'Не удалось удалить HTML');
        if(data.orderOverrides)localStorage.setItem('create-dental-tech-orders',JSON.stringify(data.orderOverrides));
        state.orderFiles=state.orderFiles.filter(item=>item.id!==file.id);state.filesFor='';
        if(state.cadPreview?.fileId===file.id){cadPreviewRequest++;if(state.cadPreview.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null;}
        state.cadRemovalConfirm=null;toast('HTML-файл удалён. Можно загрузить правильный CAD');
      }catch(error){toast(error.message||'Не удалось удалить HTML');}
      finally{state.cadRemoving=false;if(portalToken()===token)render();}
      return;
    }
    if(cadAction?.dataset.workerAction==='close-cad'){cadPreviewRequest++;if(state.cadPreview?.url)URL.revokeObjectURL(state.cadPreview.url);state.cadPreview=null;render();return}
    const orderStatus=event.target.closest('[data-worker-order-filter]');
    if(orderStatus){state.orderStatusFilter=orderStatus.dataset.workerOrderFilter;render();return}
    const reviewFile=event.target.closest('[data-worker-file]');
    if(reviewFile){try{await downloadOrderFile(reviewFile.dataset.workerFile)}catch(error){toast(error.message)}return}
    const sort=event.target.closest('[data-worker-sort]');
    if(sort){const key=sort.dataset.workerSort;state.sortDirection=state.sortKey===key&&state.sortDirection==='asc'?'desc':'asc';state.sortKey=key;listPages.overview=1;render();return}
    const avatar=event.target.closest('[data-worker-avatar]');
    if(avatar?.dataset.workerAvatar==='remove'){saveWorkerProfile({avatar:''},'Аватар удалён').catch(error=>toast(error.message));return}
    const telegram=event.target.closest('[data-worker-telegram]');
    if(telegram?.dataset.workerTelegram==='connect'){telegram.disabled=true;try{const response=await fetch('/api/employee-telegram/pair',{method:'POST',headers:{'X-Portal-Token':portalToken()},cache:'no-store'}),data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось создать код подключения');state.telegramPairing=data.pairing;render()}catch(error){toast(error.message)}finally{if(telegram.isConnected)telegram.disabled=false}return}
    const action=event.target.closest('[data-worker-action]');
    if(action){
      if(action.dataset.workerAction==='menu'){root().querySelector('#worker-sidebar')?.classList.toggle('open');return}
      if(action.dataset.workerAction==='menu-close'){root().querySelector('#worker-sidebar')?.classList.remove('open');return}
      if(action.dataset.workerAction==='sidebar-toggle'){
        try{localStorage.setItem('create-dental-sidebar-collapsed',sidebarCollapsed()?'0':'1')}catch{}
        render();
        return;
      }
      if(['upload-files','upload-cad'].includes(action.dataset.workerAction)){
        const mode=action.dataset.workerAction==='upload-cad'?'cad':'files';
        const previous=state.orderUpload;
        if(previous?.orderId===findMyOrder(state.orderId)?.id&&previous.mode===mode&&!previous.hiddenSaved&&(previous.uploading||(mode==='cad'&&!previous.sent)))previous.hidden=false;
        else state.orderUpload={orderId:findMyOrder(state.orderId)?.id||state.orderId,mode,files:[]};
        render();
        return;
      }
      if(action.dataset.workerAction==='submit-saved-cad'){
        if(state.orderUpload?.sending)return;
        const file=state.orderFiles.find(item=>item.id===action.dataset.fileId&&item.submitOrderId===action.dataset.orderId);
        if(!file)return;
        state.orderUpload={mode:'cad',orderId:file.submitOrderId,hidden:true,hiddenSaved:true,files:[{uploaded:file,status:'success',progress:100}]};
        await sendUploadedCad();return;
      }
      if(action.dataset.workerAction==='send-uploaded-cad'){sendUploadedCad();return}
      if(action.dataset.workerAction==='start-upload'){startWorkerOrderUpload();return}
      if(action.dataset.workerAction==='remove-upload'){removeUploadQueueItem(state.orderUpload,Number(action.dataset.index));render();return}
      if(action.dataset.workerAction==='close-upload'){
        if(state.orderUpload)state.orderUpload.hidden=true;render();
        return;
      }
      if(action.dataset.workerAction==='close-milling-mail'){
        if(!state.millingMail?.sending){state.millingMail=null;render();root().querySelector('[data-worker-action="send-milling"],[data-worker-action="resend-milling"]')?.focus()}
        return;
      }
      if(action.dataset.workerAction==='refresh-milling-mail'){
        const dialog=state.millingMail,order=dialog&&findMyOrder(dialog.orderId);
        if(order&&!dialog.sending)openMillingMail(order,dialog.resend);
        return;
      }
      if(['send-milling','resend-milling','complete-milling'].includes(action.dataset.workerAction)){
        if(state.millingAction||savingWorkerTransition)return;
        const order=findMyOrder(action.dataset.orderId),employee=current(),token=portalToken();
        if(!order||!isFrameEmployee(employee))return;
        const complete=action.dataset.workerAction==='complete-milling',resend=action.dataset.workerAction==='resend-milling';
        if(complete?!camCanCompleteMilling(order):!camCanSendMilling(order))return;
        if(!complete){openMillingMail(order,resend);return}
        state.millingAction='complete';render();
        try{
          await completeOrderMilling(order.id);
          if(token!==portalToken())return;const fresh=await loadPortal('compact');if(token!==portalToken())return;orders.splice(0,orders.length,...(fresh.orders||[]));localStorage.setItem('create-dental-tech-orders',JSON.stringify(fresh.orderOverrides||{}));
          toast(complete?'Фрезеровка завершена. Работа передана главному технику на ОТК.':'Файлы заказа отправлены на фрезеровку.');
        }catch(error){
          try{if(token!==portalToken())return;const fresh=await loadPortal('compact');if(token!==portalToken())return;orders.splice(0,orders.length,...(fresh.orders||[]));localStorage.setItem('create-dental-tech-orders',JSON.stringify(fresh.orderOverrides||{}));}catch{}
          toast(error.message||'Не удалось обновить фрезеровку');
        }finally{state.millingAction='';render();}
        return;
      }
      if(['accept','advance','rollback','resume-rework','start-work'].includes(action.dataset.workerAction)){
        const employee=current();
        const order=findMyOrder(action.dataset.orderId);
        const index=order&&stages.indexOf(order.stage);
        if(!employee||!order||order.handoffStatus)return;
        if(action.dataset.workerAction!=='rollback'&&!productionAssignmentVisible(order,employee))return;
        const cadWorker=isCadOperator(),preprodWorker=!cadWorker&&isPreprod(employee),frameWorker=!cadWorker&&!preprodWorker&&isFrameEmployee(employee),painterWorker=!cadWorker&&!preprodWorker&&isPainterEmployee(employee),category1Worker=isCategory1Employee(employee),statusField=cadWorker?'cadOperatorStatus':preprodWorker?'preprodTechnicianStatus':frameWorker?'frameTechnicianStatus':'painterStatus';
        const preprodActionAllowed=preprodWorker&&order.stage==='Препрод';
        if(category1Worker){
          const change=category1WorkerChange(order,employee,action.dataset.workerAction,new Date().toISOString());
          if(change)await persistWorkerOrderChange(order,change);
          return;
        }
        const productionActionAllowed=category1Worker?order.stage==='Техник первой категории':!cadWorker&&!preprodWorker&&order.stage==='Изготовление'&&((frameWorker&&order.manufacturingStatus===manufacturingStatuses[0])||(painterWorker&&order.manufacturingStatus===manufacturingStatuses[1]));
        if(action.dataset.workerAction==='accept'){
          const waiting=technicianStatus(order)==='Ожидает принятия';
          const allowed=waiting&&(!frameWorker||camCanAccept(order))&&(cadWorker?order.stage==='Подготовка'&&productionAssignmentAllowed(order,'cad'):preprodWorker?order.stage==='Подготовка'||order.stage==='На доработке':productionActionAllowed||order.stage==='На доработке');
          if(!allowed)return;
          const rework=order.stage==='На доработке',stage=cadWorker?'Моделирование':preprodWorker?'Препрод':'Изготовление';
          const change={stage,[statusField]:'В работе',technicianStatus:'В работе',workerAcceptances:{...(order.workerAcceptances||{}),[employee.id]:{at:new Date().toISOString(),name:employee.name,role:cadWorker?'cad':preprodWorker?'preprod':painterWorker?'painter':'frame'}}};
          if(cadWorker)change.cadOperatorStatus='В работе';
          if(preprodWorker)change.preprodTechnicianStatus='В работе';
          if(painterWorker){change.painterStatus='В работе';change.ceramicistStatus='В работе'}
          if(!cadWorker&&!preprodWorker&&!rework)change.manufacturingStatus=order.manufacturingStatus||manufacturingStatuses[0];
          if(rework)change.manufacturingStatus=order.reworkKind==='esthetic'?manufacturingStatuses[1]:order.reworkKind==='preprod'?'':manufacturingStatuses[0];
          persistWorkerOrderChange(order,change);
          render();
          return;
        }
        if(action.dataset.workerAction==='start-work'){
          if(!(preprodActionAllowed||productionActionAllowed)||technicianStatus(order)!=='Принял работу')return;
          persistWorkerOrderChange(order,{[statusField]:'В работе',technicianStatus:'В работе'});
          render();
          return;
        }
        if(action.dataset.workerAction==='advance'&&preprodActionAllowed){
          const qualityRequest={kind:'preprod',employeeId:employee.id,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:new Date().toISOString(),next:'Моделирование (CAD)'};
          const change={stage:'Контроль качества',preprodTechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest};
          persistWorkerOrderChange(order,change);
          render();
          return;
        }
        if(action.dataset.workerAction==='advance'&&productionActionAllowed&&(!frameWorker||camCanSubmitQuality(order))){
          const qualityRequest={kind:frameWorker?'cam':'esthetic',employeeId:employee.id,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:new Date().toISOString(),next:frameWorker?'Передача Эстетисту':'Финальная приёмка'};
          const change=frameWorker?{stage:'Контроль качества',frameTechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest}:{stage:'Контроль качества',painterStatus:'ОТК',ceramicistStatus:'ОТК',technicianStatus:'ОТК',qualityRequest};
          persistWorkerOrderChange(order,change);
          render();
          return;
        }
        const nextByStage=cadWorker?{'Ожидает распределения':'Подготовка','Подготовка':'Моделирование'}:preprodWorker?{'Подготовка':'Препрод'}:{};
        // Контроль качества закрыт для ручного отката сотрудником — только главный техник
        // может одобрить работу или вернуть её на доработку.
        const previousByStage=cadWorker?{'Моделирование':'Подготовка'}:preprodWorker?{'Препрод':'Подготовка'}:{};
        if(action.dataset.workerAction==='advance'&&!nextByStage[order.stage])return;
        if(action.dataset.workerAction==='rollback'&&!previousByStage[order.stage])return;
        if(action.dataset.workerAction==='resume-rework'&&order.stage!=='На доработке')return;
        const stage=action.dataset.workerAction==='resume-rework'?(order.reworkKind==='preprod'?'Препрод':'Изготовление'):action.dataset.workerAction==='advance'?nextByStage[order.stage]:previousByStage[order.stage];
        const change={stage};
        if(cadWorker&&stage==='Подготовка'){
          change.cadOperatorStatus='';
          change.technicianStatus='';
        }
        if(cadWorker&&stage==='Моделирование'){
          change.cadOperatorStatus='В работе';
          change.technicianStatus='В работе';
          change.workerAcceptances={[employee.id]:{at:new Date().toISOString(),name:employee.name,role:'cad'}};
        }
        if(!cadWorker&&stage==='Контроль качества'){change[statusField]='ОТК';change.technicianStatus='ОТК'}
        if(preprodWorker&&action.dataset.workerAction==='resume-rework'){change.preprodTechnicianStatus='В работе';change.technicianStatus='В работе'}
        if(!cadWorker&&action.dataset.workerAction==='resume-rework'){change[statusField]='В работе';change.technicianStatus='В работе';if(order.reworkKind!=='preprod')change.manufacturingStatus=order.reworkKind==='esthetic'?manufacturingStatuses[1]:manufacturingStatuses[0]}
        persistWorkerOrderChange(order,change);
        render();
      }
      return;
    }
    const page=event.target.closest('[data-worker-page]');
    if(page){root().querySelector('#worker-sidebar')?.classList.remove('open');if(page.dataset.workerPage==='staff-messages')staffChat.openInbox();else setPage(page.dataset.workerPage);return}
    const order=event.target.closest('[data-worker-order]');
    if(order){
      if(order.tagName==='A'&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)event.preventDefault();
      state.orderId=order.dataset.workerOrder;
      setPage('detail');
    }
  });
  document.addEventListener('input',event=>{
    if(!isActive())return;
    if(event.target.id==='worker-milling-subject'&&state.millingMail){state.millingMail.subject=event.target.value;const submit=root().querySelector('#worker-milling-mail-form button[type="submit"]');if(submit&&!state.millingMail.sending){const order=findMyOrder(state.millingMail.orderId),receipt=order?.sharedMilling||order?.milling||{};submit.disabled=!event.target.value.trim()||!state.millingMail.previewToken||!order||!camCanSendMilling(order)||['sending','uncertain'].includes(receipt.status)};return}
    if(event.target.id!=='tech-search'||state.page!=='orders')return;
    state.orderSearch=event.target.value;
    const results=root().querySelector('[data-worker-results]');
    const list=filteredWorkerOrders();
    if(results)results.innerHTML=orderList(list);
    const counter=root().querySelector('.clinic-mobile-status-trigger b');
    if(counter)counter.textContent=list.length;
  });
  document.addEventListener('change',event=>{
    if(!isActive())return;
    if(event.target.id==='worker-milling-paint'){
      const dialog=state.millingMail;
      if(!dialog||dialog.loading||dialog.sending||!dialog.canPaint)return;
      dialog.paintInside=event.target.checked;dialog.subject=dialog.paintInside?dialog.paintSubject:dialog.defaultSubject;dialog.error='';render();root().querySelector('#worker-milling-paint')?.focus();return;
    }
    if(event.target.matches('[data-worker-task-status]')){
      void moveWorkerTask(event.target.dataset.workerTaskStatus,event.target.value);
      return;
    }
    if(event.target.matches('[data-worker-order-work-filter]')){state.orderWorkFilter=event.target.value;render();return}
    if(event.target.matches('[data-worker-order-status-filter]')){state.orderStatusFilter=event.target.value||'Все';render();return}
    if(event.target.matches('[data-worker-order-clinic-filter]')){state.orderClinicFilter=event.target.value;state.orderFilterOpen=true;render();return}
    if(event.target.matches('[data-worker-order-month-filter]')){state.orderMonthFilter=event.target.value;state.orderFilterOpen=true;render();return}
    if(event.target.id==='worker-order-upload-dialog-input'){
      const selected=Array.from(event.target.files||[]);
      event.target.value='';
      queueWorkerOrderUpload(selected);
      return;
    }
    if(event.target.id==='worker-profile-avatar'){
      const file=event.target.files?.[0];
      if(!file)return;
      avatarFromFile(file).then(avatar=>saveWorkerProfile({avatar},'Аватар сохранён')).catch(error=>toast(error.message));
    }
  });
  document.addEventListener('submit',async event=>{
    if(!isActive())return;
    if(event.target.id==='worker-milling-mail-form'){event.preventDefault();await sendMillingMail();return}
    if(event.target.id==='worker-profile-form')event.preventDefault();
  });
  document.addEventListener('keydown',event=>{
    if(!isActive())return;
    if(state.millingMail){
      if(event.key==='Escape'&&!state.millingMail.sending){event.preventDefault();root().querySelector('[data-worker-action="close-milling-mail"]')?.click();return}
      if(event.key==='Tab'){const controls=[...root().querySelectorAll('.worker-milling-mail button:not([disabled]),.worker-milling-mail textarea:not([disabled]),.worker-milling-mail input:not([disabled])')];const first=controls[0],last=controls.at(-1);if(event.shiftKey&&event.target===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&event.target===last){event.preventDefault();first?.focus()}}
    }
    if((event.key==='Enter'||event.key===' ')&&event.target.matches('.worker-mobile-order-card,tr[data-worker-order]')){event.preventDefault();event.target.click()}
  });
  return {render};
}
