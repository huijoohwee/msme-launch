import {hasConsent, listingExtras} from './links.mjs';

export const zone = 'Asia/Singapore';
export const singaporeDay = (instant = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(instant);

export function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function validateRecords(rows) {
  if (!Array.isArray(rows)) throw Error('records-array-required');
  const ids = new Set();
  for (const r of rows) {
    if (!r || typeof r !== 'object' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id ?? '') ||
        typeof r.id !== 'string' || r.id.length > 96 || ids.has(r.id)) throw Error('invalid-or-duplicate-listing');
    ids.add(r.id);
    for (const key of ['name','category','area','summary']) {
      if (typeof r[key] !== 'string' || !r[key].trim() || r[key].length > (key === 'summary' ? 600 : 100))
        throw Error('invalid-' + key + ':' + r.id);
    }
    if (!['pending','approved','rejected'].includes(r.status)) throw Error('invalid-status:' + r.id);
    if (!validDay(r.opened) || !validDay(r.day) ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(r.submitted) ||
        !Number.isFinite(Date.parse(r.submitted)) ||
        new Date(r.submitted).toISOString().replace('.000Z','Z') !== r.submitted) throw Error('invalid-date:' + r.id);
    if (r.votes !== undefined && (!Number.isSafeInteger(r.votes) || r.votes < 0)) throw Error('invalid-votes:' + r.id);
    if (r.coords !== null && (!Array.isArray(r.coords) || r.coords.length !== 2 ||
        !r.coords.every(Number.isFinite) || Math.abs(r.coords[0]) > 180 || Math.abs(r.coords[1]) > 90))
      throw Error('invalid-coordinates:' + r.id);
    if (r.featured || r.receipt) throw Error('commerce-receipt-verification-unavailable:' + r.id);
  }
  return rows;
}

// Only these fields enter the public snapshot. Draft notes and contact details stay private.
export function publicListings(rows, asOf, socialHosts = new Set()) {
  if (!validDay(asOf)) throw Error('invalid-snapshot-day');
  return validateRecords(rows).filter(row => row.status === 'approved' && row.day <= asOf && hasConsent(row)).map(row => {
    const {id, name, category, area, summary, opened, day, submitted, coords} = row;
    return {id, name, category, area, summary, opened, day, submitted, coords, ...listingExtras(row, socialHosts)};
  });
}

const byName = new Intl.Collator('en-SG', {usage:'sort', sensitivity:'base'});

export function board(rows, day) {
  return rows.filter(row => row.day === day).sort((a, b) =>
    byName.compare(a.name, b.name) || a.submitted.localeCompare(b.submitted) || a.id.localeCompare(b.id, 'en'));
}

// Places that are not launches have no launch or opening date, so they follow the dated ones.
const latest = (a = '', b = '') => b.localeCompare(a);

export function sortListings(rows, order = 'launch') {
  return [...rows].sort((a, b) => {
    if (order === 'opened' && a.opened !== b.opened) return latest(a.opened, b.opened);
    if (order !== 'name' && a.day !== b.day) return latest(a.day, b.day);
    return byName.compare(a.name, b.name) || latest(a.day, b.day) || a.id.localeCompare(b.id, 'en');
  });
}

export function matchesUnit(unit, query) {
  const needle = query.trim().toLocaleLowerCase('en-SG');
  return unit.name.toLocaleLowerCase('en-SG').includes(needle) || unit.unit.toLowerCase().includes(needle);
}

export function filterListings(rows, {category = '', area = '', since = '', query = '', savedIds = null} = {}) {
  const needle = query.trim().toLocaleLowerCase('en-SG');
  return rows.filter(r => (!category || category === r.category) && (!area || area === r.area) &&
    (!since || r.day >= since) && (!savedIds || savedIds.has(r.id)) &&
    ([r.name, r.area, r.category, r.summary].some(s => s.toLocaleLowerCase('en-SG').includes(needle)) ||
      r.units?.some(unit => matchesUnit(unit, needle))));
}

export function nearbyAlternatives(rows, listing, radiusKm, distanceMeters) {
  if (!listing.coords) return [];
  return rows.filter(r => r.id !== listing.id && r.category === listing.category && r.coords)
    .map(r => ({r, km: distanceMeters(listing.coords, r.coords) / 1000}))
    .filter(item => item.km <= radiusKm)
    .sort((a,b) => a.km - b.km || a.r.id.localeCompare(b.r.id)).slice(0,5);
}
