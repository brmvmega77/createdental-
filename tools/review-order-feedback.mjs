// Run on the portal host with its DATA_DIR. Emits aggregated pairs for human review.
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';

const directory=join(process.env.DATA_DIR||'.data','order-assistant-feedback');
const files=await readdir(directory).catch(err=>{if(err.code==='ENOENT')return [];throw err;});
const pairs=new Map();
for(const name of files.filter(n=>n.endsWith('.json'))){
  const {kind,inputMode='unknown',heard,corrected}=JSON.parse(await readFile(join(directory,name),'utf8'));
  const key=JSON.stringify([kind,inputMode,heard.toLowerCase(),corrected.toLowerCase()]);
  const pair=pairs.get(key)||{kind,inputMode,heard,corrected,count:0};
  pair.count++;pairs.set(key,pair);
}
console.log(JSON.stringify([...pairs.values()].sort((a,b)=>b.count-a.count||a.heard.localeCompare(b.heard,'ru')),null,2));
