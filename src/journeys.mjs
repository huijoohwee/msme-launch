// Walking journeys from one listing. The browser and the agent tools share this module, so their totals agree.
export const WALK_METERS_PER_SECOND = 80 / 60;
export const MAX_JOURNEY_MINUTES = 60;
export const REACH_MINUTES = Object.freeze([5, 10, 15]);
const MAX_ACCESS_METERS = 100;
const MAX_PLACES = 2500;
const STRAIGHT_LINE_NOTE = 'Straight-line distance at 80 m per minute. Roads, water and barriers can make the walk longer.';
const STREET_NOTES = Object.freeze([
  'Walking at 80 m per minute, without waiting, signals, gradients or stairs time.',
  'The gap between a place and its nearest mapped street is listed separately and excluded from totals.',
  'Mapped streets can be incomplete or out of date. Physical access is unverified.',
]);

export function createJourneys({network = null, privateNetwork = false, indexRouting, listings, distanceMeters}) {
  let engine = null;
  const streets = () => engine ??= indexRouting(network);
  const profile = avoidStairs => ({mode: 'walk', metersPerSecond: WALK_METERS_PER_SECOND, avoid: avoidStairs ? ['steps'] : []});
  const find = slug => listings.find(row => row.id === slug);
  const source = network && Object.freeze({id: network.id, sourceDate: network.sourceDate,
    attribution: network.attribution, licence: network.licence, ...(privateNetwork ? {private: 'This street network stays on this computer.'} : {})});

  function list({slug, categories = [], maxMinutes = 15, avoidStairs = false, basis = 'street-network', only = null} = {}) {
    const listing = find(slug);
    if (!listing) return {ok: false, reason: 'listing-not-found'};
    if (!Number.isFinite(maxMinutes) || maxMinutes <= 0 || maxMinutes > MAX_JOURNEY_MINUTES) return {ok: false, reason: 'invalid-minutes'};
    if (!Array.isArray(categories) || categories.some(item => typeof item !== 'string')) return {ok: false, reason: 'invalid-categories'};
    if (typeof avoidStairs !== 'boolean') return {ok: false, reason: 'invalid-stairs-preference'};
    if (!['street-network', 'straight-line'].includes(basis)) return {ok: false, reason: 'invalid-basis'};
    if (!listing.coords) return {ok: false, reason: 'listing-has-no-location'};
    const used = basis === 'street-network' && network ? 'street-network' : 'straight-line';
    const candidates = listings.filter(row => row.id !== slug && (!categories.length || categories.includes(row.category)) &&
      (!only || only.has(row.id)));
    const located = candidates.filter(row => row.coords);
    if (located.length > MAX_PLACES) return {ok: false, reason: 'too-many-places'};
    const omitted = {noLocation: candidates.filter(row => !row.coords).map(row => row.id),
      offNetwork: [], unreachable: [], beyondLimit: []};
    const journeys = [];
    let coverage = used === 'street-network' ? 'covered' : network ? 'not-requested' : 'no-network';
    const cells = used === 'straight-line'
      ? located.map(row => {
          const meters = distanceMeters(listing.coords, row.coords);
          return {status: 'ok', meters, seconds: meters / WALK_METERS_PER_SECOND, accessMeters: null};
        })
      : located.length ? streets().matrix({origins: [listing.coords], destinations: located.map(row => row.coords),
          profile: profile(avoidStairs), maxSnapMeters: MAX_ACCESS_METERS}).rows[0] : [];
    located.forEach((row, index) => {
      const cell = cells[index];
      if (cell.status === 'off-network') {
        if (cell.side === 'from') coverage = 'listing-off-network';
        omitted.offNetwork.push(row.id);
      } else if (cell.status === 'unreachable') omitted.unreachable.push(row.id);
      else if (cell.seconds > maxMinutes * 60) omitted.beyondLimit.push(row.id);
      else journeys.push({id: row.id, name: row.name, category: row.category, seconds: Math.round(cell.seconds),
        meters: Math.round(cell.meters), accessMeters: cell.accessMeters === null ? null : Math.round(cell.accessMeters)});
    });
    journeys.sort((a, b) => a.seconds - b.seconds || (a.id < b.id ? -1 : 1));
    return {ok: true, listingId: slug, mode: 'walk', basis: used, requestedBasis: basis, coverage, maxMinutes, avoidStairs,
      journeys, omitted, network: used === 'street-network' ? source : null,
      assumptions: used === 'street-network' ? [...STREET_NOTES] : [STRAIGHT_LINE_NOTE]};
  }

  return Object.freeze({
    source, list,
    /** The drawn line for one street journey, or null when the network has none. */
    route({slug, toSlug, avoidStairs = false}) {
      const from = find(slug), to = find(toSlug);
      if (!network || !from?.coords || !to?.coords) return null;
      const found = streets().route({from: from.coords, to: to.coords, profile: profile(avoidStairs), maxSnapMeters: MAX_ACCESS_METERS});
      return found.status === 'ok' ? {fromId: slug, toId: toSlug, meters: Math.round(found.meters), seconds: Math.round(found.seconds),
        coordinates: found.coordinates, steps: found.steps} : null;
    },
    /** Streets within a walking time, or null when the listing is not on the network. */
    reach({slug, minutes, avoidStairs = false}) {
      const from = find(slug);
      if (!network || !from?.coords || !REACH_MINUTES.includes(minutes)) return null;
      const found = streets().reach({from: from.coords, seconds: minutes * 60, profile: profile(avoidStairs), maxSnapMeters: MAX_ACCESS_METERS});
      return found.status === 'ok' ? found.lines : null;
    },
  });
}
