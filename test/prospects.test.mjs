import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after, before, test} from 'node:test';
import {CHECKS, auditProspect, comparePeers, listFixes, prospectBrief, rankProspects, reachGrid, reachRadius, readConfirmed, scoreRecord} from '../src/prospects.mjs';
import {emptyBook, readBook, removeProspect, saveProspect} from '../src/prospect-book.mjs';
import {closedProspectBook, createProspecting, openProspectBook, prospectDispatcher, prospectRoutes} from '../scripts/prospects.mjs';
import {prepareOwners} from '../scripts/owners.mjs';

prepareOwners();
const DAY = '2026-12-28', HOME = [103.83, 1.285];
// One degree is 111,195 m here, so test distances can be read off the coordinates.
const flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 111_195, east = meters => [HOME[0] + meters / 111_195, HOME[1]];
const shop = (id, extra = {}) => ({id: 'osm-node-' + id, name: 'Shop ' + id, category: 'cafe', tag: 'amenity:cafe', coords: HOME, phone: null, website: null, orderLink: null, social: [], openingHours: null,
  address: null, brand: null, editedOn: '2026-01-01', checkedOn: null, url: 'https://www.openstreetmap.org/node/' + id, ...extra});
const full = {phone: '6000 0000', website: 'https://reviews.example/', orderLink: 'https://reviews.example/menu', social: ['Instagram'], openingHours: 'Mo-Su 08:00-17:00', address: '1 Any Street'};
const state = (row, id, confirmed) => scoreRecord(row, DAY, confirmed).checks.find(item => item.id === id).state;
const options = {day: DAY, distanceMeters: flat};

test('a score counts only what could be answered, and says what it could not', () => {
  assert.equal(scoreRecord(shop(1, full), DAY).score, 100); assert.equal(scoreRecord(shop(1, full), DAY).answered, 8);
  const bare = scoreRecord(shop(1), DAY);
  assert.equal(bare.score, 12, '10 of 85 points: only the recent update'); assert.equal(bare.answered, 7);
  assert.deepEqual(bare.checks.filter(item => item.state === 'unknown').map(item => item.id), ['secure', 'photos', 'reviews', 'replies']);
  assert.ok(bare.checks.every(item => item.state === 'yes' || item.confirm), 'every open check says how to settle it');
  assert.equal(state(shop(1, {website: 'http://reviews.example/'}), 'secure'), 'unknown', 'an http address on a record does not prove the site is not secure');
  assert.equal(state(shop(1, {editedOn: '2019-01-01'}), 'current'), 'not-on-record'); assert.equal(state(shop(1, {editedOn: '2019-01-01', checkedOn: '2026-02-01'}), 'current'), 'yes');
  assert.equal(state(shop(1, {editedOn: null}), 'current'), 'unknown');
});

test('only a person can turn a gap on the record into a confirmed gap', () => {
  const row = shop(1);
  assert.equal(state(row, 'phone'), 'not-on-record'); assert.equal(state(row, 'phone', {phone: {has: false, on: DAY}}), 'no'); assert.equal(state(row, 'phone', {phone: {has: true, on: DAY}}), 'yes');
  assert.equal(state(shop(1, full), 'secure', {website: {has: false, on: DAY}}), 'unknown', 'no site, so no address to check');
  for (const bad of [null, [], {phone: true}, {phone: {has: 'yes', on: DAY}}, {phone: {has: true}}, {nothing: {has: true, on: DAY}}]) assert.throws(() => readConfirmed(bad), {code: 'invalid-checks'});
});

test('prospects list kept-up records first, then the most gaps, then the nearest, without chains', () => {
  const rows = [shop(1, {...full, coords: east(10)}), shop(2, {coords: east(500)}), shop(3, {coords: east(100)}), shop(4, {coords: east(5), editedOn: '2017-01-01'}), shop(5, {brand: 'Big Chain'}),
    ...[6, 7, 8].map(id => shop(id, {name: 'Same  Name'})), shop(9, {phone: '1', coords: east(50)})];
  const found = rankProspects({businesses: rows, point: HOME, ...options});
  assert.deepEqual(found.prospects.map(row => row.id.slice(9)), ['3', '2', '9', '1', '4']);
  assert.deepEqual([found.considered, found.chainsLeftOut, found.matched, found.older, found.prospects[0].meters], [9, 4, 5, 1, 100]);
  assert.equal(rankProspects({businesses: rows, point: HOME, chains: true, ...options}).matched, 9);
  assert.deepEqual(rankProspects({businesses: rows, point: HOME, missing: 'phone', ...options}).prospects.map(row => row.id.slice(9)), ['3', '2', '4']);
  for (const missing of ['photos', 'nothing']) assert.throws(() => rankProspects({businesses: rows, point: HOME, missing, ...options}), {code: 'invalid-gap'});
  assert.throws(() => rankProspects({businesses: rows, point: HOME, limit: 51, ...options}), {code: 'invalid-limit'});
});

test('peers are the nearest of the same category, and confirmed gaps are raised first', () => {
  const row = shop(1), others = [shop(2, {...full, coords: east(100)}), shop(3, {phone: '1', coords: east(200)}), shop(4, {category: 'bar', ...full}), shop(5, {coords: east(900)})];
  const peers = comparePeers(row, [row, ...others], {...options, count: 2});
  assert.deepEqual([peers.count, peers.withinMeters, peers.have.phone, peers.have.website, peers.nearest.map(item => item.id.slice(9))], [2, 200, 2, 1, ['2', '3']]);
  assert.equal('photos' in peers.have, false, 'nothing is said about what the record cannot hold');
  const fixes = listFixes(scoreRecord(row, DAY, {photos: {has: false, on: DAY}}).checks, peers);
  assert.deepEqual(fixes.slice(0, 3).map(item => [item.id, item.confirmed]), [['photos', true], ['phone', false], ['website', false]], 'every neighbour lists a phone, so it comes before the website');
  assert.equal(fixes[0].peers, null);
});

test('the grid counts who is closer at each point, and never when a closer business could be missing', () => {
  const row = shop(1), rival = shop(2, {name: 'Rival', coords: east(400)}), grid = reachGrid(row, [row, rival, shop(3, {category: 'bar'})], {distanceMeters: flat});
  assert.deepEqual([grid.points.length, grid.businesses, grid.closestAt, grid.nearestThreeAt], [25, 2, 15, 25]);
  assert.deepEqual(grid.points.slice(10, 15).map(item => [item.position, item.closest]), [[1, 'Shop 1'], [1, 'Shop 1'], [1, 'Shop 1'], [2, 'Rival'], [2, 'Rival']]);
  assert.deepEqual(grid.others.map(item => item.name), ['Rival']);
  assert.ok(grid.points[0].coords[1] > HOME[1] && grid.points[0].coords[0] < HOME[0], 'the first point is the north-west corner');
  const found = {businesses: [row, rival], truncated: false, radiusMeters: reachRadius(1000)};
  assert.ok(auditProspect(row, found, options).reach); assert.equal(auditProspect(row, {...found, truncated: true}, options).reach, null); assert.equal(auditProspect(row, {...found, radiusMeters: 1000}, options).reach, null);
  assert.throws(() => reachGrid(row, [], {distanceMeters: flat, size: 6}), {code: 'invalid-grid'});
});

test('the brief separates confirmed gaps from open ones and credits the source', () => {
  const row = shop(1, {editedOn: '2019-01-01'}), found = {businesses: [row, shop(2, {...full, coords: east(100)})], truncated: false, radiusMeters: 2000, attribution: '© OpenStreetMap contributors', licence: 'ODbL', dataAsOf: DAY};
  const text = prospectBrief(auditProspect(row, found, {...options, confirmed: {website: {has: false, on: DAY}}}), 'Cafés');
  assert.match(text, /## Confirmed gaps\n- Add a website link\. 1 of the 1 nearest cafés lists it\. Checked 2026-12-28\./);
  assert.match(text, /## Check these first\nThe public record does not show these\. The business may already have them\./);
  assert.match(text, /last updated on 2019-01-01\. Confirm the business still trades/); assert.match(text, /not a search ranking/); assert.match(text, /© OpenStreetMap contributors, ODbL/);
});

test('the list keeps a stage, a note and dated checks, and refuses a damaged file', () => {
  const one = saveProspect(emptyBook(), shop(1), {stage: 'ready', note: 'Ask for Mei'}, DAY), two = saveProspect(one, shop(1), {confirmed: {phone: {has: true, on: DAY}}}, '2026-12-29');
  assert.deepEqual([two.revision, two.saved.length, two.saved[0].stage, two.saved[0].note, two.saved[0].addedOn, two.saved[0].updatedOn], [3, 1, 'ready', 'Ask for Mei', DAY, '2026-12-29']);
  assert.equal('phone' in two.saved[0], false, 'a phone number is read from the record each time and never copied');
  assert.deepEqual(removeProspect(two, 'osm-node-1').saved, []); assert.throws(() => removeProspect(two, 'osm-node-2'), {code: 'prospect-not-saved'});
  for (const change of [{stage: 'sold'}, {note: 'x'.repeat(2001)}, {confirmed: {phone: true}}]) assert.throws(() => saveProspect(one, shop(1), change, DAY));
  for (const bad of [null, {}, {...one, schema: 'other'}, {...one, saved: [{}]}, {...one, saved: [one.saved[0], one.saved[0]]}]) assert.throws(() => readBook(bad), {code: 'invalid-prospect'});
});

const asked = [];
let down = false;
const records = [shop(1), shop(2, {...full, coords: east(100)}), shop(3, {coords: east(300)})];
const businesses = {categories: {cafe: 'Cafés', bar: 'Bars'},
  async search(query) { asked.push(query); if (down) throw Object.assign(Error('The OpenStreetMap search service is busy. Try again in a minute.'), {code: 'OSM_BUSINESSES_BUSY'}); if (query.categories[0] === 'bar') throw Error('secret detail');
    return {...query, truncated: false, businesses: records, attribution: '© OpenStreetMap contributors', licence: 'ODbL', dataAsOf: DAY}; },
  async get(id) { if (down) throw Object.assign(Error('busy'), {code: 'OSM_BUSINESSES_BUSY'}); return {business: records.find(row => row.id === id) ?? null}; }};
const prospecting = await createProspecting({businesses, today: () => DAY});
let server, base, book, folder;
before(async () => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), 'msme-prospects-'))); book = await openProspectBook(join(folder, 'prospects.json'));
  server = createServer(prospectRoutes(prospecting, book)); await new Promise(done => server.listen(0, '127.0.0.1', done)); base = 'http://127.0.0.1:' + server.address().port;
});
after(() => { server.close(); rmSync(folder, {recursive: true, force: true}); });
const post = async (path, body, headers = {}) => { const reply = await fetch(base + '/prospects/' + path, {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: typeof body === 'string' ? body : JSON.stringify(body)}); return {status: reply.status, body: await reply.json().catch(() => null)}; };

test('a search sends a rounded point, a distance and a category, and nothing else', async () => {
  const {status, body} = await post('find', {point: [103.8301234, 1.2854321], category: 'cafe', note: 'something private'});
  assert.equal(status, 200); assert.deepEqual(asked.at(-1), {point: [103.83, 1.285], radiusMeters: 1000, categories: ['cafe']});
  assert.deepEqual(body.prospects.map(row => row.id.slice(9)), ['1', '3', '2']); assert.match(body.meaning, /The business may have it/);
  assert.equal((await post('find', {area: 'bedok', category: 'cafe'})).body.area, 'Bedok');
  for (const [input, code] of [[{category: 'cafe'}, 'invalid-place'], [{category: 'cafe', point: [1]}, 'invalid-place'], [{category: 'cafe', area: 'Atlantis'}, 'unknown-area'], [{category: 'toString', area: 'Bedok'}, 'unknown-category'], [{category: 'cafe', area: 'Bedok', radiusMeters: 7}, 'invalid-radius']])
    assert.deepEqual([(await post('find', input)).status, (await post('find', input)).body.code], [400, code]);
});

test('saving keeps a private file, dates each answer once and refuses an old window', async () => {
  assert.equal(existsSync(join(folder, 'prospects.json')), false, 'nothing is written before the first save');
  const first = await post('save', {id: 'osm-node-1', revision: 1, stage: 'ready', note: 'Ask for Mei', confirmed: {phone: true, photos: false}});
  assert.equal(first.status, 200); assert.equal(statSync(join(folder, 'prospects.json')).mode & 0o777, 0o600);
  assert.deepEqual(first.body.saved[0].confirmed, {phone: {has: true, on: DAY}, photos: {has: false, on: DAY}});
  assert.equal((await post('save', {id: 'osm-node-1', revision: 1, note: 'late'})).status, 409);
  const {body} = await post('audit', {id: 'osm-node-1'}); assert.equal(body.entry.note, 'Ask for Mei'); assert.equal(body.audit.fixes[0].id, 'photos'); assert.doesNotMatch(body.audit.brief, /Mei|Ready/);
  down = true;
  const offline = await post('save', {id: 'osm-node-1', revision: 2, stage: 'contacted', confirmed: {photos: null}}); down = false;
  assert.deepEqual([offline.status, offline.body.saved[0].stage, offline.body.saved[0].confirmed], [200, 'contacted', {phone: {has: true, on: DAY}}], 'a saved business can be changed while the lookup is down');
  assert.equal((await post('save', {id: 'osm-node-99', revision: 3})).status, 404);
  assert.deepEqual((await post('remove', {id: 'osm-node-1', revision: 3})).body.saved, []);
});

test('a list that cannot be read is never replaced and never stops a search', async () => {
  const path = join(folder, 'damaged.json'); writeFileSync(path, '{');
  const error = await openProspectBook(path).catch(reason => reason); assert.match(error.message, /could not be read\. It has not been changed/);
  await assert.rejects(openProspectBook(new URL('../data/x.json', import.meta.url).pathname), /outside this repository/);
  const other = createServer(prospectRoutes(prospecting, closedProspectBook(error))); await new Promise(done => other.listen(0, '127.0.0.1', done));
  const url = 'http://127.0.0.1:' + other.address().port + '/prospects/', send = (name, body) => fetch(url + name, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  assert.match((await (await fetch(url + 'state')).json()).list.reason, /has not been changed/); assert.equal((await send('find', {area: 'Bedok', category: 'cafe'})).status, 200); assert.equal((await send('save', {id: 'osm-node-1', revision: 1})).status, 400);
  other.close(); assert.equal(readFileSync(path, 'utf8'), '{');
});

test('other pages, other methods and broken bodies are refused, and an unexpected error keeps its detail here', async t => {
  assert.equal((await fetch(base + '/prospects/state', {headers: {Origin: 'http://evil.example'}})).status, 403); assert.equal((await fetch(base + '/prospects/state', {headers: {'Sec-Fetch-Site': 'cross-site'}})).status, 403);
  assert.equal((await fetch(base + '/prospects/find')).status, 404); assert.equal((await post('find', '{')).status, 400); assert.equal((await post('find', 'null')).status, 400);
  assert.equal((await post('find', {}, {'Content-Type': 'text/plain'})).status, 415); assert.equal((await post('find', {area: 'x'.repeat(17_000)})).status, 413);
  t.mock.method(console, 'error', () => {});
  const failed = await post('find', {area: 'Bedok', category: 'bar'}); assert.equal(failed.status, 502); assert.doesNotMatch(JSON.stringify(failed.body), /secret/);
  down = true; const busy = await post('find', {area: 'Bedok', category: 'cafe'}); down = false; assert.deepEqual([busy.status, busy.body.code], [502, 'OSM_BUSINESSES_BUSY']); assert.match(busy.body.error, /Try again in a minute/);
});

test('an MCP host gets three open-world reads and never the private list', async () => {
  const dispatcher = await prospectDispatcher(prospecting), rpc = async (method, params) => (await dispatcher.handleMessage({jsonrpc: '2.0', id: 1, method, params})).result;
  const {tools} = await rpc('tools/list', {});
  assert.deepEqual(tools.map(tool => tool.name), ['find_prospects', 'audit_prospect', 'map_prospect_reach']); assert.ok(tools.every(({annotations}) => annotations.readOnlyHint && annotations.openWorldHint));
  const run = async (name, args) => (await rpc('tools/call', {name, arguments: args})).structuredContent;
  assert.equal((await run('find_prospects', {category: 'cafe', area: 'Bedok', limit: 1})).prospects.length, 1);
  await book.write(saveProspect((await book.read()).current, shop(1), {note: 'Ask for Mei', confirmed: {photos: {has: false, on: DAY}}}, DAY), (await book.read()).current);
  const audit = await run('audit_prospect', {id: 'osm-node-1'}); assert.equal('reach' in audit, false); assert.equal(audit.confirmed, 0); assert.doesNotMatch(JSON.stringify(audit), /Mei/);
  const reach = await run('map_prospect_reach', {id: 'osm-node-1', size: 7}); assert.deepEqual([reach.basis, reach.points.length], ['straight-line', 49]);
  assert.deepEqual([(await run('audit_prospect', {id: 'osm-node-99'})).reason, (await run('map_prospect_reach', {id: 'osm-node-1', size: 6})).reason], ['business-gone', 'invalid-grid']);
  assert.equal((await rpc('tools/call', {name: 'find_prospects', arguments: {category: 'bar', area: 'Bedok'}})).isError, true);
  assert.ok(CHECKS.length > 8);
});
