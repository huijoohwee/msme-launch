// Turn the pinned Malaysian dataset into the small view files the map, chat and agent tools read.
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {ID_SHARDS, VIEW_SCHEMA, idShard} from '../src/map-places.mjs';
import {ownerFile, ownerImport, pins, placeGroups, root} from './owners.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const DATASET = 'my-osm-poi';

export function projectPoiPart(collection, centroid) {
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) throw Error('invalid-malaysia-poi-part');
  return collection.features.map(({id, properties:p, geometry:g}) => {
    if (!id || !p?.name || !p.category || !['Point','Polygon','MultiPolygon'].includes(g?.type))
      throw Error('invalid-malaysia-poi');
    const point = g.type === 'Point' ? g.coordinates : centroid(g);
    if (point.length !== 2 || !point.every(Number.isFinite) || Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90)
      throw Error('invalid-malaysia-poi-coordinate');
    return [id, p.name, p.category, ...point];
  });
}

/** parts: the dataset's verified files. groups: the place groups a reader can filter by. */
export async function writeMapView({manifest, parts, centroid, states, groups = []}, directory) {
  await mkdir(directory, {recursive:true});
  const tiles = new Map(), ids = new Set(), coarse = new Map(), regions = [], codes = new Map();
  let count = 0;
  for (const {part, data} of parts) {
    const rows = projectPoiPart(data, centroid);
    if (rows.length !== part.featureCount) throw Error('malaysia-poi-count-mismatch');
    if (!codes.has(part.region)) {
      codes.set(part.region, regions.length);
      regions.push({code:part.region, name:data.features[0].properties.sourceArea?.state ?? 'Malaysia', records:0});
    }
    const region = codes.get(part.region);
    regions[region].records += rows.length;
    for (const row of rows) {
      if (ids.has(row[0])) throw Error('duplicate-malaysia-poi: ' + row[0]);
      ids.add(row[0]); row.push(region);
      const [, , , x, y] = row;
      const col = Math.floor(x * 2), line = Math.floor(y * 2), key = col + '-' + line;
      if (!tiles.has(key)) tiles.set(key, {col, line, rows:[], medium:new Map()});
      const tile = tiles.get(key);
      tile.rows.push(row);
      const mediumKey = Math.floor(x * 25) + '-' + Math.floor(y * 25);
      if (!tile.medium.has(mediumKey)) tile.medium.set(mediumKey, row);
      const coarseKey = Math.floor(x * 5) + '-' + Math.floor(y * 5);
      if (!coarse.has(coarseKey)) coarse.set(coarseKey, row);
    }
    count += rows.length;
  }
  if (count !== manifest.review.featureCount) throw Error('malaysia-poi-total-mismatch');
  const detail = [], mediumParts = [], overviewParts = [], shards = Array.from({length:ID_SHARDS}, () => ({}));
  async function save(name, value) {
    const output = Buffer.from(JSON.stringify(value));
    if (output.length >= 500000) throw Error('malaysia-poi-part-budget');
    await writeFile(join(directory, name + '.json'), output);
    return digest(output);
  }
  async function writeParts(rows, prefix, bounds, list) {
    for (let i = 0; i < rows.length; i += 700) {
      const id = prefix + '-' + Math.floor(i / 700), chunk = rows.slice(i, i+700);
      if (list === detail) for (const row of chunk) shards[idShard(row[0])][row[0]] = detail.length;
      list.push({id, bounds, sha256:await save(id, chunk), ...(list === detail ? {regions:[...new Set(chunk.map(row => row[5]))]} : {})});
    }
  }
  for (const [key, {col,line,rows,medium}] of tiles) {
    const bounds = [col/2,line/2,(col+1)/2,(line+1)/2];
    await writeParts(rows, 'detail-' + key, bounds, detail);
    await writeParts([...medium.values()], 'medium-' + key, bounds, mediumParts);
  }
  await writeParts([...coarse.values()], 'overview', [-180,-90,180,90], overviewParts);
  await save('states', states);
  const idFiles = await Promise.all(shards.map((shard, i) => save('ids-' + i, shard)));
  const sha256 = await save('index', {schema:VIEW_SCHEMA, count, withheld:manifest.review.withheldCount, attribution:manifest.attribution,
    regions, groups, parts:detail, mediumParts, overviewParts, idsSha256:digest(idFiles.join('\n'))});
  return {sha256, count, attribution:manifest.attribution, offline:['index.json', ...overviewParts.map(({id}) => id + '.json')]};
}

/** Built once for each pinned manifest and kept in the cache. Returns the folder and its summary. */
export async function mapView(data, cache = join(root, '.cache/map-places')) {
  const groups = await placeGroups();
  const key = data.manifestSha256(DATASET).slice(0, 20) + '-' + digest(VIEW_SCHEMA + JSON.stringify(groups) + pins['agentic-geo'] + writeMapView + projectPoiPart).slice(0, 8);
  const directory = join(cache, key), receipt = join(directory, 'view.json');
  if (!existsSync(receipt)) {
    const {featureCentroid} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
    await mkdir(dirname(directory), {recursive:true});
    const stage = await mkdtemp(directory + '.');
    try {
      const summary = await writeMapView({manifest:data.manifest(DATASET), parts:data.parts(DATASET), centroid:featureCentroid, groups,
        states:JSON.parse(await readFile(ownerFile('agentic-geo', 'data/my/administrative/states.json'), 'utf8'))}, join(stage, 'my-poi'));
      await writeFile(join(stage, 'view.json'), JSON.stringify(summary));
      try { await rename(stage, directory); } catch (error) { if (!['EEXIST','ENOTEMPTY'].includes(error.code)) throw error; }
    } finally { await rm(stage, {recursive:true, force:true}); }
  }
  return {directory:join(directory, 'my-poi'), ...JSON.parse(await readFile(receipt, 'utf8'))};
}
