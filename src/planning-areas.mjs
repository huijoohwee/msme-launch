// Read-only Singapore URA Master Plan 2019 planning-area projection.
// Spatial containment and distance queries delegate exclusively to agentic-geo (ML-N11).

const fold = value => String(value ?? '').trim().toLowerCase();
const slugify = value => fold(value).replace(/^[^:]+:/u, '').replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '');

// Project the pinned Geo owner's attribution without maintaining a second copy.
function buildMetadata(boundaryIndex, manifest) {
  const base = boundaryIndex?.metadata ?? manifest;
  const fields = ['dataset', 'publisher', 'sourceUrl', 'sourceAsOf', 'sourceAccessedOn',
    'license', 'licenseUrl', 'attribution', 'geometry', 'caveat'];
  if (!base || fields.some(key => typeof base[key] !== 'string' || !base[key].trim())) return null;
  return Object.fromEntries(fields.map(key => [key, base[key]]));
}

function formatSummary(entry) {
  if (!entry) return null;
  return {
    id: entry.id,
    name: entry.name,
    region: entry.group ?? entry.properties?.region ?? null,
    ...(entry.centroid ? { centroid: entry.centroid } : {}),
    ...(entry.bounds ? { bounds: entry.bounds } : {}),
  };
}

function fallbackEntries(featureCollection) {
  const features = Array.isArray(featureCollection?.features) ? featureCollection.features : [];
  return features.map(f => ({
    id: String(f.id ?? f.properties?.id ?? f.properties?.name ?? ''),
    name: String(f.properties?.name ?? ''),
    group: f.properties?.region ? String(f.properties.region) : null,
  })).sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

export function queryPlanningAreas(source = {}, input = {}) {
  const { boundaryIndex = null, featureCollection = null, manifest = null } = source ?? {};
  const metadata = buildMetadata(boundaryIndex, manifest);
  if (!metadata) return {ok: false, reason: 'planning-area-metadata-unavailable'};
  const { region = '', query = '', area = '', point, nearestLimit = 3 } = input ?? {};

  if (!Number.isSafeInteger(nearestLimit) || nearestLimit < 1 || nearestLimit > 10) {
    return { ok: false, reason: 'invalid-limit' };
  }
  if (typeof region !== 'string' || typeof query !== 'string' || typeof area !== 'string') {
    return { ok: false, reason: 'invalid-filter' };
  }

  const fallback = boundaryIndex ? null : fallbackEntries(featureCollection);
  const regions = boundaryIndex
    ? [...boundaryIndex.groups]
    : [...new Set(fallback.map(item => item.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));

  if (point !== undefined) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite) ||
        Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) {
      return { ok: false, reason: 'invalid-coordinates' };
    }
    if (!boundaryIndex) return { ok: false, reason: 'boundary-index-unavailable' };
    const hit = boundaryIndex.lookupPoint(point);
    const nearest = boundaryIndex.nearest(point, { limit: nearestLimit }).map(item => ({
      ...formatSummary(item),
      distanceMeters: Math.round(item.distanceMeters * 10) / 10,
      contains: item.contains,
    }));
    return { ok: true, point: [point[0], point[1]], containingArea: formatSummary(hit), nearestAreas: nearest, regions, metadata };
  }

  if (area.trim()) {
    const found = boundaryIndex
      ? boundaryIndex.describe(area)
      : fallback.find(item => fold(item.id) === fold(area) || fold(item.name) === fold(area) || slugify(item.name) === slugify(area)) ?? null;
    if (!found) return { ok: false, reason: 'planning-area-not-found' };
    return { ok: true, area: formatSummary(found), regions, metadata };
  }

  const rFold = fold(region), qFold = fold(query);
  const items = boundaryIndex
    ? boundaryIndex.list({ ...(rFold ? { group: region.trim() } : {}), ...(qFold ? { query: query.trim() } : {}) })
    : fallback.filter(item => (!rFold || fold(item.group) === rFold) &&
        (!qFold || [item.name, item.id, item.group ?? ''].some(s => fold(s).includes(qFold))));
  return { ok: true, regions, areas: items.map(formatSummary), metadata };
}

export function planningAreasResourcePayload(source = {}) {
  const result = queryPlanningAreas(source, {});
  if (!result.ok) throw Error(result.reason);
  return { metadata: result.metadata, regions: result.regions, areas: result.areas };
}
