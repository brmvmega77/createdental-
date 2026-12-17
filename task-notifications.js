import {taskStatusLabel} from './tasks.js';

// Kept in the same transaction as the task. Never accept event history from a client.
export function publicTask({_notices,...task}){
  return task;
}

export function recordTaskChanges(next,previous,actor,at=new Date().toISOString()){
  const byId=new Map(previous.map(task=>[task.id,task]));
  return next.map(input=>{
    const task=publicTask(input),old=byId.get(task.id);
    if(task.personalRole)return task;
    const assigned=!old||old.assigneeId!==task.assigneeId;
    const moved=old&&old.status!==task.status&&actor.role==='worker';
    if(!assigned&&!moved)return old._notices?{...task,_notices:old._notices}:task;
    // Before author IDs were stored, only the built-in chief account could assign tasks.
    const author=old&&!old.personalRole?(old._notices?.author||'chief'):actor.subjectId;
    const history=old?._notices?.history||[];
    const change={at,from:old?.status,to:task.status,employee:task.assigneeName};
    return {...task,_notices:{
      author,
      assignedAt:assigned?at:old?._notices?.assignedAt,
      history:moved?[...history,change].slice(-40):history
    }};
  });
}

export function withTaskNotifications(feed,tasks,user,readAt=''){
  if(!['worker','technician'].includes(user.role))return feed;
  const notices=[];
  for(const task of tasks){
    const meta=task._notices;
    if(!meta)continue;
    const add=(at,text)=>notices.push({
      id:'task-'+task.id+'-'+at,taskId:task.id,type:'task',target:'tasks',
      at,text,title:task.title,read:Boolean(readAt&&at<=readAt)
    });
    if(user.role==='worker'&&task.assigneeId===user.subjectId&&meta.assignedAt)
      add(meta.assignedAt,'Вам назначена задача');
    if(user.role==='technician'&&meta.author===user.subjectId){
      for(const event of meta.history)
        add(event.at,event.employee+' · '+taskStatusLabel(event.from)+' → '+taskStatusLabel(event.to));
    }
  }
  if(!notices.length)return feed;
  const items=[...notices,...feed.items].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,40);
  return {items,unreadCount:feed.unreadCount+notices.filter(item=>!item.read).length};
}
