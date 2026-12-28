import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {loadDevConfig, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';

function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'msme-dev-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  return dir;
}

test('the preview adds an optional private street file and remembers it', t => {
  const dir = folder(t), path = join(dir, 'config.json'), streets = join(dir, 'streets.json');
  assert.deepEqual(parseDevArgs([], dir), {inputs: null, configure: false});
  assert.deepEqual(parseDevArgs(['--shared'], dir), {inputs: {}, configure: false});
  assert.deepEqual(loadDevConfig(path), {}, 'nothing saved yet');
  for (const args of [['--configure', '--streets=streets.json'], ['--configure', '--shared', '--streets=streets.json']]) {
    const options = parseDevArgs(args, dir);
    assert.deepEqual(options, {inputs: {streets}, configure: true});
    saveDevConfig(path, options.inputs);
    assert.deepEqual(loadDevConfig(path), {streets});
  }
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), {venues: ['--shared', '--streets=' + streets]}, 'the saved format is unchanged');
  saveDevConfig(path, parseDevArgs(['--configure', '--shared'], dir).inputs);
  assert.deepEqual(loadDevConfig(path), {});
  assert.deepEqual(parseDevArgs(['--store=/private/chat'], dir), {inputs: null, configure: false, store: '/private/chat'}, 'the chat folder leaves the saved street file in use');
  assert.deepEqual(parseDevArgs(['--configure', '--streets=streets.json', '--store=/private/chat'], dir), {inputs: {streets}, configure: true, store: '/private/chat'});
  assert.deepEqual(parseDevArgs(['--dossier=/private/deal.json', '--store=/private/chat'], dir), {inputs: null, configure: false, store: '/private/chat', dossier: '/private/deal.json'});
  assert.deepEqual(parseDevArgs(['--unsaved'], dir), {inputs: null, configure: false, unsaved: true});
  assert.throws(() => parseDevArgs(['--unsaved', '--store=/private/chat'], dir), /Use --unsaved alone/);
  for (const args of [['--dossier'], ['--dossier='], ['--dossier=/a.json', '--dossier=/b.json']]) assert.throws(() => parseDevArgs(args, dir), /one --dossier/, args.join(' '));
  for (const args of [['--store'], ['--store='], ['--store=/a', '--store=/b']]) assert.throws(() => parseDevArgs(args, dir), /one --store/, args.join(' '));
  assert.throws(() => parseDevArgs(['--streets=a.json', '--streets=b.json'], dir), /one --streets/);
  assert.throws(() => parseDevArgs(['--street=a.json'], dir), /Unknown option --street=a\.json/);
});

test('a custom venue file is refused with the way to add it, also when an earlier version saved one', t => {
  const dir = folder(t), path = join(dir, 'config.json'), way = /import:venues, add it to Agentic Data/;
  for (const args of [['centres.geojson'], ['--configure', 'centres.geojson', '--rail=exits.geojson'], ['--stalls=acra.json'], ['--gtfs=feed.json'], ['--venues', 'centres.geojson']])
    assert.throws(() => parseDevArgs(args, dir), way, args.join(' '));
  writeFileSync(path, JSON.stringify({venues: [join(dir, 'centres.geojson'), '--rail=' + join(dir, 'exits.geojson')]}));
  assert.throws(() => loadDevConfig(path), /names its own venue file[^]*--configure --shared/);
});
