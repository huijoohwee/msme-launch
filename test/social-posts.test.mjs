import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync, readdirSync} from 'node:fs';
import {after, before, test} from 'node:test';
import {placeSearch, socialRoutes, standOut, TOPICS} from '../scripts/social-posts.mjs';
import {withHost} from '../scripts/edition.mjs';
import {extractAsset, ownerImport} from '../scripts/owners.mjs';

const phrases = row => placeSearch(row).queries.map(({phrase, words = []}) => [phrase, ...words].join(' + '));
const centre = name => ({id: 'centre', name, area: 'Outram'});

test('a register’s name becomes the names people write', () => {
  assert.deepEqual(phrases(centre('Maxwell Food Centre')), ['Maxwell Food Centre', 'Maxwell Hawker']);
  assert.deepEqual(phrases(centre('Smith Street Blk 335 (Chinatown Complex Market)')), ['Chinatown Complex Market', 'Chinatown Complex Hawker', 'Chinatown Complex + Singapore']);
  assert.deepEqual(phrases(centre('Marine Parade Central Blk 84 (84 Marine Parade Central Market and Food Centre)')),
    ['Marine Parade Central Market', 'Marine Parade Central Food Centre', 'Marine Parade Central Hawker']);
  assert.deepEqual(phrases(centre('Old Airport Road Blk 51 (51 Old Airport Road Food Centre and Shopping Mall)')), ['Old Airport Road Food Centre', 'Old Airport Road Hawker']);
  assert.deepEqual(phrases(centre('Maxwell Food Centre (Kim Hua Market)')), ['Maxwell Food Centre', 'Maxwell Hawker', 'Kim Hua Market', 'Kim Hua Hawker'], 'both names of one centre');
  assert.deepEqual(phrases(centre('Buffalo Road Blk 665 (Tekka Centre/Zhu Jiao Market)')), ['Tekka Centre + Singapore', 'Zhu Jiao Market', 'Zhu Jiao Hawker']);
  assert.deepEqual(phrases(centre('Jalan Bukit Merah Blk 6 (ABC Brickworks Market/Food Centre)')), ['ABC Brickworks Market', 'ABC Brickworks Food Centre', 'ABC Brickworks Hawker']);
  assert.deepEqual(phrases(centre('Fernvale Hawker Centre & Market')), ['Fernvale Market', 'Fernvale Food Centre', 'Fernvale Hawker']);
  for (const name of ['Changi Village Blk 2 and 3', 'Changi Village Blk 2 (2 Changi Village)'])
    assert.deepEqual(phrases(centre(name)), ['Changi Village + hawker', 'Changi Village + food'], 'a block without a name is known by its street');
  assert.deepEqual(phrases(centre('Common Loaf')), ['Common Loaf + Singapore'], 'a short name needs its country');
});

test('a Malaysian name is searched with its state, in both languages', () => {
  const row = {id: 'osm-node-1', name: 'Line Clear', area: 'Pulau Pinang'};
  assert.deepEqual(phrases(row), ['Line Clear + Malaysia', 'Line Clear + Pulau Pinang', 'Line Clear + Penang']);
  assert.deepEqual(phrases({...row, name: 'Restoran Village Park', area: 'Selangor'}).at(-1), 'Restoran Village Park');
  assert.deepEqual(phrases({...row, name: '7-Eleven', area: 'Malaysia'}), ['7-Eleven + Malaysia']);
});

test('posts stand out at a round number that a few of them reach', () => {
  const of = (...counts) => standOut(counts.map(reactions => ({reactions})));
  assert.deepEqual(of(358300, 345000, 153100, 70300, 694), {over: 100000, count: 3});
  assert.deepEqual(of(17, 8, 4, 2, 0), {over: 5, count: 2});
  assert.deepEqual(of(3, 1), {over: 5, count: 0});
  assert.deepEqual(of(), {over: 5, count: 0});
});

const post = {id: 'bluesky-1', network: 'bluesky', url: 'https://social.example/1', text: 'Laksa at Maxwell Food Centre', author: {name: 'A', handle: '@a'},
  postedAt: '2026-12-01T00:00:00Z', likes: 6, reposts: 0, replies: 0, reactions: 6, picture: {url: 'https://social.example/a.jpg', kind: 'video', alt: ''}, clip: {url: 'https://social.example/a.m3u8'}};
const asked = [], fetched = [], played = [];
const connector = {
  async search(query) { asked.push(query); if (query.queries[0].phrase === 'Broken One Food Centre') throw Error('secret detail'); return {posts: [post, {...post, id: '2', text: 'Hawker lunch', picture: null, clip: null}], networks: [{network: 'bluesky', label: 'Bluesky', status: 'ok'}, {network: 'mastodon', label: 'Mastodon', status: query.tags.length ? 'ok' : 'not-asked'}]}; },
  async thumbnail(url) { fetched.push(url); return {type: 'image/webp', bytes: new Uint8Array([1, 2])}; },
  async clip(url, {range}) {
    played.push([url, range]);
    if (url.endsWith('.m3u8')) return {type: 'application/vnd.apple.mpegurl', parts: [{url: 'https://social.example/0.ts', seconds: 6}, {url: 'https://social.example/gone.ts', seconds: 4.5}]};
    if (url.endsWith('/gone.ts')) throw Error('secret detail');
    return {type: 'video/mp2t', status: range ? 206 : 200, length: 3, contentRange: range ? 'bytes 0-2/9' : null, body: new Response(new Uint8Array([1, 2, 3])).body};
  },
  links: text => [{label: 'TikTok', url: 'https://social.example/?q=' + text}],
  hashtag: tag => tag.toLowerCase().replaceAll(' ', ''),
  mentions: (text, [term]) => text.toLowerCase().includes(term.toLowerCase()),
};
const listings = [centre('Maxwell Food Centre'), {...centre('Broken One Food Centre'), id: 'broken'}, {...centre('Marsiling Lane Blk 20/21'), id: 'street'}].map(row => ({...row, units: [{id: 'stall-1', name: 'A PERSON'}]}));
const edition = withHost({listings}, {mapPlaces: {get: async id => id === 'osm-node-7' ? {id, name: 'Line Clear', area: 'Pulau Pinang'} : null}});
let server, base;
before(async () => { server = createServer(socialRoutes(edition, connector)); await new Promise(done => server.listen(0, '127.0.0.1', done)); base = 'http://127.0.0.1:' + server.address().port; });
after(() => server.close());
const ask = (body, headers = {}) => fetch(base + '/social/posts', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: typeof body === 'string' ? body : JSON.stringify(body)});

test('a place is found by its ID, so no other words can leave this computer', async () => {
  const reply = await ask({place: 'centre', phrase: 'something private'}), result = await reply.json();
  assert.equal(reply.headers.get('cache-control'), 'no-store');
  assert.deepEqual(asked.at(-1), {queries: [{phrase: 'Maxwell Food Centre'}, {phrase: 'Maxwell Hawker'}], tags: ['Maxwell Food Centre'], days: 365, limit: 30});
  assert.deepEqual(result.sent, [{label: 'Bluesky', terms: ['“Maxwell Food Centre”', '“Maxwell Hawker”']}, {label: 'Mastodon', terms: ['#maxwellfoodcentre']}]);
  assert.deepEqual((await (await ask({place: 'street'})).json()).sent, [{label: 'Bluesky', terms: ['“Marsiling Lane hawker”', '“Marsiling Lane food”']}], 'a network that was sent nothing is not named');
  assert.deepEqual(result.posts.map(item => item.nameOnly), [true, false]);
  assert.deepEqual(result.standOut, {over: 5, count: 2});
  assert.match(result.posts[0].picture.src, /^\/social\/picture\/[a-f0-9]{32}$/, 'the page never sees an outside picture address');
  assert.equal(result.posts[1].picture, null);
  const picture = await fetch(base + result.posts[0].picture.src);
  assert.deepEqual([picture.status, picture.headers.get('content-type'), (await picture.arrayBuffer()).byteLength], [200, 'image/webp', 2]);
  assert.equal((await fetch(base + '/social/picture/' + '0'.repeat(32))).status, 404);
  assert.deepEqual(fetched, ['https://social.example/a.jpg']);
  assert.equal((await (await ask({place: 'osm-node-7'})).json()).title, 'Line Clear');
});

test('a clip is played through this computer, and its playlist names no outside address', async () => {
  const result = await (await ask({place: 'centre'})).json(), {src} = result.posts[0].clip;
  assert.match(src, /^\/social\/clip\/[a-f0-9]{32}$/); assert.equal(result.posts[1].clip, null);
  const reply = await fetch(base + src), lines = (await reply.text()).split('\n');
  assert.deepEqual([reply.status, reply.headers.get('content-type'), reply.headers.get('cache-control')], [200, 'application/vnd.apple.mpegurl', 'no-store']);
  assert.deepEqual(lines.filter(line => line.startsWith('#')), ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-PLAYLIST-TYPE:VOD', '#EXT-X-TARGETDURATION:6', '#EXTINF:6.000,', '#EXTINF:4.500,', '#EXT-X-ENDLIST']);
  const parts = lines.filter(line => line && !line.startsWith('#'));
  assert.equal(parts.length, 2); assert.ok(parts.every(line => /^\/social\/clip\/[a-f0-9]{32}$/.test(line)));
  const part = await fetch(base + parts[0], {headers: {Range: 'bytes=0-2'}});
  assert.deepEqual([part.status, part.headers.get('content-range'), part.headers.get('content-type'), (await part.arrayBuffer()).byteLength], [206, 'bytes 0-2/9', 'video/mp2t', 3]);
  const gone = await fetch(base + parts[1]); assert.equal(gone.status, 502); assert.equal(await gone.text(), '');
  await fetch(base + parts[0], {headers: {Range: 'bytes=0-1,3-4'}}).then(answer => answer.arrayBuffer());
  assert.deepEqual(played.map(([, range]) => range), [undefined, 'bytes=0-2', undefined, undefined], 'only a plain range is passed on');
  assert.equal((await fetch(base + '/social/clip/' + '0'.repeat(32))).status, 404);
});

test('no stylesheet here starts a second picture grid or changes the shared one', async () => {
  for (const file of ['collection-layout.js', 'toolbar-icons.js', 'icons.json']) extractAsset('agentic-design-system', 'site/' + file);
  const {collectionStyleConflicts} = await ownerImport('agentic-design-system', 'site/collection-layout.js'), web = new URL('../web/', import.meta.url);
  const sheets = readdirSync(web).filter(name => name.endsWith('.css')).map(name => [name, readFileSync(new URL(name, web), 'utf8')]);
  assert.ok(sheets.length > 5);
  for (const [name, css] of sheets) assert.deepEqual(collectionStyleConflicts(css), [], name);
  assert.doesNotMatch(Object.fromEntries(sheets)['social-posts.css'], /grid-template|aspect-ratio|object-fit|grayscale/);
});

test('a country search uses fixed words and only posts with pictures', async () => {
  const result = await (await ask({topic: 'malaysia'})).json();
  assert.deepEqual(asked.at(-1), {queries: TOPICS.malaysia.queries, tags: TOPICS.malaysia.tags, days: 30, limit: 30, perAuthor: 2, pictured: true});
  assert.equal(result.posts.some(item => item.nameOnly), false);
});

test('stalls, unknown places, other sites and malformed requests are refused', async () => {
  const before = asked.length;
  for (const [body, status, headers] of [[{place: 'stall-1'}, 404], [{place: 'nowhere'}, 404], [{}, 400], [{topic: 'toString'}, 400], [{place: 'x'.repeat(97)}, 400], ['null', 400], ['{', 400],
    ['x'.repeat(3000), 413], [{topic: 'singapore'}, 403, {Origin: 'https://social.example'}], [{topic: 'singapore'}, 403, {'Sec-Fetch-Site': 'cross-site'}], [{topic: 'singapore'}, 415, {'Content-Type': 'text/plain'}]])
    assert.equal((await ask(body, headers)).status, status, JSON.stringify([body, headers]).slice(0, 80));
  assert.equal((await fetch(base + '/social/posts')).status, 404);
  assert.equal(asked.length, before, 'nothing was searched');
  const failed = await ask({place: 'broken'});
  assert.equal(failed.status, 502); assert.doesNotMatch(await failed.text(), /secret/);
});
