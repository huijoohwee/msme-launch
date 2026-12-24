import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {loadDevConfig, parseDevArgs, saveDevConfig} from '../scripts/dev.mjs';

test('transit preview inputs round trip through the shared local configuration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'msme-dev-'));
  try {
    const path = join(dir, 'config.json');
    const options = parseDevArgs(['--configure', 'centres.geojson', '--stalls=acra.json', '--rail=exits.geojson'], dir);
    assert.equal(options.configure, true);
    assert.deepEqual(options.venues, [join(dir, 'centres.geojson'), '--stalls=' + join(dir, 'acra.json'), '--rail=' + join(dir, 'exits.geojson')]);
    saveDevConfig(path, options.venues);
    assert.deepEqual(loadDevConfig(path).venues, options.venues);
    assert.deepEqual(parseDevArgs(['--sample']), {sample: true});
    const gtfs = parseDevArgs(['--configure', 'venues.geojson', 'source.json', '--gtfs=feed.json'], dir);
    saveDevConfig(path, gtfs.venues);
    assert.deepEqual(loadDevConfig(path).venues, [join(dir, 'venues.geojson'), join(dir, 'source.json'), '--gtfs=' + join(dir, 'feed.json')]);
    assert.throws(() => parseDevArgs(['centres.geojson', '--stalls=acra.json'], dir), /transit source/);
    assert.throws(() => loadDevConfig(join(dir, 'missing.json')), /No local transit preview/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('shared review uses the pinned edition without source paths', () => {
  const dir = mkdtempSync(join(tmpdir(), 'msme-shared-'));
  try {
    const path = join(dir, 'config.json');
    const options = parseDevArgs(['--configure', '--shared'], dir);
    assert.deepEqual(options, {venues: ['--shared'], configure: true});
    saveDevConfig(path, options.venues);
    assert.deepEqual(loadDevConfig(path).venues, ['--shared']);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('a compiled street network is an optional input of the venue review', () => {
  const dir = mkdtempSync(join(tmpdir(), 'msme-streets-'));
  try {
    const path = join(dir, 'config.json'), streets = '--streets=' + join(dir, 'streets.json');
    const options = parseDevArgs(['--configure', '--shared', '--streets=streets.json'], dir);
    assert.deepEqual(options, {venues: ['--shared', streets], configure: true});
    saveDevConfig(path, options.venues);
    assert.deepEqual(loadDevConfig(path).venues, options.venues);
    assert.deepEqual(parseDevArgs(['centres.geojson', '--streets=streets.json', '--rail=exits.geojson'], dir).venues,
      [join(dir, 'centres.geojson'), '--rail=' + join(dir, 'exits.geojson'), streets]);
    assert.throws(() => parseDevArgs(['--streets=streets.json'], dir), /transit source/);
    assert.throws(() => parseDevArgs(['--shared', '--streets=a.json', '--streets=b.json'], dir), /one --streets/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('shared data verifies the pinned manifest and content', async () => {
  const {createHash} = await import('node:crypto');
  const {readSharedProject} = await import('../scripts/shared-data.mjs');
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const data = Buffer.from(JSON.stringify({type:'FeatureCollection', features:[],
    attribution:{transit:{kind:'model'}}, transit:{stops:[], routes:[]}}));
  const manifest = Buffer.from(JSON.stringify({schema:'agentic-data/dataset/v1', id:'sg-hawker-centres',
    format:'geojson', path:'directory.geojson', bytes:data.length, sha256:hash(data), review:{pointCount:0}}));
  const pin = {schema:'msme-launch/shared-data/v1', revision:'a'.repeat(40), manifestPath:'manifest.json',
    manifestSha256:hash(manifest)};
  const readAt = (_, path) => path === 'manifest.json' ? manifest : data;
  assert.equal(readSharedProject({pin, readAt}).provenance.outputSha256, hash(data));
  assert.throws(() => readSharedProject({pin:{...pin, manifestSha256:'bad'}, readAt}), /manifest mismatch/);
  assert.throws(() => readSharedProject({pin, readAt:(_, path) =>
    path === 'manifest.json' ? manifest : Buffer.from('changed')}), /content mismatch/);
});
