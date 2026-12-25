// E1–E3 and E5: one composer, a status on every record, one publication filter, and no fictional record outside the tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {buildEdition} from '../scripts/build.mjs';
import {withHost} from '../scripts/edition.mjs';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {composeEdition, publicEdition} from '../src/edition.mjs';
import {VERIFICATION, assertStatus} from '../src/record-status.mjs';
import {FIXTURE_DAY, fixtureEdition, fixtureRecords} from './fixtures/edition.mjs';

prepareOwners();
const status = {kind: 'hawker-centre', source: 'Local list', sourceDate: '2026-12-01', licence: 'Local licence', verification: 'listed-by-nea', visibility: 'local'};
const stallStatus = {...status, kind: 'stall-registration', source: 'Local register', verification: 'registered-address'};
const centre = {id: 'nea-000001', name: 'Zubir Secret Centre', category: 'Hawker centre', area: 'Bukit Merah', summary: '1 Hidden Road', coords: [103.83, 1.285], status,
  units: [{id: 'stall-000001-01-01', parentId: 'nea-000001', name: 'QUIET NOODLE HOUSE', unit: '#01-01'}]};
const dataset = {listings: [centre], stallStatus, sources: [{id: 'sg-hawker-centres', kind: 'hawker-centre', revision: 'a'.repeat(40), manifestSha256: 'b'.repeat(64)}]};
const streets = {role: 'streets', id: 'private-walk-streets', sha256: 'c'.repeat(64)};
const approved = fixtureRecords().slice(0, 2).map(row => ({...row, day: '2026-12-01'}));
const compose = extra => composeEdition({day: FIXTURE_DAY, launches: approved, datasets: [dataset], privateFiles: [streets], pins: {owner: 'd'.repeat(40)}, ...extra});

test('the same records give the same digest in any key order, and every input changes it', () => {
  const edition = compose(), reordered = approved.map(row => Object.fromEntries(Object.entries(row).reverse()));
  assert.equal(compose({launches: reordered}).digest, edition.digest);
  assert.match(edition.digest, /^[a-f0-9]{64}$/);
  const changed = [compose({day: '2026-12-03'}), compose({launches: approved.slice(1)}), compose({privateFiles: []}), compose({pins: {owner: 'e'.repeat(40)}}),
    compose({datasets: [{...dataset, sources: [{...dataset.sources[0], manifestSha256: 'f'.repeat(64)}]}]}), publicEdition(edition)];
  assert.equal(new Set([edition.digest, ...changed.map(item => item.digest)]).size, changed.length + 1);
});

test('a record without its kind, source, date, licence, verification or visibility stops the edition', () => {
  for (const key of Object.keys(status)) {
    const listings = [{...centre, status: {...status, [key]: undefined}}];
    assert.throws(() => compose({datasets: [{...dataset, listings}]}), /edition-record-without-status: nea-000001/, key);
  }
  assert.throws(() => compose({datasets: [{...dataset, listings: [{...centre, status: {...status, verification: 'approved'}}]}]}), /edition-record-without-status/);
  assert.throws(() => compose({datasets: [{...dataset, stallStatus: undefined}]}), /edition-record-without-status: stall-000001-01-01/);
  assert.throws(() => assertStatus({...status, visibility: 'everyone'}, 'x'), /edition-record-without-status/);
  for (const row of compose().listings) assert.ok(VERIFICATION[row.status.verification]);
});

test('duplicate IDs, unbound sources and a wrong day are refused', () => {
  assert.throws(() => compose({datasets: [dataset, dataset]}), /edition-duplicate-id: nea-000001/);
  assert.throws(() => compose({launches: [approved[0], approved[0]]}), /edition-duplicate-id/);
  assert.throws(() => compose({datasets: [{...dataset, sources: [{id: 'sg-hawker-centres'}]}]}), /edition-source-digest-missing/);
  assert.throws(() => compose({privateFiles: [{role: 'streets'}]}), /edition-private-file-digest-missing/);
  assert.throws(() => compose({day: '2026-02-30'}), /invalid-edition-day/);
});

test('without Agentic Data the local commands stop with the reason, and the public output still builds', async () => {
  const env = {...process.env, MSME_DATA_ROOT: join(root, 'no-such-folder')};
  const run = (...args) => new Promise(done => execFile(process.execPath, args, {cwd: root, env, timeout: 60_000}, (error, stdout, stderr) => done({code: error?.code ?? 0, stdout, stderr})).stdin.end());
  const [query, mcp, chat, build] = await Promise.all([run('scripts/query.mjs', '#places'), run('scripts/mcp.mjs'), run('scripts/place-chat.mjs'), run('scripts/build.mjs')]);
  for (const stopped of [query, mcp, chat]) {
    assert.notEqual(stopped.code, 0); assert.match(stopped.stderr, /Agentic Data/); assert.doesNotMatch(stopped.stdout + stopped.stderr, /Common Loaf|fictionalSample/);
  }
  assert.equal(build.code, 0, build.stderr); assert.equal(JSON.parse(build.stdout).edition, 'public');
});

const walk = directory => readdirSync(directory, {withFileTypes: true}).flatMap(entry => entry.isDirectory() ? walk(join(directory, entry.name)) : [join(directory, entry.name)]);

test('the publication filter keeps consented launches and leaves nothing local in any public file', async () => {
  const edition = compose();
  // Host-only knowledge is attached too, so the build has every chance to leak it.
  withHost(edition, {walks: [], network: null, submitted: 7});
  const out = publicEdition(edition);
  assert.deepEqual(out.listings.map(row => row.id), approved.map(row => row.id));
  assert.deepEqual([out.scope, out.sources, out.privateFiles, 'stallStatus' in out], ['public', [], [], false]);
  const directory = await buildEdition({edition}), files = walk(directory);
  const build = JSON.parse(readFileSync(join(directory, 'health.json'), 'utf8')).id;
  const current = files.filter(path => !path.includes('/assets/') || path.includes('/assets/' + build + '/'));
  const text = current.map(path => readFileSync(path, 'latin1')).join('\n');
  assert.ok(text.includes(approved[0].name), 'The approved launch is published');
  for (const local of [centre.id, centre.name, centre.summary, 'QUIET NOODLE HOUSE', 'stall-000001', 'Local register', streets.id, streets.sha256, dataset.sources[0].manifestSha256, 'Maxwell Food Centre']) {
    assert.ok(!text.includes(local), 'Not in a public file: ' + local);
  }
  assert.ok(!current.some(path => path.includes('my-poi')), 'No Malaysian view file');
});

test('commands, the app and the shared modules never load a fictional record', async () => {
  // journeys.test.mjs still reads snapshotFor, and the scripted chat demo names itself fictional. No other file may.
  const allowed = ['scripts/snapshot.mjs', 'scripts/place-chat.mjs'];
  const found = ['src', 'scripts', 'web'].flatMap(name => walk(join(root, name))).filter(path => /test\/fixtures|sample\.json|sample-walks/.test(readFileSync(path, 'utf8')))
    .map(path => path.slice(root.length).replace(/^\//, ''));
  assert.deepEqual(found.sort(), allowed.sort());
  const fixture = await fixtureEdition();
  assert.ok(fixture.sample && fixture.listings.every(row => row.status.verification === 'fictional-sample'));
});
