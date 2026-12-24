import {filterListings, validDay} from '../src/launches.mjs';

// Encode each code point separately so distinct listing IDs retain distinct target names.
export function selectionTargetToken(value) {
  return Array.from(String(value ?? ''), character => character.codePointAt(0).toString(36)).join('-') || '0';
}

export function bindListingTargets(card, attribute, id) {
  const target = 'directory.listing.' + selectionTargetToken(id);
  card.setAttribute(attribute, target);
  card.querySelector('.listing-preview').setAttribute(attribute, target + '.mark');
  card.querySelector('.listing-meta .tag').setAttribute(attribute, target + '.category');
}

const listingPresentations = new WeakMap();
// Keep existing card targets connected while the map changes the visible listings.
export function reconcileListingTargets(host, rows, createCard, presentation) {
  if (listingPresentations.get(host) !== presentation) host.replaceChildren();
  const existing = new Map([...host.children].filter(node => node.matches('article[data-id]')).map(node => [node.dataset.id, node]));
  const retained = new Set();
  for (const [index, row] of rows.entries()) {
    const card = existing.get(row.id) ?? createCard(row);
    retained.add(card);
    if (host.children[index] !== card) host.insertBefore(card, host.children[index] ?? null);
  }
  for (const node of [...host.children]) if (!retained.has(node)) node.remove();
  listingPresentations.set(host, presentation);
}

// Same-document browse links (ML-F20, ML-Q17). Carries only public view, listing and filter state (ML-N15):
// never shortlist, camera, sort or online-map state. Built on the Base record-link codec so no second parser exists.
const FILTERS = ['category', 'areas', 'categories', 'since', 'q', 'from', 'minutes', 'at', 'walk', 'radius'];
const ALLOWED = new Set(['view', 'listing', 'area', ...FILTERS.filter(key => key !== 'areas' && key !== 'categories')]);
function values(raw) {
  const result = Array.isArray(raw) ? raw : raw ? [raw] : [];
  if (result.some(value => typeof value !== 'string' || !value || /[\uD800-\uDFFF]/u.test(value)) || new Set(result).size !== result.length)
    throw new TypeError('Invalid filter values.');
  return result;
}
function parseValues(raw) {
  if (!raw) return null;
  try { const parsed = JSON.parse(raw); return Array.isArray(parsed) && parsed.length > 1 ? values(parsed) : false; }
  catch { return false; }
}

export function createSelectionLinks(createRecordLinkCodec) {
  const transit = createRecordLinkCodec({fragment:'transit',views:[{view:'reach',record:'from',filters:['minutes','at','q']}]});
  const codecs = {
    map: createRecordLinkCodec({fragment: 'map', views: [{view: 'map', record: 'listing', group: 'area', filters: FILTERS}]}),
    directory: createRecordLinkCodec({fragment: 'directory', views: [{view: 'directory', record: 'listing', group: 'area', filters: FILTERS}]}),
  };
  return {
    transit(origin,minutes=30,time,query) {
      return transit.href({view:'reach',record:origin,filters:{minutes:String(minutes),...(time?{at:time}:{}),...(query?{q:query}:{})}});
    },
    readTransit(hash) { return transit.parse(hash); },
    href(state = {}) {
      for (const key of Object.keys(state)) {
        if (!ALLOWED.has(key)) throw new TypeError('Unsupported browse link field: ' + key);
      }
      const view = state.view ?? 'map';
      const codec = codecs[view];
      if (!codec || (view === 'directory' && state.listing !== undefined)) throw new TypeError('Invalid browse link view.');
      const listing = state.listing || undefined;
      const areas = values(state.area), categories = values(state.category);
      const area = areas.length === 1 ? areas[0] : undefined;
      const filters = {};
      if (areas.length > 1) filters.areas = JSON.stringify(areas);
      if (categories.length > 1) filters.categories = JSON.stringify(categories);
      for (const key of FILTERS) {
        if (key === 'areas' || key === 'categories') continue;
        const raw = key === 'category' ? (categories.length === 1 ? categories[0] : '') : state[key];
        if (raw === undefined || raw === '') continue;
        const clean = (key === 'q' ? String(raw).trim() : String(raw)).replace(/[\uD800-\uDFFF]/gu, '');
        if (clean) filters[key] = clean;
      }
      const hasFilters = Object.keys(filters).length > 0;
      if (!listing && !area && !hasFilters) return '#' + view;
      return codec.href({view, record: listing, group: area, filters: hasFilters ? filters : undefined});
    },
    // Status is one of none, invalid, withdrawn, unknown-area or ok. Anything but ok opens the plain view.
    resolve(hash, rows, maxDay, planningAreas = []) {
      if (hash === '#map' || hash === '#directory') return {status: 'none', view: hash.slice(1)};
      const view = hash?.startsWith('#directory?') ? 'directory' : hash?.startsWith('#map?') ? 'map' : null;
      if (!view) return {status: 'invalid'};
      const found = codecs[view].parse(hash);
      if (!found || (view === 'directory' && found.record !== undefined)) return {status: 'invalid', view};
      const {category = '', areas: rawAreas, categories: rawCategories, since = '', q = '', from = '', minutes = '', at = '', walk = '', radius = ''} = found.filters ?? {};
      const areas = parseValues(rawAreas), categories = parseValues(rawCategories);
      if (areas === false || categories === false || (areas && found.group !== undefined) || (categories && category)) return {status:'invalid', view};
      if ((from || minutes || at) && (!from || !/^(15|30|45|60|75|90)$/.test(minutes) || (at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(at)))) return {status: 'invalid', view};
      if ((walk || radius) && (!walk || !/^(1|5|10|20)$/.test(radius) || from || minutes || at || !rows.some(item => item.id === walk && item.coords))) return {status: 'invalid', view};
      if (since && (!validDay(since) || (maxDay && since > maxDay))) return {status: 'invalid', view};
      const row = found.record === undefined ? null : rows.find(item => item.id === found.record);
      if (found.record !== undefined && !row) return {status: 'withdrawn', view};
      const knownArea = value => rows.some(item => item.area === value) || planningAreas.some(item => item.name === value);
      if (found.group !== undefined && !knownArea(found.group)) return {status: 'unknown-area', view};
      if (areas?.some(value => !knownArea(value))) return {status:'unknown-area', view};
      if (category && !rows.some(item => item.category === category)) return {status: 'invalid', view};
      if (categories?.some(value => !rows.some(item => item.category === value))) return {status:'invalid', view};
      if (row && ((areas && !areas.includes(row.area)) || (categories && !categories.includes(row.category)))) return {status:'invalid', view};
      if (row && !filterListings([row], {category, since, query: q}).length) return {status: 'invalid', view};
      const reach = walk ? {mode: 'walk', origin: walk, radius: Number(radius)} : from ? {origin: from, minutes: Number(minutes), time: at || undefined} : null;
      return {status: 'ok', view, row, area: areas ?? (walk ? found.group ?? '' : row?.area ?? found.group ?? ''), category: categories ?? category, since, query: q, reach};
    },
  };
}

// Old transit bookmarks are translated to the directory's map contract.
export function migrateTransitHash(hash, reach, links) {
  if (!/^#transit(?:\?|$)/.test(hash)) return null;
  if (!reach) return {hash:'#map',invalid:false};
  const legacy=reach.legacy(hash);
  const {state,query}=legacy ?? reach.legacy('#transit');
  return {hash:links.href({view:'map',from:state.origin,minutes:state.minutes,at:state.time,q:query}),invalid:!legacy};
}
