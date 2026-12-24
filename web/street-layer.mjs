// Streets reachable within the chosen walking time, drawn on the directory's existing map.
export const streetReachColor = '#1f8a7a';
const id = 'journey-streets';
const collection = lines => ({type: 'FeatureCollection', features: lines?.length
  ? [{type: 'Feature', properties: {}, geometry: {type: 'MultiLineString', coordinates: lines}}] : []});

export function createStreetLayer(map, onError) {
  return {set(lines) {
    if (!map.getSource(id)) {
      if (!lines) return;
      map.addSource(id, {type: 'geojson', data: collection(null)});
      map.addLayer({id, type: 'line', source: id, layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {'line-color': streetReachColor, 'line-width': 5, 'line-opacity': 0.55}}, 'district-label');
    }
    map.getSource(id).setData(collection(lines)).catch(onError);
  }};
}
