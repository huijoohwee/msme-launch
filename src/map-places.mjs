// Read Malaysian map places from the generated view, one small file at a time. Node and the browser share this module,
// so the map, chat and agent tools return the same records in the same order.
export const VIEW_SCHEMA = 'msme-launch/my-poi-view/v3', ID_SHARDS = 128;
export const MAP_PLACE_ID = /^osm-(?:node|way|relation)-\d+$/;
const RINGS_KM = [2, 5, 15, 50];
const fold = value => String(value ?? '').trim().toLocaleLowerCase('en-SG');
export const idShard = id => Number(BigInt(id.slice(id.lastIndexOf('-') + 1)) % BigInt(ID_SHARDS));
/** OpenStreetMap keys read as “amenity:fast_food”. People ask for “fast food”, so either form matches. */
export const plainCategory = category => category.slice(category.indexOf(':') + 1).replaceAll('_', ' ');
/** Place groups come from the view as {id, label, tags}. A tag belongs to one group at most, and most tags, such as parking, to none. */
export const groupOf = (groups, category) => groups.find(group => group.tags.includes(category)) ?? null;
const loose = value => fold(value).normalize('NFD').replace(/\p{M}/gu, '').replaceAll('-', ' ');
const groupNamed = (groups, wanted) => groups.find(({id, label}) => [id, label].some(name => loose(name) === loose(wanted))) ?? null;
/** A group's ID or label covers all its tags. A full tag, such as “shop:bakery”, or any other kind matches itself. */
export function categoryMatcher(groups, wanted) {
  if (!wanted) return () => true;
  const group = groupNamed(groups, wanted);
  return group ? category => group.tags.includes(category) : category => fold(category) === fold(wanted) || fold(plainCategory(category)) === fold(wanted);
}
const byName = new Intl.Collator('en-SG', {usage: 'sort', sensitivity: 'base'});

// The dataset writes federal territories as “W.P. Kuala Lumpur”. People type the plain or the English name.
const plainRegion = name => name.replace(/^W\.P\. /, '');
const REGION_ALIASES = Object.freeze({penang: 'Pulau Pinang', malacca: 'Melaka', 'w.p. kuala lumpur': 'Kuala Lumpur', 'w.p. labuan': 'Labuan', 'w.p. putrajaya': 'Putrajaya', kl: 'Kuala Lumpur'});
export const REGION_NAMES = Object.freeze(['Penang', 'Malacca', 'KL']);

/** readJson(name) returns one parsed file of the view. createBoundaryIndex is the shared boundary reader for its states file. */
export function createMapPlaces({readJson, createBoundaryIndex, distanceMeters, keep = 96}) {
  let indexed = null, states = null;
  const lookupRegion = async point => (await (states ??= Promise.resolve(readJson('states.json')).then(createBoundaryIndex)
    .catch(error => { states = null; throw error; }))).lookupPoint(point)?.name ?? null;
  const cache = new Map();
  const index = () => indexed ??= Promise.resolve(readJson('index.json')).then(value => {
    if (value.schema !== VIEW_SCHEMA) throw Error('Unexpected Malaysian map view');
    return {...value, regions: value.regions.map(item => ({...item, name: plainRegion(item.name)}))};
  }).catch(error => { indexed = null; throw error; });
  function file(name) {
    if (!cache.has(name)) {
      cache.set(name, Promise.resolve(readJson(name)).catch(error => { cache.delete(name); throw error; }));
      if (cache.size > keep) cache.delete(cache.keys().next().value);
    }
    return cache.get(name);
  }
  async function load(parts) {
    const rows = [];
    for (let i = 0; i < parts.length; i += 8) for (const part of await Promise.all(parts.slice(i, i + 8).map(({id}) => file(id + '.json')))) rows.push(...part);
    return rows;
  }
  async function record([id, name, category, x, y, region]) {
    const {attribution: source, regions} = await index();
    return {id, name, category, area: regions[region]?.name ?? 'Malaysia', coords: [x, y], status: {kind: 'map-place', source: source.source,
      sourceDate: source.asOf, licence: source.licence, verification: 'unverified', visibility: 'local'}};
  }
  const canonical = name => REGION_ALIASES[fold(name)] ?? name;
  const codeOf = (data, name) => data.regions.findIndex(item => fold(item.name) === fold(canonical(name)));
  const regionsOf = (data, parts) => [...new Set(parts.flatMap(part => part.regions))].map(code => data.regions[code].name).sort();
  const accepts = ({groups}, {category = '', query = ''}, matches = categoryMatcher(groups, category)) => row => matches(row[2]) &&
    (!query || fold(row[1]).includes(fold(query)) || fold(row[2]).includes(fold(query)) || fold(plainCategory(row[2])).includes(fold(query)));

  return Object.freeze({
    index, lookupRegion, canonical,
    async regions() { return (await index()).regions.filter(item => item.code !== 'unassigned').map(item => item.name); },
    /** The groups a search can filter by. */
    async groups() { return (await index()).groups; },
    async source() { const data = await index(); return {...data.attribution, records: data.count, withheld: data.withheld}; },
    /** The nearest places to a point. Reads only the half-degree squares within reach, and widens until enough are found. */
    async near(point, {limit, ...filters}) {
      const data = await index(), wanted = filters.region ? codeOf(data, filters.region) : null;
      const matches = accepts(data, filters), ok = row => (wanted === null || row[5] === wanted) && matches(row);
      for (const km of RINGS_KM) {
        const dy = km / 110.5, dx = km / (110.5 * Math.cos(point[1] * Math.PI / 180));
        const parts = data.parts.filter(({bounds: [w, s, e, n]}) => w <= point[0] + dx && e >= point[0] - dx && s <= point[1] + dy && n >= point[1] - dy);
        const found = (await load(parts)).filter(ok).map(row => ({row, meters: distanceMeters(point, [row[3], row[4]])}))
          .filter(item => item.meters <= km * 1000).sort((a, b) => a.meters - b.meters || (a.row[0] < b.row[0] ? -1 : 1));
        if (found.length <= limit && km !== RINGS_KM.at(-1)) continue;
        return {regionsRead: regionsOf(data, parts), withinKm: km, truncated: found.length > limit,
          places: await Promise.all(found.slice(0, limit).map(async item => ({row: await record(item.row), meters: item.meters})))};
      }
    },
    /** Every place in one state, by name. */
    async inRegion(name, {limit, ...filters} = {}) {
      const data = await index(), code = codeOf(data, name);
      if (code < 0) return null;
      const ok = accepts(data, filters), rows = (await load(data.parts.filter(part => part.regions.includes(code)))).filter(row => row[5] === code && ok(row));
      const order = rows.sort((a, b) => byName.compare(a[1], b[1]) || (a[0] < b[0] ? -1 : 1));
      return {region: data.regions[code].name, regionsRead: [data.regions[code].name], total: order.length, truncated: limit !== undefined && order.length > limit,
        rows: order, places: await Promise.all(order.slice(0, limit ?? 0).map(record))};
    },
    async get(id) {
      if (typeof id !== 'string' || !MAP_PLACE_ID.test(id)) return null;
      const data = await index(), part = (await file('ids-' + idShard(id) + '.json'))[id];
      if (part === undefined) return null;
      const row = (await file(data.parts[part].id + '.json')).find(item => item[0] === id);
      return row ? record(row) : null;
    },
  });
}
