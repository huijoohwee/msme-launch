import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {root, workspace} from './owners.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const pinFile = join(root, 'data/shared-data.json');

export const sharedPin = () => JSON.parse(readFileSync(pinFile, 'utf8'));

export function readSharedProject({pin = sharedPin(),
  readAt = (revision, path) => execFileSync('git', ['-C',
    process.env.MSME_DATA_ROOT || join(workspace, 'agentic-data'), 'show', revision + ':' + path],
    {maxBuffer: 1_000_000})} = {}) {
  if (pin.schema !== 'msme-launch/shared-data/v1' || !/^[a-f0-9]{40}$/.test(pin.revision))
    throw Error('Invalid shared data pin');
  const manifestBytes = readAt(pin.revision, pin.manifestPath);
  if (hash(manifestBytes) !== pin.manifestSha256) throw Error('Shared data manifest mismatch');
  const manifest = JSON.parse(manifestBytes);
  if (manifest.schema !== 'agentic-data/dataset/v1' || manifest.id !== 'sg-hawker-centres' ||
      manifest.format !== 'geojson') throw Error('Unexpected shared dataset');
  const bytes = readAt(pin.revision, manifest.path);
  if (bytes.length !== manifest.bytes || bytes.length >= 500_000 || hash(bytes) !== manifest.sha256)
    throw Error('Shared data content mismatch');
  const featureCollection = JSON.parse(bytes);
  if (featureCollection.type !== 'FeatureCollection' || !Array.isArray(featureCollection.features) ||
      featureCollection.features.length !== manifest.review.pointCount ||
      featureCollection.attribution?.transit?.kind !== 'model' || !featureCollection.transit)
    throw Error('Expected reviewed rail model directory');
  return {featureCollection, provenance:{...manifest.review, outputSha256:manifest.sha256}};
}
