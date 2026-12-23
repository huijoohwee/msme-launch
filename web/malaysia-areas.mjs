import {states} from 'malaysia-area-data';
import {loadMalaysiaStates, loadMalaysiaDistricts, loadMalaysiaDistrictBoundary, loadMalaysiaConstituencies, loadMalaysiaConstituencyBoundary} from 'malaysia-admin-owner';
import {geographicBounds} from 'geo-owner';

function bounds(features) {
  return geographicBounds(features.flatMap(({geometry}) =>
    geometry.type === 'Polygon' ? geometry.coordinates.flat(1) : geometry.coordinates.flat(2)));
}

// The local hierarchy supplies navigation and administrative outlines.
export const malaysiaStates = states;

export async function loadMalaysiaRegion(stateName, districtName, constituencyName) {
  if (!stateName) {
    const areas = await loadMalaysiaStates();
    return {point:[101.7,3.15], zoom:7, level:0, label:'Malaysia', areas, features:areas.features,
      labels:states.map(item => ({name:item.name, point:item.center})), bounds:bounds(areas.features)};
  }
  const state = states.find(item => item.name === stateName);
  if (!state) throw new RangeError('Unknown Malaysia state or territory: ' + stateName);
  if (constituencyName) {
    const [areas, boundary] = await Promise.all([
      loadMalaysiaConstituencies(stateName), loadMalaysiaConstituencyBoundary(stateName),
    ]);
    const feature = areas.features.find(item => item.properties.name === constituencyName);
    if (!feature) throw new RangeError('Unknown Malaysia constituency: ' + constituencyName);
    return {point:feature.properties.point, zoom:12, level:3, label:constituencyName + ' · ' + stateName,
      state:stateName, areas, boundary, feature, labels:areas.features.map(f => ({name:f.properties.name, point:f.properties.point})),
      bounds:bounds([feature])};
  }
  const [areas, allStates, boundary] = await Promise.all([
    loadMalaysiaDistricts(stateName), loadMalaysiaStates(), loadMalaysiaDistrictBoundary(stateName),
  ]);
  const district = districtName ? state.districts.find(item => item.name === districtName) : null;
  if (districtName && !district) throw new RangeError('Unknown Malaysia district: ' + districtName);
  const feature = (district ? areas : allStates).features.find(item => item.properties.name === (district?.name ?? stateName));
  if (!feature) throw new Error('Missing Malaysia administrative boundary');
  return {point:district?.point ?? state.center, zoom:district ? 12 : state.zoom, level:district ? 2 : 1,
    label:district ? district.name + ' · ' + stateName : stateName, state:stateName, areas, boundary, feature,
    labels:state.districts, bounds:bounds([feature])};
}

export {loadMalaysiaConstituencies};

// The state boundaries remain the source of the two regional extents.
export async function loadMalaysiaOverview(name) {
  if (!['West Malaysia', 'East Malaysia'].includes(name)) throw new RangeError('Unknown Malaysia region: ' + name);
  const east = new Set(['Sabah', 'Sarawak', 'Labuan']);
  const areas = (await loadMalaysiaStates()).features.filter(feature => east.has(feature.properties.name) === (name === 'East Malaysia'));
  if (!areas.length) throw new Error('Missing Malaysia region boundaries');
  const extent = bounds(areas), [[west, south], [right, north]] = extent;
  return {overview:true, features:areas, point:[(west+right)/2, (south+north)/2], zoom:9, level:0, bounds:extent,
    labels:states.filter(state => areas.some(feature => feature.properties.name === state.name)).map(state => ({name:state.name, point:state.center}))};
}
