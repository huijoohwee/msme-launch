import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {ownerImport, workspace} from './owners.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const readGit = (revision, path) => execFileSync('git', ['-C', process.env.MSME_DATA_ROOT || join(workspace, 'agentic-data'),
  'show', revision + ':' + path], {maxBuffer: 1_000_000});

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

export function readMalaysiaManifest(pin, readAt = readGit) {
  if (!pin || !/^[a-f0-9]{40}$/.test(pin.revision) || !/^[a-f0-9]{64}$/.test(pin.manifestSha256))
    throw Error('invalid-malaysia-poi-pin');
  const bytes = readAt(pin.revision, pin.manifestPath);
  if (digest(bytes) !== pin.manifestSha256) throw Error('malaysia-poi-manifest-mismatch');
  const manifest = JSON.parse(bytes);
  if (manifest.schema !== 'agentic-data/dataset/v1' || manifest.id !== 'my-osm-poi' ||
      manifest.format !== 'geojson-parts' || !Array.isArray(manifest.parts)) throw Error('unexpected-malaysia-poi-dataset');
  return manifest;
}

export async function buildMalaysiaPoi(pin, directory, readAt = readGit) {
  const manifest = readMalaysiaManifest(pin, readAt);
  const {featureCentroid} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
  const target = join(directory, 'my-poi');
  await mkdir(target, {recursive:true});
  const tiles = new Map(), ids = new Set(), coarse = new Map();
  let count = 0;
  for (const part of manifest.parts) {
    if (!/^[a-z0-9-]+$/.test(part.id) || ids.has(part.id)) throw Error('invalid-malaysia-poi-part-id');
    ids.add(part.id);
    const raw = readAt(pin.revision, part.path);
    if (raw.length !== part.bytes || digest(raw) !== part.sha256) throw Error('malaysia-poi-part-mismatch: ' + part.id);
    const rows = projectPoiPart(JSON.parse(raw), featureCentroid);
    if (rows.length !== part.featureCount) throw Error('malaysia-poi-count-mismatch');
    for (const row of rows) {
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
  const parts = [], mediumParts = [], overviewParts = [];
  async function writeParts(rows, prefix, bounds, list) {
    for (let i = 0; i < rows.length; i += 700) {
      const id = prefix + '-' + Math.floor(i / 700);
      const output = Buffer.from(JSON.stringify(rows.slice(i, i+700)));
      if (output.length >= 500000) throw Error('malaysia-poi-part-budget');
      await writeFile(join(target, id + '.json'), output);
      list.push({id, bounds, sha256:digest(output)});
    }
  }
  for (const [key, {col,line,rows,medium}] of tiles) {
    const bounds = [col/2,line/2,(col+1)/2,(line+1)/2];
    await writeParts(rows, 'detail-' + key, bounds, parts);
    await writeParts([...medium.values()], 'medium-' + key, bounds, mediumParts);
  }
  await writeParts([...coarse.values()], 'overview', [-180,-90,180,90], overviewParts);
  const index = Buffer.from(JSON.stringify({schema:'msme-launch/my-poi-view/v1', count,
    attribution:manifest.attribution, parts, mediumParts, overviewParts}));
  if (index.length >= 500000) throw Error('malaysia-poi-index-budget');
  await writeFile(join(target, 'index.json'), index);
  return {sha256:digest(index), attribution:manifest.attribution, count, offline:['index.json', ...overviewParts.map(({id}) => id + '.json')]};
}
