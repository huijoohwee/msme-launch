import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir,mkdtemp,readFile,readdir,rename,rm,stat,writeFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setContentSecurityPolicy} from 'agentic-os/content-security-policy';
import {previewRevisionHeaders} from 'agentic-os/dev-release';
import {stopIfRemoved} from '../src/removed-switches.mjs';
import {root} from './owners.mjs';
import {buildEdition,editionPolicy} from './build.mjs';

export const DEV_CACHE=join(root,'.cache/dev');

const running=pid=>{ try { process.kill(pid,0); return true; } catch (error) { return error.code==='EPERM'; } };
const json=file=>readFile(file,'utf8').then(JSON.parse).catch(()=>({}));
/** Each dev server notes the build it serves, so removeOldPreviews can keep it. Until the build is named, nothing is removed. */
export async function claimPreview(cache) {
  const folder=join(cache,'.serving'), note=join(folder,process.pid+'-'+randomUUID()+'.json');
  await mkdir(folder,{recursive:true});
  await writeFile(note,'{}');
  return {
    async serving(directory) { await writeFile(note,JSON.stringify({directory,build:(await json(join(directory,'health.json'))).id})); },
    release:()=>rm(note,{force:true}),
  };
}
/** Every new day, pin or commit builds a new preview of about 30 MB. Removes those no running dev server serves, and builds that never finished. Returns how many it removed. */
export async function removeOldPreviews(cache) {
  const notes=join(cache,'.serving'), kept=new Map();
  for (const name of await readdir(notes)) {
    if (!running(Number.parseInt(name,10))) { await rm(join(notes,name),{force:true}); continue; }
    const {directory,build}=await json(join(notes,name));
    if (!directory) return 0;
    kept.set(directory,[...kept.get(directory) ?? [],build,(await json(join(directory,'health.json'))).id]);
  }
  const old=[], folders=async path=>(await readdir(path,{withFileTypes:true})).filter(entry=>entry.isDirectory()).map(entry=>entry.name);
  async function collect(path) {
    for (const name of await folders(path)) {
      const child=join(path,name), inUse=[...kept.keys()].some(directory=>(directory+sep).startsWith(child+sep));
      if (kept.has(path) && name==='assets') old.push(...(await folders(child)).filter(build=>!kept.get(path).includes(build)).map(build=>join(child,build)));
      else if (inUse) await collect(child);
      else if (child!==notes) old.push(child);
    }
  }
  await collect(cache);
  if (!old.length) return 0;
  // Moving comes first, because deleting takes seconds. A folder left here by an interrupted run is removed by the next one.
  const removed=await mkdtemp(join(cache,'.removed-'));
  for (const [index,path] of old.entries()) await rename(path,join(removed,String(index)));
  await rm(removed,{recursive:true,force:true});
  return old.length;
}

/** edition: a composed edition to publish, used by tests. local: a composed local edition, served to this computer only. */
export async function serve({edition=null,port=4179,dev=false,local=null,services=null}={}) {
  const revisionHeaders=previewRevisionHeaders(root);
  const claim=dev?await claimPreview(DEV_CACHE):null;
  const directory=await buildEdition({edition,local,dev,services:Boolean(services)});
  await claim?.serving(directory);
  if (JSON.stringify(revisionHeaders)!==JSON.stringify(previewRevisionHeaders(root))) throw Error('Dev source changed during build');
  const reviewInstance=process.env.AGENTIC_OS_REVIEW_INSTANCE;
  const policy=editionPolicy(local);
  const mode=dev?'report-only':'enforce';
  const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.txt':'text/plain'};
  const server=createServer(async(req,res)=>{
    try {
      if (local && req.headers.host !== '127.0.0.1:' + server.address().port) {
        res.writeHead(403).end(); return;
      }
      if (services && await services.handle(req,res)) return;
      if(!['GET','HEAD'].includes(req.method)) {res.writeHead(405,{Allow:'GET, HEAD'}).end(); return;}
      const url=new URL(req.url,'http://localhost');
      const name=decodeURIComponent(url.pathname);
      const file=resolve(directory,'.'+(name==='/'?'/index.html':name));
      if(!file.startsWith(directory+sep) || !types[extname(file)]) {res.writeHead(404).end();return;}
      const meta=await stat(file);
      if(!meta.isFile()) {res.writeHead(404).end();return;}
      const headers=new Headers({...revisionHeaders,...(reviewInstance?{'X-Agentic-Review-Instance':reviewInstance}:{}),
        'Content-Type':types[extname(file)],'X-Content-Type-Options':'nosniff',
        'Cache-Control':name.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'});
      setContentSecurityPolicy(headers,{mode,policy});
      res.writeHead(200,Object.fromEntries(headers));
      res.end(req.method==='HEAD'?undefined:await readFile(file));
    } catch(err) {if(!res.headersSent) res.writeHead(err.code==='ENOENT'?404:400);res.end();}
  });
  server.once('close',()=>claim?.release());
  await new Promise((done,reject)=>{server.once('error',reject); server.listen(port,'127.0.0.1',done);});
  const url='http://127.0.0.1:'+server.address().port;
  await services?.listen(url);
  console.log(url+' · '+(local?'Local edition':'Public output')+' · CSP '+mode);
  return {server,url};
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  stopIfRemoved();
  await serve({port:Number(process.env.PORT ?? 4188)});
}
