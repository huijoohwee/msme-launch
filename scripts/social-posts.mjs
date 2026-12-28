// The Social tab's searches, served by npm run dev. The gateway's connector asks the networks, so the browser only ever contacts this computer.
import {createHash} from 'node:crypto';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {MAP_PLACE_ID} from '../src/map-places.mjs';
import {hostOf} from './edition.mjs';
import {extractAsset, ownerImport} from './owners.mjs';

const MAX_BODY = 2_048, MAX_PICTURES = 600;
const words = (...texts) => texts.map(text => ({words: text.split(' ')}));
/** What the tab searches for before a place is chosen. The words are fixed, so opening the tab says nothing about the reader. */
export const TOPICS = Object.freeze({
  singapore: {name: 'Singapore', link: 'singapore hawker food', tags: ['singaporefood', 'hawkerfood', 'sgfood'],
    queries: words('singapore hawker', 'singapore food', 'singapore restaurant', 'singapore cafe')},
  malaysia: {name: 'Malaysia', link: 'malaysian street food', tags: ['malaysianfood', 'penangfood', 'malaysiafood'],
    queries: words('malaysian food', 'penang food', 'char kway teow', 'malaysia restaurant')},
});
// The dataset uses the Malay names of these states. People post both.
const STATE_NAMES = {'Pulau Pinang': 'Penang', Melaka: 'Malacca'};
const fail = (code, message, status = 400) => { throw Object.assign(Error(message), {code, status}); };

const KIND = '(?:(?:Fresh|Interim|Cooked) )*(?:Market|(?:Food|Hawker) Centre|Food (?:Court|Village))';
const KINDS = new RegExp('^(.+?) (' + KIND + '(?:(?: and | & |/)' + KIND + ')*)$'), OTHER_NAME = new RegExp('/(?!' + KIND + '$)');
const tidy = text => text.replace(/\bBlk [\w/]+(?: and \d+\w?)?/g, ' ').replace(/^\s*\d+[A-Z]?\s+(?=\p{L})/u, '').replace(/^Hawker Centre @ /, '')
  .replace(/ and Shopping Mall$/, '').replace(/\s+/g, ' ').trim();

/** One centre is posted as “X Food Centre”, “X Market” and “X Hawker Center”, whatever its official name says. */
function centreQueries(name) {
  const [, stem, kind] = name.match(KINDS) ?? [];
  if (!stem) return [{phrase: name, ...(name.split(' ').length < 3 ? {words: ['Singapore']} : {})}];
  const building = /(?:Complex|Centre|Plaza|Mart)$/.test(stem);
  return [...(/Market/.test(kind) ? [{phrase: stem + ' Market'}] : []), ...(/Food|Hawker/.test(kind) ? [{phrase: stem + (/Village/.test(kind) ? ' Food Village' : ' Food Centre')}] : []),
    {phrase: stem + ' Hawker'}, ...(building ? [{phrase: stem, words: ['Singapore']}] : [])];
}

/** The ways people write a place's name. A register writes “Smith Street Blk 335 (Chinatown Complex Market)” or “Maxwell Food Centre (Kim Hua Market)”. */
export function placeSearch(row) {
  if (MAP_PLACE_ID.test(row.id)) {
    const near = [...new Set(['Malaysia', row.area, STATE_NAMES[row.area]].filter(Boolean))], {name} = row;
    // Many shops share a name, so a short one needs its state or country beside it.
    return {name, near, tags: [name], queries: [...near.map(item => ({phrase: name, words: [item]})), ...(name.split(' ').length > 2 ? [{phrase: name}] : [])]};
  }
  const near = ['Singapore', 'SG', 'hawker'], [, outer, inner = ''] = row.name.match(/^(.*?)\s*(?:\(([^()]+)\))?$/), address = /\bBlk \d/.test(outer);
  const names = [...(address ? [] : [outer]), ...inner.split(OTHER_NAME)].map(tidy).filter(name => name && !(address && name === tidy(outer)));
  // A block with no name of its own is known by its street, so its posts must also be about food.
  if (!names.length) return {name: tidy(outer), near, tags: [], queries: ['hawker', 'food'].map(word => ({phrase: tidy(outer), words: [word]}))};
  return {name: names[0], near, tags: names.slice(0, 2), queries: names.flatMap(centreQueries).slice(0, 4)};
}

/** Which posts stand out: the highest round number of reactions that at least three posts reach, or five when fewer do. */
export function standOut(posts) {
  const reach = step => posts.filter(post => post.reactions >= step).length;
  const over = [1_000_000, 100_000, 10_000, 1_000, 100, 50, 20, 10].find(step => reach(step) >= 3) ?? 5;
  return {over, count: reach(over)};
}

/** Reads the pinned connector. MSME_GATEWAY_DIR names a checkout to try before its commit is pinned, as it does for the chat. */
export async function loadSocialPosts(gateway = process.env.MSME_GATEWAY_DIR) {
  const paths = ['connectors/open-data-http.mjs', 'connectors/social-posts.mjs'];
  if (!gateway) for (const path of paths) extractAsset('agentic-gateway', path);
  const connector = await (gateway ? import(pathToFileURL(join(resolve(gateway), paths[1]))) : ownerImport('agentic-gateway', paths[1]));
  return {...connector.createSocialPosts(), links: connector.socialSearchLinks, mentions: connector.mentions, hashtag: connector.hashtagOf};
}

/** Answers under /social/. Results and picture addresses stay in memory. Nothing is written down. */
export function socialRoutes(edition, {search, thumbnail, links, mentions, hashtag}) {
  const pictures = new Map();
  function pictureLink({url, kind, alt}) {
    const key = createHash('sha256').update(url).digest('hex').slice(0, 32);
    pictures.delete(key); pictures.set(key, url);
    if (pictures.size > MAX_PICTURES) pictures.delete(pictures.keys().next().value);
    return {src: '/social/picture/' + key, kind, alt};
  }
  async function find(body) {
    if (Object.hasOwn(TOPICS, body?.topic ?? '')) {
      const {name, link, queries, tags} = TOPICS[body.topic];
      return {title: name, days: 30, link, near: null, ask: {queries, tags, days: 30, limit: 30, perAuthor: 2, pictured: true}};
    }
    if (typeof body?.place !== 'string' || body.place.length > 96) fail('unknown-search', 'Choose a place or a country.');
    // A stall's registered name can be a person's name, so stalls are never searched. Only the places on the map are.
    const row = edition.listings.find(item => item.id === body.place) ?? await hostOf(edition).mapPlaces?.get(body.place);
    if (!row) fail('unknown-place', 'That place is not in this edition.', 404);
    const {name, near, queries, tags} = placeSearch(row);
    return {title: row.name, days: 365, link: name + ' ' + near[0], near, ask: {queries, tags, days: 365, limit: 30}};
  }
  async function posts(body) {
    const {title, days, link, near, ask} = await find(body), result = await search(ask);
    // What each network was sent, word for word, so the page can say so.
    const terms = {bluesky: ask.queries.map(({phrase, words: extra = []}) => '“' + [phrase, ...extra].filter(Boolean).join(' ') + '”'), mastodon: ask.tags.map(tag => '#' + hashtag(tag))};
    return {title, days, networks: result.networks, standOut: standOut(result.posts), links: links(link),
      sent: result.networks.filter(({status}) => status !== 'not-asked').map(({network, label}) => ({label, terms: [...new Set(terms[network])]})),
      posts: result.posts.map(post => ({...post, picture: post.picture && pictureLink(post.picture), nameOnly: Boolean(near) && !near.some(item => mentions(post.text, [item]))}))};
  }
  return async (req, res) => {
    const origin = 'http://127.0.0.1:' + req.socket.localPort, site = req.headers['sec-fetch-site'];
    const answer = (code, value) => res.writeHead(code, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}).end(JSON.stringify(value));
    if (req.headers.host !== origin.slice(7) || (req.headers.origin && req.headers.origin !== origin) || (site && site !== 'same-origin')) return res.writeHead(403).end();
    try {
      const picture = req.method === 'GET' && req.url.match(/^\/social\/picture\/([a-f0-9]{32})$/)?.[1];
      if (picture) {
        if (!pictures.has(picture)) return res.writeHead(404).end();
        const {type, bytes} = await thumbnail(pictures.get(picture));
        return res.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin'}).end(bytes);
      }
      if (req.method !== 'POST' || req.url !== '/social/posts') return res.writeHead(404).end();
      if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return answer(415, {error: 'Send JSON.'});
      const parts = []; let size = 0;
      for await (const part of req) { size += part.length; if (size > MAX_BODY) return answer(413, {error: 'That is too long.'}); parts.push(part); }
      return answer(200, await posts(JSON.parse(Buffer.concat(parts).toString('utf8'))));
    } catch (error) {
      if (req.method === 'GET') return res.writeHead(502, {'Cache-Control': 'no-store'}).end();
      if (error.status || error instanceof SyntaxError) return answer(error.status ?? 400, {error: error.status ? error.message : 'Send JSON.'});
      console.error('Social search failed: ' + error.message);
      return answer(502, {error: 'The search did not work. Try again.'});
    }
  };
}
