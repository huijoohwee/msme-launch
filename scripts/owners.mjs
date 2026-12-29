import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));
const common = execFileSync('git', ['rev-parse','--path-format=absolute','--git-common-dir'], {cwd:root,encoding:'utf8'}).trim();
export const workspace = process.env.MSME_OWNER_ROOT || dirname(dirname(common));
export const pins = JSON.parse(readFileSync(join(root,'owners.json'),'utf8'));
const planningAssets = ['src/core.mjs','src/boundaries.mjs','data/sg/planning-areas/planning-areas.geojson',
  'data/manifests/sg-planning-areas.json'];
const assets = {
  'agentic-base': [
    'src/projectors.mjs','src/query.mjs','src/record-links.mjs','src/schema.mjs','src/errors.mjs',
    'packages/views-react/dist/browser-data-view.js','packages/views-react/dist/browser-data-view.css','LICENSE',
  ],
  'agentic-design-system': [
    'site/native-select.js','site/floating-panel.js','site/dropdown-menu.js','site/toolbar-icons.js','site/icons.json','site/toolbar.css',
    'site/map-panel.js','site/map-panel.css','site/annotation-targets.js','site/calendar.mjs','site/calendar.css','site/popover-surface.css',
    'site/collection-layout.js','site/collection-layout.css','site/floating-panel.css','site/vendor/shared-ui-profile.css',
    'site/vendor/typography.css','site/vendor/graph-profile.css','site/vendor/base-profile.css',
    'site/THIRD-PARTY-NOTICES.txt','LICENSE',
  ],
  'agentic-geo': [...planningAssets,'src/routes.mjs','src/routing.mjs','src/directory-boundaries.mjs','src/views.mjs','src/svg-view.mjs','src/directory-view.mjs','data/land/singapore.json','data/land/malaysia.json','data/my/explorer.json','src/malaysia-administrative.mjs','src/malaysia-constituencies.mjs','data/my/administrative/states.json','data/my/boundaries/states.json','LICENSE'],
  'agentic-graph': ['canvas/package.json','config/license-registry.json'],
  'agentic-commerce-os': ['public/local-first/launch.js','public/local-first/drafts.js','public/local-first/record-links.js','LICENSE'],
  'agentic-gateway': ['resolver.mjs','vendor/agentic-base/record-links.mjs','LICENSE'],
};
export function ownerFile(owner,path) {
  return resolve(root,'.cache','owners',owner,pins[owner],path);
}
export function extractAsset(owner, path) {
  const repo = join(workspace, owner);
  const target = ownerFile(owner, path);
  const bytes = execFileSync('git', ['-C', repo, 'show', pins[owner] + ':' + path], {maxBuffer: 1_000_000});
  mkdirSync(dirname(target), {recursive: true});
  if (existsSync(target) && readFileSync(target).equals(bytes)) return true;
  const stage = target + '.' + process.pid + '.tmp';
  writeFileSync(stage, bytes);
  renameSync(stage, target);
  return true;
}
export function prepareOwners() {
  for (const [owner, paths] of Object.entries(assets)) {
    for (const path of paths) extractAsset(owner, path);
  }
  const {states} = JSON.parse(readFileSync(ownerFile('agentic-geo','data/my/explorer.json')));
  for (const {name} of states) {
    const slug = name.toLowerCase().replaceAll(' ', '-');
    extractAsset('agentic-geo', 'data/my/administrative/districts/' + slug + '.json');
    extractAsset('agentic-geo', 'data/my/boundaries/districts/' + slug + '.json');
    if (['Kuala Lumpur','Labuan','Putrajaya'].includes(name)) continue;
    for (const part of name === 'Sarawak' ? [slug+'-1',slug+'-2'] : [slug])
      extractAsset('agentic-geo', 'data/my/constituencies/' + part + '.json');
    extractAsset('agentic-geo', 'data/my/constituency-boundaries/' + slug + '.json');
  }
}
export const ownerImport = (owner,path) => import(pathToFileURL(ownerFile(owner,path)));
/** Private folders, the revisioned file and the message store. Only a local run with chat or a deal needs them, so no build does. */
export async function databaseModule(name) {
  extractAsset('agentic-database','src/'+name+'.mjs');
  return ownerImport('agentic-database','src/'+name+'.mjs');
}

/** Sheets' shared currency table: a symbol and decimal places for each code. Only a local deal review reads it. */
export async function currencyTable() {
  extractAsset('agentic-sheets','sheets/schema.mjs');
  return (await ownerImport('agentic-sheets','sheets/schema.mjs')).CURRENCIES;
}

/** Gateway's place groups, each with the OpenStreetMap tags it covers. The Malaysian view carries them to every reader. */
export async function placeGroups() {
  for (const path of ['connectors/open-data-http.mjs','connectors/osm-businesses.mjs']) extractAsset('agentic-gateway',path);
  const {OSM_BUSINESS_CATEGORIES} = await ownerImport('agentic-gateway','connectors/osm-businesses.mjs');
  return Object.entries(OSM_BUSINESS_CATEGORIES).map(([id,{label,tags}]) =>
    ({id, label, tags:Object.entries(tags).flatMap(([key,values]) => values.map(value => key + ':' + value))}));
}

export function prepareVenueOwners(includePlanning=true) {
  if (includePlanning) for (const path of planningAssets) extractAsset('agentic-geo',path);
  extractAsset('agentic-geo','src/local-poi.mjs');
  extractAsset('agentic-base','src/record-links.mjs');
  for (const path of ['connectors/open-data-catalog.mjs','connectors/open-data-http.mjs'])
    extractAsset('agentic-gateway',path);
}

export function planningPack() {
  const manifest = JSON.parse(readFileSync(ownerFile('agentic-geo','data/manifests/sg-planning-areas.json')));
  const bytes = readFileSync(ownerFile('agentic-geo',manifest.path));
  if (createHash('sha256').update(bytes).digest('hex') !== manifest.sha256)
    throw Error('planning-area-owner-digest-mismatch');
  return JSON.parse(bytes);
}
