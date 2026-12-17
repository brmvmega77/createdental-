export const chiefFinancePages={
  finance:{slug:'expenses',view:'expense',title:'Расходы',icon:'tag'},
  'finance-payouts':{slug:'payouts',view:'auto',title:'Начисления сотрудникам',icon:'users'},
  'finance-pnl':{slug:'pnl',view:'pnl',title:'P&L',icon:'pulse'},
  'finance-cash-flow':{slug:'cash-flow',view:'cash',title:'ДДС',icon:'wallet'},
  'finance-journal':{slug:'journal',view:'journal',title:'Денежный журнал',icon:'orders'},
  'finance-settings':{slug:'settings',view:'settings',title:'Настройки',icon:'sliders'}
};
const pages={
  clinic:new Set(['home','new','orders','messages','clinic']),
  technician:new Set(['overview','orders','new-order','production','production-settings','cam-settings','pulse','tasks','requests','intake','clients','leads','messages','staff-messages','analytics','team','quality','pricing','salary','profile',...Object.keys(chiefFinancePages)]),
  worker:new Set(['overview','orders','tasks','staff-messages','salary','profile'])
};
const localeSlugs={ru:'ru',am:'am',uz:'uz',kk:'kz',ar:'uea'};
const slugLocales=Object.fromEntries(Object.entries(localeSlugs).map(([locale,slug])=>[slug,locale]));slugLocales.uae='ar';
export function localeFromPath(){return null}
export function routeFromPath(pathname){
  const parts=pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const languagePrefix=slugLocales[parts[0]]||null;
  if(languagePrefix)parts.shift();
  const locale=null;
  if(!parts.length)return {role:null,mode:'landing',locale};
  if(parts[0]==='login')return {role:null,mode:'login',locale};
  if(parts[0]==='register')return {role:null,mode:'register',locale};
  if(parts[0]==='forgot-password')return {role:null,mode:'recover',locale};
  const role=parts[0];
  if(!pages[role])return {role:null,mode:'login',locale};
  const defaultPage=role==='clinic'?'home':'overview';
  if(role==='technician'&&parts[1]==='leads'&&parts[2]){
    return {role,page:'leads',leadId:parts[2],orderId:null,locale};
  }
  if(role==='technician'&&parts[1]==='finance'){
    const page=Object.keys(chiefFinancePages).find(key=>chiefFinancePages[key].slug===parts[2])||'finance';
    return {role,page,orderId:null,locale};
  }
  const page=parts[1]==='orders'&&parts[2]?'detail':parts[1]||defaultPage;
  return {role,page:page==='detail'||pages[role].has(page)?page:defaultPage,orderId:page==='detail'?parts[2]:null,locale};
}
export function pathFor(role,page,recordId,locale=null){
  const prefix='';
  if(!role)return `${prefix}${page==='register'?'/register':page==='recover'?'/forgot-password':'/login'}`||'/';
  const defaultPage=role==='clinic'?'home':'overview';
  if(role==='technician'&&Object.hasOwn(chiefFinancePages,page))return `/technician/finance/${chiefFinancePages[page].slug}`;
  if(role==='technician'&&page==='leads'&&recordId)return '/technician/leads/'+encodeURIComponent(recordId);
  if(page==='detail'&&recordId){
    const compact=String(recordId).replace(/^CD-/i,'').replace(/_W(\d+)$/i,'_$1');
    return `/${role}/orders/${encodeURIComponent(compact)}`;
  }
  return page===defaultPage?`/${role}`:`/${role}/${page}`;
}
export function navigate(path,{replace=false}={}){
  if(location.pathname===path&&!location.search)return;
  history[replace?'replaceState':'pushState'](null,'',path);
}
