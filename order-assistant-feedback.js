import {mkdir,readFile,writeFile,link,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

const term=value=>typeof value==='string'&&value.length<=80&&value.trim()&&value.trim().split(/\s+/u).length<=6&&!/[\r\n@<>]|https?:\/\/|\d{5}/iu.test(value);
export async function saveOrderFeedback(req,res,{user,readBody,json,pricing,directory}){
  if(!user)return json(res,401,{error:'Войдите в кабинет.'});
  if(user.role!=='clinic')return json(res,403,{error:'Доступно в кабинете клиники.'});
  if(req.method!=='POST')return json(res,405,{error:'Используйте POST.'});
  let input;
  try{input=await readBody(req,2048);}catch{return json(res,400,{error:'Не удалось прочитать исправление.'});}
  const {id,kind,heard,corrected,inputMode='unknown'}=input||{};
  if(!['dictation','text','mixed','unknown'].includes(inputMode)||typeof id!=='string'||!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/iu.test(id)||!term(heard)||!['word','service'].includes(kind))
    return json(res,400,{error:'Выберите короткий фрагмент расшифровки.'});
  if(kind==='service'){
    const found=pricing(user.subjectId).workCatalog.some(c=>c.name!=='Протетика'&&c.options.some(o=>(typeof o==='string'?o:o.name)===corrected));
    if(!found)return json(res,400,{error:'Этой услуги уже нет в каталоге клиники.'});
  }else if(!term(corrected)||corrected.trim().toLowerCase()===heard.trim().toLowerCase()){
    return json(res,400,{error:'Укажите исправленное слово или термин.'});
  }
  const record=JSON.stringify({kind,inputMode,heard:heard.trim(),corrected:corrected.trim()});
  const target=join(directory,id.toLowerCase()+'.json'),temp=join(directory,'.'+randomUUID()+'.tmp');
  try{
    await mkdir(directory,{recursive:true,mode:0o700});
    await writeFile(temp,record+'\n',{mode:0o600,flag:'wx'});
    try{await link(temp,target);}
    catch(err){
      if(err.code!=='EEXIST')throw err;
      if((await readFile(target,'utf8')).trim()!==record)return json(res,409,{error:'Повторите сохранение исправления.'});
    }
    return json(res,200,{saved:true});
  }catch{return json(res,503,{error:'Не удалось сохранить исправление. Попробуйте ещё раз.'});}
  finally{await unlink(temp).catch(()=>{});}
}
