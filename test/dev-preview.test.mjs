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
