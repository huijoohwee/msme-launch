// E7: refuses a second edition, layout, place dataset or dataset reader in this repository. Runs in npm run check.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {pins, root, workspace} from './owners.mjs';

/** Kept only for a test that the parked street lane also changes. The guard asks for its removal once that test stops using it. */
const SHIM = {path: 'scripts/snapshot.mjs', name: 'snapshotFor', test: 'test/journeys.test.mjs'};
const SELF = 'scripts/check-variants.mjs', REFUSALS = 'src/removed-switches.mjs', CONFIG = 'src/dev-config.mjs';
const COMPOSER = 'scripts/edition.mjs', READER = 'scripts/shared-data.mjs';
const IMPORT = ['scripts/import-venues.mjs', 'scripts/transit.mjs'];
const DEMO = /if \(process\.argv\.includes\('--script'\)\) \{\s*const \{fixtureEdition\} = await import\('\.\.\/test\/fixtures\/edition\.mjs'\);/;

// What the page may ask of an edition: data, or a plain statement of what it holds. A new field needs a reason to be here.
const HELD = new Set(['services', 'listings', 'day', 'digest', 'label', 'credits', 'landing', 'mapPlaces', 'planningAreas', 'privateFiles', 'reviewCodes', 'transit']);
const ASKS = [/\b(?:scope|fictional|sample|review|venues|edition|isLocal|isPublic|isReview|isSample)\s*(?:===|!==)/g,
  /\blabel\s*(?:===|!==)\s*['"](?:Local|Public|Sample)/g, /(['"`])(?:Local|Public|Sample) (?:edition|venue (?:file|review))\1/gi,
  /\b(?:venue-workspace|map-workspace|phone-bar|phone-sheet|board-discovery|browse-discovery|full-map)\b/g];
const PARTS = ['<nav\\b', 'id="map-dock"', 'class="feed"', 'id="results"', 'id="brief-form"', 'id="board-dates"', 'id="planning-areas"'];

const PLACE_KEYS = ['coords', 'coordinates', 'lat', 'latitude', 'postal_code', 'postalCode', 'ADDRESSPOSTALCODE'];
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
/** A list of records with a position or postcode, at any depth. Street nodes are bare number pairs, so they do not match. */
function holdsPlaces(value) {
  if (Array.isArray(value)) return value.some(item => isObject(item) && PLACE_KEYS.some(key => Object.hasOwn(item, key)) || holdsPlaces(item));
  return isObject(value) && (value.type === 'FeatureCollection' || Object.values(value).some(holdsPlaces));
}

const rules = {
  // A command, manifest or page that offers a removed switch again.
  'removed-switch'({code, files, add}) {
    const commands = JSON.parse(files.get('package.json') ?? '{}').scripts ?? {};
    for (const [name, command] of Object.entries(commands))
      if (name === 'preview:venues' || /--(?:venues|sample|live|edition|stalls|rail|gtfs)\b/.test(command)) add('package.json', name);
    for (const [path, text] of files) {
      const manifest = /(?:^|\/)(?:server|plugin|mcp_config|\.mcp)\.json$/.test(path);
      if (manifest && /--(?:venues|sample|live|edition)\b|MSME_EDITION/.test(text)) add(path, 'offers an edition');
    }
    for (const [path, text] of code) {
      if (path === REFUSALS) continue;
      for (const [found] of text.matchAll(/--(?:venues|live|edition)\b|MSME_EDITION/g)) add(path, found);
      // The private deal review has its own fictional kiosk. It is not a place record.
      if (path !== 'scripts/deal-review.mjs' && /--sample\b/.test(text)) add(path, '--sample');
      if (!IMPORT.includes(path) && /--(?:stalls|rail|gtfs)\b/.test(text)) add(path, 'custom venue file');
      if (/process\.argv\[1\]/.test(text) && /from '\.\/(?:edition|build|serve)\.mjs'/.test(text) &&
          !/\b(?:refuseRemoved|stopIfRemoved|parseDevArgs)\(/.test(text)) add(path, 'does not refuse the removed switches');
    }
  },
  // Fictional places anywhere but the tests and the scripted chat demo.
  'fixture-outside-tests'({code, files, add}) {
    for (const [path, text] of code) {
      const loads = text.match(/test\/fixtures/g)?.length ?? 0;
      const allowed = path === 'scripts/place-chat.mjs' ? Number(DEMO.test(text)) : Number(path === SHIM.path);
      if (loads > allowed) add(path, 'loads test/fixtures');
      if (path !== SHIM.path && new RegExp('\\b' + SHIM.name + '\\(').test(text)) add(path, SHIM.name);
      if (path !== 'scripts/streets.mjs' && /\bstreetNetwork\(|sample-streets/.test(text)) add(path, 'loads the fictional streets');
      if (/\bfictional: true\b/.test(text)) add(path, 'marks real records fictional');
    }
    if (files.get(SHIM.path)?.includes(SHIM.name) && !files.get(SHIM.test)?.includes(SHIM.name)) add(SHIM.path, SHIM.name + ' is no longer used. Remove it');
  },
  // Places belong to Agentic Data. Here, only launch records and the manifests that bind the curator's source files.
  'place-dataset'({files, add}) {
    for (const [path, text] of files) {
      if (path.startsWith('test/') || path === 'data/launches.json') continue;
      const type = extname(path).toLowerCase();
      if (['.geojson', '.csv', '.tsv', '.ndjson', '.jsonl', '.sqlite', '.db', '.parquet', '.pbf', '.gpkg', '.zip', '.gz'].includes(type)) { add(path, 'data file'); continue; }
      if (path.startsWith('data/') && !['.json', '.md'].includes(type)) add(path, 'not a reviewed data format');
      if (type !== '.json') continue;
      let value;
      try { value = JSON.parse(text); } catch { add(path, 'unreadable JSON'); continue; }
      if (holdsPlaces(value)) add(path, 'holds place records');
      if (path.startsWith('data/venues/') && !(isObject(value) && /^[a-f0-9]{64}$/.test(value.inputSha256 ?? '') && !Object.values(value).some(Array.isArray)))
        add(path, 'not an import manifest');
    }
  },
  // One reader for Agentic Data, one composer and one curator's import.
  'second-reader'({code, add}) {
    for (const [path, text] of code) {
      if (path !== READER && /MSME_DATA_ROOT|\breadDataset|shared-data\.json|agentic-data(?:\/|['"`]\s*[,)])/.test(text)) add(path, 'reads Agentic Data itself');
      if (![COMPOSER, 'src/edition.mjs'].includes(path) && /\bcomposeEdition\b/.test(text)) add(path, 'composes an edition');
      if (path !== IMPORT[0] && /\bimportVenues\b|import-venues\.mjs/.test(text)) add(path, 'opens a custom venue file');
    }
  },
  // One page, one toolbar, one map and one panel, which never ask which edition they show.
  'second-layout'({files, add}) {
    const pages = [...files.keys()].filter(path => /^web\/.*\.html$/.test(path));
    if (pages.length !== 1 || pages[0] !== 'web/index.html') add('web', 'pages: ' + pages.join(', '));
    const page = files.get('web/index.html') ?? '';
    for (const part of PARTS) if (page.match(new RegExp(part, 'g'))?.length !== 1) add('web/index.html', 'expects one ' + part);
    for (const [path, text] of files) {
      if (!/^web\/.*\.(?:mjs|js|css|html)$/.test(path)) continue;
      for (const [read] of text.matchAll(/\b(?:snapshot|toolEdition)\??\.[a-zA-Z]+/g)) if (!HELD.has(read.split('.').at(-1))) add(path, read);
      for (const ask of ASKS) for (const [found] of text.matchAll(ask)) add(path, found);
    }
  },
};
export const RULES = Object.keys(rules);

/** files: a Map of repository path to text. Returns one finding for each broken rule and place. */
export function findVariants(files) {
  const findings = [];
  const code = [...files].filter(([path]) => /^(?:scripts|src|web)\/.*\.(?:mjs|js)$/.test(path) && path !== SELF);
  for (const [rule, check] of Object.entries(rules)) check({files, code, add: (path, detail) => findings.push({rule, path, detail})});
  return findings;
}

export function repositoryFiles(folder = root) {
  const names = execFileSync('git', ['--no-optional-locks', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], {cwd: folder, encoding: 'utf8'});
  return new Map([...new Set(names.split('\0'))].filter(name => name && existsSync(join(folder, name)) && statSync(join(folder, name)).isFile())
    .map(name => [name, readFileSync(join(folder, name), 'utf8')]));
}

/** Every pin must be on its owner's pushed main branch, as last fetched here. A computer without that branch reports "not checked", which is not a pass. */
export function checkPins(revisions, folder = workspace) {
  const findings = [], notChecked = [];
  for (const [owner, revision] of Object.entries(revisions)) {
    const git = (...args) => { try { execFileSync('git', ['-C', join(folder, owner), ...args], {stdio: 'ignore'}); return true; } catch { return false; } };
    // A shallow copy, such as the hosted runner's, holds the pinned commit and not the branch.
    if (!existsSync(join(folder, owner)) || !git('rev-parse', '--verify', '-q', 'refs/remotes/origin/main')) notChecked.push(owner);
    else if (!git('merge-base', '--is-ancestor', revision, 'refs/remotes/origin/main')) findings.push({rule: 'pin-not-on-main', path: owner, detail: revision});
  }
  return {findings, notChecked};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const files = repositoryFiles();
  const pinned = checkPins({...pins, 'agentic-data': JSON.parse(files.get('data/shared-data.json')).revision});
  const findings = [...findVariants(files), ...pinned.findings];
  for (const {rule, path, detail} of findings) console.error(rule + ' · ' + path + ' · ' + detail);
  if (pinned.notChecked.length) console.log('Pins not checked, because their main branch is not on this computer: ' + pinned.notChecked.join(', '));
  if (findings.length) process.exitCode = 1;
  else console.log('One edition: ' + RULES.length + ' rules hold across ' + files.size + ' files');
}
