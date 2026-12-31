import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPoiPart, writeMapView} from '../scripts/malaysia-poi.mjs';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createMapPlaces} from '../src/map-places.mjs';
import {createPlaces} from '../src/places.mjs';
import {extractAsset, ownerImport, placeGroups} from '../scripts/owners.mjs';
import {intersection, selectPoiRows} from '../web/malaysia-poi.mjs';
import {validMalaysiaPoi, readMalaysiaSelections, writeMalaysiaSelections} from '../web/malaysia-saved.mjs';

extractAsset('agentic-geo', 'src/malaysia-areas.mjs');
const {malaysiaState} = await ownerImport('agentic-geo', 'src/malaysia-areas.mjs');

test('project points and polygon representatives with stable IDs', () => {
  const collection = {type:'FeatureCollection',features:[
    {id:'osm-node-1',properties:{name:'Market',category:'amenity:marketplace'},geometry:{type:'Point',coordinates:[102,3]}},
    {id:'osm-way-2',properties:{name:'Park',category:'leisure:park'},geometry:{type:'Polygon',coordinates:[]}},
  ]};
  assert.deepEqual(projectPoiPart(collection, () => [103,4]), [
    ['osm-node-1','Market','amenity:marketplace',102,3], ['osm-way-2','Park','leisure:park',103,4]]);
  assert.throws(() => projectPoiPart(collection, () => [NaN,4]), /coordinate/);
});
test('select visible POIs, respect boundaries and bound markers', () => {
  const parts = [[['osm-node-1','A','shop',102,3],['osm-node-2','B','shop',103,4],
    ['osm-node-3','C','shop',104,5],['osm-node-4','D','shop',102.1,3.1]]];
  const bounds = [[101,2],[103.5,4.5]];
  const rows = selectPoiRows(parts, bounds, ([x]) => x < 103, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'osm-node-1');
  assert.deepEqual(intersection(bounds, [[103,4],[105,6]]), [[103,4],[103.5,4.5]]);
  assert.equal(intersection(bounds, [[105,6],[106,7]]), null);
});
test('the view reader finds places by point, state, words and ID, and says what it read', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'msme-map-view-'));
  try {
    const place = (id, name, category, coordinates, state) => ({id, properties:{name, category, sourceArea:{state}}, geometry:{type:'Point', coordinates}});
    const johor = [place('osm-node-1','Kedai Kopi','amenity:cafe',[103.7,1.5],'Johor'), place('osm-node-2','Pasar','amenity:fast_food',[103.71,1.5],'Johor')];
    const kl = [place('osm-way-3','Menara','tourism:attraction',[101.7,3.1],'W.P. Kuala Lumpur')];
    const part = (region, features) => ({part:{region, featureCount:features.length}, data:{type:'FeatureCollection', features}});
    const manifest = {review:{featureCount:3, withheldCount:1}, attribution:{source:'Test map', asOf:'2026-01-01', licence:'Test only', credit:'© Test'}};
    await writeMapView({manifest, parts:[part('MY01', johor), part('MY14', kl)], centroid:null, states:{}}, directory);
    const read = [], places = createMapPlaces({malaysiaState, readJson:async name => { read.push(name); return JSON.parse(await readFile(join(directory, name), 'utf8')); },
      createBoundaryIndex:() => ({lookupPoint:([x]) => x > 103 ? {name:'Johor'} : null}), distanceMeters:(a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]) * 111_000});
    assert.deepEqual(await places.regions(), ['Johor', 'Kuala Lumpur']);
    const near = await places.near([103.7,1.5], {limit:1});
    assert.deepEqual([near.places[0].row.id, near.regionsRead, near.withinKm, near.truncated], ['osm-node-1', ['Johor'], 2, true]);
    assert.ok(!read.some(name => name.startsWith('detail-203')), 'Files far from the point are not read');
    assert.deepEqual((await places.inRegion('johor', {limit:5, category:'fast food'})).places.map(row => row.id), ['osm-node-2']);
    assert.deepEqual((await places.inRegion('KL', {limit:5, query:'menara'})).places.map(row => [row.id, row.area, row.status.verification]), [['osm-way-3','Kuala Lumpur','unverified']]);
    assert.equal((await places.get('osm-way-3')).name, 'Menara'); assert.equal(await places.get('osm-node-9'), null); assert.equal(await places.get('../index'), null);
    assert.equal(await places.lookupRegion([103.7,1.5]), 'Johor'); assert.equal(await places.lookupRegion([2,48]), null);
    assert.equal(await places.inRegion('Atlantis'), null);
    for (const name of ['kl', 'W.P. Kuala Lumpur', 'Wilayah Persekutuan Kuala Lumpur']) assert.equal((await places.inRegion(name)).region, 'Kuala Lumpur', name);
    assert.equal(places.regionId('Penang'), 'my-state:pulau-pinang'); assert.equal(places.regionId('Malaysia'), null);
  } finally { await rm(directory, {recursive:true, force:true}); }
});
test('Malaysian places filter by Gateway’s groups on every surface', async () => {
  const groups = await placeGroups(), directory = await mkdtemp(join(tmpdir(), 'msme-map-groups-'));
  assert.deepEqual(groups.find(({id}) => id === 'food-court'), {id:'food-court', label:'Food courts', tags:['amenity:food_court']});
  try {
    const kinds = ['amenity:food_court','shop:bakery','shop:pastry','amenity:cafe','amenity:parking'];
    const features = kinds.map((category, i) => ({id:'osm-node-' + (i+1), properties:{name:'Place ' + (i+1), category, sourceArea:{state:'Johor'}}, geometry:{type:'Point', coordinates:[103.7+i/1000,1.5]}}));
    await writeMapView({manifest:{review:{featureCount:5, withheldCount:0}, attribution:{source:'Test map', asOf:'2026-01-01', licence:'Test only', credit:'© Test'}},
      parts:[{part:{region:'MY01', featureCount:5}, data:{type:'FeatureCollection', features}}], centroid:null, states:{}, groups}, directory);
    const distanceMeters = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]) * 111_000;
    const mapPlaces = createMapPlaces({malaysiaState, readJson:async name => JSON.parse(await readFile(join(directory, name), 'utf8')), createBoundaryIndex:() => ({lookupPoint:() => ({name:'Johor'})}), distanceMeters});
    const places = createPlaces({listings:[], day:'2026-12-30', distanceMeters, mapPlaces, planningAreas:{boundaryIndex:{lookupPoint:() => null, list:() => []}}});
    const found = async query => (await places.search_pois(query)).places.map(row => row.id);
    for (const category of ['food-court','Food courts','food court']) assert.deepEqual(await found({area:'Johor', category}), ['osm-node-1'], category);
    assert.deepEqual(await found({area:'Johor', category:'bakery'}), ['osm-node-2','osm-node-3'], 'a group covers all its tags');
    assert.deepEqual(await found({area:'Johor', category:'shop:bakery'}), ['osm-node-2'], 'a full tag stays exact');
    assert.deepEqual(await found({area:'Johor', category:'cafes'}), ['osm-node-4']); assert.deepEqual(await found({area:'Johor', category:'parking'}), ['osm-node-5']);
    assert.deepEqual(await found({phrase:'food courts in Johor'}), ['osm-node-1']); assert.deepEqual(await found({point:[103.7,1.5], phrase:'bakeries and sweets'}), ['osm-node-2','osm-node-3']);
    const {groups:counted, categories} = await places.inspect_coverage({area:'Johor'});
    assert.deepEqual(counted.filter(row => row.admitted).map(({id, admitted}) => [id, admitted]), [['cafe',1],['food-court',1],['bakery',2]]);
    assert.equal(categories.length, 5, 'exact tags are still listed');
    const [row] = selectPoiRows([[['osm-node-1','A','amenity:food_court',102,3]]], [[101,2],[103,4]], undefined, 1, groups);
    assert.deepEqual([row.category, row.summary], ['Food courts','OpenStreetMap · amenity:food_court']);
  } finally { await rm(directory, {recursive:true, force:true}); }
});
test('selected Malaysian POIs survive device storage with invalid entries discarded', () => {
  const values = new Map(), storage = {getItem:k => values.get(k),setItem:(k,v) => values.set(k,v),removeItem:k => values.delete(k)};
  const row = {id:'osm-node-1',name:'Market',category:'shop',area:'Malaysia',coords:[102,3]};
  assert.equal(validMalaysiaPoi({...row,coords:[999,3]}), false);
  writeMalaysiaSelections([row,{...row,id:'invalid'}], storage);
  assert.deepEqual(readMalaysiaSelections(storage), [row]);
  writeMalaysiaSelections([], storage);
  assert.deepEqual(readMalaysiaSelections(storage), []);
});

test('regional POIs share the existing Singapore listing collection', async () => {
  const {createRegionalListings} = await import('../web/regional-listings.mjs');
  const sg = {id:'nea-123',name:'Singapore centre',area:'Singapore'};
  const my = {id:'osm-node-1',name:'Johor market',category:'shop',area:'Malaysia',coords:[103.8,1.5]};
  const rows = [sg], validIds = new Set([sg.id]);
  const regional = createRegionalListings({rows, validIds, shortlist:{list:()=>[]}, enabled:true,
    addCategory:()=>{}, render:()=>{}});
  regional.onRows([my]);
  assert.deepEqual(regional.sourceRows({}), [sg,my]);
  assert.ok(validIds.has(my.id));
  regional.onRows([], false);
  assert.deepEqual(regional.sourceRows({}), [sg]);
});
