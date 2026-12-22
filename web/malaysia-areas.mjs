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
    return {point:[101.7,3.15], zoom:7, level:0, label:'Malaysia', areas,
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
      state:stateName, areas, boundary, labels:areas.features.map(f => ({name:f.properties.name, point:f.properties.point})),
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
    label:district ? district.name + ' · ' + stateName : stateName, state:stateName, areas, boundary,
    labels:state.districts, bounds:bounds([feature])};
}

export {loadMalaysiaConstituencies};
