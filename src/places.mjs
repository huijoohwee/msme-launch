// Place reads shared by the chat agent, MCP, the command line and the browser tools, so every surface returns the same facts.
import {filterListings, matchesUnit, sortListings} from './launches.mjs';
import {MAP_PLACE_ID, REGION_NAMES, plainCategory} from './map-places.mjs';
import {phraseFilters} from './phrase.mjs';
import {verificationNote} from './record-status.mjs';

export const PLACE_LIMIT = 10;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COMPARED = ['name', 'category', 'area', 'planningArea', 'location', 'opened', 'openingOffer'];
// The fields each kind of record can have. A field that is not listed is not reported as missing.
const FIELDS = Object.freeze({
  launch: ['name', 'category', 'area', 'planningArea', 'location', 'summary', 'opened', 'openingOffer', 'founderNote', 'reviewUrl'],
  'hawker-centre': ['name', 'category', 'area', 'planningArea', 'location', 'summary', 'registeredStalls'],
  venue: ['name', 'category', 'area', 'planningArea', 'location', 'summary'],
  'stall-registration': ['name', 'category', 'area', 'planningArea', 'location', 'unit', 'centreId'],
  'map-place': ['name', 'category', 'area', 'location'],
});
const MATCHED_STALLS = 5, NAMED_CATEGORIES = 20;
const fold = value => String(value ?? '').trim().toLocaleLowerCase('en-SG');
const validId = value => typeof value === 'string' && value.length <= 96 && ID.test(value);
const placeId = {type: 'string', minLength: 1, maxLength: 96};
const label = {type: 'string', maxLength: 100};
const read = (name, title, description, properties, required = []) => Object.freeze({
  name, title, description,
  inputSchema: {type: 'object', additionalProperties: false, ...(required.length ? {required} : {}), properties},
});

// The tool registry adds the shared read-only annotations.
export const placeTools = Object.freeze([
  read('search_pois', 'Search Places',
    'Find up to ten places by category, area or phrase, or list the places nearest a [longitude, latitude] point. An area is a Singapore planning area, a listed neighbourhood or a Malaysian state. Malaysian map places need a state or a point, and their category can be a group from inspect_coverage, such as food-court or grocery. Distances are straight lines. Every place carries its source, date and verification status.',
    {category: label, area: label, phrase: {type: 'string', maxLength: 200},
      point: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2},
      limit: {type: 'integer', minimum: 1, maximum: PLACE_LIMIT}}),
  read('get_poi', 'Get One Place',
    'Read the fields of one place, stall registration or Malaysian map place, each with its source and date, and the names of fields it does not have.', {id: placeId}, ['id']),
  read('compare_pois', 'Compare Places',
    'Show the same fields for two to four places side by side, with missing fields named. Returns no score and no ranking.',
    {ids: {type: 'array', items: placeId, minItems: 2, maxItems: 4}}, ['ids']),
  read('inspect_coverage', 'Inspect Place Coverage',
    'State which kinds of record this edition holds in an area or Malaysian state, how many are admitted, unlocated or withheld, their sources, dates and known gaps. Counts describe the data and not popularity.',
    {area: label}),
]);
export const PLACE_ROUTES = Object.freeze({search_pois: '#places', get_poi: '#place', compare_pois: '#compare', inspect_coverage: '#coverage'});

function validPoint(point) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90;
}

/** `withheld` counts launch records the operator's own host holds back. Public builds leave it unknown. */
export function createPlaces({listings, stallStatus = null, sources = [], day, distanceMeters = null, planningAreas = null,
  openStreetMapPointLink = null, network = null, privateNetwork = false, withheld = null, mapPlaces = null}) {
  const index = planningAreas?.boundaryIndex ?? null;
  const areaSource = index?.metadata ?? planningAreas?.manifest ?? null;
  const byId = new Map(listings.map(row => [row.id, row]));
  const stalls = new Map(listings.flatMap(centre => (centre.units ?? []).map(unit => [unit.id, {unit, centre}])));
  const areas = new Map();
  const planningArea = row => {
    if (!row.coords || !index || row.status.kind === 'map-place') return null;
    if (!areas.has(row.id)) areas.set(row.id, index.lookupPoint(row.coords)?.name ?? null);
    return areas.get(row.id);
  };
  const inArea = (row, area) => !area || fold(row.area) === fold(area) || fold(planningArea(row)) === fold(area);
  const basisOf = statuses => [...new Map(statuses.map(({kind, source, sourceDate, licence, verification}) => [kind + verification,
    {kind, source, ...(kind === 'launch' ? {} : {sourceDate}), licence, verification, note: verificationNote(verification)}])).values()];
  const localBasis = basisOf(listings.map(row => row.status));
  const summary = (row, query = '') => {
    const matched = query ? (row.units ?? []).filter(unit => matchesUnit(unit, query)) : [];
    return {id: row.id, kind: row.status.kind, name: row.name, category: row.category, area: row.area, planningArea: planningArea(row),
      location: row.coords, source: row.status.source, date: row.status.sourceDate, licence: row.status.licence, verification: row.status.verification,
      ...(matched.length ? {stalls: matched.slice(0, MATCHED_STALLS).map(({id, name, unit}) => ({id, name, unit, verification: stallStatus.verification})),
        stallsMatched: matched.length} : {})};
  };
  const measured = (row, meters, query) => ({...summary(row, query), distance: {meters: Math.round(meters), basis: 'straight-line'}});
  const labels = () => ({
    categories: [...new Set(listings.map(row => row.category))].sort(),
    areas: [...new Set(listings.flatMap(row => [row.area, planningArea(row)]).filter(Boolean))].sort(),
  });
  const states = async () => mapPlaces ? mapPlaces.regions() : [];
  const stateNamed = async area => area ? (await states()).find(name => fold(name) === fold(mapPlaces.canonical(area))) ?? null : null;
  const stateWords = async () => mapPlaces ? [...await states(), ...REGION_NAMES] : [];
  const known = area => labels().areas.some(name => fold(name) === fold(area)) ||
    Boolean(index?.list().some(item => fold(item.name) === fold(area)));
  async function mapBasis() {
    const {source, asOf, licence, credit} = await mapPlaces.source();
    return [{kind: 'map-place', source, sourceDate: asOf, licence, credit, verification: 'unverified', note: verificationNote('unverified')}];
  }

  async function search({category = '', area = '', phrase = '', point, limit = PLACE_LIMIT} = {}) {
    if (![category, area, phrase].every(value => typeof value === 'string')) return {ok: false, reason: 'invalid-filter'};
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > PLACE_LIMIT) return {ok: false, reason: 'invalid-limit'};
    if (point !== undefined && !validPoint(point)) return {ok: false, reason: 'invalid-coordinates'};
    if (point !== undefined && !distanceMeters) return {ok: false, reason: 'distance-unavailable'};
    const own = labels();
    const words = [...own.areas, ...await stateWords()];
    const read = categories => phrase ? phraseFilters(phrase, {categories, areas: words}) : {category: '', area: '', query: ''};
    const parsed = read(own.categories);
    const filters = {category: category || parsed.category, area: area || parsed.area, query: parsed.query};
    const state = await stateNamed(filters.area);
    if (state) filters.area = state;
    const common = {ok: true, filters, order: point ? 'distance' : 'name', editionDay: day};
    const containing = point && index ? index.lookupPoint(point) : null;
    const stateHere = point && index && !containing && mapPlaces ? await mapPlaces.lookupRegion(point) : null;
    if (stateHere || state && point === undefined) {
      // Malaysian map places have groups, so “food courts in Johor” filters by the group.
      const grouped = read([...own.categories, ...(await mapPlaces.groups()).map(group => group.label)]);
      Object.assign(filters, {category: category || grouped.category, query: grouped.query});
    }
    if (stateHere) {
      const found = await mapPlaces.near(point, {limit, category: filters.category, query: filters.query, region: filters.area});
      return {...common, basis: await mapBasis(), regionsRead: found.regionsRead, unlocated: 0, withheld, coverage: 'inside',
        containingArea: {id: 'my-state:' + fold(stateHere).replaceAll(' ', '-'), name: stateHere}, withinKm: found.withinKm, truncated: found.truncated,
        places: found.places.map(({row, meters}) => measured(row, meters))};
    }
    if (state && point === undefined) {
      const found = await mapPlaces.inRegion(state, {limit, category: filters.category, query: filters.query});
      return {...common, basis: await mapBasis(), regionsRead: found.regionsRead, unlocated: 0, withheld, truncated: found.truncated,
        places: found.places.map(row => ({...summary(row), distance: null}))};
    }
    const matched = filterListings(sortListings(listings, 'name'), {category: filters.category, query: filters.query})
      .filter(row => inArea(row, filters.area));
    const result = {...common, basis: localBasis, regionsRead: ['Singapore'], unlocated: matched.filter(row => !row.coords).length, withheld};
    if (point === undefined) {
      return {...result, truncated: matched.length > limit,
        ...(filters.area && !known(filters.area) ? {hint: 'No area or state of that name is in this edition.'}
          : mapPlaces && !filters.area ? {hint: 'Malaysian map places were not searched. Name a state such as Johor, or give a point.'} : {}),
        places: matched.slice(0, limit).map(row => ({...summary(row, filters.query), distance: null}))};
    }
    const coverage = !index ? 'unknown' : containing ? 'inside' : 'outside';
    const ranked = coverage === 'outside' ? [] : matched.filter(row => row.coords)
      .map(row => ({row, meters: distanceMeters(point, row.coords)}))
      .sort((a, b) => a.meters - b.meters || (a.row.id < b.row.id ? -1 : 1));
    return {...result, coverage, containingArea: containing ? {id: containing.id, name: containing.name} : null,
      truncated: ranked.length > limit, places: ranked.slice(0, limit).map(({row, meters}) => measured(row, meters, filters.query))};
  }

  /** One record of any kind, with the row it stands on and the status of each fact. */
  async function find(id) {
    const row = byId.get(id);
    if (row) return {id, row, status: row.status, own: {}};
    const stall = stalls.get(id);
    if (stall) {
      const {unit, centre} = stall;
      return {id, row: centre, status: stallStatus, borrowed: centre.status,
        own: {name: unit.name, category: 'Stall registration', unit: unit.unit, centreId: centre.id}};
    }
    const place = mapPlaces && MAP_PLACE_ID.test(id) ? await mapPlaces.get(id) : null;
    return place && {id, row: place, status: place.status, own: {}};
  }
  const value = ({row, own}, field) => own[field] ?? (field === 'location' ? row.coords : field === 'planningArea' ? planningArea(row)
    : field === 'registeredStalls' ? row.units?.length ?? null : row[field] ?? null);
  const missing = (record, fields) => fields.filter(field => value(record, field) === null);
  // A stall stands at its centre, so its area and location come from the centre's own source.
  const origin = (record, field) => field === 'planningArea'
    ? {source: areaSource?.dataset ?? 'Planning-area boundaries', date: areaSource?.sourceAsOf ?? null}
    : (status => ({source: status.source, date: status.sourceDate}))(field === 'registeredStalls' ? stallStatus
      : record.borrowed && !Object.hasOwn(record.own, field) ? record.borrowed : record.status);

  async function get({id} = {}) {
    if (!validId(id)) return {ok: false, reason: 'invalid-place-id'};
    const record = await find(id);
    if (!record) return {ok: false, reason: 'place-not-found'};
    const {kind, licence, verification} = record.status, fields = FIELDS[kind];
    return {ok: true, id, kind, licence, verification, note: verificationNote(verification), editionDay: day,
      fields: Object.fromEntries(fields.filter(field => value(record, field) !== null)
        .map(field => [field, {value: value(record, field), ...origin(record, field)}])),
      missing: missing(record, fields), openStreetMapUrl: record.row.coords && openStreetMapPointLink ? openStreetMapPointLink(record.row.coords) : null,
      ...(kind === 'map-place' ? {credit: (await mapPlaces.source()).credit} : {})};
  }

  async function compare({ids} = {}) {
    if (!Array.isArray(ids) || ids.length < 2 || ids.length > 4 || !ids.every(validId) || new Set(ids).size !== ids.length) {
      return {ok: false, reason: 'invalid-place-ids'};
    }
    const records = await Promise.all(ids.map(find)), unknown = ids.filter((id, i) => !records[i]);
    if (unknown.length) return {ok: false, reason: 'place-not-found', ids: unknown};
    return {ok: true, ids: [...ids], editionDay: day, basis: basisOf(records.map(record => record.status)),
      records: records.map(record => ({id: record.id, kind: record.status.kind, source: record.status.source, date: record.status.sourceDate,
        licence: record.status.licence, verification: record.status.verification, missing: missing(record, COMPARED)})),
      fields: COMPARED.map(field => ({field, values: Object.fromEntries(records.map(record => [record.id, value(record, field)]))}))};
  }

  const walking = () => network ? {networkId: network.id, sourceDate: network.sourceDate, attribution: network.attribution,
    ...(privateNetwork ? {private: 'This street network stays on this computer.'} : {})} : null;
  async function stateCoverage(state) {
    const found = await mapPlaces.inRegion(state), source = await mapPlaces.source(), counts = new Map();
    for (const row of found.rows) counts.set(row[2], (counts.get(row[2]) ?? 0) + 1);
    const categories = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const groups = (await mapPlaces.groups()).map(({id, label, tags}) => ({id, label, admitted: tags.reduce((sum, tag) => sum + (counts.get(tag) ?? 0), 0)}));
    return {ok: true, area: state, editionDay: day, regionsRead: found.regionsRead, admitted: found.total, unlocated: 0, withheld: null, groups,
      kinds: [{...(await mapBasis())[0], admitted: found.total, unlocated: 0}],
      categories: categories.slice(0, NAMED_CATEGORIES).map(([name, admitted]) => ({name, label: plainCategory(name), admitted, unlocated: 0})),
      categoriesOmitted: Math.max(0, categories.length - NAMED_CATEGORIES), recordDates: {earliest: source.asOf, latest: source.asOf},
      walking: null, gaps: ['volunteer-coverage-varies', 'no-street-network', 'opening-hours-not-recorded']};
  }

  async function coverage({area = ''} = {}) {
    if (typeof area !== 'string') return {ok: false, reason: 'invalid-filter'};
    const state = await stateNamed(area);
    if (state) return stateCoverage(state);
    if (area && !known(area)) return {ok: false, reason: 'area-not-found'};
    const rows = listings.filter(row => inArea(row, area));
    const dates = rows.map(row => row.status.sourceDate).sort();
    const count = (items, name) => items.filter(item => item.kind === name).at(0)?.withheld ?? null;
    const categories = labels().categories.map(name => {
      const found = rows.filter(row => row.category === name);
      return {name, admitted: found.length, unlocated: found.filter(row => !row.coords).length};
    });
    const unlocated = rows.filter(row => !row.coords).length, registered = rows.reduce((sum, row) => sum + (row.units?.length ?? 0), 0);
    const kinds = localBasis.map(basis => {
      const found = rows.filter(row => row.status.kind === basis.kind);
      return {...basis, admitted: found.length, unlocated: found.filter(row => !row.coords).length,
        ...(basis.kind === 'launch' ? {} : {withheld: area ? null : count(sources, basis.kind)})};
    });
    if (stallStatus) kinds.push({...basisOf([stallStatus])[0], admitted: registered, unlocated: 0, withheld: area ? null : count(sources, 'stall-registration')});
    if (mapPlaces && !area) {
      const source = await mapPlaces.source();
      kinds.push({...(await mapBasis())[0], admitted: source.records, unlocated: 0, withheld: source.withheld, readBy: 'state or point', states: await states()});
    }
    const gaps = [
      ...(rows.length ? [] : ['no-places']),
      ...categories.filter(item => !item.admitted).map(item => 'no-category:' + item.name),
      ...(unlocated ? ['places-without-location'] : []),
      ...(network ? [] : ['no-street-network']),
      'opening-hours-not-recorded',
    ];
    return {ok: true, area: area || null, editionDay: day, regionsRead: ['Singapore'], admitted: rows.length, unlocated, withheld: area ? null : withheld,
      kinds, categories, recordDates: dates.length ? {earliest: dates[0], latest: dates.at(-1)} : null, walking: walking(), gaps};
  }

  return Object.freeze({labels, states: stateWords, find, search_pois: search, get_poi: get, compare_pois: compare, inspect_coverage: coverage});
}
