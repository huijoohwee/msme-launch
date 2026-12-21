import {filterListings, validDay} from '../src/launches.mjs';

// Same-document browse links (ML-F20, ML-Q17). Carries only public view, listing and filter state (ML-N15):
// never shortlist, camera, sort or online-map state. Built on the Base record-link codec so no second parser exists.
const FILTERS = ['category', 'since', 'q', 'from', 'minutes', 'at'];
const ALLOWED = new Set(['view', 'listing', 'area', ...FILTERS]);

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
      const area = state.area || undefined;
      const filters = {};
      for (const key of FILTERS) {
        const raw = state[key];
        if (raw === undefined || raw === '') continue;
        const clean = (key === 'q' ? String(raw).trim() : String(raw)).replace(/[\uD800-\uDFFF]/gu, '');
        if (clean) filters[key] = clean;
      }
      const hasFilters = Object.keys(filters).length > 0;
      if (!listing && !area && !hasFilters) return '#' + view;
      return codec.href({view, record: listing, group: area, filters: hasFilters ? filters : undefined});
    },
    // Status is one of none, invalid, withdrawn, unknown-area or ok. Anything but ok opens the plain view.
    resolve(hash, rows, maxDay) {
      if (hash === '#map' || hash === '#directory') return {status: 'none', view: hash.slice(1)};
      const view = hash?.startsWith('#directory?') ? 'directory' : hash?.startsWith('#map?') ? 'map' : null;
      if (!view) return {status: 'invalid'};
      const found = codecs[view].parse(hash);
      if (!found || (view === 'directory' && found.record !== undefined)) return {status: 'invalid', view};
      const {category = '', since = '', q = '', from = '', minutes = '', at = ''} = found.filters ?? {};
      if ((from || minutes || at) && (!from || !/^(15|30|45|60|75|90)$/.test(minutes) || (at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(at)))) return {status: 'invalid', view};
      if (since && (!validDay(since) || (maxDay && since > maxDay))) return {status: 'invalid', view};
      const row = found.record === undefined ? null : rows.find(item => item.id === found.record);
      if (found.record !== undefined && !row) return {status: 'withdrawn', view};
      if (found.group !== undefined && !rows.some(item => item.area === found.group)) return {status: 'unknown-area', view};
      if (category && !rows.some(item => item.category === category)) return {status: 'invalid', view};
      if (row && !filterListings([row], {category, since, query: q}).length) return {status: 'invalid', view};
      return {status: 'ok', view, row, area: row?.area ?? found.group ?? '', category, since, query: q, reach: from ? {origin: from, minutes: Number(minutes), time: at || undefined} : null};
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
