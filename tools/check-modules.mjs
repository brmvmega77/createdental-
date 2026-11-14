import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const root=path.resolve(process.argv[2]||'.'),modules=new Map();
const serverSource=fs.readFileSync(path.join(root,'server.js'),'utf8');
const publicFileDeclaration=serverSource.match(/const publicFiles = new Set\((\[[^;]+\])\);/);
if(!publicFileDeclaration)throw Error('Cannot verify browser module routes: server publicFiles declaration missing');
const publicFiles=new Set(vm.runInNewContext(publicFileDeclaration[1],Object.create(null),{timeout:1000}));
function get(spec,parent='https://release.local/index.html'){
  const url=new URL(spec,parent);if(url.origin!=='https://release.local')throw Error('Unexpected external module '+spec);
  const pathname=decodeURIComponent(url.pathname),relative=pathname.startsWith('/assets/')?'public'+pathname:pathname;
  if(!pathname.startsWith('/assets/')&&!publicFiles.has(pathname))throw Error('Browser module is not served by the server: '+pathname+' imported from '+parent);
  const file=path.resolve(root,'.'+(relative.startsWith('/')?relative:'/'+relative));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))throw Error('Missing module '+spec+' imported from '+parent);
  const key=url.href;if(modules.has(key))return modules.get(key);
  const module=new vm.SourceTextModule(fs.readFileSync(file,'utf8'),{identifier:key});modules.set(key,module);return module;
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const entries=['/app.js','/technician.js','/worker.js',...Array.from(html.matchAll(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/g),m=>m[1])];
for(const entry of entries){const module=get(entry);if(module.status==='unlinked')await module.link((spec,ref)=>get(spec,ref.identifier));}
// Literal dynamic imports must resolve too, even when the main graph does not evaluate them.
for(const [url,module] of modules){const pathname=new URL(url).pathname,file=path.join(root,pathname.startsWith('/assets/')?'public'+pathname:pathname.slice(1));const source=fs.readFileSync(file,'utf8');
  for(const match of source.matchAll(/\bimport\(\s*(['"])(\.[^'"]+|\/assets\/[^'"]+)\1\s*\)/g)){const child=get(match[2],url);if(child.status==='unlinked')await child.link((spec,ref)=>get(spec,ref.identifier));}
}
console.log('Module linkage OK: '+modules.size+' modules, including public routes, named exports and asset paths');
