import qrcode from 'qrcode-generator';
import {build as bundle} from 'esbuild';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {cp,mkdir,readFile,rename,writeFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {dirname,join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {formatContentSecurityPolicyHeader} from 'agentic-os/content-security-policy';
import {extractAsset,ownerFile,ownerImport,planningPack,prepareOwners,root} from './owners.mjs';
import {editionWalks} from '../web/walks.mjs';
import {publicEdition} from '../src/edition.mjs';
import {reviewSnapshot} from '../src/venues.mjs';
import {importVenues} from './import-venues.mjs';
import {hostOf, launchEdition, localEdition, withHost} from './edition.mjs';
import {routeIdentity} from './gateway.mjs';
import {venueStreets} from './streets.mjs';
import {restoreRailTransit} from './transit.mjs';
const require=createRequire(import.meta.url);
const mapRoot=dirname(require.resolve('maplibre-gl/package.json'));
// ML-N16: the one tile host of the opt-in online map (ML-F26), named with no wildcard.
export function editionPolicy(venues) {
  const tiles=venues ? '' : ' https://tiles.openfreemap.org';
  return `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'${tiles}; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
/** Without venues, the public output: the given edition or today's launches, always through the publication filter. */
export async function buildEdition({edition=null, venues=null, dev=false}={}) {
  if (edition && venues) throw Error('conflicting-editions');
  const streetInput=venues?.filter(arg=>arg.startsWith('--streets=')) ?? [];
  if (streetInput.length>1) throw Error('Use one street network');
  venues&&=venues.filter(arg=>!arg.startsWith('--streets='));
  prepareOwners();
  for (const path of ['site/panel-section.js','site/panel-section.css','site/skills-commands.css']) extractAsset('agentic-design-system',path);
  const areas=planningPack();
  const shared=venues?.[0] === '--shared';
  let staged, snapshot, host={};
  if (shared) {
    if (venues.length !== 1) throw Error('Shared edition takes no source overrides');
    const composed=await localEdition({inputs:streetInput.length ? {streets:streetInput[0].slice(10)} : {}});
    host=hostOf(composed);
    staged=await restoreRailTransit(host.centres);
    snapshot={...composed,review:{...reviewSnapshot(staged).review,malaysiaPoi:await host.mapPlaces.source()}};
  } else if (venues) {
    staged=await importVenues(venues[0],venues[1],areas,venues[2]);
    snapshot=reviewSnapshot(staged);
  } else {
    const chosen=edition ?? await launchEdition();
    host=hostOf(chosen);
    snapshot=withHost(publicEdition(chosen),host);
  }
  if (snapshot.review) {
    // The opening view is build data, so no venue is named in the shared browser code.
    snapshot.review.landing=snapshot.listings.find(row=>row.coords && row.name.startsWith('Maxwell Food Centre'))?.id;
    snapshot.review.planningAreas=areas.features.map(({properties:{name,region}})=>({name,region}));
  }
  const transit=staged?.network;
  if (transit) {
    snapshot.review.transit=true;
    const {estimateWalkingMinutes}=await ownerImport('agentic-geo','src/routes.mjs');
    const stops=new Map(transit.stops.map(stop=>[stop.id,stop.name]));
    for (const listing of snapshot.listings) if (listing.access) {
      const {id,meters}=listing.access;
      listing.access={id,meters,name:stops.get(id),minutes:estimateWalkingMinutes(meters,{metersPerMinute:staged.walkSpeed})};
    }
  }
  const {decodePolyline6ToLngLatPairs}=await ownerImport('agentic-geo','src/routes.mjs');
  const {geographicBounds,sphericalDistanceMeters}=await ownerImport('agentic-geo','src/core.mjs');
  const paths=venues ? [] : editionWalks(host.walks ?? [],snapshot.listings,decodePolyline6ToLngLatPairs,sphericalDistanceMeters);
  const streets=venues && !shared ? streetInput.length ? await venueStreets(streetInput[0].slice(10)) : null : host.network ?? null;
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
  const malaysiaAreas=JSON.parse(await readFile(ownerFile('agentic-geo','data/my/explorer.json')));
  const singapore=JSON.parse(await readFile(ownerFile('agentic-geo','data/land/singapore.json')));
  const malaysia=JSON.parse(await readFile(ownerFile('agentic-geo','data/land/malaysia.json')));
  const land={type:'FeatureCollection',features:[singapore.land,malaysia]};
  const bounds=geographicBounds([...singapore.land.geometry.coordinates.flat(1),...malaysia.geometry.coordinates.flat(2)]);
  const directory={...singapore,land,areas,bounds};
  const editionPath=venues ? ['venue-review',staged.provenance.outputSha256] : edition ? ['fixture',snapshot.digest] : ['live'];
  const dist=join(root,dev?'.cache/dev':venues||edition?'.cache':'dist',...editionPath);
  await mkdir(join(dist,'assets'),{recursive:true});
  const tmp=await mkdtemp(join(dist,'assets','.building-'));
  try {
    const common={absWorkingDir:root, bundle:true, minify:true,format:'esm',splitting:true,target:'es2022',outdir:tmp,
      chunkNames:'chunk-[hash]',metafile:true,legalComments:'eof',
      tsconfigRaw:{compilerOptions:{useDefineForClassFields:false}},
      alias:{
        ...(transit ? {
          'transit-preview':join(root,'web/transit.mjs'),
          'transit-theme':join(root,'web/transit.css'),
          'reach-engine':staged.paths['transit.mjs'],
          'transit-controls':staged.paths['transit-control.mjs'],
          'transit-controls-style':staged.paths['transit-control.css'],
        } : {}),
        'map-engine':join(mapRoot,'src/index.ts'),'map-style':join(mapRoot,'dist/maplibre-gl.css'),
        'dashboard-owner':ownerFile('agentic-design-system','site/dashboard.mjs'),
        'calendar-owner':ownerFile('agentic-design-system','site/calendar.mjs'),
        'dropdown-owner':ownerFile('agentic-design-system','site/native-select.js'),
        'menu-owner':ownerFile('agentic-design-system','site/dropdown-menu.js'),
        'base-browser-view':ownerFile('agentic-base','packages/views-react/dist/browser-data-view.js'),
        'record-links-owner':ownerFile('agentic-base','src/record-links.mjs'),
        'bottom-sheet-owner':ownerFile('agentic-design-system','site/bottom-sheet.js'),
        'floating-panel-owner':ownerFile('agentic-design-system','site/floating-panel.js'),
        'panel-section-owner':ownerFile('agentic-design-system','site/panel-section.js'),
        'design-icons':ownerFile('agentic-design-system','site/toolbar-icons.js'),
        'gateway-owner':ownerFile('agentic-gateway','resolver.mjs'),
        'map-panel-owner':ownerFile('agentic-design-system','site/map-panel.js'),
        'annotation-targets-owner':ownerFile('agentic-design-system','site/annotation-targets.js'),
        'map-panel-style':ownerFile('agentic-design-system','site/map-panel.css'),
        'collection-layout-owner':ownerFile('agentic-design-system','site/collection-layout.js'),
        'geo-views':ownerFile('agentic-geo','src/views.mjs'),
        'malaysia-admin-owner':ownerFile('agentic-geo','src/malaysia-administrative.mjs'),
        'svg-view':ownerFile('agentic-geo','src/svg-view.mjs'),
        'directory-style':ownerFile('agentic-geo','src/directory-view.mjs'),
        'directory-boundaries':ownerFile('agentic-geo','src/directory-boundaries.mjs'),
        'geo-owner':ownerFile('agentic-geo','src/core.mjs'),
        'geo-routes':ownerFile('agentic-geo','src/routes.mjs'),
        'street-routing':ownerFile('agentic-geo','src/routing.mjs'),
        'boundaries-owner':ownerFile('agentic-geo','src/boundaries.mjs'),
        ...Object.fromEntries(Object.entries({'shared-profile':'vendor/shared-ui-profile','shared-type':'vendor/typography','graph-profile':'vendor/graph-profile','base-profile':'vendor/base-profile','shared-collection':'collection-layout','shared-panel':'floating-panel','shared-section':'panel-section','shared-panel-tabs':'skills-commands','shared-calendar':'calendar'})
          .map(([key,file])=>[key,ownerFile('agentic-design-system','site/'+file+'.css')]))},
      plugins:[{name:'owner-inputs',setup(ctx){
        if (!transit) {
          ctx.onResolve({filter:/^transit-(preview|theme)$/},args=>({path:args.path,namespace:'disabled'}));
          ctx.onLoad({filter:/.*/,namespace:'disabled'},args=>args.path==='transit-theme'
            ? {loader:'css',contents:''} : {loader:'js',contents:'export function createRailReach(){throw Error("No transit source")}'} );
        }
        const generated={'transit-network':transit,'edition-data':{...snapshot,reviewCodes},'edition-walks':paths,'edition-streets':streets,'route-identity':identity,'singapore-directory':directory,'malaysia-area-data':malaysiaAreas};
        ctx.onResolve({filter:/^(transit-network|edition-data|edition-walks|edition-streets|singapore-directory|malaysia-area-data|route-identity)$/},args=>({path:args.path,namespace:'generated'}));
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
    const malaysia = shared ? await host.mapView() : null;
    if (malaysia) await cp(malaysia.directory,join(tmp,'my-poi'),{recursive:true});
    const template=await readFile(join(root,'web/index.html'),'utf8');
    const swSource=await readFile(join(root,'web/sw.js'),'utf8');
    const outputs=result.metafile.outputs;
    const initial=new Set();
    function add(path) {
      if(initial.has(path)) return;
      initial.add(path);
      for(const dep of outputs[path]?.imports ?? []) if(dep.kind!=='dynamic-import' && !dep.external) add(dep.path);
    }
    const appEntry=relative(root,join(tmp,'app.js'));
    add(appEntry); add(relative(root,join(tmp,'style.css')));
    const offline=new Set(initial);
    const visited=new Set();
    function addOffline(path) {
      if (visited.has(path) || !outputs[path]) return;
      visited.add(path); offline.add(path);
      for (const dep of outputs[path].imports ?? []) if (!dep.external) addOffline(dep.path);
    }
    const panelEntry=Object.entries(outputs).find(([,output])=>output.entryPoint?.endsWith('/site/floating-panel.js'));
    if (!panelEntry) throw Error('Missing offline floating panel entry');
    addOffline(panelEntry[0]);
    const walksEntry=Object.entries(outputs).find(([,output])=>output.entryPoint==='generated:edition-walks');
    if (!walksEntry) throw Error('Missing offline saved-walk entry');
    addOffline(walksEntry[0]);
    // Offline map browsing must work on the first visit, including lazy Malaysia district packs.
    for (const entry of ['web/map.mjs','web/malaysia-areas.mjs','web/journeys.mjs']) {
      const output = Object.entries(outputs).find(([, item]) => item.entryPoint === entry);
      if (!output) throw Error('Missing offline map entry: ' + entry);
      addOffline(output[0]);
    }
    for (const file of ['site/map-panel.js','site/bottom-sheet.js']) {
      const entry = ownerFile('agentic-design-system', file);
      const output = Object.entries(outputs).find(([, item]) =>
        item.entryPoint && resolve(root, item.entryPoint) === resolve(entry));
      if (!output) throw Error('Missing offline map control: ' + file);
      addOffline(output[0]);
    }
    for (const path of Object.keys(outputs)) {
      if (/\/(map-view\.css|maplibre-gl-worker\.js)$/.test(path)) addOffline(path);
    }
    if (malaysia) {
      const output = Object.entries(outputs).find(([, item]) => item.entryPoint === 'web/malaysia-poi.mjs');
      if (!output) throw Error('Missing offline Malaysia POI entry');
      addOffline(output[0]);
    }
    if (transit) {
      if (!Object.values(outputs).some(output=>output.entryPoint==='web/transit.mjs')) throw Error('Missing offline transit entry');
      // A transit bookmark opens the shared directory, map and controls on a first offline visit.
      addOffline(appEntry);
      offline.add(relative(root,join(tmp,'planning-area-table.css')));
    }
    const cached=Array.from(offline,path=>relative(tmp,resolve(root,path))).sort();
    // Cache membership and the HTML response headers are part of the build identity.
    const id=hash([template,swSource,...(dev?['local-dev']:[]),...(venues?[editionPolicy(venues)]:[]),
      ...chunks.map(([n,b])=>n+':'+hash(b)),...(malaysia ? [malaysia.sha256] : []),...cached].join('\n')).slice(0,20);
    const base='assets/'+id+'/';
    const html=template.replace('./app.js','./'+base+'app.js').replace('./style.css','./'+base+'style.css');
    const core=[base+'index.html',...cached.map(name=>base+name),...(malaysia?.offline ?? []).map(name=>base+'my-poi/'+name)];
    const initialBytes=gzipSync(html).length+Array.from(initial,path=>gzipSync(chunks.find(([n])=>n===relative(tmp,resolve(root,path)))[1]).length).reduce((a,b)=>a+b,0);
    if(initialBytes>200000) throw Error('initial-load-budget');
    const packageNames=new Set(['maplibre-gl']);
    for (const path of Object.keys(result.metafile.inputs)) {
      const match=path.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/); if(match) packageNames.add(match[1]);
    }
    const notices=['Singapore land geometry: Natural Earth (public domain), distributed in world-atlas 2.0.2.',
      'Malaysia boundaries: generalized from Department of Statistics Malaysia (DOSM) geodata under the DOSM Open Data License. Reference and limitations: https://github.com/huijoohwee/agentic-geo/blob/86fcf02919d040f64efb741d40272cd161174d4d/docs/malaysia-administrative.md',
      'Contains simplified Master Plan 2019 Planning Area Boundary (No Sea), Urban Redevelopment Authority, accessed 2026-12-03. Source https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view · Singapore Open Data Licence https://data.gov.sg/open-data-licence'];
    if (venues) {
      const {source,sourceUrl,licence,licenceUrl,accessedOn}=snapshot.review.attribution;
      notices.push([source,sourceUrl,'accessed',accessedOn,licence,licenceUrl].filter(Boolean).join(' '));
      if (malaysia) { const a=malaysia.attribution; notices.push([a.credit,a.attributionUrl,a.sourceUrl,a.licence,a.licenceUrl,a.changes].join(' ')); }
      const units=snapshot.review.attribution.units;
      if (units) notices.push([units.source,units.sourceUrl,'accessed',units.accessedOn,units.licence,units.licenceUrl].join(' '));
    }
    if (transit) {
      const c=transit.credit;
      notices.push([c.source,c.sourceUrl,c.networkUrl,'accessed',c.accessedOn,c.licence,c.licenceUrl].filter(Boolean).join(' '));
    }
    for(const owner of ['agentic-base','agentic-design-system','agentic-geo','agentic-gateway','agentic-commerce-os']) notices.push(owner+'\n'+await readFile(ownerFile(owner,'LICENSE'),'utf8'));
    if (paths.length) notices.push('Walking paths © OpenStreetMap contributors, ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/). Saved FOSSGIS OSRM foot routes. Source data: https://github.com/huijoohwee/msme-launch/blob/main/data/walks.json');
    if (streets) notices.push(['Street network',streets.id,streets.sourceDate,streets.attribution,streets.licence].join(' · '));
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
    await publish('_headers','/*\n'+formatContentSecurityPolicyHeader('enforce',editionPolicy(venues))+'\n  X-Content-Type-Options: nosniff\n');
    await publish('health.json',JSON.stringify({id,day:snapshot.day}));
    await publish('index.html',html);
    await publish('sw.js',swSource.replaceAll('BUILD_ID',JSON.stringify(id)).replace('CORE',JSON.stringify(core)));
    console.log(JSON.stringify({edition:shared?'local':venues?'review':'public',day:snapshot.day,...(snapshot.digest?{digest:snapshot.digest}:{}),listings:snapshot.listings.length,initialGzipBytes:initialBytes,largestChunk:Math.max(...chunks.map(([,b])=>b.length)),build:id}));
    return dist;
  } finally { await rm(tmp,{recursive:true,force:true}); }
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  if (process.argv.includes('--sample')) { console.error('--sample was removed. Fictional businesses load only in automated tests.'); process.exit(1); }
  await buildEdition();
}
