import {Map as CityMap, Marker, NavigationControl, setWorkerUrl} from 'map-engine';
import {geographicBounds} from 'geo-owner';
import {openMapLibreView, geoView, isPointInMapViewport} from 'geo-views';
import {renderSvgView} from 'svg-view';
import {directoryStyle,applyDirectoryPalette} from 'directory-style';
import {createMapMarker, readMapPalette} from 'map-panel-owner';
import land from 'singapore-land';
import walks from 'edition-walks';
import planningAreas from '../data/planning-areas.geojson' with {type:'json'};
import 'map-panel-style';
import 'map-style';

const home = {center:[103.846, 1.33], zoom:10};

const emptyRoutes={type:'FeatureCollection',features:[]};
const pack = {land, areas:planningAreas, route:emptyRoutes, groupProperty:'region', groupFills:{
  'Central Region':'land', 'West Region':'area-muted', 'North-East Region':'area-muted',
}};

export function openMap(container, onPick, onError, onViewport) {
  setWorkerUrl(new URL('./maplibre-gl-worker.js', import.meta.url).href);
  // Keep the same local results and keyboard actions on devices without a WebGL context.
  let map;
  const palette=()=>({...readMapPalette(container),route:getComputedStyle(container).getPropertyValue('--kg-accent').trim()});
  try {
    map = openMapLibreView('offline-directory', options=>new CityMap(options), {
      container,...home,maxZoom:16,minZoom:8,locale:{'Map.Title':'Singapore business locations'},
      attributionControl:false,dragRotate:false,pitchWithRotate:false,canvasContextAttributes:{antialias:true},
      style:directoryStyle(pack,palette()),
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
  let viewportFrame=0;
  function queueViewport() {
    if (!viewportFrame) viewportFrame=requestAnimationFrame(()=>{
      viewportFrame=0;
      onViewport();
    });
  }
  map.on('move',queueViewport);
  map.on('resize',queueViewport);
  let loaded = false, activeWalk=null;
  function updateTheme() {
    if (loaded) applyDirectoryPalette(map,pack,palette());
  }
  function drawWalk() {
    if (loaded) map.getSource('directory-route').setData(activeWalk ? {type:'LineString',coordinates:activeWalk.coordinates} : emptyRoutes).catch(onError);
  }
  map.once('style.load',()=>{ loaded=true; updateTheme(); drawWalk(); });
  function setWalk(walk, fitRoute=true) {
    activeWalk=walk; drawWalk();
    if (walk && fitRoute) map.fitBounds(geographicBounds(walk.coordinates),{padding:36,maxZoom:16,duration:0});
  }

  function fit() {
    map.resize();
    const points = [...markers.values()].map(marker => marker.getLngLat().toArray());
    if (!points.length) { map.jumpTo(home); return; }
    map.fitBounds(geographicBounds(points), {padding:38, maxZoom:points.length === 1 ? 12 : 13, duration:0});
  }
  function update(rows, selected, autoFit=true) {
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
    if (changed && autoFit) fit();
  }
  function focusPin(id) {
    const marker=markers.get(id);
    if (!marker) return;
    if (!isPointInMapViewport(map,marker.getLngLat().toArray())) map.panTo(marker.getLngLat(),{duration:0});
    marker.getElement().focus();
  }
  function restoreCamera(camera) {
    if (Array.isArray(camera?.center) && camera.center.length===2 && camera.center.every(Number.isFinite) &&
      Math.abs(camera.center[1])<=85.1 && Number.isFinite(camera.zoom) && Number.isFinite(camera.bearing) && Number.isFinite(camera.pitch)) map.jumpTo(camera);
  }
  return {mode:'offline-directory',updateTheme,update,fit,focusPin,walks,setWalk,restoreCamera,
    inView:point=>isPointInMapViewport(map,point),
    camera:()=>({center:map.getCenter().toArray(),zoom:map.getZoom(),bearing:map.getBearing(),pitch:map.getPitch()})};
}

function svgDirectory(container, onPick) {
  let currentRows = [], ids = null, activeWalk=null;
  const targets = new Map();
  function fit() {
    const places = currentRows.map(row=>({id:row.id,label:'Select '+row.name,point:row.coords}));
    const svg = renderSvgView(container.ownerDocument,{
      label:'Singapore business locations · '+geoView('2d-svg').label,places,lines:activeWalk?[activeWalk.coordinates]:[],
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
  return {mode:'2d-svg',update,fit(){fit();syncSelection()},updateTheme(){},focusPin:id=>targets.get(id)?.focus(),walks,
    setWalk(walk){ activeWalk=walk; fit(); syncSelection(); }};
}
