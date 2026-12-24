// Walking routes on the modern maps. The offline directory style already carries its own route layer.
const id = 'directory-route', casing = 'directory-route-casing';
const layout = {'line-join': 'round', 'line-cap': 'round'};

/** Adds the empty route above roads and buildings but below the labels. Returns the layer other overlays go under. */
export function addModernRoute(map) {
  const {layers} = map.getStyle();
  const labels = layers[layers.findLastIndex(layer => layer.type !== 'symbol') + 1]?.id;
  map.addSource(id, {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
  // Modern styles stay light in both themes, so the route keeps one dark blue with a white edge.
  map.addLayer({id: casing, type: 'line', source: id, layout, paint: {'line-color': '#fff', 'line-width': 9}}, labels);
  map.addLayer({id, type: 'line', source: id, layout, paint: {'line-color': '#1d4ed8', 'line-width': 5}}, labels);
  return casing;
}
