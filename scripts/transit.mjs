import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ownerFile,root,workspace,extractAsset} from './owners.mjs';
import {validDay,singaporeDay} from '../src/launches.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// Files come from pinned commits, so an update to a neighbouring checkout never stops a local run.
// The operator may name another folder with MSME_TRANSIT_OWNERS, never other bytes.
const SHEETS = '0e788569f50132a1fda5bc147bf0e198a73d3dac';
const modules = {
  "agentic-geo/src/transit.mjs": "6dd0292e2a74d3916f8ff91afb19253ef81c6ad9ffecd208f4f7fe767db455c3",
  "agentic-gateway/connectors/open-data-sg-network.mjs": "0a13ea75becfa2ccbd8c96f66240fa34157f3cae4e177390571739759fd80a4d",
  "agentic-gateway/connectors/transit-feed.mjs": "259af9dec8b0a191bf7f08c69aeb024dc1a096b76d83d8b329883d6c11d1e61f",
  "agentic-sheets/sheets/csv.mjs": "826620f11353258ecf5e65cd58052bb90c87822af537780986e97c1041b060ab",
  "agentic-design-system/site/transit-control.mjs": "0405d439f2724678ea48e6531e49b7795425b90c2296b7845e7758791395edf9",
  "agentic-design-system/site/transit-control.css": "4b09db7a602c36b196037440c42f99eab77ac5c8a1e09ed5db697311ba9305a2",
};
function moduleBytes(file) {
  const [owner,...rest]=file.split('/'), path=rest.join('/'), folder=process.env.MSME_TRANSIT_OWNERS;
  if (folder && owner!=='agentic-design-system') return readFileSync(join(folder,file));
  if (owner!=='agentic-sheets') { extractAsset(owner,path); return readFileSync(ownerFile(owner,path)); }
  return execFileSync('git',['-C',join(workspace,owner),'show',SHEETS+':'+path],{maxBuffer:1_000_000});
}
function stage() {
  for (const name of ['open-data-sg-rail','open-data-catalog','open-data-http'])
    extractAsset('agentic-gateway','connectors/'+name+'.mjs');
  const dest=join(root,'.cache','owners','transit',sha(JSON.stringify(modules)));
  mkdirSync(dest,{recursive:true});
  const paths={};
  function put(name,bytes) {
    const path=join(dest,name);
    const temp=path+'.'+process.pid;
    writeFileSync(temp,bytes,{mode:0o600});
    renameSync(temp,path);
    paths[name]=path;
  }
  for (const [file,digest] of Object.entries(modules)) {
    const bytes=moduleBytes(file);
    if (sha(bytes)!==digest) throw Error('Transit owner digest mismatch for '+file);
    put(file.split('/').at(-1),bytes);
  }
  for (const name of ['open-data-sg-rail','open-data-catalog','open-data-http'])
    put(name+'.mjs',readFileSync(ownerFile('agentic-gateway','connectors/'+name+'.mjs')));
  put('core.mjs',readFileSync(ownerFile('agentic-geo','src/core.mjs')));
  return paths;
}

async function timetable(path,load,read) {
  const manifest=read(path,4096);
  const {source,licence,asOf,accessedOn,serviceDate,tables}=JSON.parse(manifest);
  if (![source,licence].every(v=>typeof v==='string' && v.trim() && v.length<160 && !/[\x00-\x1f]/.test(v)) ||
      !validDay(asOf) || !validDay(accessedOn) || asOf>accessedOn || accessedOn>singaporeDay() ||
      !tables || Array.isArray(tables)) throw Error('Invalid feed manifest');
  const files=readdirSync(dirname(path)).filter(f=>/\.txt$/i.test(f)).sort();
  if (!files.length || files.length>7 || JSON.stringify(files)!==JSON.stringify(Object.keys(tables).map(s=>s+'.txt').sort()))
    throw Error('Unexpected or missing feed files');
  const texts={};
  let limit=500000;
  for (const file of files) {
    const key=file.slice(0,-4);
    if (!/^[a-z]+(_[a-z]+)?$/.test(key)) throw Error('Invalid feed file');
    const bytes=read(join(dirname(path),file),limit);
    limit-=bytes.length;
    if (sha(bytes)!==tables[key]) throw Error('Feed digest mismatch for '+file);
    texts[key]=new TextDecoder('utf8',{fatal:true}).decode(bytes);
  }
  const {compileServiceDay}=await load('transit-feed.mjs');
  const {literalRecords}=await load('csv.mjs');
  const network=compileServiceDay(texts,serviceDate,literalRecords);
  network.credit={source,licence,asOf,accessedOn,inputSha256:sha(manifest)};
  return network;
}

export async function connectTransit(project,option,read) {
  if (!/^--(rail|gtfs)=.+/.test(option)) throw Error('Use --rail=exits.geojson or --gtfs=manifest.json');
  const paths=stage();
  const load=name=>import(pathToFileURL(paths[name]));
  const file=option.slice(7);
  const network=option.startsWith('--rail=')
    ? await (await load('open-data-sg-network.mjs')).singaporeRailNetwork(read(file,500000))
    : await timetable(file,load,read);
  const {indexTransit,transitAssumptions}=await load('transit.mjs');
  const graph=indexTransit(network);
  const {featureCollection:collection,provenance}=project;
  const links=[];
  for (const feature of collection.features) {
    const match=graph.nearby(feature.geometry.coordinates)[0] ?? null;
    feature.properties.access=match;
    if (match) links.push({source:feature.id,target:match.id});
  }
  if (!links.length) throw Error('No venue within walking range of a stop');
  const {createRecordRelation}=await import(pathToFileURL(ownerFile('agentic-base','src/record-links.mjs')));
  const relation=createRecordRelation({sources:collection.features.map(f=>f.id),targets:network.stops.map(s=>s.id),links});
  const used=network.stops.filter(s=>relation.to(s.id).length).length;
  collection.attribution.transit={...network.credit,kind:network.kind,maxWalkMeters:transitAssumptions.maxWalkMeters};
  collection.transit={stops:network.stops,routes:network.routes};
  const bytes=Buffer.from(JSON.stringify(collection));
  if (bytes.length>=500000) throw Error('Linked directory exceeds byte budget');
  Object.assign(provenance,{outputBytes:bytes.length,outputSha256:sha(bytes),transit:{
    kind:network.kind,stops:network.stops.length,edges:graph.edges.length,patterns:network.routes.length,
    linked:links.length,unlinked:collection.features.length-links.length,used,inputSha256:network.credit.inputSha256,
    ...(network.kind==='schedule'?{serviceDate:network.serviceDate,runs:network.runs.length,inactive:network.inactive}:
      {exits:network.credit.exits,withheld:network.credit.withheld}),
  }});
  return {...project,network,paths,walkSpeed:transitAssumptions.walkMetersPerMinute};
}

// A stop-only exchange keeps the on-device point reader independent of venue and timetable data.
export function transitCollection(network) {
  if (!network) throw Error('Choose a transit source for the stop export');
  const {kind,credit,routes,stops,serviceDate}=network;
  const result={type:'FeatureCollection',attribution:credit,
    transit:{schema:'transit-stops/v1',kind,routes,...(serviceDate?{serviceDate}:{})},
    features:stops.map(({id,name,coords,codes})=>({type:'Feature',id,
      properties:{name,category:'Transit',codes},geometry:{type:'Point',coordinates:coords}}))};
  if (Buffer.byteLength(JSON.stringify(result))>=500000) throw Error('Stop exchange exceeds byte budget');
  return result;
}

// Rehydrate the reviewed model without re-reading or re-matching source downloads.
export async function restoreRailTransit(project) {
  const {attribution, transit} = project.featureCollection;
  if (attribution?.transit?.kind !== 'model' || !transit?.stops?.length || !transit.routes?.length)
    throw Error('Expected reviewed rail model');
  const paths = stage();
  const {transitAssumptions} = await import(pathToFileURL(paths['transit.mjs']));
  return {...project, paths, walkSpeed:transitAssumptions.walkMetersPerMinute,
    network:{kind:'model', credit:attribution.transit, ...transit}};
}
