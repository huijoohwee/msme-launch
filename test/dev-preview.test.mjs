import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {loadDevConfig, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';

test('transit preview inputs round trip through the shared local configuration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'msme-dev-'));
  try {
    const path = join(dir, 'config.json');
    const options = parseDevArgs(['--configure', 'centres.geojson', '--stalls=acra.json', '--rail=exits.geojson'], dir);
    assert.equal(options.configure, true);
    assert.deepEqual(options.venues, [join(dir, 'centres.geojson'), '--stalls=' + join(dir, 'acra.json'), '--rail=' + join(dir, 'exits.geojson')]);
    saveDevConfig(path, options.venues);
    assert.deepEqual(loadDevConfig(path).venues, options.venues);
    assert.throws(() => parseDevArgs(['--sample']), /--sample was removed/);
    const gtfs = parseDevArgs(['--configure', 'venues.geojson', 'source.json', '--gtfs=feed.json'], dir);
    saveDevConfig(path, gtfs.venues);
    assert.deepEqual(loadDevConfig(path).venues, [join(dir, 'venues.geojson'), join(dir, 'source.json'), '--gtfs=' + join(dir, 'feed.json')]);
    assert.throws(() => parseDevArgs(['centres.geojson', '--stalls=acra.json'], dir), /transit source/);
    assert.deepEqual(loadDevConfig(join(dir, 'missing.json')), {venues: ['--shared'], configure: false});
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
