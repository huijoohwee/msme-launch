import qrcode from 'qrcode-generator';
import {build as bundle} from 'esbuild';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {mkdir,readFile,rename,writeFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {dirname,join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {formatContentSecurityPolicyHeader} from 'agentic-os/content-security-policy';
import {ownerFile,ownerImport,prepareOwners,root} from './owners.mjs';
import {editionWalks} from '../web/walks.mjs';
import {snapshotFor} from './snapshot.mjs';
import {routeIdentity} from './gateway.mjs';
const require=createRequire(import.meta.url);
const mapRoot=dirname(require.resolve('maplibre-gl/package.json'));
// ML-N16: the one tile host of the opt-in online map (ML-F26), named with no wildcard.
export const policy="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://tiles.openfreemap.org; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function buildEdition(sample=false) {
  prepareOwners();
  const snapshot=await snapshotFor(sample);
  const {walks}=JSON.parse(await readFile(join(root,'data',sample?'sample-walks.json':'walks.json'),'utf8'));
  const {decodePolyline6ToLngLatPairs}=await ownerImport('agentic-geo','src/routes.mjs');
  const {sphericalDistanceMeters}=await ownerImport('agentic-geo','src/core.mjs');
  const paths=editionWalks(walks,snapshot.listings,decodePolyline6ToLngLatPairs,sphericalDistanceMeters);
  const reviewCodes = Object.fromEntries(snapshot.listings.filter(row => row.reviewUrl).map(row => {
    const code = qrcode(0, 'M');
    code.addData(row.reviewUrl);
    code.make();
    return [row.id, code.createDataURL(3, 12)];
  }));
  const identity=routeIdentity();
  const graph=JSON.parse(await readFile(ownerFile('agentic-graph','canvas/package.json')));
  if(graph.devDependencies?.['maplibre-gl']!==require('maplibre-gl/package.json').version &&
     graph.dependencies?.['maplibre-gl']!==require('maplibre-gl/package.json').version) throw Error('graph-map-engine-pin-mismatch');
  const sg = path => ownerFile('agentic-geo','data/sg/planning-areas/'+path);
  const areas = await readFile(sg('planning-areas.geojson'));
  const regionManifest = JSON.parse(await readFile(sg('manifest.json')));
  if (hash(areas)!==regionManifest.artifact.sha256) throw Error('planning-area-owner-digest-mismatch');
  const directory = {...JSON.parse(await readFile(ownerFile('agentic-geo','data/land/singapore.json'))),
    areas:JSON.parse(areas)};
  const dist=join(root,sample?'dist/sample':'dist/live');
  await mkdir(join(dist,'assets'),{recursive:true});
  const tmp=await mkdtemp(join(dist,'assets','.building-'));
  try {
    const common={absWorkingDir:root, bundle:true, minify:true,format:'esm',splitting:true,target:'es2022',outdir:tmp,
      chunkNames:'chunk-[hash]',metafile:true,legalComments:'eof',
      tsconfigRaw:{compilerOptions:{useDefineForClassFields:false}},
      alias:{'map-engine':join(mapRoot,'src/index.ts'),'map-style':join(mapRoot,'dist/maplibre-gl.css'),
        'dashboard-owner':ownerFile('agentic-design-system','site/dashboard.mjs'),
        'calendar-owner':ownerFile('agentic-design-system','site/calendar.mjs'),
        'dropdown-owner':ownerFile('agentic-design-system','site/native-select.js'),
        'base-browser-view':ownerFile('agentic-base','packages/views-react/dist/browser-data-view.js'),
        'record-links-owner':ownerFile('agentic-base','src/record-links.mjs'),
        'bottom-sheet-owner':ownerFile('agentic-design-system','site/bottom-sheet.js'),
        'design-icons':ownerFile('agentic-design-system','site/toolbar-icons.js'),
        'gateway-owner':ownerFile('agentic-gateway','resolver.mjs'),
        'map-panel-owner':ownerFile('agentic-design-system','site/map-panel.js'),
        'map-panel-style':ownerFile('agentic-design-system','site/map-panel.css'),
        'geo-views':ownerFile('agentic-geo','src/views.mjs'),
        'svg-view':ownerFile('agentic-geo','src/svg-view.mjs'),
        'directory-style':ownerFile('agentic-geo','src/directory-view.mjs'),
        'geo-owner':ownerFile('agentic-geo','src/core.mjs'),
        ...(existsSync(ownerFile('agentic-geo','src/boundaries.mjs'))?{'boundaries-owner':ownerFile('agentic-geo','src/boundaries.mjs')}:{}),
        ...Object.fromEntries(Object.entries({'shared-profile':'vendor/shared-ui-profile','shared-type':'vendor/typography','graph-profile':'vendor/graph-profile','base-profile':'vendor/base-profile','shared-collection':'collection-layout','shared-panel':'floating-panel','shared-calendar':'calendar'})
          .map(([key,file])=>[key,ownerFile('agentic-design-system','site/'+file+'.css')]))},
      plugins:[{name:'owner-inputs',setup(ctx){
        const generated={'edition-data':{...snapshot,reviewCodes},'edition-walks':paths,'route-identity':identity,'singapore-directory':directory};
        if(!existsSync(ownerFile('agentic-geo','src/boundaries.mjs'))) {
          ctx.onResolve({filter:/^boundaries-owner$/},()=>({path:'boundaries-owner',namespace:'generated-esm'}));
          ctx.onLoad({filter:/.*/,namespace:'generated-esm'},()=>({loader:'js',contents:'export const createSgPlanningAreaIndex=null;'}));
        }
        ctx.onResolve({filter:/^(edition-data|edition-walks|singapore-directory|route-identity)$/},args=>({path:args.path,namespace:'generated'}));
        ctx.onLoad({filter:/.*/,namespace:'generated'},args=>({loader:'json',contents:JSON.stringify(generated[args.path])}));
      }}]};
    // Give the bundler shared entry points for the renderer, style and painter instead of shipping a monolith.
    const result=await bundle({...common,entryPoints:{
      app:'web/app.mjs',style:'web/directory.css','map-view':'web/map.mjs',
      'map-painter':join(mapRoot,'src/render/painter.ts'),'map-style-core':join(mapRoot,'src/style/style.ts'),
      'maplibre-gl-worker':join(mapRoot,'src/source/worker.ts'),
      'map-expression':require.resolve('@maplibre/maplibre-gl-style-spec'),
      'map-shaders':join(mapRoot,'src/shaders/shaders.ts')
    }});
    await writeFile(join(tmp,'planning-area-table.css'),await readFile(ownerFile('agentic-base','packages/views-react/dist/browser-data-view.css')));
    const names=(await readdir(tmp)).sort();
    const chunks=await Promise.all(names.map(async name=>[name,await readFile(join(tmp,name))]));
    const oversize=chunks.filter(([,b])=>b.length>=500000);
    if(oversize.length) throw Error('chunk-budget: '+oversize.map(([n,b])=>n+' '+b.length));
    const template=await readFile(join(root,'web/index.html'),'utf8');
    const swSource=await readFile(join(root,'web/sw.js'),'utf8');
    const id=hash([template,swSource,...chunks.map(([n,b])=>n+':'+hash(b))].join('\n')).slice(0,20);
    const base='assets/'+id+'/';
    const html=template.replace('./app.js','./'+base+'app.js').replace('./style.css','./'+base+'style.css');
    const outputs=result.metafile.outputs;
    const initial=new Set();
    function add(path) {
      if(initial.has(path)) return;
      initial.add(path);
      for(const dep of outputs[path]?.imports ?? []) if(dep.kind!=='dynamic-import') add(dep.path);
    }
    add(relative(root,join(tmp,'app.js'))); add(relative(root,join(tmp,'style.css')));
    const core=[base+'index.html',...Array.from(initial,path=>base+relative(tmp,resolve(root,path)))];
    const initialBytes=gzipSync(html).length+Array.from(initial,path=>gzipSync(chunks.find(([n])=>n===relative(tmp,resolve(root,path)))[1]).length).reduce((a,b)=>a+b,0);
    if(initialBytes>200000) throw Error('initial-load-budget');
    const packageNames=new Set(['maplibre-gl']);
    for (const path of Object.keys(result.metafile.inputs)) {
      const match=path.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/); if(match) packageNames.add(match[1]);
    }
    const notices=['Singapore land geometry: Natural Earth (public domain), distributed in world-atlas 2.0.2.',
      'Contains simplified Master Plan 2019 Planning Area Boundary (No Sea), Urban Redevelopment Authority, accessed 2026-12-03. Source https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view · Singapore Open Data Licence https://data.gov.sg/open-data-licence'];
    for(const owner of ['agentic-base','agentic-design-system','agentic-geo','agentic-gateway','agentic-commerce-os']) notices.push(owner+'\n'+await readFile(ownerFile(owner,'LICENSE'),'utf8'));
    if (paths.length) notices.push('Walking paths © OpenStreetMap contributors, ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/). Saved FOSSGIS OSRM foot routes. Source data: https://github.com/huijoohwee/msme-launch/blob/main/data/'+(sample?'sample-walks.json':'walks.json'));
    notices.push(await readFile(ownerFile('agentic-design-system','site/THIRD-PARTY-NOTICES.txt'),'utf8'));
    for(const name of packageNames) {
      const dir=join(root,'node_modules',name);
      const file=(await readdir(dir)).find(f=>/^licen[cs]e(?:$|\.)/i.test(f));
      if(file) notices.push(name+'\n'+await readFile(join(dir,file),'utf8'));
    }
    await writeFile(join(tmp,'index.html'),html);
    const dest=join(dist,base);
    try { await rename(tmp,dest); } catch(err){if(!['EEXIST','ENOTEMPTY'].includes(err.code)) throw err;}
    async function publish(name,bytes) {
      const stage=join(dist,'.'+name+'.'+process.pid+'.tmp'); await writeFile(stage,bytes); await rename(stage,join(dist,name));
    }
    await publish('NOTICE.txt',notices.join('\n\n'));
    await publish('_headers','/*\n'+formatContentSecurityPolicyHeader('enforce',policy)+'\n  X-Content-Type-Options: nosniff\n');
    await publish('health.json',JSON.stringify({id,day:snapshot.day}));
    await publish('index.html',html);
    await publish('sw.js',swSource.replaceAll('BUILD_ID',JSON.stringify(id)).replace('CORE',JSON.stringify(core)));
    console.log(JSON.stringify({edition:sample?'sample':'live',day:snapshot.day,listings:snapshot.listings.length,initialGzipBytes:initialBytes,largestChunk:Math.max(...chunks.map(([,b])=>b.length)),build:id}));
    return dist;
  } finally { await rm(tmp,{recursive:true,force:true}); }
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) await buildEdition(process.argv.includes('--sample'));
