import {card,bold,muted,textParts,messageContent,monthLabel,payrollCard,payrollHelp,profileCard,acceptanceTestCard,workCard,acceptanceSample,acceptanceSampleCard,acceptanceSampleMarkup} from './employee-telegram-presentation.js';
import {employeeTelegramChanges} from './employee-telegram-updates.js';
import {requiresDoctorCadApproval,productionAssignmentAllowed} from './production-routes.js';
import {camWorkflowStages,camWorkflowStatus,camWorkflowProgress,camCanAccept,camCanSubmitQuality,camWorkflowStagesForOrder} from './cam-workflow.js';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {portalSnapshot,portalEmployee,replacePortalCollection,recordPortalEvent} from './portal-data.js';
import {orderWorkLabel,orderConstructionLabel} from './order-list-utils.js';
import {camMethodForOrder} from './work-catalog.js';
import {employeePayrollProfile,employeePayrollText,employeePayrollEntries,employeePayrollGroups} from './payroll-telegram.js';

const clean=value=>String(value??'').replace(/[<>]/g,'').trim().slice(0,500);
const isCad=employee=>/cad\s*\/?\s*cam|cadcam|cad\s*оператор|моделировщик/i.test(String(employee?.specialty||''));
const employeeRoleKey=employee=>{if(isCad(employee))return 'CAD/CAM оператор';const value=String(employee?.specialty||'').trim();if(/техник\s+первой\s+категории/i.test(value))return 'Техник первой категории';if(/гипсов|препрод|pre\s*prod|предпрод/i.test(value))return 'Препрод техник';if(/зубной\s+техник|каркасист|cam\s*оператор/i.test(value)||!value)return 'Каркасист';if(/красильщик|керамист|эстетист/i.test(value))return 'Красильщик';return value};
const employeeRoleLabel=employee=>({'Каркасист':'CAM оператор','Красильщик':'Эстетист','CAD/CAM оператор':'CAD оператор','Препрод техник':'Препрод техник','Техник первой категории':'Техник первой категории'}[employeeRoleKey(employee)]||employeeRoleKey(employee));
const displayEmployeeStatus=status=>status==='Принял работу'?'В работе':status==='Работа сдана'?'Передал дальше':status;
const employeeProgress=status=>({'Ожидает принятия':0,'Принял работу':50,'Принял в работу':50,'В работе':50,'ОТК':75,'Согласование с врачом':90,'Работа сдана':100,'Передал дальше':100}[status]||0);
const isPreprod=employee=>employeeRoleKey(employee)==='Препрод техник';
const isFrame=employee=>employeeRoleKey(employee)==='Каркасист';
const isCategory1=employee=>employeeRoleKey(employee)==='Техник первой категории';
const isPainter=employee=>employeeRoleKey(employee)==='Красильщик';
const now=()=>new Date().toISOString();
const require=createRequire(import.meta.url);
const employeeWelcome='Привет! Меня зовут Феликс, я помощник сотрудников Create Dental.';
const stageLabels={'Ожидает распределения':'Ожидает подтверждения','Ожидает подтверждения':'Ожидает подтверждения','Препрод':'Аналоговая подготовка','Черновик из Telegram':'Ожидает подтверждения','Подготовка':'Приём / Доставка','Моделирование':'Моделирование','Согласование CAD':'CAD на согласовании у врача','На согласовании':'CAD на согласовании у врача','Изготовление':'Изготовление','Техник первой категории':'Техник первой категории','Контроль качества':'Контроль качества','На доработке':'Доработка','В доставке':'Доставка в клинику','Готово к выдаче':'Доставка в клинику','Принято доктором':'Принято врачом','Работа принята':'Принято врачом'};
const specialistStages=['Ожидает принятия','В работе','ОТК','Передал дальше'];
const cadSpecialistStages=['Ожидает принятия','В работе','ОТК','Согласование с врачом','Передал дальше'];
const taskStatusLabel={backlog:'Бэклог',in_progress:'В процессе',review:'На проверке',done:'Сделано'};
const taskPriorityLabel={low:'Низкий',normal:'Обычный',high:'Высокий',urgent:'Срочный'};

export function createEmployeeTelegramBridge({tokenFile=path.join(process.cwd(),'.data','employee-telegram-bot-token'),stateFile=path.join(process.cwd(),'.data','employee-telegram-bot.json'),uploadCadFile=null,notifyCadReview=null,passwordMessage=null,passwordDecision=null}={}){
  let token='',identity={},polling=false,stopped=false,saveQueue=Promise.resolve();
  const orderLocks=new Map();
  async function withOrderLock(orderId,work){const previous=orderLocks.get(orderId)||Promise.resolve();let release;const current=new Promise(resolve=>{release=resolve});orderLocks.set(orderId,current);await previous;try{return await work()}finally{release();if(orderLocks.get(orderId)===current)orderLocks.delete(orderId)}}
  const telegramProxyUrl=String(process.env.TELEGRAM_HTTP_PROXY_URL||'').trim();
  const telegramDispatcher=telegramProxyUrl?new (require('undici').ProxyAgent)(telegramProxyUrl):null;
  let state={offset:0,bindings:{},pairings:{},uploadTargets:{},pendingCad:{}};
  const searches=new Map();
  const health={startedAt:'',lastUpdateAt:'',lastError:'',processedUpdates:0};
  try{const saved=JSON.parse(fs.readFileSync(stateFile,'utf8'));if(saved&&typeof saved==='object')state={...state,...saved,bindings:saved.bindings||{},pairings:saved.pairings||{},uploadTargets:saved.uploadTargets||{}}}catch(error){if(error.code!=='ENOENT')console.error('Employee Telegram state read failed:',error.message)}
  async function save(){saveQueue=saveQueue.catch(()=>{}).then(async()=>{await fs.promises.mkdir(path.dirname(stateFile),{recursive:true,mode:0o700});await fs.promises.writeFile(stateFile+'.tmp',JSON.stringify(state),{mode:0o600});await fs.promises.rename(stateFile+'.tmp',stateFile)});return saveQueue}
  async function reloadSecrets(){try{token=(process.env.EMPLOYEE_TELEGRAM_BOT_TOKEN||'').trim()||(await fs.promises.readFile(tokenFile,'utf8')).trim()}catch(error){if(error.code==='ENOENT')token='';else throw error}if(token){try{identity=await api('getMe');await api('setMyDescription',{description:employeeWelcome}).catch(error=>console.error('Employee Telegram description setup failed:',error.message));await api('setMyShortDescription',{short_description:'Помощник сотрудников Create Dental'}).catch(error=>console.error('Employee Telegram short description setup failed:',error.message));await api('setMyCommands',{commands:[{command:'menu',description:'Открыть меню'},{command:'orders',description:'Мои заказы'},{command:'tasks',description:'Мои задачи'},{command:'salary',description:'Зарплата'}]}).catch(error=>console.error('Employee Telegram commands setup failed:',error.message))}catch(error){health.lastError=error.message;identity={}}}return status()}
  async function api(method,body={}){if(!token)throw new Error('Токен бота сотрудников не задан');const response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(method==='getUpdates'?45000:15000),...(telegramDispatcher?{dispatcher:telegramDispatcher}:{})});const data=await response.json().catch(()=>({}));if(!response.ok||!data.ok)throw new Error(`Telegram ${method}: ${data.description||response.status}`);return data.result}
  async function send(chatId,text,extra={}){return api('sendMessage',{chat_id:chatId,...messageContent(text),disable_web_page_preview:true,...extra})}
  async function editMessage(chatId,messageId,text,extra={}){if(!messageId)return send(chatId,text,extra);try{return await api('editMessageText',{chat_id:chatId,message_id:messageId,...messageContent(text),disable_web_page_preview:true,...extra})}catch(error){if(/message is not modified/i.test(error.message))return;return send(chatId,text,extra)}}
  function bindingForChat(chatId){return Object.entries(state.bindings).find(([,item])=>String(item.chatId)===String(chatId))?.[0]||''}
  function detailsFor(order){return portalSnapshot().orderOverrides[order.id]||{}}
  function assignedToEmployee(order,employee,details=detailsFor(order)){if(!employee||employee.status!=='active')return false;if(details.reworkNeedsAssignment)return false;const names=[details.assignee,details.preprodTechnician,details.technician,details.frameTechnician,details.category1Technician,details.painter,details.ceramicist,details.cadOperator].filter(Boolean);if(!names.includes(employee.originalName)||order.status==='Отменён')return false;if(isFrame(employee)&&(details.frameTechnician||details.technician)!==employee.originalName)return false;const stage=details.stage||order.status||'';if(['Работа принята','В доставке','Принято доктором','Готово к выдаче','Отменён'].includes(stage))return false;if(stage==='Контроль качества'&&details.qualityRequest)return details.qualityRequest.employeeId===employee.id||details.qualityRequest.requestedBy===employee.originalName;if(stage==='На доработке'&&details.reworkKind)return details.reworkKind==='preprod'?isPreprod(employee):details.reworkKind==='category1'?isCategory1(employee):details.reworkKind==='esthetic'?isPainter(employee):isFrame(employee);if(isPreprod(employee))return ['Подготовка','Препрод','Контроль качества'].includes(stage);if(isCategory1(employee))return ['Техник первой категории','Контроль качества','На доработке'].includes(stage);if(!isCad(employee)&&stage==='Изготовление'){const activeRole=isPainter(employee)?details.painter||details.ceramicist:details.frameTechnician||details.technician;if(activeRole!==employee.originalName)return false;if(isPainter(employee)&&details.manufacturingStatus!=='В работе у Красильщика')return false;if(isFrame(employee)&&details.manufacturingStatus==='В работе у Красильщика'&&details.frameTechnicianStatus!=='Работа сдана')return false}return isCad(employee)?['Подготовка','Моделирование','Согласование CAD','Изготовление'].includes(stage):['Подготовка','Изготовление','Контроль качества','На доработке'].includes(stage)}
  function assignedOrders(employee){return portalSnapshot().orders.filter(order=>!order.labWorkIds?.length&&!detailsFor(order).reworkNeedsAssignment&&assignedToEmployee(order,employee))}
  function salaryText(employee){return employeePayrollText(employee,portalSnapshot())}
  function employeeTasks(employee){return portalSnapshot().tasks.filter(task=>task.assigneeId===employee.id).sort((a,b)=>(a.status==='done')-(b.status==='done')||String(a.dueDate||'9999').localeCompare(String(b.dueDate||'9999')))}
  function taskText(task){
    return card(clean(task.title),
      textParts(bold(taskStatusLabel[task.status]||'Новая'),' · '+(task.dueDate?'До '+task.dueDate:'Без срока')),
      task.priority&&task.priority!=='normal'?'Приоритет · '+(taskPriorityLabel[task.priority]||task.priority):null,
      [task.patient,task.clinic,task.work,task.orderId?'Заказ '+task.orderId:''].filter(Boolean).join('\n'),
      task.description?String(task.description).slice(0,1800)+(String(task.description).length>1800?'… Полный текст — в кабинете.':''):null,
      task.status==='review'?muted('Ожидает приёмки руководителем.'):null);
  }
  async function showTasks(chatId,employee,messageId=null,requestedPage=0){
    const tasks=employeeTasks(employee).filter(task=>task.status!=='done');
    const page=boundedPage(requestedPage,tasks.length),visible=tasks.slice(page*10,page*10+10);
    const rows=visible.map(task=>[{text:shortLabel(task.title)+' · '+(taskStatusLabel[task.status]||'Новая'),callback_data:'emp:task:'+task.id}]);
    addPages(rows,page,tasks.length,'emp:tasks:');
    rows.push([{text:'‹ Меню',callback_data:'emp:menu'}]);
    return editMessage(chatId,messageId,tasks.length?'Мои задачи · '+tasks.length+'\nВыберите задачу. После «Готово» её проверит руководитель.':'Незавершённых задач нет.',{reply_markup:{inline_keyboard:rows}});
  }
  function roleStatus(order,employee,details=detailsFor(order)){if(isCad(employee)){if(details.stage==='Подготовка'&&!productionAssignmentAllowed({...order,...details},'cad'))return 'Ожидает завершения препрода и ОТК';if(details.stage==='Контроль качества')return details.qualityRequest?.kind==='cad'?'ОТК':'Передал дальше';if(details.stage==='Согласование CAD')return 'Согласование с врачом';if(['Изготовление','Работа принята','В доставке','Принято доктором'].includes(details.stage))return 'Передал дальше';return details.cadOperatorStatus||details.cadStatus||details.technicianStatus||'Ожидает принятия';}if(isPreprod(employee))return details.preprodTechnicianStatus||'Ожидает принятия';if(isCategory1(employee))return details.category1TechnicianStatus||'Ожидает принятия';if(isPainter(employee))return details.painterStatus||details.ceramicistStatus||'Ожидает принятия';return camWorkflowStatus({...order,...details})}
  function stageRows(order,employee){const stages=isCad(employee)?cadSpecialistStages.filter(stage=>stage!=='Согласование с врачом'||requiresDoctorCadApproval(order)):isFrame(employee)?camWorkflowStagesForOrder(order):specialistStages,current=displayEmployeeStatus(roleStatus(order,employee)),currentIndex=stages.indexOf(current);return stages.map((stage,index)=>{const marker=index<currentIndex?'✓':index===currentIndex?'→':'·';return `${marker} ${stage}`}).join('\n')}
  function orderText(order,employee,full=false){
    const details=detailsFor(order),stage=details.stage||order.status||'—',status=displayEmployeeStatus(roleStatus(order,employee));
    const note=details.reworkReason||details.cadReview?.comment||'';
    const waiting=status.startsWith('Ожидает завершения');
    return workCard({patient:clean(order.patient),id:publicId(order),clinic:clean(order.clinic),service:clean(serviceLabel(order)),productionType:order.productionType,date:details.date||order.date,stage:stageLabels[stage]||stage,status,note:clean(note),waiting});
  }

  function orderMarkup(order,employee){
    const details=detailsFor(order),stage=details.stage||order.status||'',status=roleStatus(order,employee),preprodWork=isPreprod(employee)&&stage==='Препрод',category1Work=isCategory1(employee)&&stage==='Техник первой категории',canProduction=stage==='Изготовление'&&((isFrame(employee)&&camCanSubmitQuality({...order,...details}))||(isPainter(employee)&&details.manufacturingStatus==='В работе у Красильщика'));
    const canAccept=status==='Ожидает принятия'&&(isCad(employee)?stage==='Подготовка'&&productionAssignmentAllowed({...order,...details},'cad'):isPreprod(employee)?stage==='Подготовка'||stage==='На доработке'&&details.reworkKind==='preprod':isCategory1(employee)?category1Work||stage==='На доработке'&&details.reworkKind==='category1':isFrame(employee)?camCanAccept({...order,...details}):canProduction||stage==='На доработке');
    const actions=[];
    if(canAccept)actions.push([{text:stage==='На доработке'?'Исправить работу':'Принять в работу',callback_data:`emp:accept:${order.id}`}]);
    if(isPreprod(employee)&&preprodWork&&status==='В работе')actions.push([{text:'Отправить на проверку',callback_data:`emp:advance:${order.id}`}]);
    if(!isCad(employee)&&!isPreprod(employee)&&(canProduction||category1Work)&&status==='В работе')actions.push([{text:'Отправить на проверку',callback_data:`emp:advance:${order.id}`}]);
    if(isCad(employee)&&stage==='Моделирование'&&uploadCadFile)actions.push([{text:details.cadReview?.status==='returned'?'Загрузить исправленный HTML':'Загрузить HTML',callback_data:`emp:upload:${order.id}`}]);
    if(isCad(employee)&&stage==='Моделирование'&&Object.values(state.pendingCad).some(item=>item.orderId===order.id))actions.push([{text:'Проверить загруженный файл',callback_data:'emp:preview:'+order.id}]);
    return {inline_keyboard:actions};
  }
  let notificationTimer=null;
  function notificationSnapshot(){
    const snapshot=portalSnapshot(),result={};
    for(const employee of snapshot.employees.filter(item=>item.status==='active'&&state.bindings[item.id])){
      const orders={};
      for(const order of snapshot.orders){
        if(order.labWorkIds?.length)continue;
        const details=snapshot.orderOverrides[order.id]||{};
        const names=['assignee','preprodTechnician','technician','frameTechnician','category1Technician','painter','ceramicist','cadOperator'].map(key=>details[key]);
        if(!names.includes(employee.originalName))continue;
        const decision=details.qualityDecision||{};
        const kind=isCad(employee)?'cad':isPreprod(employee)?'preprod':isCategory1(employee)?'category1':isPainter(employee)?'esthetic':'cam';
        orders[order.id]={id:order.id,parentId:parentId(order),patient:clean(order.patient),work:clean(serviceLabel(order)).slice(0,150),date:details.date||order.date||'',
          ready:assignedToEmployee(order,employee,details)&&displayEmployeeStatus(roleStatus(order,employee,details))!=='Передал дальше',
          millingAt:isFrame(employee)?details.milling?.completedAt||'':'',
          qualityAt:decision.kind===kind?decision.at||'':'',qualityResult:decision.kind===kind?decision.result||'':'',
          reason:clean(decision.kind===kind&&decision.result==='rejected'?decision.reason:details.cadReview?.status==='returned'&&isCad(employee)?details.cadReview.comment:details.reworkReason),
          cadReviewedAt:isCad(employee)?details.cadReview?.reviewedAt||'':'',cadStatus:isCad(employee)?details.cadReview?.status||'':''};
      }
      const accruals=Object.fromEntries((snapshot.salaryAccruals||[]).filter(item=>item.employeeId===employee.id&&Number.isFinite(Date.parse(item.at))).map(item=>[item.id,{orderId:item.orderId,bonusNote:item.role==='bonus'?item.note:undefined,amount:item.amount,month:moscowMonth(item.at)}]));
      result[employee.id]={orders,accruals};
    }
    return result;
  }
  async function notifyChanges(){
    return withOrderLock('telegram-notifications',async()=>{
      const next=notificationSnapshot();
      for(const [employeeId,observation] of Object.entries(next)){
        const binding=state.bindings[employeeId];
        const events=employeeTelegramChanges(state.observations?.[employeeId],observation);
        try{
        for(const event of events){
          // One compact update per parent order; individual service actions remain scoped.
          const rows=[];
          if(Object.values(observation.orders).some(order=>order.parentId===event.parentId&&order.ready)){
            const current=Object.values(observation.orders).find(order=>order.parentId===event.parentId&&order.ready);
            rows.push([{text:'Открыть работу',callback_data:'emp:group:'+current.id}]);
          }
          for(const month of event.salaryMonths)rows.push([{text:'Начисления за '+month,callback_data:'emp:earnings:'+month}]);
          rows.push([{text:'Моя работа',callback_data:'emp:orders'}]);
          let chunks=[''];
          for(const line of event.changes){if(chunks.at(-1).length+line.length>2800)chunks.push('');chunks[chunks.length-1]+=(chunks.at(-1)?'\n\n':'')+line;}
          for(const chunk of chunks)await send(binding.chatId,(event.parentId?card(event.patient||'Обновление заказа',muted('Заказ '+String(event.parentId).replace(/^CD-/,'')),chunk):card('Доплата к зарплате',chunk)),{reply_markup:{inline_keyboard:rows}});
        }
        state.observations={...state.observations,[employeeId]:observation};
        }catch(error){health.lastError=error.message;if(/blocked by the user|chat not found|user is deactivated/i.test(error.message))state.observations={...state.observations,[employeeId]:observation};}
      }
      // Removed bindings must not regain stale observations when reconnected.
      for(const id of Object.keys(state.observations||{}))if(!next[id])delete state.observations[id];
      await save();
    });
  }
  async function notifyAssignment(order,details,before={}){
    if(!token||!order)return false;
    clearTimeout(notificationTimer);
    notificationTimer=setTimeout(()=>{void notifyChanges().catch(error=>{health.lastError=error.message})},500);
    return true;
  }
  function employeeForCode(code){const item=state.pairings[code];if(!item||Date.now()>Number(item.expiresAt)){if(item)delete state.pairings[code];return null}const employee=portalEmployee(item.employeeId);return employee&&employee.status==='active'?employee:null}
  async function handleStart(message,code){if(message.chat?.type&&message.chat.type!=='private')return send(message.chat.id,'Подключение сотрудника доступно только в личном чате с ботом.');const employee=employeeForCode(code);if(!employee)return send(message.chat.id,`${employeeWelcome}\n\nКод подключения недействителен или уже истёк. Откройте свой кабинет и создайте новый код.`);for(const [key,item] of Object.entries(state.pairings))if(item.employeeId===employee.id)delete state.pairings[key];state.bindings[employee.id]={chatId:String(message.chat.id),userId:String(message.from?.id||''),username:clean(message.from?.username||''),connectedAt:now()};await save();await send(message.chat.id,`${employeeWelcome}\n\n✅ Telegram подключён к кабинету ${employee.name}.\nРоль: ${employeeRoleLabel(employee)}.\n\nИспользуйте /menu, чтобы открыть рабочие заказы.`)}
  async function uploadDocument(message,employee){const chatId=message.chat.id;if(!isCad(employee)||!uploadCadFile)return send(chatId,'Загрузка CAD доступна только назначенному CAD оператору через кнопку «Загрузить HTML».');const candidates=assignedOrders(employee).filter(order=>(detailsFor(order).stage||order.status)==='Моделирование');let orderId=state.uploadTargets[String(chatId)]||'';const caption=String(message.caption||'');const mentioned=candidates.find(order=>caption.includes(order.id));if(mentioned)orderId=mentioned.id;if(!orderId&&candidates.length===1)orderId=candidates[0].id;if(!orderId&&candidates.length>1)return send(chatId,'Уточните заказ: нажмите «Загрузить HTML» в нужной карточке.');const order=candidates.find(item=>item.id===orderId);if(!order)return send(chatId,'Сейчас у вас нет заказа на этапе моделирования, куда можно загрузить HTML.');const document=message.document;if(!/\.html?$/i.test(String(document.file_name||'')))return send(chatId,'Нужен именно файл с расширением .html.');if(Number(document.file_size)>200*1024*1024)return send(chatId,'Файл больше 200 МБ.');const acknowledgement=await send(chatId,`⏳ HTML-файл «${document.file_name}» получен. Загружаю его в заказ ${publicId(order)}…${patientLine(order)}`).catch(error=>{health.lastError=error.message;return null});try{const file=await api('getFile',{file_id:document.file_id});const response=await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`,{signal:AbortSignal.timeout(120000),...(telegramDispatcher?{dispatcher:telegramDispatcher}:{})});if(!response.ok)throw new Error('Не удалось получить файл из Telegram');const data=Buffer.from(await response.arrayBuffer());const result=await uploadCadFile({employee,order,name:clean(document.file_name).slice(0,180),type:document.mime_type||'text/html',data});const current=portalSnapshot(),currentDetails=current.orderOverrides[order.id]||{};if(!assignedToEmployee(order,portalEmployee(employee.id))||currentDetails.stage!=='Моделирование')return send(chatId,'Назначение или этап изменились во время загрузки. Файл сохранён, но на проверку не отправлен.');delete state.uploadTargets[String(chatId)];await save();const fileId=result?.file?.id||result?.attachment?.id||'';if(!fileId)throw new Error('Файл сохранён, но его идентификатор не вернулся');return confirmUpload(chatId,employee,order,fileId,acknowledgement?.message_id)}catch(error){health.lastError=error.message;const text=`Не удалось загрузить HTML: ${error.message||'ошибка сервера'}`;return acknowledgement?.message_id?editMessage(chatId,acknowledgement.message_id,text,{reply_markup:{inline_keyboard:[[{text:'‹ Меню',callback_data:'emp:menu'}]]}}):send(chatId,text)}}
  const serviceLabel=order=>orderConstructionLabel(order)==='—'?orderWorkLabel(order):orderConstructionLabel(order);
  const countLabel=(n,one,few,many)=>n+' '+(n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many);
  const shortLabel=value=>Array.from(String(value||'')).slice(0,64).join('');
  const parentId=order=>order.parentOrderId||order.id;
  const publicId=order=>String(parentId(order)).replace(/^CD-/,'');
  const patientLine=order=>order.patient?'\nПациент: '+clean(order.patient):'';
  const moscowMonth=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).format(new Date(value));
  const dueKey=order=>{
    const value=detailsFor(order).date||order.date||'';
    const match=value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    return match?match[3]+'-'+match[2]+'-'+match[1]:value.slice(0,10)||'9999';
  };
  function workGroups(employee,query=''){
    const groups=new Map();
    for(const order of assignedOrders(employee)){
      if(displayEmployeeStatus(roleStatus(order,employee))==='Передал дальше')continue;
      const key=parentId(order);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(order);
    }
    const needle=query.toLocaleLowerCase('ru-RU').replace(/^CD-/i,'');
    return [...groups.values()].filter(group=>!needle||group.some(order=>
      [order.id,parentId(order),order.patient].some(value=>String(value||'').toLocaleLowerCase('ru-RU').includes(needle))
    )).sort((a,b)=>dueKey(a.reduce((x,y)=>dueKey(x)<dueKey(y)?x:y)).localeCompare(dueKey(b.reduce((x,y)=>dueKey(x)<dueKey(y)?x:y))));
  }
  function menuMarkup(){
    return {inline_keyboard:[
      [{text:'Моя работа',callback_data:'emp:orders'},{text:'Задачи',callback_data:'emp:tasks'}],
      [{text:'Зарплата',callback_data:'emp:salary'},{text:'Настройки',callback_data:'emp:settings'}]
    ]};
  }
  function showMenu(chatId,messageId=null){
    const employee=portalEmployee(bindingForChat(chatId));
    const firstName=String(employee?.name||'').trim().split(/\s+/)[0].slice(0,100);
    const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'numeric',hourCycle:'h23'}).format(new Date()));
    const greeting=hour>=5&&hour<12?'Доброе утро':hour>=12&&hour<18?'Добрый день':hour>=18&&hour<23?'Добрый вечер':'Доброй ночи';
    return editMessage(chatId,messageId,card(greeting+(firstName?', '+firstName:''),'Это Феликс. Посмотрим, что на сегодня?'),{reply_markup:menuMarkup()});
  }
  async function showOrders(chatId,employee,requestedPage=0,messageId=null,query=''){
    if(query)searches.set(String(chatId),query);
    const groups=workGroups(employee,query),pageSize=10;
    const page=boundedPage(requestedPage,groups.length);
    const works=groups.flat();
    const waiting=works.filter(order=>roleStatus(order,employee)==='Ожидает принятия').length;
    const blocked=works.filter(order=>roleStatus(order,employee).startsWith('Ожидает завершения')).length;
    const review=works.filter(order=>['ОТК','Согласование с врачом'].includes(displayEmployeeStatus(roleStatus(order,employee)))).length;
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
    const rows=groups.slice(page*pageSize,(page+1)*pageSize).map(group=>{
      const order=group[0],due=group.map(dueKey).sort()[0];
      const urgency=due<today?'Просрочено · ':due===today?'Сегодня · ':'';
      return [{text:shortLabel(urgency+(order.patient||publicId(order))+' · '+(due==='9999'?'без срока':due.slice(5).split('-').reverse().join('.'))+(group.length>1?' · '+countLabel(group.length,'работа','работы','работ'):'')),callback_data:'emp:group:'+order.id}];
    });
    const nav=[];
    if(page>0)nav.push({text:'Назад',callback_data:(query?'emp:search:':'emp:orders:')+(page-1)});
    if((page+1)*pageSize<groups.length)nav.push({text:'Далее',callback_data:(query?'emp:search:':'emp:orders:')+(page+1)});
    if(nav.length)rows.push(nav);
    rows.push([{text:'‹ Меню',callback_data:'emp:menu'}]);
    const text=groups.length
      ?'Моя работа · '+countLabel(groups.length,'заказ','заказа','заказов')+'\n\nЖдут принятия  '+waiting+'\nВ работе  '+(works.length-waiting-review-blocked)+'\nНа проверке  '+review+(blocked?'\nЖдут предыдущего этапа  '+blocked:'')+'\n\nБлижайшие сроки — первыми.'
      :'Подходящих незавершённых работ нет.';
    return editMessage(chatId,messageId,messageContent(text+'\n\nПоиск — по фамилии или номеру заказа.'),{reply_markup:{inline_keyboard:rows}});
  }
  const boundedPage=(page,count)=>Math.max(0,Math.min(Math.max(0,Math.ceil(count/10)-1),Math.floor(Number(page)||0)));
  function addPages(rows,page,count,prefix){
    const nav=[];
    if(page>0)nav.push({text:'Назад',callback_data:prefix+(page-1)});
    if((page+1)*10<count)nav.push({text:'Далее',callback_data:prefix+(page+1)});
    if(nav.length)rows.push(nav);
  }
  function showGroup(chatId,employee,orderId,messageId,requestedPage=0){
    const group=workGroups(employee).find(items=>items.some(order=>order.id===orderId));
    if(!group)return send(chatId,'Работа уже завершена или больше вам не назначена.');
    if(group.length===1)return editMessage(chatId,messageId,orderText(group[0],employee,true),{reply_markup:orderMarkup(group[0],employee)});
    const first=group[0],page=boundedPage(requestedPage,group.length),visible=group.slice(page*10,page*10+10);
    const text=[clean(first.patient).slice(0,150)||'Пациент не указан',clean(first.clinic).slice(0,150), 'Заказ '+publicId(first),'',
      ...visible.map((order,index)=>(page*10+index+1)+'. '+clean(serviceLabel(order)).slice(0,150)+'\nСрок: '+(detailsFor(order).date||order.date||'не задан')+' · '+displayEmployeeStatus(roleStatus(order,employee)))].join('\n');
    const rows=visible.map((order,index)=>[{text:shortLabel((page*10+index+1)+'. '+serviceLabel(order)),callback_data:'emp:detail:'+order.id}]);
    addPages(rows,page,group.length,'emp:group:'+first.id+':');
    rows.push([{text:'‹ Заказы',callback_data:'emp:orders'}]);
    return editMessage(chatId,messageId,text,{reply_markup:{inline_keyboard:rows}});
  }
  function showSalary(chatId,employee,selectedMonth='',messageId=null,details=false,requestedPage=0){
    const snapshot=portalSnapshot();
    const selected=/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)?selectedMonth:moscowMonth(now());
    const entryCount=employeePayrollGroups(employee,snapshot,selected).length;
    const page=Math.max(0,Math.min(Math.max(0,Math.ceil(entryCount/4)-1),Math.floor(Number(requestedPage)||0)));
    const rows=[];
    if(details){const nav=[];if(page>0)nav.push({text:'Назад',callback_data:'emp:earnings:'+selected+':'+(page-1)});if((page+1)*4<entryCount)nav.push({text:'Далее',callback_data:'emp:earnings:'+selected+':'+(page+1)});if(nav.length)rows.push(nav);}
    rows.push([{text:details?'‹ Итог за месяц':'По видам услуг',callback_data:(details?'emp:salary:':'emp:earnings:')+selected},
      {text:'Другой месяц',callback_data:'emp:months:'+selected.slice(0,4)+':'+selected}],
      [{text:'Как считается',callback_data:'emp:payrollhelp:'+selected},{text:'‹ Меню',callback_data:'emp:menu'}]);
    return editMessage(chatId,messageId,payrollCard(employee,snapshot,{selectedMonth:selected,details,page}),{reply_markup:{inline_keyboard:rows}});
  }

  function showMonths(chatId,employee,messageId,requestedYear='',returnMonth=''){
    const current=moscowMonth(now()),currentYear=Number(current.slice(0,4));
    const year=/^\d{4}$/.test(String(requestedYear))&&Number(requestedYear)>=2000&&Number(requestedYear)<=currentYear?Number(requestedYear):currentYear;
    const selected=/^\d{4}-(0[1-9]|1[0-2])$/.test(returnMonth)?returnMonth:current;
    const labels=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    const rows=[];
    for(let start=0;start<12;start+=3)rows.push(labels.slice(start,start+3).map((label,index)=>{
      const value=year+'-'+String(start+index+1).padStart(2,'0');
      return {text:(value===selected?'✓ ':'')+label,callback_data:'emp:salary:'+value};
    }));
    const years=[];
    if(year>2000)years.push({text:'‹ '+(year-1),callback_data:'emp:months:'+(year-1)+':'+selected});
    if(year<currentYear)years.push({text:(year+1)+' ›',callback_data:'emp:months:'+(year+1)+':'+selected});
    if(years.length)rows.push(years);
    rows.push([{text:'‹ Зарплата',callback_data:'emp:salary:'+selected}]);
    return editMessage(chatId,messageId,card('Выберите месяц',bold(String(year)),'Выполненные услуги и начисления за выбранный период.'),{reply_markup:{inline_keyboard:rows}});
  }
  function taskMarkup(task){
    const actions=[];
    if(task.status==='backlog')actions.push([{text:'Начать',callback_data:'emp:taskstatus:'+task.id+':in_progress'}]);
    if(task.status==='in_progress')actions.push([{text:'Готово',callback_data:'emp:taskstatus:'+task.id+':review'}]);
    actions.push([{text:'‹ Задачи',callback_data:'emp:tasks'},{text:'‹ Меню',callback_data:'emp:menu'}]);
    return {inline_keyboard:actions};
  }
  async function handleMessage(message){
    const chatId=message.chat?.id;
    if(!chatId)return;
    if(message.chat.type&&message.chat.type!=='private')return send(chatId,'Откройте личный чат с Феликсом.');
    const text=String(message.text||'').trim();
    const confirmation=await passwordMessage?.(message);
    if(confirmation)return send(chatId,confirmation);
    const start=text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/i);
    if(start?.[1])return handleStart(message,start[1].trim());
    const employee=portalEmployee(bindingForChat(chatId));
    if(!employee||employee.status!=='active')return send(chatId,employeeWelcome+'\n\nОткройте свой профиль на сайте и нажмите «Подключить Telegram».');
    const command=text.split('@')[0].toLowerCase();
    if(command==='/orders')return showOrders(chatId,employee);
    if(command==='/tasks')return showTasks(chatId,employee);
    if(command==='/salary')return showSalary(chatId,employee);
    if(command==='/menu'||start)return showMenu(chatId);
    if(message.document)return uploadDocument(message,employee);
    if(text&&!text.startsWith('/')){
      const groups=workGroups(employee,text);
      if(groups.length===1)return showGroup(chatId,employee,groups[0][0].id);
      return showOrders(chatId,employee,0,null,text);
    }
    return showMenu(chatId);
  }
  async function confirmUpload(chatId,employee,order,fileId,messageId=null){
    const file=await uploadCadFile.findFile(order.id,fileId);
    if(!file)return send(chatId,'Файл не найден. Загрузите его заново.');
    if(!assignedToEmployee(order,portalEmployee(employee.id))||detailsFor(order).stage!=='Моделирование')return send(chatId,'Этап или назначение изменились. Откройте актуальную работу.');
    const nonce=randomBytes(5).toString('hex');
    state.pendingCad[String(chatId)]={orderId:order.id,fileId,nonce};
    await save();
    return editMessage(chatId,messageId,[
      'Результат загружен',order.patient||'', 'Заказ '+publicId(order),
      file?.name||'HTML-файл','Проверьте заказ и файл перед отправкой.'
    ].join('\n'),{reply_markup:{inline_keyboard:[
      [{text:'Отправить на проверку',callback_data:'emp:confirm:'+order.id+':'+nonce}],
      [{text:'Заменить файл',callback_data:'emp:upload:'+order.id}],
      [{text:'‹ Заказ',callback_data:'emp:group:'+order.id}]
    ]}});
  }

  async function submitCad(chatId,employee,order,fileId,messageId=null){return withOrderLock(order.id,async()=>{const snapshot=portalSnapshot(),details=snapshot.orderOverrides[order.id]||{};if(portalEmployee(employee.id)?.status!=='active'||!isCad(employee)||(details.cadOperator||details.assignee)!==employee.originalName||details.stage!=='Моделирование')return send(chatId,'CAD можно отправить на ОТК только назначенному оператору на этапе моделирования.');const file=typeof uploadCadFile?.findFile==='function'?await uploadCadFile.findFile(order.id,fileId):null;if(!file)return send(chatId,'HTML-файл не найден. Загрузите его заново.');if(portalEmployee(employee.id)?.status!=='active'||bindingForChat(chatId)!==employee.id)return send(chatId,'Доступ сотрудника изменился.');const review={status:'pending',fileId:file.id,fileName:file.name,sentAt:now(),sentBy:employee.name,employeeId:employee.id,revision:Math.max(Number(details.cadReview?.revision)||0,Number(details.cadRevision)||0)+1,comment:''};const qualityRequest={kind:'cad',employeeId:employee.id,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:now(),next:order.doctorCadApproval===false?'Следующий этап производства':'CAD на согласование у врача'};await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,[order.id]:{...details,stage:'Контроль качества',cadOperatorStatus:'ОТК',qualityRequest,cadReview:review}},{role:'worker',name:employee.name},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});delete state.pendingCad[String(chatId)];await save();await recordPortalEvent(order.id,{role:'worker',name:employee.name},'quality_check_requested',{clinicId:order.clinicId,summary:'CAD передан главному технику на ОТК',fileId:file.id,fileName:file.name}).catch(()=>{});const text=`✅ HTML-файл по заказу ${publicId(order)} загружен и отправлен главному технику на ОТК.${patientLine(order)}\n\n${requiresDoctorCadApproval(order)?'После проверки работа будет отправлена врачу.':'После проверки работа перейдёт на следующий этап производства.'}`;const markup={reply_markup:{inline_keyboard:[[{text:'‹ Меню',callback_data:'emp:menu'}]]}};return messageId?editMessage(chatId,messageId,text,markup):send(chatId,text,markup)})}
  async function callback(query){
    if(String(query.data||'').startsWith('pw:')){
      const ok=await passwordDecision?.(query);
      await api('answerCallbackQuery',{callback_query_id:query.id,text:ok?'Готово':'Запрос завершён или устарел.'}).catch(()=>{});
      if(ok)await editMessage(query.message.chat.id,query.message.message_id,query.data.startsWith('pw:y:')?'Пароль изменён.':'Восстановление отменено.',{reply_markup:{inline_keyboard:[]}});
      return;
    }
    const chatId=query.message?.chat?.id,employeeId=bindingForChat(chatId),employee=employeeId?portalEmployee(employeeId):null;await api('answerCallbackQuery',{callback_query_id:query.id}).catch(()=>{});if(!employee||employee.status!=='active')return send(chatId,'Сначала подключите Telegram через свой кабинет на сайте.');const parts=String(query.data||'').split(':'),prefix=parts.shift(),action=parts.shift();if(prefix!=='emp')return;if(action==='menu')return showMenu(chatId,query.message?.message_id);
    if(action==='sample'){
      const key=employee.id+':'+query.message?.message_id;
      const accepted=Boolean(state.acceptanceSamples?.[key]);
      if(parts[0]==='accept'){
        state.acceptanceSamples={...state.acceptanceSamples,[key]:true};await save();
        return editMessage(chatId,query.message?.message_id,'Заказ '+acceptanceSample.id+' принят и взят в работу.',{reply_markup:{inline_keyboard:[]}});
      }
      if(parts[0]==='stages')return editMessage(chatId,query.message?.message_id,card('Этапы работы',muted('Заказ '+acceptanceSample.id),accepted?'✓ Ожидает принятия\n→ В работе\n· ОТК\n· Согласование с врачом\n· Передал дальше':'→ Ожидает принятия\n· В работе\n· ОТК\n· Согласование с врачом\n· Передал дальше'),{reply_markup:{inline_keyboard:[[{text:'‹ Работа',callback_data:'emp:sample:view'}]]}});
      if(parts[0]==='view')return editMessage(chatId,query.message?.message_id,acceptanceSampleCard(accepted),{reply_markup:acceptanceSampleMarkup(accepted)});
      return;
    }
    if(action==='testaccept')return editMessage(chatId,query.message?.message_id,acceptanceTestCard(true),{reply_markup:{inline_keyboard:[[{text:'‹ Меню',callback_data:'emp:menu'}]]}});
    if(action==='orders'||action==='search')return showOrders(chatId,employee,Number(parts[0]||0),query.message?.message_id,action==='search'?(searches.get(String(chatId))||''):'');
    if(action==='group')return showGroup(chatId,employee,parts[0],query.message?.message_id,Number(parts[1]||0));
    if(action==='salary'||action==='earnings')return showSalary(chatId,employee,parts[0],query.message?.message_id,action==='earnings',Number(parts[1]||0));
    if(action==='payrollhelp')return editMessage(chatId,query.message?.message_id,payrollHelp(employee),{reply_markup:{inline_keyboard:[[{text:'‹ Зарплата',callback_data:'emp:salary:'+(parts[0]||moscowMonth(now()))}],[{text:'‹ Меню',callback_data:'emp:menu'}]]}});
    if(action==='months')return showMonths(chatId,employee,query.message?.message_id,parts[0],parts[1]);
    if(action==='settings')return editMessage(chatId,query.message?.message_id,'Настройки',{reply_markup:{inline_keyboard:[[{text:'Мой профиль',callback_data:'emp:profile'}],[{text:'Отключить Telegram',callback_data:'emp:disconnect'}],[{text:'‹ Меню',callback_data:'emp:menu'}]]}});
    if(action==='disconnect')return editMessage(chatId,query.message?.message_id,'Отключить Феликса от вашего кабинета? Уведомления перестанут приходить.',{reply_markup:{inline_keyboard:[[{text:'Отключить',callback_data:'emp:unbind'},{text:'Отмена',callback_data:'emp:settings'}]]}});
    if(action==='profile')return editMessage(chatId,query.message?.message_id,profileCard(employee),{reply_markup:{inline_keyboard:[[{text:'‹ Настройки',callback_data:'emp:settings'}]]}});if(action==='unbind'){delete state.bindings[employee.id];if(state.observations)delete state.observations[employee.id];delete state.uploadTargets[String(chatId)];delete state.pendingCad[String(chatId)];searches.delete(String(chatId));await save();return send(chatId,'Telegram отключён. Подключить снова можно через кабинет на сайте.')}const orderId=parts.shift();if(!orderId)return;const order=portalSnapshot().orders.find(item=>item.id===orderId);if(!order||!assignedToEmployee(order,employee))return send(chatId,'Заказ больше не назначен вам или уже завершён.');const details=detailsFor(order),stage=details.stage||order.status||'';if(action==='confirm'||action==='preview'){
      const pending=state.pendingCad[String(chatId)];
      if(!pending||pending.orderId!==order.id||(action==='confirm'&&parts[0]!==pending.nonce))return send(chatId,'Это подтверждение устарело. Откройте карточку работы и проверьте актуальный файл.');
      return action==='preview'?confirmUpload(chatId,employee,order,pending.fileId,query.message?.message_id):submitCad(chatId,employee,order,pending.fileId,query.message?.message_id);
    }
    if(action==='upload'){if(!isCad(employee)||stage!=='Моделирование')return send(chatId,'Загрузка HTML доступна только на этапе моделирования.');state.uploadTargets[String(chatId)]=order.id;delete state.pendingCad[String(chatId)];await save();return send(chatId,`Прикрепите к следующему сообщению HTML-файл для заказа ${publicId(order)}.${patientLine(order)}`,{reply_markup:{inline_keyboard:[[{text:'‹ Меню',callback_data:'emp:menu'}]]}})}if(action==='stages')return editMessage(chatId,query.message?.message_id,card('Этапы работы',muted('Заказ '+publicId(order)+patientLine(order)),stageRows(order,employee)),{reply_markup:{inline_keyboard:[[{text:'‹ Работа',callback_data:'emp:detail:'+order.id}]]}});if(action==='detail')return editMessage(chatId,query.message?.message_id,orderText(order,employee,true),{reply_markup:orderMarkup(order,employee)});if(action==='submit'){const fileId=parts.join(':');return confirmUpload(chatId,employee,order,fileId)}if(action==='advance')return withOrderLock(orderId,async()=>{const snapshot=portalSnapshot(),old=snapshot.orderOverrides[orderId]||{},stage=old.stage||order.status||'',status=roleStatus(order,employee),frame=isFrame(employee),painter=isPainter(employee),preprod=isPreprod(employee),category1Work=isCategory1(employee)&&stage==='Техник первой категории',canProduction=stage==='Изготовление'&&((frame&&old.manufacturingStatus==='В работе у Каркасиста')||(painter&&old.manufacturingStatus==='В работе у Красильщика')),canPreprod=preprod&&stage==='Препрод';if(portalEmployee(employee.id)?.status!=='active'||!assignedToEmployee(order,employee)||!(canProduction||canPreprod||category1Work)||status!=='В работе'||frame&&!camCanSubmitQuality({...order,...old}))return send(chatId,'Сейчас работу нельзя передать дальше.');const qualityRequest={kind:canPreprod?'preprod':category1Work?'category1':frame?'cam':'esthetic',employeeId:employee.id,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:now(),next:canPreprod?'Изготовление':category1Work?'Финальная приёмка':frame?'Передача Технику первой категории':'Финальная приёмка'};const change=canPreprod?{stage:'Контроль качества',preprodTechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest}:category1Work?{stage:'Контроль качества',category1TechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest}:frame?{stage:'Контроль качества',frameTechnicianStatus:'ОТК',technicianStatus:'ОТК',qualityRequest}:{stage:'Контроль качества',painterStatus:'ОТК',ceramicistStatus:'ОТК',technicianStatus:'ОТК',qualityRequest};await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,[orderId]:{...old,...change}},{role:'worker',name:employee.name},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});await recordPortalEvent(orderId,{role:'worker',name:employee.name},'quality_check_requested',{summary:canPreprod?'Препрод техник передал работу на ОТК':frame?'CAM оператор передал работу на ОТК':'Эстетист передал работу на ОТК'});return editMessage(chatId,query.message?.message_id,`⏳ Заказ ${publicId(order)} отправлен главному технику на ОТК.${patientLine(order)}`,{reply_markup:{inline_keyboard:[[{text:'‹ Меню',callback_data:'emp:menu'}]]}})});if(action==='accept')return withOrderLock(orderId,async()=>{const snapshot=portalSnapshot(),old=snapshot.orderOverrides[orderId]||{},currentStage=old.stage||order.status||'',frame=isFrame(employee),painter=isPainter(employee),category1=isCategory1(employee),canProduction=currentStage==='Изготовление'&&((frame&&old.manufacturingStatus==='В работе у Каркасиста')||(painter&&old.manufacturingStatus==='В работе у Красильщика')),allowed=isCad(employee)?currentStage==='Подготовка'&&productionAssignmentAllowed({...order,...old},'cad'):isPreprod(employee)?currentStage==='Подготовка'||(currentStage==='На доработке'&&old.reworkKind==='preprod'):category1?currentStage==='Техник первой категории'||(currentStage==='На доработке'&&old.reworkKind==='category1'):canProduction||(currentStage==='На доработке'&&(!old.reworkKind||(old.reworkKind==='esthetic'?painter:frame)));if(portalEmployee(employee.id)?.status!=='active'||!assignedToEmployee(order,employee)||roleStatus(order,employee)!=='Ожидает принятия'||!allowed||frame&&!camCanAccept({...order,...old}))return send(chatId,'Сейчас этот заказ нельзя принять на вашем этапе.');const acceptances={...(old.workerAcceptances||{}),[employee.id]:{at:now(),name:employee.name,role:isCad(employee)?'cad':isPreprod(employee)?'preprod':category1?'category1':painter?'painter':'frame'}};const statusField=isCad(employee)?'cadOperatorStatus':isPreprod(employee)?'preprodTechnicianStatus':category1?'category1TechnicianStatus':painter?'painterStatus':'frameTechnicianStatus';const next={...snapshot.orderOverrides,[orderId]:{...old,workerAcceptances:acceptances,[statusField]:'В работе',...(painter?{ceramicistStatus:'В работе'}:{}),...(isCad(employee)?{cadOperatorStatus:'В работе'}:isPreprod(employee)?{preprodTechnicianStatus:'В работе',technicianStatus:'В работе'}:{technicianStatus:'В работе'})}};next[orderId]={...next[orderId],stage:isCad(employee)?'Моделирование':isPreprod(employee)?'Препрод':category1?'Техник первой категории':'Изготовление',...(isCad(employee)||isPreprod(employee)||category1?{}:{manufacturingStatus:painter?'В работе у Красильщика':'В работе у Каркасиста'})};await replacePortalCollection('orderOverrides',next,{role:'worker',name:employee.name},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});await recordPortalEvent(orderId,{role:'worker',name:employee.name},'worker_accepted',{summary:'Сотрудник принял заказ и начал работу'});const acceptedMarkup=[];if(isCad(employee)&&uploadCadFile)acceptedMarkup.push([{text:'Загрузить HTML',callback_data:`emp:upload:${orderId}`}]);else if(isPreprod(employee))acceptedMarkup.push([{text:'Отправить на проверку',callback_data:`emp:advance:${orderId}`}]);else if(!isCad(employee)&&(!frame||camCanSubmitQuality({...order,...next[orderId]})))acceptedMarkup.push([{text:'Отправить на проверку',callback_data:`emp:advance:${orderId}`}]);return editMessage(chatId,query.message?.message_id,`✅ Заказ ${publicId(order)} принят и взят в работу.${patientLine(order)}`,{reply_markup:{inline_keyboard:acceptedMarkup}})})}
  async function notifyTask(task,employee,before={}){
    const binding=state.bindings[employee?.id];
    if(!token||!binding||!task||employee?.status!=='active')return false;
    const changed=task.assigneeId!==before.assigneeId||task.status!==before.status;
    if(!changed)return false;
    const text=textParts(bold(task.assigneeId===before.assigneeId?'Задача обновлена':'Новая задача'),'\n\n',taskText(task));
    await send(binding.chatId,text,{reply_markup:{inline_keyboard:[[{text:'✅ Открыть задачи',callback_data:'emp:tasks'}]]}}).catch(error=>{health.lastError=error.message});
    return true;
  }
  const orderCallback=callback;
  callback=async query=>{
    const chatId=query.message?.chat?.id,employeeId=bindingForChat(chatId),employee=employeeId?portalEmployee(employeeId):null;
    const data=String(query.data||'').split(':'),prefix=data.shift(),action=data.shift();
    if(prefix==='emp'&&['tasks','task','taskstatus'].includes(action))await api('answerCallbackQuery',{callback_query_id:query.id}).catch(()=>{});
    if(prefix==='emp'&&employee?.status==='active'&&action==='tasks')return showTasks(chatId,employee,query.message?.message_id,Number(data[0]||0));
    if(prefix==='emp'&&employee?.status==='active'&&action==='task'){
      const task=employeeTasks(employee).find(item=>item.id===data[0]);
      return task?editMessage(chatId,query.message?.message_id,taskText(task),{reply_markup:taskMarkup(task)}):send(chatId,'Задача больше не назначена вам.');
    }
    if(prefix==='emp'&&employee?.status==='active'&&action==='taskstatus'){
      const taskId=data[0],nextStatus=data[1],snapshot=portalSnapshot(),task=snapshot.tasks.find(item=>item.id===taskId&&item.assigneeId===employee.id);
      if(!task||({backlog:'in_progress',in_progress:'review'})[task.status]!==nextStatus)return send(chatId,'Этот переход недоступен. Откройте актуальную задачу; приёмку выполняет руководитель.');
      const next=snapshot.tasks.map(item=>item.id===taskId?{...item,status:nextStatus,updatedAt:now(),completedAt:nextStatus==='done'?now():''}:item);
      try{await replacePortalCollection('tasks',next,{role:'worker',name:employee.name},{expectedVersion:snapshot.collectionVersions?.tasks||0});return showTasks(chatId,employee,query.message?.message_id)}catch(error){return send(chatId,error.message==='collection_conflict'?'Задача изменилась. Откройте её заново.':'Не удалось обновить задачу. Попробуйте снова.')}
    }
    return orderCallback(query);
  };
  async function poll(){if(stopped||polling||!token)return;polling=true;try{await notifyChanges();const updates=await api('getUpdates',{offset:state.offset+1,timeout:30,allowed_updates:['message','callback_query']});for(const update of updates||[]){state.offset=Math.max(Number(state.offset)||0,Number(update.update_id)||0);health.lastUpdateAt=now();health.processedUpdates++;try{if(update.callback_query)await callback(update.callback_query);else if(update.message)await handleMessage(update.message)}catch(error){health.lastError=error.message;console.error('Employee Telegram update failed:',error.message);const chatId=update.callback_query?.message?.chat?.id||update.message?.chat?.id;if(chatId)await send(chatId,error.message==='collection_conflict'?'Данные изменились. Откройте работу заново и повторите действие.':'Не удалось выполнить действие. Повторите попытку через /menu.').catch(()=>{})}await save()}}catch(error){const normalLongPollTimeout=error?.name==='TimeoutError'||error?.name==='AbortError'||/aborted due to timeout/i.test(String(error?.message||''));if(!normalLongPollTimeout){health.lastError=error.message;console.error('Employee Telegram polling failed:',error.message)}}finally{polling=false;if(!stopped&&token)setTimeout(poll,1000)}}
  async function start(){stopped=false;health.startedAt=now();await reloadSecrets();if(token){console.log(`Employee Telegram bot enabled${identity.username?` as @${identity.username}`:''}`);if(health.lastError)console.error('Employee Telegram bot connection failed:',health.lastError);void poll()}}
  async function createPairing(employeeId){const employee=portalEmployee(employeeId);if(!employee||employee.status!=='active')throw new Error('Сотрудник не найден или отключён');const code=randomBytes(5).toString('hex').toUpperCase();state.pairings[code]={employeeId,expiresAt:Date.now()+10*60*1000};await save();return {code,expiresAt:state.pairings[code].expiresAt,username:identity.username||'',deepLink:identity.username?`https://t.me/${identity.username}?start=${code}`:'',command:`/start ${code}`}}
  async function revokeEmployee(employeeId){if(state.bindings[employeeId]){const chatId=state.bindings[employeeId].chatId;delete state.bindings[employeeId];if(state.observations)delete state.observations[employeeId];delete state.pendingCad[String(chatId)];delete state.uploadTargets[String(chatId)];await save();if(token)await send(chatId,'Доступ к рабочему кабинету отключён.').catch(()=>{})}}
  function status(){return {employeeTelegramBot:Boolean(token),employeeTelegramEnabled:Boolean(token&&identity.id),employeeTelegramUsername:identity.username||'',employeeTelegramBindings:Object.keys(state.bindings).length,employeeTelegramPairings:Object.keys(state.pairings).length,lastError:health.lastError||''}}
  return {passwordChat:id=>String(state.bindings[id]?.chatId||''),start,stop:async()=>{stopped=true;clearTimeout(notificationTimer)},reloadSecrets,status,createPairing,revokeEmployee,notifyAssignment,notifyTask};
}
