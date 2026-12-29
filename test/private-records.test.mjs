import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {keepsRecords, openRecords, privatePaths} from '../scripts/private-records.mjs';
import {root} from '../scripts/owners.mjs';
import {changeDeal} from '../src/deal-review.mjs';

function folder(t) { const dir = realpathSync(mkdtempSync(join(tmpdir(), 'msme-records-'))); t.after(() => rmSync(dir, {recursive: true, force: true})); return dir; }
const mode = path => statSync(path).mode & 0o777;

test('the records sit in named folders outside the repository', async () => {
  assert.deepEqual(await privatePaths({}, '/home/me'), {root: '/home/me/.agentic/private', folder: '/home/me/.agentic/private/msme-launch',
    chat: '/home/me/.agentic/private/msme-launch/chat-log', deals: '/home/me/.agentic/private/msme-launch/deals', deal: '/home/me/.agentic/private/msme-launch/deals/deal.json',
    prospects: '/home/me/.agentic/private/msme-launch/prospects/prospects.json'});
  await assert.rejects(privatePaths({MSME_PRIVATE_ROOT: 'here'}), /absolute folder/);
});

test('only the main checkout opens the real records', async t => {
  const main = join(folder(t), 'main'), linked = join(folder(t), 'linked'), git = (...args) => execFileSync('git', args, {cwd: main, stdio: 'ignore'});
  mkdirSync(main); git('init', '-q'); git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '--no-verify', '--allow-empty', '-m', 'x'); git('worktree', 'add', '-q', linked);
  assert.deepEqual([await keepsRecords(main, {}), await keepsRecords(linked, {}), await keepsRecords(linked, {MSME_PRIVATE_ROOT: '/x'})], [true, false, true]);
});

test('a default run keeps chat and deal records privately, and writes no deal until one is saved', async t => {
  const dir = folder(t), options = {checkout: root, env: {MSME_PRIVATE_ROOT: dir}}, paths = await privatePaths(options.env);
  const first = await openRecords({}, options);
  assert.deepEqual([paths.root, paths.folder, paths.chat, paths.deals].map(mode), [0o700, 0o700, 0o700, 0o700]);
  assert.equal(existsSync(paths.deal), false); assert.deepEqual([existsSync(paths.prospects), (await first.prospects.read()).current.saved], [false, []]);
  const {current} = await first.dossier.read(); assert.equal((await first.dossier.read()).current.id, current.id, 'an unsaved deal stays the same deal');
  await first.dossier.write(changeDeal(current, {revision: 1, changes: [{input: 'name', value: 'Corner shop'}]}), current);
  assert.equal(mode(paths.deal), 0o600);
  // A second run keeps the map and the deal, and says why its chat is not saved.
  const second = await openRecords({}, options);
  assert.deepEqual([second.saved, (await second.dossier.read()).current.name], [null, 'Corner shop']); assert.match(second.chatNote, /another process is using that folder/);
  first.saved.store.close();
  const third = await openRecords({}, options); assert.ok(third.saved); third.saved.store.close();
});

test('a damaged prospect list is reported and never replaced', async t => {
  const dir = folder(t), options = {checkout: root, env: {MSME_PRIVATE_ROOT: dir}}, paths = await privatePaths(options.env);
  mkdirSync(join(paths.folder, 'prospects'), {recursive: true}); writeFileSync(paths.prospects, '{');
  const {saved, prospects, lines} = await openRecords({}, options); saved.store.close();
  await assert.rejects(prospects.read(), /could not be read/); assert.match(lines.join('\n'), /Prospects: not opened\. Your saved list could not be read/); assert.equal(readFileSync(paths.prospects, 'utf8'), '{');
});

test('a damaged default deal is reported and never replaced, and --unsaved writes nothing', async t => {
  const dir = folder(t), options = {checkout: root, env: {MSME_PRIVATE_ROOT: dir}}, paths = await privatePaths(options.env);
  const none = await openRecords({unsaved: true}, options);
  assert.deepEqual([none.saved, none.dossier, readdirSync(dir)], [null, null, []]);
  mkdirSync(paths.deals, {recursive: true}); writeFileSync(paths.deal, '{');
  const {saved, dossier, lines} = await openRecords({}, options); saved.store.close();
  await assert.rejects(dossier.read(), {code: 'dossier-damaged'}); await assert.rejects(dossier.write({}, {}), {code: 'dossier-damaged'});
  assert.match(lines.join('\n'), /Deal: not opened\. The dossier file could not be read/); assert.equal(readFileSync(paths.deal, 'utf8'), '{');
  await assert.rejects(openRecords({dossier: paths.deal}, options), {code: 'dossier-damaged'}, 'a named file must open');
});
