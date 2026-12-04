import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownerImport,prepareOwners} from '../scripts/owners.mjs';
import {board,filterListings,nearbyAlternatives,publicListings,singaporeDay,validateRecords} from '../src/launches.mjs';
const samples=JSON.parse(readFileSync(new URL('../data/sample.json',import.meta.url)));
const day='2026-12-02';
test('board-day ignores legacy votes and orders name, submission timestamp and slug',()=>{
  const rows=publicListings(samples.map((row,i)=>({...row,votes:999-i})),day);
  assert.deepEqual(board(rows,day).map(r=>r.id),['common-loaf','moss-and-mortar','second-stitch']);
  assert.ok(rows.every(row=>!('votes' in row)));
  const ties=['late','beta','alpha'].map((id,i)=>({...rows[0],id,name:'Same',day,submitted:i ? '2026-11-01T10:00:00Z' : '2026-11-02T10:00:00Z'}));
  assert.deepEqual(board(ties,day).map(r=>r.id),['alpha','beta','late']);
  assert.equal(singaporeDay(new Date('2026-12-01T16:00:00Z')),day);
});
test('consent and exact HTTPS host checks govern public fields and withdrawal',()=>{
  const row=samples.find(r=>r.review);
  const hosts=new Set(['social.example']);
  const urls=['http://social.example/a','https://x.social.example/a','https://social.example.evil/a','https://u@social.example/a','https://social.example:8443/a'];
  const social=[...row.social,...urls.map(url=>({url,consentRef:'fake'})),{url:'https://social.example/b',withdrawn:true,consentRef:'old'}];
  const [record]=publicListings([{...row,social}],day,hosts);
  assert.deepEqual(record.socialUrls,[row.social[0].url]);
  assert.equal(record.reviewUrl,row.review.url);
  assert.doesNotMatch(JSON.stringify(record),/consentRef|fictional-example|withdrawn|votes/);
  assert.equal(publicListings([row],day)[0].socialUrls,undefined);
  assert.equal(publicListings([{...row,review:{...row.review,withdrawn:true}}],day)[0].reviewUrl,undefined);
  assert.equal(publicListings([{...row,founderNote:{text:'PRIVATE'}}],day)[0].founderNote,undefined);
  assert.deepEqual(publicListings([{...row,withdrawn:true}],day),[]);
  assert.deepEqual(publicListings([{...row,consentRef:''}],day),[]);
});
test('moderation never publishes pending, rejected, future launches or private fields',()=>{
  const base=samples[0];
  const input=[{...base,contact:'PRIVATE',internalNotes:'PRIVATE'},...['pending','rejected'].map(status=>({...base,id:status,status})),{...base,id:'later',day:'2026-12-03'}];
  const result=publicListings(input,day);
  assert.equal(result.length,1); assert.equal(result[0].id,base.id);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|contact|internalNotes|status/);
  assert.deepEqual(board(result,'2026-12-03'),[]);
});
test('public build separates the real and sample sources',()=>{
  const real=JSON.parse(readFileSync(new URL('../data/launches.json',import.meta.url)));
  validateRecords(real);
  assert.ok(real.every(r=>!samples.some(s=>r.id===s.id)));
});
test('filters intersect and listings without coordinates remain reachable',()=>{
  const result=filterListings(samples,{area:'Queenstown',category:'Services'});
  assert.equal(result.length,2); assert.equal(result.filter(r=>r.coords===null).length,1);
  assert.equal(filterListings(result,{since:day}).length,1);
});
test('validation rejects duplicate ids, unsupported features, invalid dates, counts and coordinates',()=>{
  const r=samples[0]; assert.throws(()=>validateRecords([r,r]),/duplicate/);
  for(const change of [{coords:[1,91]},{day:'2026-02-30'},{votes:-1},{featured:true},{status:'published'},{submitted:'2026-02-30T00:00:00Z'}]) assert.throws(()=>validateRecords([{...r,...change}]));
});

test('alternatives respect radius, category and the five closest distinct listings',()=>{
  const origin={id:'origin',coords:[0,0],category:'Retail'};
  const rows=Array.from({length:8},(_,i)=>({...origin,id:'shop-'+i,coords:[i,0]}));
  rows.push(origin,{...origin,id:'food',category:'Food'},{...origin,id:'mobile',coords:null});
  const meters=(a,b)=>1000*Math.abs(a[0]-b[0]);
  assert.deepEqual(nearbyAlternatives(rows,origin,1,meters).map(x=>x.r.id),['shop-0','shop-1']);
  assert.deepEqual(nearbyAlternatives(rows,origin,10,meters).map(x=>x.km),[0,1,2,3,4]);
  assert.deepEqual(nearbyAlternatives(rows,rows.at(-1),10,meters),[]);
});

test('selection links carry only a listing and an area, and reject everything else',async()=>{
  prepareOwners();
  const {createRecordLinkCodec}=await ownerImport('agentic-base','src/record-links.mjs');
  const {createSelectionLinks}=await import('../web/selection-link.mjs');
  const links=createSelectionLinks(createRecordLinkCodec);
  const rows=[{id:'common-loaf',area:'Tiong Bahru'},{id:'a-b',area:'Joo Chiat & East'}];
  assert.equal(links.href({listing:'common-loaf',area:'Tiong Bahru'}),'#map?area=Tiong+Bahru&listing=common-loaf');
  assert.equal(links.href(),'#map');
  for (const extra of ['category','phrase','camera','shortlist','since']) assert.throws(()=>links.href({listing:'a-b',[extra]:'x'}),/only a listing and an area/);
  const open=hash=>links.resolve(hash,rows);
  assert.deepEqual(open('#map'),{status:'none'});
  const ok=open(links.href({listing:'a-b',area:'Joo Chiat & East'}));
  assert.equal(ok.status,'ok'); assert.equal(ok.row.id,'a-b'); assert.equal(ok.area,'Joo Chiat & East');
  assert.deepEqual(open('#map?area=Tiong+Bahru'),{status:'ok',row:null,area:'Tiong Bahru'});
  assert.equal(open('#map?listing=gone').status,'withdrawn');
  assert.equal(open('#map?area=Nowhere&listing=common-loaf').status,'unknown-area');
  for (const bad of ['#map?','#map?listing=%E0%A4%A','#map?x=1','#map?listing=a&listing=b','#map?category=Retail&listing=a-b','#map?listing=']) assert.equal(open(bad).status,'invalid',bad);
  // A listing whose own area differs from the link's area opens on the listing's area.
  assert.equal(open('#map?area=Joo+Chiat+%26+East&listing=common-loaf').area,'Tiong Bahru');
});
test('alternatives never include a listing without coordinates',()=>{
  const origin={id:'o',coords:[0,0],category:'Retail'};
  const rows=[origin,{...origin,id:'near',coords:[0,0.001]},{...origin,id:'nowhere',coords:null}];
  assert.deepEqual(nearbyAlternatives(rows,origin,5,()=>100).map(x=>x.r.id),['near']);
});
