import {Map as CityMap, Marker, NavigationControl, setWorkerUrl} from 'map-engine';
import {geographicBounds} from 'geo-owner';
import {openMapLibreView, geoView} from 'geo-views';
import {renderSvgView} from 'svg-view';
import {directoryStyle,applyDirectoryPalette} from 'directory-style';
import {createMapMarker, readMapPalette} from 'map-panel-owner';
import land from 'singapore-land';
import planningAreas from '../data/planning-areas.geojson' with {type:'json'};
import 'map-panel-style';
import 'map-style';

const home = {center:[103.846, 1.33], zoom:10};

const pack = {land, areas:planningAreas, groupProperty:'region', groupFills:{
  'Central Region':'land', 'West Region':'area-muted', 'North-East Region':'area-muted',
}};

export function openMap(container, onPick, onError) {
  setWorkerUrl(new URL('./maplibre-gl-worker.js', import.meta.url).href);
  // Keep the same local results and keyboard actions on devices without a WebGL context.
  let map;
  try {
    map = openMapLibreView('offline-directory', options=>new CityMap(options), {
      container,...home,maxZoom:16,minZoom:8,locale:{'Map.Title':'Singapore business locations'},
      attributionControl:false,dragRotate:false,pitchWithRotate:false,canvasContextAttributes:{antialias:true},
      style:directoryStyle(pack,readMapPalette(container)),
    });
  } catch (error) {
    if (!/WebGL|graphics context/i.test(String(error))) throw error;
    container.replaceChildren();
    container.classList.remove('maplibregl-map');
    return svgDirectory(container,onPick);
  }
  // MapLibre 6 can return after its synchronous GPU error, before installing a painter.
  if (!map.getCanvas().getContext('webgl2')) {
    container.replaceChildren();
    container.classList.remove('maplibregl-map');
    return svgDirectory(container,onPick);
  }
  const markers = new Map();
  map.addControl(new NavigationControl({showCompass:false}), 'top-right');
  map.on('error', onError);
  let loaded = false;
  function updateTheme() {
    if (loaded) applyDirectoryPalette(map,pack,readMapPalette(container));
  }
  map.once('style.load',()=>{ loaded=true; updateTheme(); });

  function fit() {
    map.resize();
    const points = [...markers.values()].map(marker => marker.getLngLat().toArray());
    if (!points.length) { map.jumpTo(home); return; }
    map.fitBounds(geographicBounds(points), {padding:38, maxZoom:points.length === 1 ? 12 : 13, duration:0});
  }
  function update(rows, selected) {
    map.resize();
    const located = rows.filter(row => row.coords);
    const ids = new Set(located.map(row => row.id));
    let changed = false;
    for (const [id, marker] of markers) {
      if (ids.has(id)) continue;
      marker.remove();
      markers.delete(id);
      changed = true;
    }
    const areas = new Set();
    for (const row of located) {
      let marker = markers.get(row.id);
      if (!marker) {
        const pin = createMapMarker(container.ownerDocument, {
          label:'Select '+row.name, glyph:[...row.name.trim()][0], onSelect:()=>onPick(row.id,true),
        });
        pin.dataset.id = row.id;
        marker = new Marker({element:pin}).setLngLat(row.coords).addTo(map);
        // The native button owns the interaction role; MapLibre defaults custom markers to images.
        pin.setAttribute('role','button');
        markers.set(row.id,marker);
        changed = true;
      }
      const pin = marker.getElement();
      pin.setAttribute('aria-pressed',String(row.id === selected));
      if (row.id === selected || !areas.has(row.area)) pin.dataset.caption = row.id === selected ? row.name : row.area;
      else delete pin.dataset.caption;
      areas.add(row.area);
    }
    if (changed) fit();
    const picked = markers.get(selected);
    if (picked && !map.getBounds().contains(picked.getLngLat())) map.panTo(picked.getLngLat(),{duration:0});
  }
  return {mode:'offline-directory',updateTheme,update,fit,focusPin:id=>markers.get(id)?.getElement().focus()};
}

function svgDirectory(container, onPick) {
  let currentRows = [], ids = null;
  const targets = new Map();
  function fit() {
    const places = currentRows.map(row=>({id:row.id,label:'Select '+row.name,point:row.coords}));
    const svg = renderSvgView(container.ownerDocument,{
      label:'Singapore business locations · '+geoView('2d-svg').label,places,
      width:Math.max(1,container.clientWidth),height:Math.max(1,container.clientHeight),
      onSelect:id=>onPick(id,true),
    });
    targets.clear();
    for (const target of svg.querySelectorAll('[data-place-id]')) targets.set(target.dataset.placeId,target);
    container.replaceChildren(svg);
  }
  let selectedId;
  function syncSelection() {
    for (const [id,target] of targets) target.setAttribute('aria-pressed',String(id===selectedId));
  }
  function update(rows, selected) {
    currentRows = rows.filter(row=>row.coords);
    const nextIds = JSON.stringify(currentRows.map(row=>row.id));
    if (nextIds!==ids) { fit(); ids=nextIds; }
    selectedId=selected;
    syncSelection();
  }
  return {mode:'2d-svg',update,fit(){fit();syncSelection()},updateTheme(){},focusPin:id=>targets.get(id)?.focus()};
}
