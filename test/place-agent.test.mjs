import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareOwners} from '../scripts/owners.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {createPlaceAgent} from '../src/place-agent.mjs';

prepareOwners();
const DIGEST = 'a1b2c3d4e5f6', OLD = '000000000000';
const snapshot = await fixtureEdition();
const api = await bindDirectory(snapshot);
const LABELS = {categories: ['Food & drink', 'Retail', 'Services'], areas: ['Bukit Merah', 'Joo Chiat', 'Queenstown', 'Tiong Bahru'],
  places: snapshot.listings.map(({id, name}) => ({id, name}))};

function agent({bound = api, labels = LABELS, day = snapshot.day} = {}) {
  const calls = [], queued = [], drafts = new Map(), saved = new Map();
  const handler = createPlaceAgent({digest: DIGEST, day, sample: true, labels, mapUrl: place => 'http://127.0.0.1/#listing/' + place.id,
    read: async (tool, args) => { calls.push([tool, args]); return (await bound.callTool(tool, args)).native; },
    queue: {add: async item => queued.push(item)}, notes: {
      draft: async item => { drafts.set('note-1', item); return 'note-1'; },
      save: async (id, sender) => { const item = drafts.get(id); if (item?.senderKey !== sender) return null; drafts.delete(id); saved.set(id, item); return item; },
      remove: async (id, sender) => [drafts, saved].some(from => from.get(id)?.senderKey === sender && from.delete(id))}});
  let count = 0;
  const send = async turn => {
    const draft = await handler.handle({turnId: 'turn-' + ++count, messageId: 'm' + count, senderKey: 'sender', at: 1000, first: false, ...turn});
    checkDraft(draft);
    return draft;
  };
  return {calls, queued, drafts, saved, send, say: (text, extra) => send({kind: 'text', text, ...extra}), tap: (id, extra) => send({kind: 'choice', choice: {id, title: 'x'}, ...extra}),
    pin: (longitude, latitude) => send({kind: 'location', location: {latitude, longitude, name: null, address: null}})};
}
// Provider limits, plus the basis, date and sample status every place reply has to carry.
function checkDraft(draft) {
  assert.ok(draft.text.length > 0 && draft.text.length <= (['list', 'text'].includes(draft.kind) ? 4096 : 1024), draft.kind);
  assert.match(draft.text + ' ' + (draft.footer ?? ''), /Fictional sample · 2 Dec 2026/);
  assert.ok((draft.footer ?? '').length <= 60);
  if (draft.kind === 'buttons') assert.ok(draft.buttons.length >= 1 && draft.buttons.length <= 3 && draft.buttons.every(b => b.title.length <= 20 && b.id.length <= 256));
  if (draft.kind === 'list') {
    assert.ok(draft.button.length <= 20 && draft.rows.length >= 1 && draft.rows.length <= 10);
    assert.ok(draft.rows.every(r => r.title.length <= 24 && (r.description ?? '').length <= 72 && r.id.length <= 200));
    assert.equal(new Set(draft.rows.map(r => r.id)).size, draft.rows.length);
  }
}
const ids = draft => draft.rows.map(row => row.id.split(':')[1]);

test('“near me” asks for a location and never searches for the words', async () => {
  for (const text of ['What’s near me?', "what's near me", 'food near me', 'nearest shop', 'anything nearby?', 'where am I']) {
    const chat = agent();
    assert.equal((await chat.say(text)).kind, 'location-request', text);
    assert.deepEqual(chat.calls, [], text);
  }
  assert.match((await agent().say('food near me')).text, /of every kind, each marked with its category/);
  assert.doesNotMatch((await agent().say('what’s near me?')).text, /of every kind/);
  assert.deepEqual(ids(await agent().say('food near Tiong Bahru')), ['common-loaf']);
});

test('common phrasings reach the right filter', async () => {
  const cases = [['food in Tiong Bahru', ['common-loaf']], ['Food & drink in Bukit Merah', ['common-loaf']], ['shops in joo chiat', ['moss-and-mortar']],
    ['kopi', ['common-loaf', 'little-mill']], ['Queenstown', ['roving-repair', 'second-stitch']], ['can you find me a bakery in Joo Chiat please', ['little-mill']],
    ['repair', ['roving-repair']], ['paper harbour', ['paper-harbour']]];
  for (const [text, expected] of cases) assert.deepEqual(ids(await agent().say(text)), expected, text);
});

test('an unclear message gets one question with choices, and open-now is answered honestly', async () => {
  for (const text of ['asdf qwer', 'Services in Bukit Merah']) {
    const draft = await agent().say(text);
    assert.equal(draft.kind, 'list'); assert.deepEqual(draft.rows.map(r => r.title), LABELS.categories, text);
  }
  assert.match((await agent().say('food in Tiong Bahru open now')).text, /^Opening hours are not in the directory/);
});

test('more than ten areas are named as a partial list, and any other area can be typed', async () => {
  const many = [...Array.from({length: 11}, (_, i) => 'Area ' + (i + 10)), 'Tiong Bahru'];
  const chat = agent({labels: {...LABELS, areas: many}}), draft = await chat.tap('areas::' + DIGEST);
  assert.equal(draft.rows.length, 10); assert.match(draft.text, /first 10\. You can type any other area/);
  assert.deepEqual(ids(await chat.say('Tiong Bahru')), ['common-loaf', 'paper-harbour']);
});

test('a pin answers with the same IDs, order and metres as search_pois', async () => {
  const chat = agent(), draft = await chat.pin(103.83, 1.285);
  const {native} = await api.callTool('search_pois', {point: [103.83, 1.285]});
  assert.deepEqual(ids(draft), native.places.map(p => p.id));
  assert.match(draft.text, /^You are in Bukit Merah\. Nearest sample places in a straight line:\nCommon Loaf 249 m\nPaper Harbour 314 m/);
  assert.match(draft.text, /1 place has no location/);
  const outside = await chat.pin(2.3, 48.8);
  assert.match(outside.text, /outside the area this directory covers/);
  assert.doesNotMatch(JSON.stringify([draft, outside, chat.queued]), /103\.83|1\.285|48\.8/);
});

test('opening a place shows the listing facts, and a place with no location offers no walk', async () => {
  const chat = agent(), draft = await chat.tap('open:common-loaf:' + DIGEST);
  const {native: {listing}} = await api.callTool('get_launch_listing', {slug: 'common-loaf'});
  for (const value of [listing.name, listing.category, listing.area, listing.summary, listing.openingOffer]) assert.ok(draft.text.includes(value), value);
  assert.match(draft.text, /recorded 2026-11-22/);
  assert.deepEqual(draft.buttons.map(b => b.title), ['Walk from here', 'Show on map', 'Ask a person']);
  assert.match((await chat.tap(draft.buttons[1].id)).text, /#listing\/common-loaf/);
  const unlocated = await chat.tap('open:roving-repair:' + DIGEST);
  assert.match(unlocated.text, /No location is recorded/);
  assert.ok(!unlocated.buttons.some(b => b.title === 'Walk from here'));
  assert.match((await chat.tap('walk:roving-repair:' + DIGEST)).text, /no recorded location/);
});

test('walking times match list_listing_journeys and every omitted place is named with a reason', async () => {
  const draft = await agent().tap('walk:common-loaf:' + DIGEST);
  const {native} = await api.callTool('list_listing_journeys', {slug: 'common-loaf'});
  assert.deepEqual(ids(draft), native.journeys.map(j => j.id));
  for (const j of native.journeys) assert.ok(draft.text.includes(`${j.name}, ${j.meters} m, about ${Math.ceil(j.seconds / 60)} min`), j.id);
  assert.match(draft.text, /along mapped streets/);
  assert.match(draft.text, /Not timed: Roving Repair \(no location\); Second Stitch \(off the mapped streets\); Little Mill and Moss & Mortar \(no connected route\)\./);
  assert.equal(Object.values(native.omitted).flat().length, 4);
});

test('an outdated list, a withdrawn place and a forged choice never produce a place fact', async () => {
  const chat = agent();
  const stale = await chat.tap('open:common-loaf:' + OLD);
  assert.match(stale.text, /directory has changed since that list/); assert.ok(stale.rows.every(r => r.id.endsWith(DIGEST)));
  for (const action of ['open', 'walk', 'map']) for (const digest of [DIGEST, OLD]) {
    const gone = await chat.tap(`${action}:withdrawn-shop:${digest}`);
    assert.match(gone.text, /no longer listed/); assert.ok(!ids(gone).includes('withdrawn-shop'));
  }
  const reduced = await bindDirectory({...snapshot, listings: snapshot.listings.filter(row => row.id !== 'common-loaf')});
  assert.match((await agent({bound: reduced}).tap('open:common-loaf:' + DIGEST)).text, /no longer listed/);
  for (const forged of ['junk', '', 'open:common-loaf', 'area:99:' + DIGEST, 'area:constructor:' + DIGEST, 'delete:common-loaf:' + DIGEST]) {
    assert.ok(['buttons', 'list'].includes((await chat.tap(forged)).kind), forged);
  }
});

test('ask a person queues the question once with the window end, and stop queues nothing', async () => {
  for (const text of ['can I talk to a person', 'human', 'ask someone about this']) {
    const chat = agent(), draft = await chat.say(text);
    assert.equal(draft.control, 'handoff', text); assert.equal(chat.queued.length, 1);
    assert.equal(chat.queued[0].replyBy, 1000 + 86_400_000);
  }
  const chat = agent(), tapped = await chat.tap('person:common-loaf:' + OLD);
  assert.equal(tapped.control, 'handoff'); assert.equal(chat.queued[0].placeId, 'common-loaf');
  for (const text of ['stop', 'STOP.', 'unsubscribe', 'Please stop', 'stop messaging me']) {
    const other = agent();
    assert.equal((await other.say(text)).control, 'stop'); assert.deepEqual(other.queued, []);
  }
  // A search that only mentions a person or stopping is still a search.
  for (const text of ['personal gifts', 'bus stop cafe', 'need staff uniforms', 'I need someone to repair my bike']) assert.equal((await agent().say(text)).control, undefined, text);
});

test('a field note is saved only after its sender confirms, and can be undone', async () => {
  const chat = agent(), draft = await chat.say('Note: Common Loaf had a queue of six at 8 am');
  assert.match(draft.text, /“Common Loaf had a queue of six at 8 am”/); assert.match(draft.text, /Place: Common Loaf/);
  assert.equal(chat.saved.size, 0);
  const [save, discard] = draft.buttons;
  assert.match((await chat.tap(save.id, {senderKey: 'someone-else'})).text, /nothing was saved/); assert.equal(chat.saved.size, 0);
  const done = await chat.tap(save.id);
  assert.match(done.text, /unverified lead/); assert.equal(chat.saved.get('note-1').placeId, 'common-loaf');
  assert.match((await chat.tap(save.id)).text, /no longer available/);
  assert.match((await chat.tap(done.buttons[0].id)).text, /Removed/); assert.equal(chat.saved.size, 0);
  await chat.say('field note the gate was shut'); assert.equal(chat.drafts.get('note-1').placeId, null);
  assert.match((await chat.tap(discard.id)).text, /Discarded/); assert.equal(chat.drafts.size, 0);
  assert.match((await chat.say('note')).text, /^Type “note”/);
  assert.equal((await chat.say('note paper shop')).kind, 'list'); assert.equal(chat.drafts.size, 0);
  assert.match((await chat.say('note: ' + 'x'.repeat(601))).text, /too long/); assert.deepEqual(chat.queued, []);
});

test('the first reply carries the privacy notice once, and an unreadable message gets a useful answer', async () => {
  const chat = agent();
  for (const turn of [{kind: 'text', text: 'hi'}, {kind: 'text', text: 'asdf qwer'}, {kind: 'text', text: 'kopi'}, {kind: 'text', text: 'near me'}, {kind: 'unsupported', unsupportedType: 'image'},
    {kind: 'location', location: {latitude: 1.285, longitude: 103.83}}, {kind: 'choice', choice: {id: 'open:gone:' + DIGEST, title: 'x'}}, {kind: 'text', text: 'ask a person'}]) {
    const first = await chat.send({...turn, first: true});
    assert.equal(first.text.split('Messages here pass through WhatsApp').length, 2, JSON.stringify(turn));
    assert.doesNotMatch((await chat.send(turn)).text, /pass through WhatsApp/);
  }
  assert.match((await chat.send({kind: 'unsupported', unsupportedType: 'image'})).text, /can’t open other message types/);
});

test('the agent only calls the public place reads', async () => {
  const chat = agent();
  await chat.pin(103.83, 1.285); await chat.say('kopi'); await chat.tap('walk:common-loaf:' + DIGEST); await chat.say('ask a person');
  assert.deepEqual([...new Set(chat.calls.map(([tool]) => tool))].sort(), ['get_poi', 'list_listing_journeys', 'search_pois']);
});
