// The Prospects tab's service in npm run dev, and an optional MCP server. The gateway's connector asks OpenStreetMap, so the browser only ever contacts this computer.
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {singaporeDay} from '../src/launches.mjs';
import {CHECKS, GRID_SIZES, MAX_FOUND, SPANS, auditProspect, prospectBrief, rankProspects, reachRadius} from '../src/prospects.mjs';
import {MAX_NOTE, STAGES, emptyBook, readBook, removeProspect, saveProspect} from '../src/prospect-book.mjs';
import {databaseModule, extractAsset, ownerImport, planningPack, prepareOwners, root} from './owners.mjs';

const KEEP = 20, MAX_BODY = 16_384;
export const RADII = Object.freeze([500, 1000, 2000, 5000]);
const GAPS = CHECKS.filter(item => item.read && item.id !== 'secure').map(({id, name}) => ({id, name}));
const fail = (code, message, status = 400) => { throw Object.assign(Error(message), {code, status}); };

/** Reads the pinned connector. MSME_GATEWAY_DIR names a checkout to try before its commit is pinned, as it does for the chat. */
export async function loadBusinesses(gateway = process.env.MSME_GATEWAY_DIR) {
  const paths = ['connectors/open-data-http.mjs', 'connectors/osm-businesses.mjs'];
  if (!gateway) for (const path of paths) extractAsset('agentic-gateway', path);
  const connector = await (gateway ? import(pathToFileURL(join(resolve(gateway), paths[1]))) : ownerImport('agentic-gateway', paths[1]));
  return {...connector.createOsmBusinesses(), categories: Object.fromEntries(Object.entries(connector.OSM_BUSINESS_CATEGORIES).map(([id, {label}]) => [id, label]))};
}

/** The same searches for the tab and for MCP. Nothing here reads or writes the private list. */
export async function createProspecting({businesses, today = singaporeDay} = {}) {
  businesses ??= await loadBusinesses();
  const {sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs'), {featureCentroid} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
  const distanceMeters = (a, b) => sphericalDistanceMeters(a, b, 6371008.8), {categories} = businesses;
  const areas = new Map(planningPack().features.map(({properties: {name}, geometry}) => [name.toLowerCase(), {name, point: featureCentroid(geometry)}]));
  const label = id => categories[id] ?? id;
  // The connector's own refusals already say what to do. Its codes decide the HTTP answer.
  const ask = work => work.catch(error => fail(error.code ?? 'lookup-failed', error.code?.startsWith('OSM_BUSINESSES_') ? error.message : 'The search did not work. Try again.', error.code === 'OSM_BUSINESSES_INVALID_QUERY' ? 400 : 502));

  async function find({point, area, category, radiusMeters = 1000, missing = null, chains = false, limit = 20} = {}) {
    if (typeof category !== 'string' || !Object.hasOwn(categories, category)) fail('unknown-category', 'Choose a kind of business.');
    if (!RADII.includes(radiusMeters)) fail('invalid-radius', 'The distance is ' + RADII.join(', ') + ' metres.');
    if ((point === undefined) === (area === undefined)) fail('invalid-place', 'Give either a point or a Singapore planning area.');
    const named = area === undefined ? null : areas.get(String(area).trim().toLowerCase()) ?? fail('unknown-area', 'That is not a Singapore planning area. Give a point instead.');
    // Six decimals would place one person. Three name a block, and the search is far wider than that.
    const from = (named?.point ?? (Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) ? point : fail('invalid-place', 'The point is [longitude, latitude].'))).map(value => Number(value.toFixed(3)));
    const day = today(), found = await ask(businesses.search({point: from, radiusMeters, categories: [category]}));
    const {prospects, ...counts} = rankProspects({businesses: found.businesses, point: from, day, distanceMeters, missing, chains, limit});
    return {ok: true, day, category, label: label(category), area: named?.name ?? null, point: from, radiusMeters, ...counts, truncated: found.truncated, order: 'Kept-up records first, then the most gaps, then the nearest',
      meaning: 'A gap means the public map record lacks the item. The business may have it.', dataAsOf: found.dataAsOf, attribution: found.attribution, licence: found.licence, prospects};
  }
  async function audit({id, spanMeters = 1000, size = 5} = {}, confirmed = {}) {
    if (!SPANS.includes(spanMeters)) fail('invalid-span', 'The square is ' + SPANS.join(', ') + ' metres wide.');
    if (!GRID_SIZES.includes(size)) fail('invalid-grid', 'The grid is 5 or 7 points wide.');
    const {business} = await ask(businesses.get(id));
    if (!business) fail('business-gone', 'OpenStreetMap no longer has that business. It may have closed or moved.', 404);
    const found = await ask(businesses.search({point: business.coords, radiusMeters: reachRadius(spanMeters), categories: [business.category]}));
    const result = auditProspect(business, found, {day: today(), distanceMeters, confirmed, size, spanMeters});
    return {ok: true, label: label(business.category), ...result, brief: prospectBrief(result, label(business.category))};
  }
  return Object.freeze({find, audit, today, categories, areas: [...areas.values()].map(({name}) => name).sort(),
    async business(id) { return (await ask(businesses.get(id))).business; }});
}

const BOOK_ERRORS = {
  'revision-file-path': () => 'Give the list an absolute path ending in .json.', 'revision-file-folder': () => 'The folder for the list does not exist.',
  'revision-file-inside': () => 'Keep the list outside this repository, so it cannot be committed.',
  'revision-file-damaged': () => 'Your saved list could not be read. It has not been changed.', 'revision-file-foreign': () => 'That file is not a list of prospects. It has not been changed.',
  'invalid-prospect': () => 'Your saved list could not be read. It has not been changed.',
  'revision-file-busy': error => 'Another window is saving the list. If none is open, delete ' + error.lock + '.', 'stale-revision': () => 'The list changed in another window. Open the business again.',
};
const inWords = run => async (...args) => {
  try { return await run(...args); }
  catch (error) { throw Object.hasOwn(BOOK_ERRORS, error.code) ? Object.assign(Error(BOOK_ERRORS[error.code](error)), {code: error.code, status: error.code === 'stale-revision' ? 409 : 400}) : error; }
};
/** The private list in one file, with up to twenty earlier revisions. Without a path it stays in memory. */
export async function openProspectBook(filename = null) {
  const {createRevisionMemory, openRevisionFile} = await databaseModule('revision-file');
  const kept = filename === null ? createRevisionMemory({start: emptyBook, keep: KEEP}) : await inWords(openRevisionFile)(filename, {start: emptyBook, parse: readBook, keep: KEEP, create: false, outside: [root]});
  return {saved: kept.saved, read: inWords(kept.read), write: inWords(kept.write)};
}
/** Stands in for a list that could not be opened, so the tab still searches and gives the reason. */
export const closedProspectBook = error => { const refuse = async () => { throw error; }; return {saved: true, read: refuse, write: refuse}; };

/** What a person ticked: true, false, or null to go back to the record. The day is set here and kept while the answer stays the same. */
function confirmedNow(old, ticked, today) {
  if (ticked === undefined) return old;
  if (!ticked || typeof ticked !== 'object' || Array.isArray(ticked)) fail('invalid-checks', 'The checks could not be read.');
  return Object.fromEntries(Object.entries({...Object.fromEntries(Object.entries(old).map(([id, {has}]) => [id, has])), ...ticked}).filter(([, has]) => has !== null)
    .map(([id, has]) => [id, old[id]?.has === has ? old[id] : {has, on: today}]));
}

/** Answers under /prospects/. It accepts only the page's own origin and JSON bodies. */
export function prospectRoutes(prospecting, book) {
  const {today} = prospecting;
  const list = async () => { const {current} = await book.read(); return {revision: current.revision, kept: book.saved, saved: current.saved}; };
  // A list that cannot be read never stops a search.
  const listOrReason = () => list().catch(error => ({revision: null, kept: book.saved, saved: [], reason: error.message}));
  async function opened(id, choices = {}) {
    const own = await listOrReason(), entry = own.saved.find(row => row.id === id) ?? null;
    return {audit: await prospecting.audit({id, ...choices}, entry?.confirmed ?? {}), entry, list: own};
  }
  const actions = {
    '/prospects/find': ({point, area, category, radiusMeters, missing, chains}) => prospecting.find({point, area, category, radiusMeters, missing, chains, limit: MAX_FOUND}),
    '/prospects/audit': ({id, spanMeters, size}) => opened(id, {spanMeters, size}),
    '/prospects/save': async ({id, revision, stage, note, confirmed}) => {
      const {current} = await book.read(), old = current.saved.find(row => row.id === id);
      if (revision !== current.revision) fail('stale-revision', 'The list changed in another window. Open the business again.', 409);
      // A saved business keeps its note and stage when the lookup is down or the record is gone.
      const business = await prospecting.business(id).catch(error => old ?? Promise.reject(error)) ?? old ?? fail('business-gone', 'OpenStreetMap no longer has that business. It may have closed or moved.', 404);
      await book.write(saveProspect(current, business, {stage, note, confirmed: confirmedNow(old?.confirmed ?? {}, confirmed, today())}, today()), current);
      return list();
    },
    '/prospects/remove': async ({id, revision}) => {
      const {current} = await book.read();
      if (revision !== current.revision) fail('stale-revision', 'The list changed in another window. Open the business again.', 409);
      await book.write(removeProspect(current, id), current);
      return list();
    },
  };
  return async (req, res) => {
    const origin = 'http://127.0.0.1:' + req.socket.localPort, site = req.headers['sec-fetch-site'];
    const answer = (code, value) => res.writeHead(code, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}).end(JSON.stringify(value));
    if (req.headers.host !== origin.slice(7) || (req.headers.origin && req.headers.origin !== origin) || (site && site !== 'same-origin')) return res.writeHead(403).end();
    try {
      if (req.method === 'GET' && req.url === '/prospects/state')
        return answer(200, {categories: prospecting.categories, areas: prospecting.areas, radii: RADII, spans: SPANS, gaps: GAPS, stages: STAGES, maxNote: MAX_NOTE, list: await listOrReason()});
      if (req.method !== 'POST' || !Object.hasOwn(actions, req.url)) return res.writeHead(404).end();
      if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return answer(415, {error: 'Send JSON.'});
      const parts = []; let size = 0;
      for await (const part of req) { size += part.length; if (size > MAX_BODY) return answer(413, {error: 'That is too long.'}); parts.push(part); }
      const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (!body || typeof body !== 'object' || Array.isArray(body)) return answer(400, {error: 'Send JSON.'});
      return answer(200, await actions[req.url](body));
    } catch (error) {
      if (error instanceof SyntaxError) return answer(400, {error: 'Send JSON.'});
      if (error.code) return answer(error.status ?? 400, {error: error.message, code: error.code});
      console.error('Prospects failed: ' + error.message);
      return answer(500, {error: 'That did not work. The reason is in the npm run dev window.'});
    }
  };
}

const ANNOTATIONS = Object.freeze({readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true});
const read = (name, title, description, properties, required) => Object.freeze({name, title, description, annotations: ANNOTATIONS, inputSchema: {type: 'object', additionalProperties: false, required, properties}});
const id = {type: 'string', minLength: 10, maxLength: 40, description: 'An ID from find_prospects, such as osm-node-123'}, spanMeters = {type: 'integer', enum: [...SPANS], description: 'Width of the square in metres'};
/** The three reads for an MCP host. They send the point and category to OpenStreetMap's search service and never open the private list. */
export const prospectTools = categories => [
  read('find_prospects', 'Find Local Prospects', 'List local businesses whose public OpenStreetMap record has gaps, such as no website, phone or opening hours. Give a category with a [longitude, latitude] point anywhere, or a Singapore planning area. Kept-up records come first, then the most gaps. A gap is a question to check, not a fact about the business.',
    {category: {type: 'string', enum: Object.keys(categories)}, point: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2}, area: {type: 'string', maxLength: 100},
      radiusMeters: {type: 'integer', enum: [...RADII]}, missing: {type: 'string', enum: GAPS.map(item => item.id)}, chains: {type: 'boolean'}, limit: {type: 'integer', minimum: 1, maximum: MAX_FOUND}}, ['category']),
  read('audit_prospect', 'Audit One Prospect', 'Score one business listing out of 100 from its public record, compare it with the ten nearest businesses of its category, and list what to fix or check first, with a brief for a call. Photos, reviews and replies are unknown here, because a person has to look.', {id}, ['id']),
  read('map_prospect_reach', 'Map Who Is Closest', 'Show, at 25 or 49 points around a business, how many businesses of its category are closer in a straight line, and who they are. This is distance between mapped businesses and never a search ranking.', {id, spanMeters, size: {type: 'integer', enum: [...GRID_SIZES]}}, ['id']),
];
export async function prospectDispatcher(prospecting) {
  const {createMsmeMcpDispatcher} = await import('../src/mcp-protocol.mjs');
  const reads = {
    find_prospects: args => prospecting.find(args),
    audit_prospect: async args => { const {reach, ...rest} = await prospecting.audit(args); return rest; },
    map_prospect_reach: async args => { const {business: {id: own, name, category, coords}, reach, source} = await prospecting.audit(args);
      return reach ? {ok: true, id: own, name, category, coords, basis: 'straight-line', ...reach, source} : {ok: false, reason: 'too-many-businesses', message: 'Too many businesses match to compare them all. Choose a smaller square.'}; },
  };
  const callTool = (name, args) => reads[name](args).catch(error => { if (!error.code) throw error; return {ok: false, reason: error.code, message: error.message}; });
  return createMsmeMcpDispatcher({callTool, readResource: () => null, getPrompt: () => null}, {tools: prospectTools(prospecting.categories), resources: [], prompts: [], name: 'msme-launch-prospects',
    instructions: 'Read-only prospecting over the live public OpenStreetMap record. A missing item is a question to check with the business and never proof that it lacks one. State the data date and © OpenStreetMap contributors in every answer. These tools contact nobody, and the private prospect list is not readable here.'});
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const odd = process.argv.slice(2).find(arg => arg !== '--mcp');
    if (odd) fail('usage', 'Unknown option: ' + odd);
    if (!process.argv.includes('--mcp')) fail('usage', 'Prospecting is the Prospects tab of the local site. Run npm run dev, then open Listings and choose Prospects. To let an MCP host search, add --mcp here.');
    prepareOwners();
    const {StdioServerTransport} = await import('@modelcontextprotocol/sdk/server/stdio.js');
    const dispatcher = await prospectDispatcher(await createProspecting()), transport = new StdioServerTransport();
    transport.onmessage = async message => { const reply = await dispatcher.handleMessage(message); if (reply !== null) await transport.send(reply); };
    await transport.start();
  } catch (error) { console.error(error.message); process.exit(1); }
}
