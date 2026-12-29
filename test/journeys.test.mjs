import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {basename, join} from 'node:path';
import test from 'node:test';
import {createJourneys, WALK_METERS_PER_SECOND} from '../src/journeys.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {extractAsset, ownerImport, prepareOwners, root} from '../scripts/owners.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {compileStreets, streetNetwork, venueStreets} from '../scripts/streets.mjs';

prepareOwners();
const {indexRouting} = await ownerImport('agentic-geo', 'src/routing.mjs');
const {sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs');
const distanceMeters = (a, b) => sphericalDistanceMeters(a, b, 6371008.8);
const snapshot = await snapshotFor(true);
const network = streetNetwork(true);
const open = (value = network) => createJourneys({network: value, indexRouting, listings: snapshot.listings, distanceMeters});
const journeys = open();
const only = result => { assert.equal(result.ok, true); assert.equal(result.journeys.length, 1); return result.journeys[0]; };
const length = line => line.slice(1).reduce((sum, point, index) => sum + distanceMeters(line[index], point), 0);

test('the committed sample network is the compiled fixture and never credits a real map', async () => {
  const source = JSON.parse(readFileSync(join(root, 'test/fixtures/sample-streets.osm.json'), 'utf8'));
  const {text} = await compileStreets(source, {id: network.id, sourceDate: network.sourceDate, fictional: true});
  assert.equal(readFileSync(join(root, 'data/sample-streets.json'), 'utf8'), text);
  assert.match(network.attribution, /^Fictional/);
  assert.equal(streetNetwork(false), null);
});

test('the committed Chinatown network matches its manifest and carries its licence', async () => {
  const dir = join(root, 'data/streets');
  const manifest = JSON.parse(readFileSync(join(dir, 'sg-chinatown-walk.manifest.json'), 'utf8'));
  extractAsset('agentic-geo', 'src/dataset-manifest.mjs');
  const {readDatasetManifest, verifyDatasetFile} = await ownerImport('agentic-geo', 'src/dataset-manifest.mjs');
  const {credit, files: [described]} = readDatasetManifest(manifest);
  const file = join(root, described.path);
  await verifyDatasetFile(described, readFileSync(file));
  const streets = await venueStreets(file);
  assert.equal(streets.id, manifest.id);
  assert.equal(streets.sourceDate, credit.asOf);
  assert.equal(streets.attribution, '© OpenStreetMap contributors');
  assert.equal(streets.attribution, credit.credit);
  assert.equal(streets.licence, credit.licence + ' ' + credit.licenceUrl);
  assert.deepEqual([streets.nodes.length, streets.edges.length], [manifest.review.counts.nodes, manifest.review.counts.edges]);
  const notice = readFileSync(join(dir, 'LICENCE.md'), 'utf8');
  for (const text of [streets.attribution, credit.licenceUrl, credit.creditUrl, basename(file)]) assert.ok(notice.includes(text), text);
  assert.deepEqual([manifest.review.scope, manifest.review.fieldChecked], ['review', false]);
  assert.equal(streetNetwork(false), null);
});

test('every listed total equals its drawn line within one metre', () => {
  let compared = 0;
  for (const {id: slug} of snapshot.listings) for (const avoidStairs of [false, true]) {
    const result = journeys.list({slug, avoidStairs, maxMinutes: 60});
    for (const item of result.journeys ?? []) {
      const route = journeys.route({slug, toSlug: item.id, avoidStairs});
      assert.equal(route.meters, item.meters);
      assert.equal(route.seconds, item.seconds);
      assert.ok(Math.abs(length(route.coordinates) - item.meters) <= 1);
      compared += 1;
    }
  }
  assert.equal(compared, 8);
});

test('stairs, a one-way passage and a locked gate change the route', () => {
  const quick = journeys.route({slug: 'common-loaf', toSlug: 'paper-harbour'});
  const level = journeys.route({slug: 'common-loaf', toSlug: 'paper-harbour', avoidStairs: true});
  assert.ok(quick.steps.some(step => step.kind === 'steps'));
  assert.ok(level.steps.every(step => step.kind !== 'steps'));
  assert.ok(level.meters > quick.meters);
  // The arcade admits walkers in one direction only.
  assert.ok(only(journeys.list({slug: 'little-mill'})).meters > only(journeys.list({slug: 'moss-and-mortar'})).meters);
  const gate = [103.831, 1.2858];
  for (const route of [quick, level]) assert.ok(route.coordinates.every(point => distanceMeters(point, gate) > 1));
});

test('places without a street time are named and never estimated silently', () => {
  const result = journeys.list({slug: 'common-loaf'});
  assert.equal(result.basis, 'street-network');
  assert.deepEqual(result.omitted, {noLocation: ['roving-repair'], offNetwork: ['second-stitch'],
    unreachable: ['little-mill', 'moss-and-mortar'], beyondLimit: []});
  assert.deepEqual(journeys.list({slug: 'common-loaf', maxMinutes: 5}).omitted.beyondLimit, ['paper-harbour']);
  const off = journeys.list({slug: 'second-stitch'});
  assert.equal(off.coverage, 'listing-off-network');
  assert.deepEqual(off.journeys, []);
  assert.equal(journeys.reach({slug: 'second-stitch', minutes: 5}), null);
});

test('an edition without streets returns a labelled straight-line estimate', () => {
  const result = open(null).list({slug: 'common-loaf'});
  assert.equal(result.requestedBasis, 'street-network');
  assert.equal(result.basis, 'straight-line');
  assert.equal(result.coverage, 'no-network');
  assert.equal(result.network, null);
  const {meters, seconds} = only(result);
  assert.ok(Math.abs(meters - distanceMeters([103.832, 1.284], [103.828, 1.287])) <= 1);
  assert.ok(Math.abs(seconds - meters / WALK_METERS_PER_SECOND) <= 1);
  assert.equal(open(null).route({slug: 'common-loaf', toSlug: 'paper-harbour'}), null);
});

test('reachable streets grow with the time limit', () => {
  const total = minutes => journeys.reach({slug: 'common-loaf', minutes}).reduce((sum, line) => sum + length(line), 0);
  assert.ok(total(5) > 0 && total(5) < total(10));
  assert.equal(journeys.reach({slug: 'common-loaf', minutes: 7}), null);
});

test('the agent tool returns the same journeys and refuses invalid input', async () => {
  const api = await bindDirectory(snapshot);
  const call = args => api.callTool('list_listing_journeys', args);
  const {native, ...envelope} = await call({slug: 'common-loaf', avoidStairs: true});
  const body = native ?? envelope;
  assert.deepEqual((body.output ?? body).journeys, journeys.list({slug: 'common-loaf', avoidStairs: true}).journeys);
  for (const args of [{slug: '../x'}, {slug: 'none'}, {slug: 'common-loaf', maxMinutes: 61}, {slug: 'common-loaf', basis: 'guess'},
    {slug: 'common-loaf', categories: 'Retail'}, {slug: 'roving-repair'}]) {
    const refused = await call(args);
    assert.equal(refused.native?.ok ?? refused.ok, false, JSON.stringify(args));
  }
  const live = await call({slug: 'common-loaf', edition: 'live'});
  assert.equal(live.native?.ok ?? live.ok, false);
});
