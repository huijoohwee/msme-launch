import {Map as CityMap, Marker, NavigationControl, setWorkerUrl} from 'map-engine';
import {geographicBounds, groupScreenPoints} from 'geo-owner';
import {geoView, openMapLibreView, tryOpenOfflineDirectory, isPointInMapViewport} from 'geo-views';
import {renderSvgView} from 'svg-view';
import {directoryStyle, applyDirectoryPalette, directorySvgLayers} from 'directory-style';
import {createMapGroupMarker, createMapMarker, readMapPalette, setMapMarkerPreview} from 'map-panel-owner';
import directory from 'singapore-directory';
import walks from 'edition-walks';
import {formatWalkSummary} from './compare.mjs';
import 'map-panel-style';
import 'map-style';

const home = {center: [103.846, 1.33], zoom: 10};
// PRD ML-V11 fixes 32 px. shortcut: phone markers are 44 px, so pins 32-44 px apart still overlap. Upgrade if ML-V11 changes.
const GROUP_RADIUS_PX = 32;

const emptyRoutes = {type: 'FeatureCollection', features: []};
const pack = {...directory, route: emptyRoutes};
function createWalkCallout(doc) {
  const node = doc.createElement('div');
  node.className = 'walk-callout';
  node.setAttribute('role', 'status');
  node.hidden = true;
  return {
    node,
    sync(walk) {
      node.hidden = !walk;
      node.textContent = walk ? formatWalkSummary(walk.meters) : '';
    },
  };
}

// The opt-in online view (ML-F26) is Geo's 2d-modern. It skips the offline-only palette and walking-path layers.
// shortcut: any map error returns to the offline map, even one failed tile. Upgrade if OpenFreeMap proves flaky (ML-Q21).
export function openMap(container, onPick, onError, onViewport, onPreview) {
  setWorkerUrl(new URL('./maplibre-gl-worker.js', import.meta.url).href);
  const palette = () => ({...readMapPalette(container), route: getComputedStyle(container).getPropertyValue('--kg-accent').trim()});
  const common = {
    container, maxZoom: 16, minZoom: 8, locale: {'Map.Title': 'Singapore business locations'},
    attributionControl: false, dragRotate: false, pitchWithRotate: false, canvasContextAttributes: {antialias: true},
  };
  const create = options => new CityMap(options);
  const open = (online, camera) => online
    ? openMapLibreView('2d-modern', create, {...common, ...camera, style: geoView('2d-modern').styleUrl})
    : tryOpenOfflineDirectory(create, {...common, ...camera, style: directoryStyle(pack, palette())});
  let map = open(false, home), online = false;
  if (!map) return svgDirectory(container, onPick, palette, onPreview);
  container.dataset.view = 'offline-directory';
  const markers = new Map();
  const callout = createWalkCallout(container.ownerDocument);
  let located = [], selectedId = null, previewId = null, groups = [], groupOf = new Map(), loaded = false, activeWalk = null, onFail;
  // Pixel distances change only with zoom, so groups are rebuilt on zoom and not on every pan frame.
  let viewportFrame = 0;
  function queueViewport() {
    if (!viewportFrame) viewportFrame = requestAnimationFrame(() => {
      viewportFrame = 0;
      onViewport();
    });
  }
  function attach(next) {
    map = next; loaded = false;
    map.addControl(new NavigationControl({showCompass: false}), 'top-right');
    map.on('error', event => {
      if (next !== map) return;
      if (!online) return onError(event);
      // The offline map still works, so a failed online view returns to it. Leaving waits a tick: this runs inside the map's own event.
      setTimeout(() => { if (online) { setOnline(false); onFail(); } });
    });
    map.on('zoom', layoutGroups);
    map.on('move', queueViewport);
    map.on('resize', queueViewport);
    if (!online) map.once('style.load', () => { loaded = true; updateTheme(); drawWalk(); });
    for (const marker of markers.values()) marker.addTo(map);
    container.append(callout.node);
    callout.sync(online ? null : activeWalk);
  }
  function updateTheme() {
    if (loaded) applyDirectoryPalette(map, pack, palette());
  }
  function drawWalk() {
    if (loaded) map.getSource('directory-route').setData(activeWalk ? {type: 'LineString', coordinates: activeWalk.coordinates} : emptyRoutes).catch(onError);
  }
  // Same markers, groups, selection and camera on the other map. Nothing is kept for the next visit.
  function setOnline(on, fail) {
    if (on === online) return;
    const camera = {center: map.getCenter().toArray(), zoom: map.getZoom()};
    map.remove();
    online = on; if (on) onFail = fail; activeWalk = null;
    try { attach(open(on, camera)); } catch (error) {
      if (!on) throw error;
      online = false; attach(open(false, camera)); setTimeout(fail);
    }
    container.dataset.view = online ? '2d-modern' : 'offline-directory';
    layoutGroups(); queueViewport();
  }
  attach(map);
  new ResizeObserver(() => {
    if (container.clientWidth && container.clientHeight) { map.resize(); layoutGroups(); }
  }).observe(container);
  function setWalk(walk, fitRoute = true) {
    activeWalk = walk; drawWalk();
    callout.sync(online ? null : activeWalk);
    if (walk && fitRoute) map.fitBounds(geographicBounds(walk.coordinates), {padding: 36, maxZoom: 16, duration: 0});
  }
  function syncPreview() {
    for (const marker of markers.values()) setMapMarkerPreview(marker.getElement(), false);
    for (const group of groups) setMapMarkerPreview(group.getElement(), false);
    if (!previewId) return;
    const marker = markers.get(previewId);
    if (!marker) return;
    const pin = marker.getElement();
    setMapMarkerPreview(pin.hidden ? groupOf.get(previewId) : pin, true);
  }
  function preview(id) {
    previewId = id || null;
    syncPreview();
  }
  function fit() {
    map.resize();
    const points = [...markers.values()].map(marker => marker.getLngLat().toArray());
    if (!points.length) { map.jumpTo(home); return; }
    // On a phone the list sheet covers the lower map, so the fitted points stay above it.
    const sheet = container.ownerDocument.querySelector('.agentic-panel-bottom-dock')?.offsetHeight ?? 0;
    map.fitBounds(geographicBounds(points), {padding: {top: 38, right: 64, bottom: 38 + sheet, left: 38}, maxZoom: points.length === 1 ? 12 : 13, duration: 0});
  }
  function update(rows, selected, autoFit = true) {
    map.resize();
    located = rows.filter(row => row.coords);
    selectedId = selected;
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
          label: 'Select ' + row.name, glyph: [...row.name.trim()][0], onSelect: () => onPick(row.id, true),
        });
        pin.dataset.id = row.id;
        pin.addEventListener('pointerenter', () => onPreview?.(row.id));
        pin.addEventListener('pointerleave', () => onPreview?.(null));
        pin.addEventListener('focusin', () => onPreview?.(row.id));
        pin.addEventListener('focusout', () => onPreview?.(null));
        marker = new Marker({element: pin}).setLngLat(row.coords).addTo(map);
        // The native button owns the interaction role; MapLibre defaults custom markers to images.
        pin.setAttribute('role', 'button');
        markers.set(row.id, marker);
        changed = true;
      }
      const pin = marker.getElement();
      pin.setAttribute('aria-pressed', String(row.id === selected));
      if (row.id === selected || !areas.has(row.area)) pin.dataset.caption = row.id === selected ? row.name : row.area;
      else delete pin.dataset.caption;
      areas.add(row.area);
    }
    layoutGroups();
    if (changed && autoFit) fit();
  }
  // ML-V11: overlapping pins form one group. Distinct coordinates zoom to separate; co-located or max-zoom groups list members.
  function layoutGroups() {
    for (const group of groups) group.remove();
    groups = []; groupOf = new Map();
    for (const row of located) markers.get(row.id).getElement().hidden = false;
    // The selected pin stays out of groups, so the business in the detail panel is always visible.
    const points = located.filter(row => row.id !== selectedId).map(row => ({id: row.id, ...map.project(row.coords)}));
    for (const group of groupScreenPoints(points, GROUP_RADIUS_PX)) {
      if (group.ids.length < 2) continue;
      const memberRows = group.ids.map(id => located.find(row => row.id === id));
      const members = memberRows.map(row => ({id: row.id, label: row.name}));
      const bounds = geographicBounds(memberRows.map(row => row.coords));
      const distinct = bounds[0][0] < bounds[1][0] || bounds[0][1] < bounds[1][1];
      const wrap = createMapGroupMarker(container.ownerDocument, {
        label: members.length + ' businesses here', countLabel: String(members.length), members,
        onSelect: id => onPick(id, true),
        onActivate() {
          if (!distinct || map.getZoom() >= 15.9) return false;
          const sheet = container.ownerDocument.querySelector('.agentic-panel-bottom-dock')?.offsetHeight ?? 0;
          map.fitBounds(bounds, {padding: {top: 48, right: 64, bottom: 48 + sheet, left: 48}, maxZoom: 16, duration: 0});
          const firstId = group.ids[0];
          (groupOf.get(firstId)?.querySelector('button') ?? markers.get(firstId)?.getElement())?.focus({preventScroll: true});
          return true;
        },
      });
      wrap.dataset.memberIds = group.ids.join(' ');
      for (const id of group.ids) { markers.get(id).getElement().hidden = true; groupOf.set(id, wrap); }
      groups.push(new Marker({element: wrap}).setLngLat(map.unproject([group.x, group.y])).addTo(map));
    }
    syncPreview();
  }
  function focusPin(id) {
    const marker = markers.get(id);
    if (!marker) return;
    if (!isPointInMapViewport(map, marker.getLngLat().toArray())) map.panTo(marker.getLngLat(), {duration: 0});
    const pin = marker.getElement();
    (pin.hidden ? groupOf.get(id)?.querySelector('button') : pin)?.focus();
  }
  function restoreCamera(camera) {
    if (Array.isArray(camera?.center) && camera.center.length === 2 && camera.center.every(Number.isFinite) &&
      Math.abs(camera.center[1]) <= 85.1 && Number.isFinite(camera.zoom) && Number.isFinite(camera.bearing) && Number.isFinite(camera.pitch)) map.jumpTo(camera);
  }
  return {renderer: 'maplibre', updateTheme, update, fit, focusPin, preview, walks, setWalk, restoreCamera, setOnline, get online() { return online; },
    inView: point => isPointInMapViewport(map, point),
    camera: () => ({center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch()})};
}

function svgDirectory(container, onPick, palette, onPreview) {
  let currentRows = [], ids = null, activeWalk = null, previewId = null;
  const targets = new Map(), callout = createWalkCallout(container.ownerDocument);
  function fit() {
    const places = currentRows.map(row => ({id: row.id, label: 'Select ' + row.name, point: row.coords}));
    const colors = palette();
    const layers = directorySvgLayers(pack, colors);
    const svg = renderSvgView(container.ownerDocument, {
      label: 'Singapore business locations · Offline directory · SVG fallback', places, layers, water: colors.water,
      lines: activeWalk ? [activeWalk.coordinates] : [],
      width: Math.max(1, container.clientWidth), height: Math.max(1, container.clientHeight),
      onSelect: id => onPick(id, true),
    });
    targets.clear();
    for (const target of svg.querySelectorAll('[data-place-id]')) {
      const id = target.dataset.placeId;
      target.addEventListener('pointerenter', () => onPreview?.(id));
      target.addEventListener('pointerleave', () => onPreview?.(null));
      target.addEventListener('focusin', () => onPreview?.(id));
      target.addEventListener('focusout', () => onPreview?.(null));
      targets.set(id, target);
    }
    callout.sync(activeWalk);
    container.replaceChildren(svg, callout.node);
  }
  let selectedId;
  function syncSelection() {
    for (const [id, target] of targets) {
      target.setAttribute('aria-pressed', String(id === selectedId));
      setMapMarkerPreview(target, id === previewId);
    }
  }
  // The container height can change after the first draw (the status line grows), so the drawing follows it.
  new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    const focused = container.contains(document.activeElement) ? document.activeElement.dataset.placeId : undefined;
    fit(); syncSelection();
    targets.get(focused)?.focus({preventScroll: true});
  }).observe(container);
  function update(rows, selected) {
    currentRows = rows.filter(row => row.coords);
    const nextIds = JSON.stringify(currentRows.map(row => row.id));
    if (nextIds !== ids) { fit(); ids = nextIds; }
    selectedId = selected;
    syncSelection();
  }
  function preview(id) {
    previewId = id || null;
    syncSelection();
  }
  return {renderer: 'svg', update, fit() { fit(); syncSelection(); }, updateTheme() { fit(); syncSelection(); }, focusPin: id => targets.get(id)?.focus(), preview, walks,
    setWalk(walk) { activeWalk = walk; fit(); syncSelection(); }};
}
