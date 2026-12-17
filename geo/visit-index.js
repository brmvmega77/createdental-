import {readFile} from 'node:fs/promises';
import {gunzip} from 'node:zlib';
import {promisify} from 'node:util';
import {lookupKey} from '../public/assets/visit-house-key.js';

const unzip=promisify(gunzip);
let loaded;
export async function localHouse(query){
  const key=lookupKey(query);
  if(!key)return null;
  if(!loaded){
    loaded=readFile(new URL('../public/assets/moscow-houses.json.gz',import.meta.url))
      .then(unzip).then(data=>JSON.parse(data))
      .catch(error=>{loaded=undefined;throw error;});
  }
  const index=await loaded;
  // A known ambiguous house must never resolve to the wrong settlement.
  const entry=Object.hasOwn(index,key)?index[key]:index['~'+key.replace(/(\|\d+).*$/,'$1')];
  return entry?{point:[entry[0]/1e5,entry[1]/1e5],approximate:Boolean(entry[2])}:null;
}
