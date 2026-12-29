// Finds local businesses whose public map record has gaps, scores one record, and shows where other businesses are closer.
// Every figure is worked out from the records passed in. A gap on the record is a question to check, not a fact about the business.
export const PEERS = 10, CURRENT_DAYS = 1096, MAX_FOUND = 50, GRID_SIZES = Object.freeze([5, 7]), SPANS = Object.freeze([1000, 2000, 3000]);

const check = (id, name, points, read, gap, fix, confirm) => Object.freeze({id, name, points, read, gap, fix, confirm});
/** read: true, false, or null when the record cannot say. A check without `read` can only be answered by a person. */
export const CHECKS = Object.freeze([
  check('website', 'Website', 20, row => Boolean(row.website), 'no website', 'Add a website link', 'Search the name and area. Ask if they have a site.'),
  check('phone', 'Phone number', 15, row => Boolean(row.phone), 'no phone number', 'Add a phone number', 'Look at the shopfront, receipt or menu.'),
  check('hours', 'Opening hours', 15, row => Boolean(row.openingHours), 'no opening hours', 'Add opening hours', 'Read the hours on the door.'),
  check('address', 'Street address', 10, row => Boolean(row.address), 'no street address', 'Add the full address and unit number', 'Read the unit number on site.'),
  check('order', 'Menu, booking or order link', 10, row => Boolean(row.orderLink), 'no menu, booking or order link', 'Link to a menu, booking or order page', 'See if customers can book or order online.'),
  check('current', 'Record updated in the last three years', 10, (row, day) => isCurrent(row, day), 'no update in three years', 'Bring the listing up to date', 'Confirm it still trades before anything else.'),
  check('secure', 'Secure website address', 5, row => row.website?.startsWith('https:') ? true : null, 'no secure address', 'Move the website to https', 'Open the site and look for a security warning.'),
  check('social', 'Social page', 5, row => row.social.length > 0, 'no social page', 'Link a social page', 'Search the name in the apps local customers use.'),
  check('photos', 'Photos from the last year', 10, null, 'no recent photos', 'Add recent photos of the front, inside and products', 'Open its listing in the maps app you use.'),
  check('reviews', 'Ten or more reviews', 10, null, 'fewer than ten reviews', 'Ask happy customers for an honest review', 'Count them in the maps app you use.'),
  check('replies', 'Owner replies to reviews', 10, null, 'no owner replies', 'Reply to recent reviews', 'Read the ten newest reviews.'),
]);
const BY_ID = new Map(CHECKS.map(row => [row.id, row]));
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const fail = (code, message) => { throw Object.assign(Error(message), {code}); };
const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
const fold = value => value.normalize('NFKC').toLocaleLowerCase('en-SG').replace(/\s+/g, ' ').trim();
const byId = (a, b) => a.id < b.id ? -1 : 1;
const median = values => { const sorted = [...values].sort((a, b) => a - b), mid = sorted.length >> 1; return !sorted.length ? null : sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2); };

/** The latest day someone edited the record or said they checked it. */
export const lastSeen = row => [row.editedOn, row.checkedOn].filter(Boolean).sort().at(-1) ?? null;
export function isCurrent(row, day) { const seen = lastSeen(row); return seen === null ? null : daysBetween(seen, day) <= CURRENT_DAYS; }

/** What a person confirmed: {phone: {has: false, on: '2026-12-28'}}. Anything else is refused. */
export function readConfirmed(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('invalid-checks', 'The checks could not be read.');
  return Object.fromEntries(Object.entries(value).map(([id, item]) => {
    if (!BY_ID.has(id) || typeof item?.has !== 'boolean' || !DAY.test(item.on ?? '') || !Number.isFinite(Date.parse(item.on))) fail('invalid-checks', 'Unknown check: ' + id);
    return [id, {has: item.has, on: item.on}];
  }));
}

/**
 * state: “yes”, “no” once a person confirmed it, “not-on-record” when the map record lacks it, or “unknown”.
 * The score is the share of points held among the checks that could be answered. Unknown checks never lower it.
 */
export function scoreRecord(row, day, confirmed = {}) {
  const checks = CHECKS.map(({id, name, points, read, confirm}) => {
    const own = confirmed[id], seen = own ? own.has : read ? read(row, day) : null;
    // A secure address means nothing until there is a website.
    const needless = id === 'secure' && !(confirmed.website ? confirmed.website.has : row.website) && !own;
    const state = needless || seen === null ? 'unknown' : seen ? 'yes' : own ? 'no' : 'not-on-record';
    return {id, name, points, state, ...(own ? {confirmedOn: own.on} : {}), ...(state === 'yes' || state === 'no' ? {} : {confirm})};
  });
  const answered = checks.filter(item => item.state !== 'unknown'), sum = rows => rows.reduce((total, item) => total + item.points, 0);
  return {score: answered.length ? Math.round(100 * sum(answered.filter(item => item.state === 'yes')) / sum(answered)) : null,
    answered: answered.length, of: checks.length, confirmed: checks.filter(item => item.confirmedOn).length, checks};
}

/** A named brand, or a name that repeats within one search. Its listing is usually run by a head office. */
export function chainNames(rows) {
  const counts = new Map();
  for (const row of rows) counts.set(fold(row.name), (counts.get(fold(row.name)) ?? 0) + 1);
  return row => Boolean(row.brand) || (counts.get(fold(row.name)) ?? 0) >= 3;
}

/** Businesses to look at first: records still kept up, then the most gaps, then the nearest. `missing` keeps those without one named item. */
export function rankProspects({businesses, point, day, distanceMeters, missing = null, chains = false, limit = 20}) {
  if (missing !== null && !BY_ID.get(missing)?.read) fail('invalid-gap', 'Choose a gap the map record can show.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_FOUND) fail('invalid-limit', 'The limit is 1 to ' + MAX_FOUND + '.');
  const isChain = chainNames(businesses), own = businesses.filter(row => chains || !isChain(row));
  const rows = own.map(row => {
    const {score, checks} = scoreRecord(row, day), gaps = checks.filter(item => item.state === 'not-on-record').map(item => item.id);
    return {id: row.id, name: row.name, category: row.category, tag: row.tag, address: row.address, coords: row.coords, meters: Math.round(distanceMeters(point, row.coords)),
      score, gaps, lastSeen: lastSeen(row), current: isCurrent(row, day) === true, chain: isChain(row), url: row.url};
  }).filter(row => missing === null || row.gaps.includes(missing))
    .sort((a, b) => Number(b.current) - Number(a.current) || a.score - b.score || a.meters - b.meters || byId(a, b));
  return {considered: businesses.length, chainsLeftOut: businesses.length - own.length, matched: rows.length, older: rows.filter(row => !row.current).length, prospects: rows.slice(0, limit)};
}

/** The nearest businesses of the same category, and how many of them record each item. */
export function comparePeers(row, businesses, {day, distanceMeters, count = PEERS}) {
  const peers = businesses.filter(other => other.id !== row.id && other.category === row.category)
    .map(other => ({other, meters: distanceMeters(row.coords, other.coords)})).sort((a, b) => a.meters - b.meters || byId(a.other, b.other)).slice(0, count);
  const scored = peers.map(({other}) => scoreRecord(other, day)), have = {};
  for (const {id, read} of CHECKS) if (read) have[id] = scored.filter(({checks}) => checks.find(item => item.id === id).state === 'yes').length;
  return {count: peers.length, withinMeters: peers.length ? Math.round(peers.at(-1).meters) : null, medianScore: median(scored.map(item => item.score)), have,
    nearest: peers.slice(0, 5).map(({other, meters}, i) => ({id: other.id, name: other.name, meters: Math.round(meters), score: scored[i].score}))};
}

/** What to raise first: gaps a person confirmed, then gaps to confirm. Within each, points count for more when nearby businesses already have the item. */
export function listFixes(checks, peers) {
  return checks.filter(item => ['no', 'not-on-record'].includes(item.state)).map(({id, points, state, confirmedOn}) => {
    const {fix, confirm, gap} = BY_ID.get(id), have = peers.have[id];
    return {id, fix, gap, points, confirmed: state === 'no', ...(confirmedOn ? {confirmedOn} : {confirm}),
      peers: have === undefined || !peers.count ? null : {have, of: peers.count}, weight: points * (1 + (have && peers.count ? have / peers.count : 0))};
  }).sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || b.weight - a.weight || (a.id < b.id ? -1 : 1)).map(({weight, ...item}) => item);
}

/** How far a search must reach so that no closer business is missed at any point of the grid. */
export const reachRadius = spanMeters => Math.ceil(Math.SQRT2 * spanMeters);
/** A square of points around the business. At each one, how many businesses of its category are closer in a straight line. This is not a search ranking. */
export function reachGrid(row, businesses, {distanceMeters, size = 5, spanMeters = 1000}) {
  if (!GRID_SIZES.includes(size)) fail('invalid-grid', 'The grid is 5 or 7 points wide.');
  if (!SPANS.includes(spanMeters)) fail('invalid-span', 'The square is 1000, 2000 or 3000 metres wide.');
  const others = businesses.filter(other => other.id !== row.id && other.category === row.category), closest = new Map(), points = [];
  const step = spanMeters / (size - 1), north = 1 / 111_195, east = north / Math.cos(row.coords[1] * Math.PI / 180);
  for (let line = 0; line < size; line++) for (let col = 0; col < size; col++) {
    const at = [row.coords[0] + (col * step - spanMeters / 2) * east, row.coords[1] + (spanMeters / 2 - line * step) * north];
    const own = distanceMeters(at, row.coords), nearer = others.map(other => ({other, meters: distanceMeters(at, other.coords)})).filter(item => item.meters < own)
      .sort((a, b) => a.meters - b.meters || byId(a.other, b.other));
    if (nearer.length) closest.set(nearer[0].other, (closest.get(nearer[0].other) ?? 0) + 1);
    points.push({coords: at.map(value => Number(value.toFixed(6))), position: nearer.length + 1, closest: nearer[0]?.other.name ?? row.name});
  }
  return {size, spanMeters, businesses: others.length + 1, closestAt: points.filter(item => item.position === 1).length, nearestThreeAt: points.filter(item => item.position <= 3).length,
    averagePosition: Number((points.reduce((total, item) => total + item.position, 0) / points.length).toFixed(1)), points,
    others: [...closest].sort((a, b) => b[1] - a[1] || byId(a[0], b[0])).slice(0, 3).map(([other, at]) => ({id: other.id, name: other.name, closestAt: at}))};
}

/** One business in full. `found` is a search around it that reaches at least reachRadius(spanMeters). */
export function auditProspect(row, found, {day, distanceMeters, confirmed = {}, size = 5, spanMeters = 1000}) {
  const scored = scoreRecord(row, day, readConfirmed(confirmed)), peers = comparePeers(row, found.businesses, {day, distanceMeters});
  const complete = !found.truncated && found.radiusMeters >= reachRadius(spanMeters);
  return {business: row, day, ...scored, lastSeen: lastSeen(row), current: isCurrent(row, day), chain: chainNames(found.businesses)(row), peers, fixes: listFixes(scored.checks, peers),
    reach: complete ? reachGrid(row, found.businesses, {distanceMeters, size, spanMeters}) : null, source: {name: 'OpenStreetMap', attribution: found.attribution, licence: found.licence, dataAsOf: found.dataAsOf}};
}

const plural = (count, one, many = one + 's') => count + ' ' + (count === 1 ? one : many);
export const peerWords = (peers, label) => peers ? peers.have + ' of the ' + peers.of + ' nearest ' + label.toLocaleLowerCase('en-SG') + (peers.have === 1 ? ' lists it' : ' list it') : null;
/** The page to bring to a call. It holds public facts and confirmed checks, and never a private note or stage. */
export function prospectBrief(audit, label) {
  const {business, peers, reach, source} = audit, confirmed = audit.fixes.filter(item => item.confirmed), open = audit.fixes.filter(item => !item.confirmed);
  const line = item => '- ' + item.fix + '.' + (item.peers?.have ? ' ' + peerWords(item.peers, label) + '.' : '');
  return ['# ' + business.name, [label, business.address].filter(Boolean).join(' · '), '',
    'Listing score: ' + (audit.score ?? 'not scored') + ' out of 100, from ' + plural(audit.answered, 'answered check') + ' of ' + audit.of + '.',
    ...(peers.count ? ['Middle score of the ' + peers.count + ' nearest ' + label.toLocaleLowerCase('en-SG') + ': ' + peers.medianScore + '.'] : []),
    ...(audit.current === false ? ['The record was last updated on ' + audit.lastSeen + '. Confirm the business still trades.'] : []),
    ...(confirmed.length ? ['', '## Confirmed gaps', ...confirmed.map(item => line(item) + ' Checked ' + item.confirmedOn + '.')] : []),
    ...(open.length ? ['', '## Check these first', 'The public record does not show these. The business may already have them.', ...open.map(item => line(item) + ' ' + item.confirm)] : []),
    ...(reach ? ['', '## Who is closest', 'Closest at ' + reach.closestAt + ' and among the nearest three at ' + reach.nearestThreeAt + ' of ' + reach.points.length + ' points across ' + reach.spanMeters / 1000 + ' km.',
      ...(reach.others.length ? ['Closer elsewhere: ' + reach.others.map(item => item.name + ' (' + plural(item.closestAt, 'point') + ')').join(', ') + '.'] : []),
      'Straight-line distance between mapped businesses. This is not a search ranking.'] : []),
    '', '---', 'Prepared ' + audit.day + ' from ' + source.name + ' data' + (source.dataAsOf ? ' of ' + source.dataAsOf : '') + '. ' + source.attribution + ', ' + source.licence + '. Records are volunteer contributions and can be incomplete.', ''].join('\n');
}
