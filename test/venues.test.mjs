import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {prepareVenueOwners, ownerImport, planningPack} from '../scripts/owners.mjs';
import {importVenues} from '../scripts/import-venues.mjs';
import {reviewVenues, venueCredits, venueSnapshot} from '../src/venues.mjs';
import {board, filterListings, publicListings} from '../src/launches.mjs';

prepareVenueOwners();
const geo = await ownerImport('agentic-geo','src/local-poi.mjs');
const catalog = await ownerImport('agentic-gateway','connectors/open-data-catalog.mjs');
const boundaries = await ownerImport('agentic-geo','src/boundaries.mjs');
const owners = {geo, catalog, areas:boundaries.createSgPlanningAreaIndex(planningPack())};
const point = (id, properties={}) => ({
  id, type:'Feature',geometry:{type:'Point', coordinates:[103.82,1.30]},
  properties:{name:'Fictional studio',category:'Workshop',summary:'Test only',...properties},
});
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function run(features, fields={}, stalls) {
  const input=Buffer.from(JSON.stringify({type:'FeatureCollection',features}));
  return reviewVenues(input,{profile:'directory', source:'Synthetic', licence:'Test only', asOf:'2020-01-02',
    accessedOn:'2020-01-03',inputSha256:sha(input),...fields},owners,stalls);
}

test('independent categories, mapping, digest and publication boundaries', async () => {
  const project=await run([point('studio',{consentRef:'private',status:'approved',day:'2020-01-02',votes:43}),
    point('school',{category:'Education',privateNotes:'private'})]);
  const snapshot=venueSnapshot(project);
  assert.deepEqual(venueCredits(project).map(({parts})=>parts.map(({text})=>text)),[['Synthetic','Accessed 2020-01-03','Test only']]);
  assert.deepEqual(snapshot.listings.map(r=>r.category).sort(), ['Education','Workshop']);
  assert.match(project.featureCollection.attribution.areaCredit, /Urban Redevelopment Authority/);
  assert.ok(snapshot.listings.every(row=>row.area && row.areaId.startsWith('sg-planning-area:')));
  assert.equal(sha(JSON.stringify(project.featureCollection)),project.provenance.outputSha256);
  assert.doesNotMatch(JSON.stringify(project),/private|consentRef|approved|votes/);
  assert.deepEqual(board(snapshot.listings,snapshot.day),[]);
  assert.throws(()=>publicListings(snapshot.listings,snapshot.day), /invalid-status/);
});

test('facility policy reconciles exclusions, preserves leading zeros and does not invent missing addresses',async()=>{
  const properties={NAME:'Fictional market',ADDRESSPOSTALCODE:'012345',STATUS:'Existing',PHOTOURL:'private'};
  const project=await run([point('a',properties),point('b',{STATUS:'Under Construction'})],
    {profile:'nea_hawker_centres'});
  assert.equal(project.provenance.pointCount,1);
  assert.equal(project.provenance.withheldCount,project.excluded.construction);
  assert.equal(project.excluded.construction,1);
  const [centre]=project.featureCollection.features;
  assert.equal(centre.id,'nea-012345');
  assert.equal(centre.properties.summary,'Singapore 012345');
  assert.equal(project.featureCollection.attribution.licence,catalog.SG_OPEN_DATA_LICENCE);
  assert.doesNotMatch(JSON.stringify(project),/private/);
  await assert.rejects(run([point('a',{...properties,STATUS:'Unknown'})],{profile:'nea_hawker_centres'}),/unreviewed/);
});

test('incomplete reviews, changed bytes, unsupported features and collisions fail closed', async () => {
  for (const fields of [{licence:''},{source:' '},{asOf:'2020-02-30'},{accessedOn:'2019-12-31'},
    {inputSha256:'a'.repeat(64)},{profile:'unknown'}]) await assert.rejects(run([point('a')],fields));
  await assert.rejects(run([point('a'),point('a')]),/duplicate/);
  await assert.rejects(run([point('a'),{}]),/withheld/);
  await assert.rejects(run([point('a',{name:' '})]),/invalid-venue-name/);
  for (const coords of [[103,100],[1.3,103.9],[0,0]]) {
    const item=point('a');
    item.geometry.coordinates=coords;
    await assert.rejects(run([item]),/coordinates|planning-areas/);
  }
});

test('local file limit and official source binding apply before any snapshot',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'venues-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'points.geojson'),manifest=join(dir,'review.json');
  writeFileSync(file,Buffer.alloc(500_000));
  await assert.rejects(importVenues(file),/file-size/);
  writeFileSync(file,JSON.stringify({type:'FeatureCollection',features:[point('a',
    {NAME:'Synthetic',STATUS:'Existing',ADDRESSPOSTALCODE:'012345'})]}));
  await assert.rejects(importVenues(file),/digest-mismatch/);
  await assert.rejects(importVenues(file,'--stalls='+file),/stall-source-digest-mismatch/);
  writeFileSync(manifest,JSON.stringify({profile:'nea_hawker_centres'}));
  await assert.rejects(importVenues(file,manifest),/custom-source/);
});

const centre = point('market', {NAME:'Fixture market', STATUS:'Existing', ADDRESSPOSTALCODE:'012345',
  ADDRESSBLOCKHOUSENUMBER:'5A', ADDRESSSTREETNAME:'Example Ave 2'});
const registry = changes => ({entity_status_description:'Live', primary_ssic_code:'56140',
  postal_code:'012345', block:'5a', street_name:'EXAMPLE  AVENUE 2', level_no:'1', unit_no:'07',
  entity_name:'Fixture Porridge', email:'private', ...changes});
function stallFile(rows, fields={}) {
  const bytes = Buffer.from(JSON.stringify(rows));
  return {bytes,manifest:{profile:'acra_stalls', asOf:'2020-01-01', accessedOn:'2020-01-03',
    inputSha256:sha(bytes), rowCount:rows.length, ...fields}};
}
const nea = {profile:'nea_hawker_centres'};

test('each reviewed unit links to one centre, searchable by name and unit without another pin', async () => {
  const stalls = stallFile([registry(), registry({level_no:'B01',unit_no:'K02',entity_name:'Fixture kiosk'}),
    registry({postal_code:'001234'}), registry({unit_no:'12-13'}), registry({block:'5'}),
    registry({street_name:'Example Avenue 3'}), registry({entity_status_description:'Cancelled'}),
    registry({primary_ssic_code:'00000'})]);
  const result = await run([centre],nea,stalls);
  assert.deepEqual(result.provenance.stalls, {input:8,linked:2,withheld:6,
    excluded:{ineligible:2,incomplete:1,ambiguous:0,addressMismatch:2,noCentre:1}});
  assert.equal(sha(JSON.stringify(result.featureCollection)), result.provenance.outputSha256);
  assert.doesNotMatch(JSON.stringify(result),/private|entity_status_description|primary_ssic_code/);
  const {listings} = venueSnapshot(result), [,units] = venueCredits(result);
  assert.match(units.note,/^Directory total of 2 matched registrations\. Current occupancy is unverified\.$/);
  assert.equal(result.featureCollection.attribution.units.inputSha256,sha(stalls.bytes));
  assert.equal(listings.length,1);
  assert.deepEqual(listings[0].units,[
    {id:'stall-012345-01-07',parentId:'nea-012345',name:'Fixture Porridge',unit:'#01-07'},
    {id:'stall-012345-b1-k2',parentId:'nea-012345',name:'Fixture kiosk',unit:'#B1-K2'},
  ]);
  for (const query of ['porriDge','#01-07','b1-k2']) assert.deepEqual(filterListings(listings,{query}), listings);
  assert.deepEqual(filterListings(listings,{query:'kiosk',area:'Unrelated'}),[]);
});

test('withhold all competing registrations even across files or different padding',async()=>{
  const rows = [registry(),registry({unit_no:'007',level_no:'01'}),registry({unit_no:'7'}),
    registry({unit_no:'8',entity_name:'Other'})];
  for (const input of [rows,[...rows].reverse()]) {
    const result = await run([centre],nea,stallFile(input));
    assert.equal(result.provenance.stalls.excluded.ambiguous,3);
    assert.deepEqual(result.featureCollection.features[0].properties.units.map(u=>u.name),['Other']);
  }
});

test('fail closed on a mismatched source, digest, count, date or empty join',async()=>{
  const rows = [registry()];
  await assert.rejects(run([point('custom')],{},stallFile(rows)),/requires-nea/);
  for (const fields of [{profile:'directory'},{inputSha256:'0'.repeat(64)},{rowCount:2},{asOf:'2023-01-01'}])
    await assert.rejects(run([centre],nea,stallFile(rows,fields)),/stall/);
  await assert.rejects(run([centre],nea,stallFile([])),/empty-stall-input/);
  await assert.rejects(run([centre],nea,stallFile([registry({level_no:null})])),/no-linked-stalls/);
});
