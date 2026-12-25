// Read reviewed datasets at the pinned Agentic Data commit, through that repository's own reader (E6).
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {root, workspace} from './owners.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const pinFile = join(root, 'data/shared-data.json');
const READER = 'src/index.mjs', CATALOG = 'catalog.json';

export function sharedPin(value = JSON.parse(readFileSync(pinFile, 'utf8'))) {
  if (value.schema !== 'msme-launch/shared-data/v2' || !/^[a-f0-9]{40}$/.test(value.revision ?? '') || !value.datasets ||
      !Object.values(value.datasets).every(item => /^[a-f0-9]{64}$/.test(item.manifestSha256 ?? ''))) throw Error('Invalid shared data pin');
  return value;
}

/** Thrown when the private repository or its pinned commit is missing. The commands stop here and never fall back to fictional places. */
export class SharedDataUnavailable extends Error {
  constructor(revision, repository) {
    super('Agentic Data is needed for the local edition and was not found. Expected commit ' + revision.slice(0, 7) + ' in ' + repository +
      '. Clone or fetch the private agentic-data repository beside this one, or set MSME_DATA_ROOT. No fictional places are shown in its place.');
    this.code = 'agentic-data-unavailable';
  }
}

export async function openSharedData({pin = sharedPin(), repository = process.env.MSME_DATA_ROOT || join(workspace, 'agentic-data'),
  cache = join(root, '.cache/owners/agentic-data', pin.revision)} = {}) {
  const git = args => execFileSync('git', ['-C', repository, ...args], {maxBuffer: 1_000_000, stdio: ['ignore', 'pipe', 'ignore']});
  try { git(['cat-file', '-e', pin.revision + '^{commit}']); } catch { throw new SharedDataUnavailable(pin.revision, repository); }
  // Files are copied once per pinned commit. The reader checks each data file's digest every time it is read.
  function save(path, bytes) {
    const target = resolve(cache, path), stage = target + '.' + process.pid + '.tmp';
    if (!target.startsWith(resolve(cache) + sep)) throw Error('Invalid dataset path');
    mkdirSync(dirname(target), {recursive: true});
    writeFileSync(stage, bytes); renameSync(stage, target);
    return target;
  }
  const extract = path => save(path, git(['show', pin.revision + ':' + path]));
  /** Copy many data files with one Git process. Starting one for each of 324 files took most of a preview's start-up time. */
  function extractAll(paths) {
    const missing = paths.filter(path => !existsSync(resolve(cache, path)));
    for (let i = 0; i < missing.length; i += 64) {
      const batch = missing.slice(i, i + 64);
      const output = execFileSync('git', ['-C', repository, 'cat-file', '--batch'], {maxBuffer: 64 * 500_000 + 65_536,
        input: batch.map(path => pin.revision + ':' + path + '\n').join(''), stdio: ['pipe', 'pipe', 'ignore']});
      let at = 0;
      for (const path of batch) {
        const end = output.indexOf(10, at), size = Number(/^[a-f0-9]+ blob (\d+)$/.exec(output.toString('latin1', at, end))?.[1]);
        if (!Number.isSafeInteger(size)) throw Error('Shared data file is missing: ' + path);
        save(path, output.subarray(end + 1, end + 1 + size));
        at = end + 2 + size;
      }
    }
  }
  const catalog = JSON.parse(readFileSync(extract(CATALOG)));
  const reader = await import(pathToFileURL(extract(READER)));
  function manifest(id) {
    const expected = pin.datasets[id]?.manifestSha256;
    if (!expected) throw Error('Dataset is not pinned: ' + id);
    if (hash(readFileSync(extract(catalog.datasets[id]))) !== expected) throw Error('Shared data manifest mismatch: ' + id);
    return reader.readDatasetManifest(id, cache);
  }
  return Object.freeze({
    revision: pin.revision, manifest, manifestSha256: id => pin.datasets[id].manifestSha256,
    dataset(id) { extractAll([manifest(id).path]); return reader.readDataset(id, cache); },
    /** Yields verified files one at a time. Only the files the selector accepts are copied or read. */
    * parts(id, {select = () => true} = {}) {
      extractAll(manifest(id).parts.filter(select).map(part => part.path));
      yield* reader.readDatasetParts(id, cache, {select});
    },
  });
}

/** The reviewed hawker centres with their stall registrations and rail model. */
export function readCentres(data) {
  const {manifest, data: featureCollection} = data.dataset('sg-hawker-centres');
  if (featureCollection.features.length !== manifest.review.pointCount || featureCollection.attribution?.transit?.kind !== 'model' || !featureCollection.transit)
    throw Error('Expected reviewed rail model directory');
  return {featureCollection, provenance: {...manifest.review, outputSha256: manifest.sha256}};
}
