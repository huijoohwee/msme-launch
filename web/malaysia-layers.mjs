import {states} from 'malaysia-area-data';
import {loadMalaysiaStates, loadMalaysiaDistricts, loadMalaysiaStateBoundary, loadMalaysiaDistrictBoundary,
  loadMalaysiaConstituencies, loadMalaysiaConstituencyBoundary} from 'malaysia-admin-owner';
import {svgGeometry} from 'svg-view';
import {geographicBounds} from 'geo-owner';
import {boundaryLineStyle} from 'directory-style';
import {mountMapAreas} from './map-areas.mjs';

const empty = {type:'FeatureCollection', features:[]};

// The same shared stroke is used for WebGL and the network-free SVG fallback.
export function svgMalaysiaBoundary(feature, palette) {
  const {paint} = boundaryLineStyle(palette, 'area');
  return {lines:svgGeometry(feature.geometry).lines, fit:false, stroke:paint['line-color'],
    strokeWidth:paint['line-width'], strokeOpacity:paint['line-opacity'] ?? 1};
}
const coordinates = feature => feature.geometry.type === 'Polygon'
  ? feature.geometry.coordinates.flat(1) : feature.geometry.coordinates.flat(2);

export function mountMalaysiaLayers(map, palette, onError) {
  let disposed = false, statePack, focusedState = null, focusedLevel = 0, request = 0, detailKey = '';
  let removeStates = () => {}, removeDetails = () => {};
  let stateBounds = new Map();
  const metadata = new Map(states.map(state => [state.name, state]));
  const sources = ['malaysia-states','malaysia-districts','malaysia-constituencies'];
  for (const id of sources) {
    map.addSource(id, {type:'geojson', data:empty});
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
    const zoom = map.getZoom(), dun = focusedLevel === 3 || zoom >= 10;
    const viewport = map.getBounds(), names = new Set(focusedState ? [focusedState] : []);
    if (zoom >= 8) {
      for (const [name, bounds] of stateBounds) if (intersects(bounds, viewport)) names.add(name);
    }
    const list = [...names].sort(), key = (dun ? 'dun|' : 'district|') + list.join('|');
    if (key === detailKey) return;
    detailKey = key;
    const token = ++request;
    removeDetails(); removeDetails = () => {};
    setData('malaysia-districts', empty); setData('malaysia-constituencies', empty);
    if (!list.length) return;
    try {
      const [packs, boundaries] = await Promise.all([
        Promise.all(list.map(dun ? loadMalaysiaConstituencies : loadMalaysiaDistricts)),
        Promise.all(list.map(dun ? loadMalaysiaConstituencyBoundary : loadMalaysiaDistrictBoundary)),
      ]);
      if (disposed || token !== request) return;
      const features = packs.flatMap(pack => pack.features);
      setData(dun ? 'malaysia-constituencies' : 'malaysia-districts',
        {type:'FeatureCollection', features:boundaries});
      const centers = new Map();
      if (!dun) for (const name of list) for (const district of metadata.get(name).districts)
        centers.set(name+'|'+district.name, district.point);
      removeDetails = mountMapAreas(map, features, {paths:false, label:dun ? 'Malaysia DUN constituencies' : 'Malaysia districts',
        center:feature => dun ? feature.properties.point : centers.get(feature.properties.state+'|'+feature.properties.name),
        visibleAtZoom:zoom => dun ? focusedLevel === 3 || zoom >= 10 :
          zoom < 10 && (Boolean(focusedState) || zoom >= 8)});
    } catch (error) {
      if (!disposed && token === request) { detailKey = ''; onError(error); }
    }
  }
  Promise.all([loadMalaysiaStates(), loadMalaysiaStateBoundary()]).then(([pack, boundary]) => {
    if (disposed) return;
    statePack = pack;
    stateBounds = new Map(pack.features.map(feature =>
      [feature.properties.name, geographicBounds(coordinates(feature))]));
    setData('malaysia-states', boundary);
    removeStates = mountMapAreas(map, pack.features, {paths:false, label:'Malaysia states and territories',
      center:feature => metadata.get(feature.properties.name).center,
      visibleAtZoom:zoom => !focusedState && zoom < 8});
    void refresh();
  }).catch(error => { if (!disposed) onError(error); });
  map.on('moveend', refresh); map.on('zoomend', refresh);
  return {
    focus(state, level = 0) { focusedState = state ?? null; focusedLevel = level; void refresh(); },
    updateTheme() {
      const {paint} = boundaryLineStyle(palette(), 'area');
      for (const id of sources)
        for (const [key, value] of Object.entries(paint)) map.setPaintProperty(id+'-border', key, value);
    },
    remove() {
      disposed = true; request++;
      map.off('moveend', refresh); map.off('zoomend', refresh); removeStates(); removeDetails();
    },
  };
}
