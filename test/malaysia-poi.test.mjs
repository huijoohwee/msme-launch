import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPoiPart, buildMalaysiaPoi} from '../scripts/malaysia-poi.mjs';
import {intersection, selectPoiRows} from '../web/malaysia-poi.mjs';
import {validMalaysiaPoi, readMalaysiaSelections, writeMalaysiaSelections} from '../web/malaysia-saved.mjs';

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
test('reject an altered shared manifest', async () => {
  await assert.rejects(buildMalaysiaPoi({revision:'a'.repeat(40), manifestSha256:'b'.repeat(64),
    manifestPath:'manifest.json'}, '/unused', () => Buffer.from('{}')), /manifest-mismatch/);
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
