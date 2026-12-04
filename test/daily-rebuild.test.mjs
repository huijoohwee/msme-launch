import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {carryPrevious, stageEdition, verify} from '../scripts/daily-rebuild.mjs';

const scratch = () => mkdtempSync(join(process.env.KIROCREW_SCRATCH || process.env.RUNNER_TEMP || tmpdir(), 'dr-test-'));
const NEW = 'a'.repeat(20), OLD = 'b'.repeat(20);
const reply = (status, body = '') => ({ok: status < 400, status, json: async () => JSON.parse(body), text: async () => body,
  arrayBuffer: async () => new TextEncoder().encode(body).buffer});
// A fake origin: path -> response. Anything unlisted is 404.
const origin = table => async url => table[new URL(url).pathname] ?? reply(404);

test('stageEdition overlays hosting files and rejects an incomplete edition', () => {
  const dist = scratch(), overlay = scratch();
  mkdirSync(join(dist, 'assets', NEW), {recursive: true}); mkdirSync(join(overlay, 'assets'), {recursive: true});
  for (const f of ['index.html', 'sw.js', '_headers', `assets/${NEW}/index.html`]) writeFileSync(join(dist, f), 'x');
  writeFileSync(join(dist, 'health.json'), JSON.stringify({id: NEW, day: '2026-12-05'}));
  writeFileSync(join(overlay, '_redirects'), 'r'); writeFileSync(join(overlay, 'assets/404.html'), '');
  const stage = join(scratch(), 's');
  assert.deepEqual(stageEdition(dist, overlay, stage), {id: NEW, day: '2026-12-05'});
  assert.ok(existsSync(join(stage, '_redirects')));
  assert.throws(() => stageEdition(dist, scratch(), join(scratch(), 't')), /missing/);
});

test('carryPrevious copies the previous core files and skips an unchanged id', async () => {
  const stage = scratch();
  const fetchFn = origin({
    '/health.json': reply(200, JSON.stringify({id: OLD, day: '2026-12-04'})),
    '/sw.js': reply(200, `const CORE=["assets/${OLD}/index.html","assets/${OLD}/app.js"]`),
    [`/assets/${OLD}/index.html`]: reply(200, '<html>'), [`/assets/${OLD}/app.js`]: reply(200, 'js')});
  assert.equal(await carryPrevious(fetchFn, 'https://o', stage, NEW), OLD);
  assert.equal(readFileSync(join(stage, 'assets', OLD, 'app.js'), 'utf8'), 'js');
  assert.equal(await carryPrevious(fetchFn, 'https://o', stage, OLD), null);
});

test('verify passes a correct edition and fails loud on a stale day or a soft 404', async () => {
  const good = {'/health.json': reply(200, JSON.stringify({id: NEW, day: '2026-12-05'})),
    [`/assets/${NEW}/index.html`]: reply(200, 'h'), [`/assets/${OLD}/index.html`]: reply(200, 'h')};
  const want = {id: NEW, day: '2026-12-05'};
  await verify(origin(good), 'https://o', want, OLD);
  await assert.rejects(verify(origin({...good, '/health.json': reply(200, JSON.stringify({id: NEW, day: '2026-12-04'}))}), 'https://o', want, OLD), /serves/);
  await assert.rejects(verify(origin({...good, [`/assets/${NEW}/no-such-chunk.js`]: reply(200, 'root page')}), 'https://o', want, OLD), /not 404/);
  await assert.rejects(verify(origin({...good, [`/assets/${OLD}/index.html`]: reply(404)}), 'https://o', want, OLD), /lost previous/);
});
