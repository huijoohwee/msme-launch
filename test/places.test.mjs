import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareOwners} from '../scripts/owners.mjs';
import {emptyEdition, fixtureEdition} from './fixtures/edition.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {createPlaces} from '../src/places.mjs';

prepareOwners();
const snapshot = await fixtureEdition();
const api = await bindDirectory(snapshot);
const read = async (name, args = {}) => (await api.callTool(name, args)).native;
const PIN = [103.83, 1.285];

test('search_pois ranks from a point across area labels, with the distance basis and the unlocated count', async () => {
  const found = await read('search_pois', {point: PIN});
  assert.equal(found.coverage, 'inside');
  assert.equal(found.containingArea.name, 'Bukit Merah');
  assert.deepEqual(found.places.slice(0, 2).map(p => [p.id, p.area, p.distance.meters]),
    [['common-loaf', 'Tiong Bahru', 249], ['paper-harbour', 'Tiong Bahru', 314]]);
  assert.ok(found.places.every(p => p.distance.basis === 'straight-line' && p.source && p.date && p.verification === 'fictional-sample'));
  assert.deepEqual([...found.places].sort((a, b) => a.distance.meters - b.distance.meters), found.places);
  assert.equal(found.unlocated, 1);
  assert.ok(!found.places.some(p => p.id === 'roving-repair'));
  // The planning area found for a pin is the one the boundary tool returns.
  const area = await read('list_planning_areas', {point: PIN});
  assert.equal(area.containingArea.id, found.containingArea.id);
});

test('search_pois agrees with the directory for the same phrase and accepts a planning-area name', async () => {
  for (const phrase of ['food & drink in tiong bahru', 'retail joo chiat', 'Moss']) {
    const directory = await read('query_launch_directory', {route: '#directory', phrase, sort: 'name'});
    assert.deepEqual((await read('search_pois', {phrase})).places.map(p => p.id), directory.map(row => row.id), phrase);
  }
  assert.deepEqual((await read('search_pois', {area: 'bukit merah'})).places.map(p => p.id), ['common-loaf', 'paper-harbour']);
  const limited = await read('search_pois', {limit: 2});
  assert.equal(limited.places.length, 2); assert.equal(limited.truncated, true);
});

test('search_pois says when a point is outside coverage and rejects bad input', async () => {
  const outside = await read('search_pois', {point: [2.3, 48.8]});
  assert.deepEqual([outside.coverage, outside.containingArea, outside.places], ['outside', null, []]);
  const places = createPlaces({listings: snapshot.listings, day: snapshot.day, distanceMeters: () => 0});
  for (const point of [[1], [200, 1], ['103.8', 1.2], [NaN, 1]]) assert.equal((await places.search_pois({point})).reason, 'invalid-coordinates');
  for (const limit of [0, 11, 1.5]) assert.equal((await places.search_pois({limit})).reason, 'invalid-limit');
  assert.equal((await places.search_pois({area: 4})).reason, 'invalid-filter');
  assert.equal((await places.search_pois({point: PIN})).coverage, 'unknown');
});

test('get_poi returns the listing facts with a source and date each, and names what is missing', async () => {
  const place = await read('get_poi', {id: 'common-loaf'});
  const {listing} = await read('get_launch_listing', {slug: 'common-loaf'});
  for (const field of ['name', 'category', 'area', 'summary', 'opened', 'openingOffer', 'founderNote', 'reviewUrl']) {
    assert.equal(place.fields[field].value, listing[field], field);
  }
  assert.ok(Object.values(place.fields).every(field => field.source && field.date));
  assert.notEqual(place.fields.planningArea.source, place.fields.name.source);
  const unlocated = await read('get_poi', {id: 'roving-repair'});
  assert.ok(unlocated.missing.includes('location')); assert.equal(unlocated.openStreetMapUrl, null);
  assert.equal((await read('get_poi', {id: 'not-listed'})).reason, 'place-not-found');
  assert.equal((await read('get_poi', {id: '../secret'})).reason, 'invalid-place-id');
});

test('compare_pois lines up the same fields with no score or ranking', async () => {
  const ids = ['paper-harbour', 'common-loaf', 'roving-repair'];
  const found = await read('compare_pois', {ids});
  assert.deepEqual(found.records.map(r => r.id), ids);
  for (const {field, values} of found.fields) assert.deepEqual(Object.keys(values), ids, field);
  assert.ok(found.records[2].missing.includes('location'));
  assert.doesNotMatch(JSON.stringify(found), /"(?:score|rank|votes?|winner)"/i);
  const places = createPlaces({listings: snapshot.listings, day: snapshot.day});
  for (const bad of [['common-loaf'], ['common-loaf', 'common-loaf'], ['a', 'b', 'c', 'd', 'e'], 'common-loaf']) {
    assert.equal((await places.compare_pois({ids: bad})).reason, 'invalid-place-ids');
  }
  assert.deepEqual(await places.compare_pois({ids: ['common-loaf', 'not-listed']}), {ok: false, reason: 'place-not-found', ids: ['not-listed']});
});

test('inspect_coverage states counts, dates and gaps, and leaves the withheld count unknown without a host', async () => {
  const all = await read('inspect_coverage');
  assert.deepEqual([all.admitted, all.unlocated, all.withheld], [6, 1, 0]);
  assert.ok(all.gaps.includes('places-without-location') && all.gaps.includes('opening-hours-not-recorded'));
  const area = await read('inspect_coverage', {area: 'Bukit Merah'});
  assert.deepEqual([area.admitted, area.withheld], [2, null]);
  assert.ok(area.gaps.includes('no-category:Services'));
  assert.deepEqual((await read('inspect_coverage', {area: 'Jurong West'})).gaps.slice(0, 1), ['no-places']);
  assert.equal((await read('inspect_coverage', {area: 'Atlantis'})).reason, 'area-not-found');
  assert.equal((await createPlaces({listings: snapshot.listings, day: snapshot.day}).inspect_coverage()).withheld, null);
});

test('an edition with no approved launch answers without inventing a place', async () => {
  const bound = await bindDirectory(await emptyEdition());
  const found = await bound.callTool('search_pois', {point: PIN});
  assert.equal(found.fictionalSample, undefined);
  assert.deepEqual([found.native.coverage, found.native.places, found.native.basis], ['inside', [], []]);
  assert.match((await bound.callTool('query_launch_directory', {})).hint, /No launch is approved yet/);
});
