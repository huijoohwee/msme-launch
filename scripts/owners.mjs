import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));
const common = execFileSync('git', ['rev-parse','--path-format=absolute','--git-common-dir'], {cwd:root,encoding:'utf8'}).trim();
const workspace = process.env.MSME_OWNER_ROOT || dirname(dirname(common));
export const pins = JSON.parse(readFileSync(join(root,'owners.json'),'utf8'));
const assets = {
  'agentic-base': [
    'src/projectors.mjs','src/query.mjs','src/record-links.mjs','src/schema.mjs','src/errors.mjs',
    'packages/views-react/dist/browser-data-view.js','packages/views-react/dist/browser-data-view.css','LICENSE',
  ],
  'agentic-design-system': [
    'site/native-select.js','site/bottom-sheet.js','site/floating-panel.js','site/dropdown-menu.js','site/dashboard.mjs','site/toolbar-icons.js','site/icons.json','site/toolbar.css',
    'site/map-panel.js','site/map-panel.css','site/annotation-targets.js','site/calendar.mjs','site/calendar.css','site/popover-surface.css',
    'site/collection-layout.css','site/floating-panel.css','site/vendor/shared-ui-profile.css',
    'site/vendor/typography.css','site/vendor/graph-profile.css','site/vendor/base-profile.css',
    'site/THIRD-PARTY-NOTICES.txt','LICENSE',
  ],
  'agentic-geo': ['src/core.mjs','src/routes.mjs','src/views.mjs','src/svg-view.mjs','src/directory-view.mjs','data/land/singapore.json','data/sg/planning-areas/planning-areas.geojson','data/sg/planning-areas/manifest.json','LICENSE'],
  'agentic-graph': ['canvas/package.json','config/license-registry.json'],
  'agentic-commerce-os': ['public/local-first/launch.js','public/local-first/drafts.js','public/local-first/record-links.js','LICENSE'],
  'agentic-gateway': ['resolver.mjs','vendor/agentic-base/record-links.mjs','LICENSE'],
};
const optionalAssets = {
  'agentic-geo': ['src/boundaries.mjs'],
};
export function ownerFile(owner,path) {
  return resolve(root,'.cache','owners',owner,pins[owner],path);
}
function extractAsset(owner, path, required = true) {
  const repo = join(workspace, owner);
  if (!required) {
    const probe = spawnSync('git', ['-C', repo, 'cat-file', '-e', pins[owner] + ':' + path]);
    if (probe.status !== 0) return false;
  }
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
    for (const path of paths) extractAsset(owner, path, true);
  }
  for (const [owner, paths] of Object.entries(optionalAssets)) {
    for (const path of paths) extractAsset(owner, path, false);
  }
}
export const ownerImport = (owner,path) => import(pathToFileURL(ownerFile(owner,path)));
