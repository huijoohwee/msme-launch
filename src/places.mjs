// Place reads shared by the chat agent, MCP and the browser tools, so every surface returns the same facts.
import {filterListings, sortListings} from './launches.mjs';
import {phraseFilters} from './phrase.mjs';

export const PLACE_LIMIT = 10;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FIELDS = ['name', 'category', 'area', 'planningArea', 'location', 'summary', 'opened', 'openingOffer', 'founderNote', 'reviewUrl'];
const COMPARED = ['name', 'category', 'area', 'planningArea', 'location', 'opened', 'openingOffer'];
const fold = value => String(value ?? '').trim().toLocaleLowerCase('en-SG');
const validId = value => typeof value === 'string' && value.length <= 96 && ID.test(value);

const edition = {type: 'string', enum: ['live', 'sample']};
const placeId = {type: 'string', minLength: 1, maxLength: 96};
const label = {type: 'string', maxLength: 100};
const read = (name, title, description, properties, required = []) => Object.freeze({
  name, title, description,
  inputSchema: {type: 'object', additionalProperties: false, ...(required.length ? {required} : {}), properties: {edition, ...properties}},
});

// The tool registry adds the shared read-only annotations.
export const placeTools = Object.freeze([
  read('search_pois', 'Search Places',
    'Find up to ten places by category, area or phrase, or list the places nearest a [longitude, latitude] point. Distances are straight lines. Every place carries its source, date and verification status.',
    {category: label, area: label, phrase: {type: 'string', maxLength: 200},
      point: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2},
      limit: {type: 'integer', minimum: 1, maximum: PLACE_LIMIT}}),
  read('get_poi', 'Get One Place',
    'Read the approved fields of one place, each with its source and date, and the names of fields it does not have.', {id: placeId}, ['id']),
  read('compare_pois', 'Compare Places',
    'Show the same fields for two to four places side by side, with missing fields named. Returns no score and no ranking.',
    {ids: {type: 'array', items: placeId, minItems: 2, maxItems: 4}}, ['ids']),
  read('inspect_coverage', 'Inspect Place Coverage',
    'State which categories this edition covers in an area, how many records are admitted, unlocated or withheld, their dates and known gaps. Counts describe the data and not popularity.',
    {area: label}),
]);
export const PLACE_ROUTES = Object.freeze({search_pois: '#places', get_poi: '#place', compare_pois: '#compare', inspect_coverage: '#coverage'});

function validPoint(point) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90;
}

/** `withheld` is a count the operator's own host may supply. Public builds leave it unknown. */
export function createPlaces({listings, sample = false, day, distanceMeters = null, planningAreas = null,
  openStreetMapPointLink = null, network = null, withheld = null}) {
  const index = planningAreas?.boundaryIndex ?? null;
  const areaSource = index?.metadata ?? planningAreas?.manifest ?? null;
  const byId = new Map(listings.map(row => [row.id, row]));
  const basis = sample
    ? {source: 'Fictional sample edition', verification: 'fictional-sample', note: 'Invented for demonstration. Not a real business.'}
    : {source: 'Founder submission approved by a curator', verification: 'curator-approved',
        note: 'Opening hours, access and current trading are not independently checked.'};
  const areas = new Map();
  const planningArea = row => {
    if (!row.coords || !index) return null;
    if (!areas.has(row.id)) areas.set(row.id, index.lookupPoint(row.coords)?.name ?? null);
    return areas.get(row.id);
  };
  const inArea = (row, area) => !area || fold(row.area) === fold(area) || fold(planningArea(row)) === fold(area);
  const recorded = row => row.submitted.slice(0, 10);
  const summary = row => ({id: row.id, name: row.name, category: row.category, area: row.area, planningArea: planningArea(row),
    location: row.coords, source: basis.source, date: recorded(row), verification: basis.verification});
  const labels = () => ({
    categories: [...new Set(listings.map(row => row.category))].sort(),
    areas: [...new Set(listings.flatMap(row => [row.area, planningArea(row)]).filter(Boolean))].sort(),
  });
  const known = area => labels().areas.some(name => fold(name) === fold(area)) ||
    Boolean(index?.list().some(item => fold(item.name) === fold(area)));

  function search({category = '', area = '', phrase = '', point, limit = PLACE_LIMIT} = {}) {
    if (![category, area, phrase].every(value => typeof value === 'string')) return {ok: false, reason: 'invalid-filter'};
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > PLACE_LIMIT) return {ok: false, reason: 'invalid-limit'};
    if (point !== undefined && !validPoint(point)) return {ok: false, reason: 'invalid-coordinates'};
    if (point !== undefined && !distanceMeters) return {ok: false, reason: 'distance-unavailable'};
    const parsed = phrase ? phraseFilters(phrase, labels()) : {category: '', area: '', query: ''};
    const filters = {category: category || parsed.category, area: area || parsed.area, query: parsed.query};
    const matched = filterListings(sortListings(listings, 'name'), {category: filters.category, query: filters.query})
      .filter(row => inArea(row, filters.area));
    const unlocated = matched.filter(row => !row.coords).length;
    const result = {ok: true, filters, order: point ? 'distance' : 'name', source: basis.source, verification: basis.verification,
      note: basis.note, editionDay: day, unlocated, withheld};
    if (point === undefined) {
      return {...result, truncated: matched.length > limit, places: matched.slice(0, limit).map(row => ({...summary(row), distance: null}))};
    }
    const containing = index ? index.lookupPoint(point) : null;
    const coverage = !index ? 'unknown' : containing ? 'inside' : 'outside';
    const ranked = coverage === 'outside' ? [] : matched.filter(row => row.coords)
      .map(row => ({row, meters: distanceMeters(point, row.coords)}))
      .sort((a, b) => a.meters - b.meters || (a.row.id < b.row.id ? -1 : 1));
    return {...result, coverage, containingArea: containing ? {id: containing.id, name: containing.name} : null,
      truncated: ranked.length > limit,
      places: ranked.slice(0, limit).map(({row, meters}) => ({...summary(row), distance: {meters: Math.round(meters), basis: 'straight-line'}}))};
  }

  const value = (row, field) => field === 'location' ? row.coords : field === 'planningArea' ? planningArea(row) : row[field] ?? null;
  const missing = (row, fields) => fields.filter(field => value(row, field) === null);

  function get({id} = {}) {
    if (!validId(id)) return {ok: false, reason: 'invalid-place-id'};
    const row = byId.get(id);
    if (!row) return {ok: false, reason: 'place-not-found'};
    const fields = Object.fromEntries(FIELDS.filter(field => value(row, field) !== null).map(field => [field, {
      value: value(row, field),
      source: field === 'planningArea' ? areaSource?.dataset ?? 'Planning-area boundaries' : basis.source,
      date: field === 'planningArea' ? areaSource?.sourceAsOf ?? null : recorded(row),
    }]));
    return {ok: true, id, fields, missing: missing(row, FIELDS), verification: basis.verification, note: basis.note, editionDay: day,
      openStreetMapUrl: row.coords && openStreetMapPointLink ? openStreetMapPointLink(row.coords) : null};
  }

  function compare({ids} = {}) {
    if (!Array.isArray(ids) || ids.length < 2 || ids.length > 4 || !ids.every(validId) || new Set(ids).size !== ids.length) {
      return {ok: false, reason: 'invalid-place-ids'};
    }
    const unknown = ids.filter(id => !byId.has(id));
    if (unknown.length) return {ok: false, reason: 'place-not-found', ids: unknown};
    const rows = ids.map(id => byId.get(id));
    return {ok: true, ids: [...ids], verification: basis.verification, note: basis.note, editionDay: day,
      records: rows.map(row => ({id: row.id, source: basis.source, date: recorded(row), missing: missing(row, COMPARED)})),
      fields: COMPARED.map(field => ({field, values: Object.fromEntries(rows.map(row => [row.id, value(row, field)]))}))};
  }

  function coverage({area = ''} = {}) {
    if (typeof area !== 'string') return {ok: false, reason: 'invalid-filter'};
    if (area && !known(area)) return {ok: false, reason: 'area-not-found'};
    const rows = listings.filter(row => inArea(row, area));
    const dates = rows.map(recorded).sort();
    const categories = labels().categories.map(name => {
      const found = rows.filter(row => row.category === name);
      return {name, admitted: found.length, unlocated: found.filter(row => !row.coords).length};
    });
    const unlocated = rows.filter(row => !row.coords).length;
    const gaps = [
      ...(rows.length ? [] : ['no-places']),
      ...categories.filter(item => !item.admitted).map(item => 'no-category:' + item.name),
      ...(unlocated ? ['places-without-location'] : []),
      ...(network ? [] : ['no-street-network']),
      'opening-hours-not-recorded',
    ];
    return {ok: true, area: area || null, editionDay: day, source: basis.source, verification: basis.verification, note: basis.note,
      admitted: rows.length, unlocated, withheld: area ? null : withheld, categories,
      recordDates: dates.length ? {earliest: dates[0], latest: dates.at(-1)} : null,
      walking: network ? {networkId: network.id, sourceDate: network.sourceDate, attribution: network.attribution} : null, gaps};
  }

  return Object.freeze({labels, search_pois: search, get_poi: get, compare_pois: compare, inspect_coverage: coverage});
}
