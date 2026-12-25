import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownerImport,prepareOwners} from '../scripts/owners.mjs';
import {board,filterListings,nearbyAlternatives,publicListings,singaporeDay,sortListings,validateRecords} from '../src/launches.mjs';
import {createComparison,estimateWalkMinutes,formatDistance,formatWalkSummary} from '../web/compare.mjs';
const samples=JSON.parse(readFileSync(new URL('./fixtures/sample.json',import.meta.url)));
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
test('filters intersect, shortlist ids narrow results, and sort orders preserve board rules',()=>{
  const result=filterListings(samples,{area:'Queenstown',category:'Services'});
  assert.equal(result.length,2); assert.equal(result.filter(r=>r.coords===null).length,1);
  assert.equal(filterListings(result,{since:day}).length,1);
  assert.deepEqual(filterListings(samples,{savedIds:new Set(['common-loaf','roving-repair'])}).map(r=>r.id),['common-loaf','roving-repair']);
  assert.deepEqual(sortListings(samples,'name').map(r=>r.id),['common-loaf','little-mill','moss-and-mortar','paper-harbour','roving-repair','second-stitch']);
  const openedRows=[
    {id:'older',name:'Zeta',opened:'2026-11-10',day:'2026-12-02'},
    {id:'newer',name:'Alpha',opened:'2026-11-28',day:'2026-12-01'},
    {id:'middle',name:'Beta',opened:'2026-11-20',day:'2026-12-02'},
  ];
  assert.deepEqual(sortListings(openedRows,'opened').map(r=>r.id),['newer','middle','older']);
  assert.deepEqual(sortListings(openedRows,'launch').map(r=>r.id),['middle','older','newer']);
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

test('browse links encode public map and directory filters and reject device-local or invalid state',async()=>{
  prepareOwners();
  const {createRecordLinkCodec}=await ownerImport('agentic-base','src/record-links.mjs');
  const {createSelectionLinks}=await import('../web/selection-link.mjs');
  const links=createSelectionLinks(createRecordLinkCodec);
  const rows=[
    {id:'common-loaf',name:'Common Loaf',area:'Tiong Bahru',category:'Food & drink',summary:'Bakehouse',day:'2026-12-02'},
    {id:'a-b',name:'East Shop',area:'Joo Chiat & East',category:'Retail',summary:'Shop',day:'2026-12-01'},
  ];
  assert.equal(links.href({listing:'common-loaf',area:'Tiong Bahru'}),'#map?area=Tiong+Bahru&listing=common-loaf');
  assert.equal(links.href(),'#map');
  assert.equal(links.href({view:'directory'}),'#directory');
  const multiMap=links.href({listing:'common-loaf',area:'Tiong Bahru',category:'Food & drink',since:'2026-12-01',q:'loaf'});
  assert.equal(multiMap,'#map?area=Tiong+Bahru&category=Food+%26+drink&since=2026-12-01&q=loaf&listing=common-loaf');
  const multiDir=links.href({view:'directory',area:'Joo Chiat & East',category:'Retail',since:'2026-12-01',q:'east'});
  assert.equal(multiDir,'#directory?area=Joo+Chiat+%26+East&category=Retail&since=2026-12-01&q=east');
  for (const extra of ['phrase','camera','shortlist','online','sort','saved']) {
    assert.throws(()=>links.href({listing:'a-b',[extra]:'x'}),/Unsupported browse link field/);
  }
  assert.throws(()=>links.href({view:'directory',listing:'common-loaf'}),/Invalid browse link view/);
  const open=hash=>links.resolve(hash,rows,'2026-12-02');
  assert.deepEqual(open('#map'),{status:'none',view:'map'});
  assert.deepEqual(open('#directory'),{status:'none',view:'directory'});
  const ok=open(links.href({listing:'a-b',area:'Joo Chiat & East'}));
  assert.equal(ok.status,'ok'); assert.equal(ok.row.id,'a-b'); assert.equal(ok.area,'Joo Chiat & East');
  const okDir=open(multiDir);
  assert.equal(okDir.status,'ok'); assert.equal(okDir.view,'directory'); assert.equal(okDir.category,'Retail'); assert.equal(okDir.query,'east');
  const selections={area:['Tiong Bahru','Joo Chiat & East'],category:['Food & drink','Retail']};
  const multiSelection=links.href({view:'directory',...selections});
  assert.deepEqual(open(multiSelection).area,selections.area);
  assert.deepEqual(open(multiSelection).category,selections.category);
  assert.deepEqual(open(links.href({listing:'common-loaf',...selections})).area,selections.area);
  const {filterWithSelections}=await import('../web/filter-values.mjs');
  assert.deepEqual(filterWithSelections(rows,selections),rows);
  assert.deepEqual(filterWithSelections(rows,{area:selections.area,category:['Retail']}),[rows[1]]);
  assert.equal(open('#map?areas=%5B%22Tiong+Bahru%22%2C%22Tiong+Bahru%22%5D').status,'invalid');
  assert.equal(open('#map?area=Tiong+Bahru&areas=%5B%22Tiong+Bahru%22%2C%22Joo+Chiat+%26+East%22%5D').status,'invalid');
  assert.equal(open('#map?area=Tiong+Bahru').area,'Tiong Bahru');
  assert.equal(open('#map?listing=gone').status,'withdrawn');
  assert.equal(open('#map?area=Nowhere&listing=common-loaf').status,'unknown-area');
  assert.equal(open('#directory?area=Nowhere').status,'unknown-area');
  const planning=[{name:'Boon Lay',region:'West Region'}];
  assert.equal(links.resolve('#directory?area=Boon+Lay',rows,'2026-12-02',planning).area,'Boon Lay');
  assert.deepEqual(links.resolve(links.href({view:'directory',area:['Tiong Bahru','Boon Lay']}),rows,'2026-12-02',planning).area,['Tiong Bahru','Boon Lay']);
  for (const bad of ['#map?','#map?listing=%E0%A4%A','#map?x=1','#map?listing=a&listing=b','#map?category=Unknown&listing=a-b','#map?category=Retail&listing=common-loaf','#map?since=2026-12-09','#directory?listing=common-loaf','#map?listing=']) {
    assert.equal(open(bad).status,'invalid',bad);
  }
  // A listing whose own area differs from the link's area opens on the listing's area.
  assert.equal(open('#map?area=Joo+Chiat+%26+East&listing=common-loaf').area,'Tiong Bahru');
});
test('travel-time bookmarks share directory filters and reject incomplete state',async()=>{
  prepareOwners();
  const {createRecordLinkCodec}=await ownerImport('agentic-base','src/record-links.mjs');
  const {createSelectionLinks,migrateTransitHash}=await import('../web/selection-link.mjs');
  const links=createSelectionLinks(createRecordLinkCodec);
  const rows=[{id:'one',name:'Studio',area:'Tanglin',category:'Studio',summary:'Place',coords:[103.82,1.3]},
    {id:'two',name:'Museum',area:'Other',category:'Museum',summary:'Place',coords:[103.86,1.3]}];
  for (const view of ['map','directory']) {
    const href=links.href({view,area:'Tanglin',category:'Studio',q:'Stu',from:'001',minutes:30,at:'08:00'});
    const parsed=links.resolve(href,rows);
    assert.equal(parsed.status,'ok'); assert.equal(parsed.view,view); assert.equal(parsed.query,'Stu');
    assert.deepEqual(parsed.reach,{origin:'001',minutes:30,time:'08:00'});
  }
  for (const bad of ['#map?from=001','#map?minutes=30','#map?from=001&minutes=17','#map?from=001&minutes=30&at=25%3A00'])
    assert.equal(links.resolve(bad,rows).status,'invalid',bad);
  const walking=links.href({view:'map',walk:'one',radius:5,listing:'two'});
  assert.deepEqual(links.resolve(walking,rows).reach,{mode:'walk',origin:'one',radius:5});
  assert.equal(links.resolve(walking,rows).area,'');
  for (const bad of ['#map?walk=one','#map?radius=5','#map?walk=gone&radius=5',
    '#map?walk=one&radius=3','#map?walk=one&radius=5&from=001&minutes=30'])
    assert.equal(links.resolve(bad,rows).status,'invalid',bad);
  const reach={legacy:hash=>hash==='#transit' ? {state:{origin:'001',minutes:30,time:'08:00'},query:''} : null};
  const migrated=migrateTransitHash('#transit?bad',reach,links);
  assert.equal(migrated.invalid,true);
  assert.equal(migrated.hash,'#map?from=001&minutes=30&at=08%3A00');
});
test('alternatives never include a listing without coordinates',()=>{
  const origin={id:'o',coords:[0,0],category:'Retail'};
  const rows=[origin,{...origin,id:'near',coords:[0,0.001]},{...origin,id:'nowhere',coords:null}];
  assert.deepEqual(nearbyAlternatives(rows,origin,5,()=>100).map(x=>x.r.id),['near']);
});
test('device-local comparison keeps zero unopted storage footprint, caps at three items, and cleans up when emptied',()=>{
  const calls=[], backing=new Map();
  const storage={
    getItem:k=>backing.get(k)??null,
    setItem:(k,v)=>{calls.push(['set',k,v]); backing.set(k,v);},
    removeItem:k=>{calls.push(['remove',k]); backing.delete(k);},
  };
  const valid=new Set(['a','b','c','d']);
  const store=createComparison(valid,storage);
  assert.deepEqual(calls,[]);
  assert.deepEqual(store.list(),[]);
  assert.deepEqual(store.toggle('gone'),{ok:false,reason:'invalid'});
  for (const id of ['a','b','c']) assert.deepEqual(store.toggle(id),{ok:true,selected:true});
  assert.deepEqual(store.list(),['a','b','c']);
  assert.deepEqual(store.toggle('d'),{ok:false,reason:'limit'});
  assert.match(store.notice(),/Compare up to three businesses at once/);
  assert.equal(backing.get('msme-launch.compare'),'["a","b","c"]');
  store.toggle('b');
  assert.equal(store.notice(),'');
  assert.deepEqual(store.list(),['a','c']);
  store.clear();
  assert.equal(backing.size,0);
  backing.set('msme-launch.compare',JSON.stringify(['c','withdrawn','a','c','b','d']));
  assert.deepEqual(createComparison(valid,storage).list(),['c','a','b']);
});
test('walk duration and distance formatters use an 80 m/min pace without zero-minute positive walks',()=>{
  assert.equal(estimateWalkMinutes(0),0);
  assert.equal(estimateWalkMinutes(15),1);
  assert.equal(estimateWalkMinutes(815.2),10);
  assert.equal(formatDistance(815.2),'815 m');
  assert.equal(formatDistance(3063.8),'3.1 km');
  assert.equal(formatWalkSummary(815.2),'~10 min walk · 815 m');
  assert.equal(formatWalkSummary(3063.8),'~38 min walk · 3.1 km');
});
