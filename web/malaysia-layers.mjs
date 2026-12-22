import {states} from 'malaysia-area-data';
import {loadMalaysiaStates, loadMalaysiaDistricts} from 'malaysia-admin-owner';
import {geographicBounds} from 'geo-owner';
import {boundaryLineStyle} from 'directory-style';
import {mountMapAreas} from './map-areas.mjs';

const empty = {type:'FeatureCollection', features:[]};
const districtZoom = 8;
const coordinates = feature => feature.geometry.type === 'Polygon'
  ? feature.geometry.coordinates.flat(1) : feature.geometry.coordinates.flat(2);

// Keep administrative boundaries on the map independently of the explorer.
export function mountMalaysiaLayers(map, palette, onError) {
  let disposed = false, statePack, focusedState = null, request = 0, districtKey = '';
  let removeStates = () => {}, removeDistricts = () => {};
  let stateBounds = new Map();
  const metadata = new Map(states.map(state => [state.name, state]));
  map.addSource('malaysia-states', {type:'geojson', data:empty});
  map.addSource('malaysia-districts', {type:'geojson', data:empty});
  // Adm 0 is the shared land coastline. Adm 1 and 2 use Singapore's area stroke.
  for (const id of ['malaysia-districts', 'malaysia-states']) {
    map.addLayer({id:id+'-border', source:id, ...boundaryLineStyle(palette(), 'area')});
  }
  const setData = (id, data) => map.getSource(id).setData(data).catch(error => { if (!disposed) onError(error); });
  function intersects(bounds, viewport) {
    const [[west,south],[east,north]] = bounds;
    return east >= viewport.getWest() && west <= viewport.getEast() &&
      north >= viewport.getSouth() && south <= viewport.getNorth();
  }
  async function refresh() {
    if (disposed || !statePack) return;
    const viewport = map.getBounds(), names = new Set(focusedState ? [focusedState] : []);
    if (map.getZoom() >= districtZoom) {
      for (const [name, bounds] of stateBounds) if (intersects(bounds, viewport)) names.add(name);
    }
    const list = [...names].sort(), key = list.join('|');
    if (key === districtKey) return;
    districtKey = key;
    const token = ++request;
    if (!list.length) {
      removeDistricts(); removeDistricts = () => {};
      setData('malaysia-districts', empty);
      return;
    }
    try {
      const packs = await Promise.all(list.map(loadMalaysiaDistricts));
      if (disposed || token !== request) return;
      const features = packs.flatMap(pack => pack.features);
      setData('malaysia-districts', {type:'FeatureCollection', features});
      const centers = new Map();
      for (const name of list) for (const district of metadata.get(name).districts)
        centers.set(name+'|'+district.name, district.point);
      removeDistricts();
      removeDistricts = mountMapAreas(map, features, {paths:false, label:'Malaysia districts',
        center:feature => centers.get(feature.properties.state+'|'+feature.properties.name),
        visibleAtZoom:zoom => Boolean(focusedState) || zoom >= districtZoom});
    } catch (error) {
      if (!disposed && token === request) { districtKey = ''; onError(error); }
    }
  }
  loadMalaysiaStates().then(pack => {
    if (disposed) return;
    statePack = pack;
    stateBounds = new Map(pack.features.map(feature =>
      [feature.properties.name, geographicBounds(coordinates(feature))]));
    setData('malaysia-states', pack);
    removeStates = mountMapAreas(map, pack.features, {paths:false, label:'Malaysia states and territories',
      center:feature => metadata.get(feature.properties.name).center,
      visibleAtZoom:zoom => !focusedState && zoom < districtZoom});
    void refresh();
  }).catch(error => { if (!disposed) onError(error); });
  map.on('moveend', refresh);
  return {
    focus(state) { focusedState = state ?? null; void refresh(); },
    updateTheme() {
      const {paint} = boundaryLineStyle(palette(), 'area');
      for (const id of ['malaysia-states-border', 'malaysia-districts-border'])
        for (const [key, value] of Object.entries(paint)) map.setPaintProperty(id, key, value);
    },
    remove() {
      disposed = true; request++;
      map.off('moveend', refresh); removeStates(); removeDistricts();
    },
  };
}
