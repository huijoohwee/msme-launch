// The view is generated from the pinned shared edition. Fetch only parts intersecting the camera.
import {VIEW_SCHEMA, groupOf, idShard} from '../src/map-places.mjs';
const indexUrl = new URL('./my-poi/index.json', import.meta.url);
const cache = new Map(), boundaries = new WeakMap();
let indexPromise;
async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Malaysian POI data unavailable (' + response.status + ')');
  return response.json();
}
function index() {
  return indexPromise ??= json(indexUrl).then(value => {
    if (value.schema !== VIEW_SCHEMA) throw Error('Unexpected Malaysian POI view');
    return value;
  }).catch(error => { indexPromise = null; throw error; });
}
function part(id) {
  if (!cache.has(id)) {
    const pending = json(new URL(id + '.json', indexUrl)).catch(error => { cache.delete(id); throw error; });
    cache.set(id, pending);
    if (cache.size > 48) cache.delete(cache.keys().next().value);
  }
  return cache.get(id);
}
// The category filter offers the group, as in “Food courts”. The summary keeps the exact tag.
const listing = ([id, name, category, x, y], groups) => ({id, name, category:groupOf(groups, category)?.label ?? category, area:'Malaysia', coords:[x,y], summary:'OpenStreetMap · ' + category});
/** One file of the view, for the browser tools. */
export const readView = name => part(name.replace(/\.json$/, ''));
/** One place by its ID, so a link from chat or an agent opens it wherever the map is. */
export async function loadMalaysiaPlace(id) {
  const data = await index(), at = (await part('ids-' + idShard(id)))[id];
  const row = at === undefined ? null : (await part(data.parts[at].id)).find(item => item[0] === id);
  return row ? listing(row, data.groups) : null;
}
export function intersection(a, b) {
  const west = Math.max(a[0][0], b[0][0]), south = Math.max(a[0][1], b[0][1]);
  const east = Math.min(a[1][0], b[1][0]), north = Math.min(a[1][1], b[1][1]);
  return west <= east && south <= north ? [[west,south],[east,north]] : null;
}
export function selectPoiRows(parts, bounds, accepts = () => true, limit = 180, groups = []) {
  const [[west,south],[east,north]] = bounds;
  const cells = new Map();
  for (const rows of parts) for (const [id,name,category,x,y] of rows) {
    if (x < west || x > east || y < south || y > north || !accepts([x,y])) continue;
    // Spread the displayed sample over the viewport. Zooming in reveals additional records.
    const col = Math.min(14, Math.floor((x-west) / Math.max(east-west, 1e-9) * 15));
    const row = Math.min(11, Math.floor((y-south) / Math.max(north-south, 1e-9) * 12));
    const key = row * 15 + col;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(listing([id, name, category, x, y], groups));
  }
  const result = [];
  for (let i = 0; result.length < limit; i++) {
    let added = false;
    for (const cell of cells.values()) if (cell[i] && result.length < limit) {
      result.push(cell[i]); added = true;
    }
    if (!added) break;
  }
  return result;
}
export async function loadMalaysiaPoi(bounds, feature, zoom = 10) {
  const data = await index();
  const level = zoom < 8 ? data.overviewParts : zoom < 10 ? data.mediumParts : data.parts;
  const overlaps = ({bounds:[w,s,e,n]}) =>
    w <= bounds[1][0] && e >= bounds[0][0] && s <= bounds[1][1] && n >= bounds[0][1];
  const selected = level.filter(overlaps);
  let accepts = () => true;
  if (feature) {
    if (!boundaries.has(feature)) {
      const {createBoundaryIndex} = await import('boundaries-owner');
      boundaries.set(feature, createBoundaryIndex({type:'FeatureCollection',
        features:Array.isArray(feature) ? feature : [feature]}));
    }
    const boundary = boundaries.get(feature);
    accepts = point => Boolean(boundary.lookupPoint(point));
  }
  async function readParts(selected) {
    const parts = [];
    for (let i = 0; i < selected.length; i += 8)
      parts.push(...await Promise.all(selected.slice(i, i+8).map(({id}) => part(id))));
    return selectPoiRows(parts, bounds, accepts, undefined, data.groups);
  }
  try {
    let rows = await readParts(selected);
    if (zoom < 8 && rows.length < 10) rows = await readParts(data.mediumParts.filter(overlaps));
    return {rows, attribution:data.attribution, offlineOverview:false};
  } catch (error) {
    if (zoom < 8) throw error;
    const rows = await readParts(data.overviewParts.filter(overlaps));
    return {rows, attribution:data.attribution, offlineOverview:true};
  }
}
