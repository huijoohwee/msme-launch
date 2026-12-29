// E7: every refusal of the guard fails here when its rule is broken on purpose.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {RULES, checkPins, findVariants, repositoryFiles} from '../scripts/check-variants.mjs';

const files = repositoryFiles();
const place = {name: 'Somewhere', coords: [103.8, 1.3]};
const text = value => typeof value === 'string' ? value : JSON.stringify(value);
/** Applies one change to a copy of this repository and returns what the guard says about it. */
function broken(path, change) {
  const copy = new Map(files);
  if (typeof change === 'function') {
    const before = files.get(path), after = change(before);
    assert.notEqual(after, before, 'the change applies to ' + path);
    copy.set(path, after);
  } else copy.set(path, text(change));
  return findVariants(copy);
}
const append = line => before => before + '\n' + line + '\n';
const command = (name, value) => before => JSON.stringify({...JSON.parse(before), scripts: {...JSON.parse(before).scripts, [name]: value}});

const CASES = {
  'removed-switch': [
    ['the old preview command', 'package.json', command('preview:venues', 'node scripts/serve.mjs')],
    ['a command that chooses an edition', 'package.json', command('demo', 'node scripts/dev.mjs --sample')],
    ['a manifest that offers an edition', 'server.json', before => JSON.stringify({...JSON.parse(before), packages: [{packageArguments: [{name: '--edition'}]}]})],
    ['an agent host setting', 'plugins/msme-launch/mcp_config.json', before => before.replace('MSME_MCP_PROFILE', 'MSME_EDITION')],
    ['the live switch', 'scripts/query.mjs', append("if (process.argv.includes('--live')) compose = launchEdition;")],
    ['the sample switch', 'scripts/serve.mjs', append("const sample = process.argv.includes('--sample');")],
    ['a custom venue file in the preview', 'scripts/dev.mjs', append("const stalls = given.find(arg => arg.startsWith('--stalls='));")],
    ['a build that stops refusing', 'scripts/build.mjs', before => before.replace('  stopIfRemoved();\n', '')],
    ['a new command that never refuses', 'scripts/second.mjs', "import {localEdition} from './edition.mjs';\nif (process.argv[1]) await localEdition();"],
  ],
  'fixture-outside-tests': [
    ['a command that loads the fixture', 'scripts/query.mjs', append("import {fixtureEdition} from '../test/fixtures/edition.mjs';")],
    ['the chat demo loading it without --script', 'scripts/place-chat.mjs', before => before.replace("if (process.argv.includes('--script')) {", 'if (true) {')],
    ['the page', 'web/app.mjs', append("import sample from '../test/fixtures/sample.json';")],
    ['the test shim used by a command', 'scripts/query.mjs', append('const edition = await snapshotFor(true);')],
    ['the shim kept after its test stops using it', 'test/journeys.test.mjs', before => before.replaceAll('snapshotFor', 'fixtureEdition')],
    ['fictional streets', 'scripts/edition.mjs', append('const network = streetNetwork(true);')],
    ['fictional launches', 'scripts/edition.mjs', append('composeEdition({day, fictional: true});')],
  ],
  'place-dataset': [
    ['a map file', 'data/places.geojson', {type: 'FeatureCollection', features: []}],
    ['a map file under another name', 'data/places.json', {type: 'FeatureCollection', features: []}],
    ['a list of places', 'data/places.json', {region: {rows: [place]}}],
    ['a list of addresses outside data', 'src/centres.json', [{name: 'Somewhere', postal_code: '012345'}]],
    ['a table', 'docs/stalls.csv', 'name,postcode'],
    ['a module of records', 'data/places.mjs', 'export default [];'],
    ['a manifest that carries records', 'data/venues/nea.json', before => JSON.stringify({...JSON.parse(before), rows: ['Somewhere']})],
    ['a manifest without a digest', 'data/venues/extra.json', {profile: 'directory'}],
  ],
  'second-reader': [
    ['another way to find Agentic Data', 'scripts/query.mjs', append('const folder = process.env.MSME_DATA_ROOT;')],
    ['a direct path to it', 'scripts/query.mjs', append("const folder = join(workspace, 'agentic-data');")],
    ['its reader called elsewhere', 'src/places.mjs', append("reader.readDataset('my-osm-poi', cache);")],
    ['a second reading of the pin', 'scripts/build.mjs', append("readFileSync('data/shared-data.json');")],
    ['a second composer', 'scripts/build.mjs', append("import {composeEdition} from '../src/edition.mjs';")],
    ['the curator’s import used by a preview', 'scripts/build.mjs', append("import {importVenues} from './import-venues.mjs';")],
  ],
  'second-layout': [
    ['a second page', 'web/review.html', '<nav></nav>'],
    ['a second toolbar', 'web/index.html', before => before.replace('</body>', '<nav></nav></body>')],
    ['a missing panel part', 'web/index.html', before => before.replace('id="results"', 'id="rows"')],
    ['a page that reads the scope', 'web/app.mjs', append('const local = snapshot.scope;')],
    ['a page that compares editions', 'web/app.mjs', append("if (edition === 'live') start();")],
    ['a page that checks the label', 'web/app.mjs', append("if (label === 'Local edition') start();")],
    ['a removed layout', 'web/style.css', append('.phone-sheet { display:block }')],
  ],
};

test('this repository holds one edition', () => {
  assert.ok(files.size > 100, 'the guard reads the repository');
  assert.deepEqual(findVariants(files), []);
  assert.deepEqual(Object.keys(CASES), RULES, 'every rule has cases');
});

for (const [rule, cases] of Object.entries(CASES)) test(rule + ' refuses each variant', () => {
  for (const [name, path, change] of cases) {
    const found = broken(path, change);
    assert.ok(found.length && found.every(item => item.rule === rule), name + ': ' + JSON.stringify(found));
  }
});

test('launch records, street files and tests are not place datasets', () => {
  const streets = {schema: 'agentic-geo/routing-network/v1', nodes: [[103.8, 1.3], [103.9, 1.4]], edges: [[0, 1, 12]]};
  for (const [path, value] of [['data/launches.json', [place]], ['data/streets/area.json', streets], ['test/fixtures/more.json', [place]]])
    assert.deepEqual(broken(path, value), [], path);
});

test('a pin must be on its owner’s pushed main branch, and an owner without one is reported as not checked', t => {
  const folder = mkdtempSync(join(tmpdir(), 'msme-pins-'));
  t.after(() => rmSync(folder, {recursive: true, force: true}));
  const git = (...args) => execFileSync('git', ['-C', join(folder, 'owner'), '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim();
  mkdirSync(join(folder, 'owner')); git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'pushed');
  const pushed = git('rev-parse', 'HEAD');
  assert.deepEqual(checkPins({owner: pushed}, folder), {findings: [], notChecked: ['owner']});
  git('update-ref', 'refs/remotes/origin/main', pushed);
  git('commit', '-q', '--allow-empty', '-m', 'local only');
  const local = git('rev-parse', 'HEAD');
  assert.deepEqual(checkPins({owner: pushed, absent: pushed}, folder), {findings: [], notChecked: ['absent']});
  for (const revision of [local, 'f'.repeat(40)])
    assert.deepEqual(checkPins({owner: revision}, folder).findings, [{rule: 'pin-not-on-main', path: 'owner', detail: revision}]);
});
