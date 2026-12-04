// Daily rebuild-and-publish of the live edition. The board day is fixed at build time,
// so a new Singapore day needs a new build. Dry run is the default; --publish uploads.
// Steps: build live, stage (+ previous edition core files, + deploy/pages overlay),
// check the stage, upload to `dev`, verify, promote the same stage to `main`, verify.
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {singaporeDay} from '../src/launches.mjs';

export const project = 'msme-launch';
export const wranglerPin = 'wrangler@4.171.0'; // shortcut: manual bump, when Cloudflare deprecates it
const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const origins = {dev: `https://dev.${project}.pages.dev`, main: `https://${project}.pages.dev`};

const fail = message => { throw new Error('daily-rebuild: ' + message); };
const getJson = async (fetchFn, url) => {
  const res = await fetchFn(url, {cache: 'no-store'});
  if (!res.ok) fail(`${url} answered ${res.status}`);
  return res.json();
};

// Copy the previous edition's core files so clients that still run it can finish updating.
// shortcut: lazy chunks of the old edition are not carried (the map falls back to the list), upgrade if that bites.
export async function carryPrevious(fetchFn, origin, stage, currentId) {
  const res = await fetchFn(origin + '/health.json', {cache: 'no-store'});
  if (!res.ok) return null; // first deployment or outage: nothing to carry, publish proceeds
  const {id} = await res.json();
  if (!/^[0-9a-f]{20}$/.test(id) || id === currentId) return null;
  const sw = await (await fetchFn(origin + '/sw.js', {cache: 'no-store'})).text();
  const files = [...new Set(sw.match(new RegExp(`assets/${id}/[A-Za-z0-9._-]+`, 'g')) ?? [])];
  if (!files.length) fail(`previous edition ${id} lists no core files`);
  for (const file of files) {
    const got = await fetchFn(`${origin}/${file}`);
    if (!got.ok) fail(`previous file ${file} answered ${got.status}`);
    const target = join(stage, file);
    mkdirSync(dirname(target), {recursive: true});
    if (!existsSync(target)) writeFileSync(target, Buffer.from(await got.arrayBuffer()));
  }
  return id;
}

export function stageEdition(dist, overlay, stage) {
  cpSync(dist, stage, {recursive: true});
  cpSync(overlay, stage, {recursive: true});
  const health = JSON.parse(readFileSync(join(stage, 'health.json'), 'utf8'));
  for (const file of ['index.html', 'sw.js', '_headers', '_redirects', 'assets/404.html', `assets/${health.id}/index.html`])
    if (!existsSync(join(stage, file))) fail(`stage is missing ${file}`);
  return health;
}

export async function verify(fetchFn, origin, expected, previousId) {
  const health = await getJson(fetchFn, origin + '/health.json');
  if (health.id !== expected.id || health.day !== expected.day)
    fail(`${origin} serves ${JSON.stringify(health)}, expected ${JSON.stringify(expected)}`);
  const status = async path => (await fetchFn(origin + path, {cache: 'no-store'})).status;
  if (await status(`/assets/${expected.id}/index.html`) !== 200) fail(`${origin} edition shell is not 200`);
  if (await status(`/assets/${expected.id}/no-such-chunk.js`) !== 404) fail(`${origin} missing chunk is not 404`);
  if (previousId && await status(`/assets/${previousId}/index.html`) !== 200) fail(`${origin} lost previous edition ${previousId}`);
}

async function verifyWithRetry(fetchFn, origin, expected, previousId, tries = 6, waitMs = 10000) {
  for (let attempt = 1; ; attempt++) {
    try { return await verify(fetchFn, origin, expected, previousId); }
    catch (err) { if (attempt >= tries) throw err; await new Promise(r => setTimeout(r, waitMs)); }
  }
}

const upload = (stage, branch) => execFileSync('npx', ['--yes', wranglerPin, 'pages', 'deploy', stage,
  '--project-name', project, '--branch', branch, '--commit-dirty=true'], {stdio: 'inherit', cwd: root});

export async function run({publish = false, fetchFn = fetch, scratch = process.env.KIROCREW_SCRATCH || process.env.RUNNER_TEMP, day = singaporeDay()} = {}) {
  if (!scratch) fail('set KIROCREW_SCRATCH (or RUNNER_TEMP) for the staging directory');
  const {buildEdition} = await import('./build.mjs');
  const dist = await buildEdition(false);
  const stage = join(mkdtempSync(join(scratch, 'daily-rebuild-')), 'stage');
  const built = stageEdition(dist, join(root, 'deploy/pages'), stage);
  if (built.day !== day) fail(`built day ${built.day} is not today in Singapore (${day})`);
  const live = await fetchFn(origins.main + '/health.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
  if (live && live.id === built.id && live.day === built.day) return {action: 'unchanged', ...built};
  const previousId = await carryPrevious(fetchFn, origins.main, stage, built.id);
  if (!publish) {
    console.log(`dry run: would upload ${stage} to ${project} branch dev, verify ${origins.dev}, then branch main (${wranglerPin})`);
    return {action: 'dry-run', stage, previousId, ...built};
  }
  upload(stage, 'dev');
  await verifyWithRetry(fetchFn, origins.dev, built, previousId);
  upload(stage, 'main');
  await verifyWithRetry(fetchFn, origins.main, built, previousId);
  return {action: 'published', previousId, ...built};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const flags = new Set(process.argv.slice(2));
  const unknown = [...flags].filter(f => !['--publish', '--dry-run'].includes(f));
  if (unknown.length || (flags.has('--publish') && flags.has('--dry-run'))) fail('use --dry-run (default) or --publish');
  try { console.log(JSON.stringify(await run({publish: flags.has('--publish')}))); }
  catch (err) { console.error(err.message); process.exit(1); }
}
