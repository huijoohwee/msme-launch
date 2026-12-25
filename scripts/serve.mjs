import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setContentSecurityPolicy} from 'agentic-os/content-security-policy';
import {previewRevisionHeaders} from 'agentic-os/dev-release';
import {root} from './owners.mjs';
import {buildEdition,editionPolicy} from './build.mjs';

/** edition: a composed edition to publish, used by tests. venues: the local edition or a curator's own venue file. */
export async function serve({edition=null,port=4179,dev=false,venues=null}={}) {
  const revisionHeaders=previewRevisionHeaders(root);
  const directory=await buildEdition({edition,venues,dev});
  if (JSON.stringify(revisionHeaders)!==JSON.stringify(previewRevisionHeaders(root))) throw Error('Dev source changed during build');
  const reviewInstance=process.env.AGENTIC_OS_REVIEW_INSTANCE;
  const policy=editionPolicy(venues);
  const mode=dev?'report-only':'enforce';
  const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.txt':'text/plain'};
  const server=createServer(async(req,res)=>{
    try {
      if (venues && req.headers.host !== '127.0.0.1:' + server.address().port) {
        res.writeHead(403).end(); return;
      }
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
  await new Promise((done,reject)=>{server.once('error',reject); server.listen(port,'127.0.0.1',done);});
  const url='http://127.0.0.1:'+server.address().port;
  console.log(url+' · '+(venues?.[0]==='--shared'?'Local edition':venues?'Local venue review':'Public output')+' · CSP '+mode);
  return {server,url};
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  if (process.argv.includes('--sample')) { console.error('--sample was removed. Fictional businesses load only in automated tests.'); process.exit(1); }
  const venues=process.argv[2]==='--venues' ? process.argv.slice(3) : null;
  if (venues?.some(arg => /^--(?:rail|gtfs)=/.test(arg))) throw Error('Use npm run dev for local transit previews.');
  if (venues && (venues.length < 1 || venues.length > 2)) throw Error('Use preview:venues -- file.geojson [manifest.json | --stalls=file.json]');
  await serve({venues,port:Number(process.env.PORT ?? (venues ? 4189 : 4188))});
}
