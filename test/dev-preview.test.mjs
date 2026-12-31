import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {loadDevConfig, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';
import {gitFiles, root} from '../scripts/owners.mjs';
import {claimPreview, removeOldPreviews} from '../scripts/serve.mjs';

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

test('a new preview removes the old ones and keeps every build a running server serves', async t => {
  const cache = folder(t);
  const put = (path, text = '') => { mkdirSync(dirname(join(cache, path)), {recursive: true}); writeFileSync(join(cache, path), text); };
  const build = (directory, id, ...older) => { put(directory + '/health.json', JSON.stringify({id})); for (const name of [id, ...older]) put(directory + '/assets/' + name + '/app.js'); };
  const files = () => readdirSync(cache, {recursive: true}).filter(path => path.endsWith('app.js')).sort();
  build('local/today/with-services', 'new', 'morning', '.building-stopped');
  build('local/today', 'plain');
  build('local/other', 'second', 'first');
  build('local/yesterday/with-services', 'old');
  build('venue-review/renamed', 'orphan');
  put('preview.log', 'kept');
  // A server that has stopped no longer keeps its build.
  put('.serving/' + spawnSync(process.execPath, ['-e', '']).pid + '-gone.json', JSON.stringify({directory: join(cache, 'local/yesterday/with-services'), build: 'old'}));
  const own = await claimPreview(cache), other = await claimPreview(cache), all = files();
  await own.serving(join(cache, 'local/today/with-services'));
  assert.equal(await removeOldPreviews(cache), 0, 'another start is still building');
  assert.deepEqual(files(), all);
  await other.serving(join(cache, 'local/other'));
  build('local/other', 'third');
  assert.equal(await removeOldPreviews(cache), 6);
  const served = ['local/other/assets/second/app.js', 'local/other/assets/third/app.js', 'local/today/with-services/assets/new/app.js'];
  assert.deepEqual(files(), served, 'a rebuild in the same folder keeps the build its server started with');
  assert.equal(readFileSync(join(cache, 'preview.log'), 'utf8'), 'kept');
  assert.equal(await removeOldPreviews(cache), 0);
  await other.release();
  assert.equal(await removeOldPreviews(cache), 1);
  assert.deepEqual(files(), served.slice(2));
  assert.ok(!existsSync(join(cache, 'local/other')) && !readdirSync(cache).some(name => name.startsWith('.removed-')));
});

test('one Git process reads many pinned files, and a missing one is named', () => {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {maxBuffer: 8e6});
  const head = git('rev-parse', 'HEAD').toString().trim();
  const paths = git('ls-tree', '-r', '--name-only', '-z', head).toString().split('\0').filter(Boolean).slice(0, 130);
  const read = new Map(gitFiles(root, head, paths));
  assert.deepEqual([...read.keys()], paths);
  for (const path of [paths[0], paths[63], paths[64], paths.at(-1)]) assert.ok(read.get(path).equals(git('show', head + ':' + path)), path);
  assert.throws(() => [...gitFiles(root, head, [paths[0], 'not/here.mjs'])], /Pinned file is missing: not\/here\.mjs/);
});
