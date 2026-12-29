import {createHash} from 'node:crypto';
import {openSync, closeSync, fstatSync, readSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ownerImport, planningPack, prepareVenueOwners, root} from './owners.mjs';
import {reviewVenues} from '../src/venues.mjs';

function boundedFile(path, limit) {
  const fd = openSync(path, 'r');
  try {
    const stat = fstatSync(fd), {size} = stat;
    if (!stat.isFile() || size < 1 || size >= limit) throw Error('invalid-venue-file-size');
    const bytes = Buffer.alloc(size + 1);
    let offset = 0;
    while (offset <= size) {
      const n = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (!n) break;
      offset += n;
    }
    if (offset !== size) throw Error('venue-file-changed');
    return bytes.subarray(0, size);
  } finally { closeSync(fd); }
}

function stallSource(file) {
  const manifest = JSON.parse(boundedFile(join(root,'data/venues/acra.json'),4096));
  return {manifest, bytes:boundedFile(file,500_000)};
}

export async function importVenues(file, manifestFile, pack, transit) {
  if (/^--(rail|gtfs)=/.test(manifestFile)) {
    if (transit) throw Error('Only one transit source allowed');
    transit=manifestFile;
    manifestFile=undefined;
  }
  prepareVenueOwners(!pack);
  if (!file) throw Error('Provide a local GeoJSON file and optionally a reviewed directory manifest.');
  const geo = await ownerImport('agentic-geo','src/local-poi.mjs');
  const boundaries = await ownerImport('agentic-geo','src/boundaries.mjs');
  const catalog = await ownerImport('agentic-gateway','connectors/open-data-catalog.mjs');
  const withStalls = manifestFile?.startsWith('--stalls=');
  const stalls = withStalls ? stallSource(manifestFile.slice('--stalls='.length)) : undefined;
  if (withStalls) manifestFile = undefined;
  const manifest = JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(
    boundedFile(manifestFile || join(root,'data/venues/nea.json'), 4096)));
  if (manifestFile && manifest.profile !== 'directory') throw Error('custom-source-must-use-directory-profile');
  const areas = boundaries.createSgPlanningAreaIndex(pack ?? planningPack());
  const project=await reviewVenues(boundedFile(file, geo.LOCAL_POI_MAX_BYTES), manifest, {geo, catalog, areas}, stalls);
  if (!transit) return project;
  const {connectTransit}=await import('./transit.mjs');
  return connectTransit(project,transit,boundedFile);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const stops=process.argv.at(-1)==='--stops';
  const args=process.argv.slice(2,stops?-1:undefined);
  if (args.length>3) throw Error('Unexpected argument');
  const result = await importVenues(args[0],args[1],undefined,args[2]);
  const json=JSON.stringify(stops ? await (await import('./transit.mjs')).transitCollection(result.network) : result.featureCollection);
  console.error(JSON.stringify({...result.provenance, excluded:result.excluded,...(stops?{
    scope:'transit-stops/v1',pointCount:result.network.stops.length,outputBytes:Buffer.byteLength(json),
    outputSha256:createHash('sha256').update(json).digest('hex'),
  }:{})}));
  process.stdout.write(json);
}
