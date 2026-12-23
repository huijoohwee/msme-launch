import {Map as CityMap, LngLat, Marker, NavigationControl, setWorkerUrl} from 'map-engine';
import {geographicBounds, groupScreenPoints} from 'geo-owner';
import {polylineMidpoint} from 'geo-routes';
import {geoView, openMapLibreView, tryOpenOfflineDirectory, isPointInMapViewport} from 'geo-views';
import {renderSvgView} from 'svg-view';
import {directoryStyle, applyDirectoryPalette, directorySvgLayers} from 'directory-style';
import {
  createMapGroupMarker, createMapMarker, createMapRouteCallout,
  readMapPalette, setMapMarkerBadge, setMapMarkerPreview,
} from 'map-panel-owner';
import directory from 'singapore-directory';
import walks from 'edition-walks';
import {formatWalkSummary} from './compare.mjs';
import {mountMapAreas, labelSvgAreas} from './map-areas.mjs';
import {mountMalaysiaLayers, svgMalaysiaBoundary} from './malaysia-layers.mjs';
import {loadMalaysiaStateBoundary} from 'malaysia-admin-owner';
import {mountMapBoundaryInteraction, mountSvgBoundaryInteraction} from './directory-boundary-interaction.mjs';
import {createReachLayer} from './transit-map.mjs';
import 'map-panel-style';
import 'map-style';
function singaporeOverview() {
  const {geometry} = directory.land.features[0];
  const bounds = geographicBounds(geometry.coordinates.flat(geometry.type === 'Polygon' ? 1 : 2));
  const [[west,south],[east,north]] = bounds;
  return {overview:true, point:[(west+east)/2,(south+north)/2], bounds, zoom:12, level:0, labels:[]};
}
const home = {center: [103.846, 1.33], zoom: 10};
// PRD ML-V11 fixes 32 px. shortcut: phone markers are 44 px, so pins 32-44 px apart still overlap. Upgrade if ML-V11 changes.
const GROUP_RADIUS_PX = 32;
function mapTargetToken(value) {
  return Array.from(String(value ?? ''), character => character.codePointAt(0).toString(36)).join('-') || '0'; }
const emptyRoutes = {type: 'FeatureCollection', features: []};
const pack = {...directory, route: emptyRoutes};
function sheetOverlap(container) {
  const dock = container.ownerDocument.querySelector('.agentic-panel-bottom-dock');
  if (!dock) return 0;
  const cRect = container.getBoundingClientRect(), dRect = dock.getBoundingClientRect();
  return dRect.height > 0 ? Math.max(0, Math.round(cRect.bottom - dRect.top)) : 0;
}
function safePadding(container, {top = 36, right = 36, bottom = 36, left = 36}) {
  const maxX = Math.max(0, (container.clientWidth || 0) - 32);
  const maxY = Math.max(0, (container.clientHeight || 0) - 32);
  let l = left, r = right, t = top, b = bottom;
  if (l + r > maxX) { const s = maxX / (l + r || 1); l = Math.floor(l * s); r = Math.floor(r * s); }
  if (t + b > maxY) { const s = maxY / (t + b || 1); t = Math.floor(t * s); b = Math.floor(b * s); }
  return {top: t, right: r, bottom: b, left: l};
}
// Fit regional bounds into the largest visible part of the map when a shared
// floating panel overlaps it. The phone sheet is already included in the inset.
function regionPadding(container) {
  const rect = container.getBoundingClientRect(), w = container.clientWidth, h = container.clientHeight;
  const base = safePadding(container, {top:38, right:48, bottom:38 + sheetOverlap(container), left:38});
  let free = {left:base.left, right:w-base.right, top:base.top, bottom:h-base.bottom};
  let occluded = base.bottom > 38;
  const panels = container.ownerDocument.querySelectorAll(
    '[data-agentic-floating-panel-placement="viewport-overlay"] > .agentic-base-floating-panel');
  for (const panel of panels) {
    const box = panel.getBoundingClientRect(), gap = 12;
    if (!box.width || !box.height || getComputedStyle(panel).visibility === 'hidden') continue;
    const cut = {left:box.left-rect.left-gap, right:box.right-rect.left+gap,
      top:box.top-rect.top-gap, bottom:box.bottom-rect.top+gap};
    if (cut.left >= free.right || cut.right <= free.left || cut.top >= free.bottom || cut.bottom <= free.top) continue;
    const choices = [
      {...free, right:Math.min(free.right, cut.left)}, {...free, left:Math.max(free.left, cut.right)},
      {...free, bottom:Math.min(free.bottom, cut.top)}, {...free, top:Math.max(free.top, cut.bottom)},
    ].filter(r => r.right-r.left >= 32 && r.bottom-r.top >= 32);
    if (!choices.length) continue;
    const area = r => (r.right-r.left)*(r.bottom-r.top);
    free = choices.sort((a,b) => area(b)-area(a))[0];
    occluded = true;
  }
  return {padding:safePadding(container, {top:Math.round(free.top), right:Math.round(w-free.right),
    bottom:Math.round(h-free.bottom), left:Math.round(free.left)}), occluded};
}
function keepVisibleAnchor(value, oldSize, newSize, inset) {
  return value >= 0 && value <= oldSize ? Math.max(inset, Math.min(value, Math.max(inset, newSize-inset))) : value; }
// Modern views use Geo's styles and projections. Failed online views return to the local directory.
export function openMap(container, onPick, onError, onViewport, onPreview, onGroup) {
  setWorkerUrl(new URL('./maplibre-gl-worker.js', import.meta.url).href);
  const palette = () => ({...readMapPalette(container), route: getComputedStyle(container).getPropertyValue('--kg-accent').trim()});
  const common = {
    container, maxZoom: 16, minZoom: 5, maxBounds: directory.bounds, renderWorldCopies: false,
    locale: {'Map.Title': 'Singapore and Malaysia business locations'},
    attributionControl: false, dragRotate: false, pitchWithRotate: false, canvasContextAttributes: {antialias: true},
  };
  // The globe projection does not apply maxBounds. Constrain its camera using the
  // same regional extent as the flat map, including the current viewport size.
  function constrainGlobe(center, zoom) {
    const [[west, south], [east, north]] = directory.bounds;
    const x = lng => (lng + 180) / 360;
    const y = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
    const width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight);
    const minZoom = Math.log2(Math.max(width / (512 * (x(east) - x(west))),
      height / (512 * (y(south) - y(north)))));
    zoom = Math.min(common.maxZoom, Math.max(common.minZoom, minZoom + 1e-9, zoom));
    const world = 512 * 2 ** zoom, dx = width / (2 * world), dy = height / (2 * world);
    const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
    const cx = clamp(x(center.lng), x(west) + dx, x(east) - dx);
    const cy = clamp(y(Math.max(-85, Math.min(85, center.lat))), y(north) + dy, y(south) - dy);
    return {center: new LngLat(cx * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180 / Math.PI), zoom};
  }
  const create = options => new CityMap(options);
  const open = (id, camera) => id !== 'offline-directory'
    ? openMapLibreView(id, create, {...common, ...camera,
      ...(id === '3d-modern' && {transformConstrain: constrainGlobe}), style: geoView(id).styleUrl})
    : tryOpenOfflineDirectory(create, {...common, ...camera, style: directoryStyle(pack, palette())});
  let viewId = 'offline-directory', map = open(viewId, home), online = false, flatCamera = null, offlineCamera = null;
  if (!map) return svgDirectory(container, onPick, palette, onPreview, onError);
  container.dataset.view = 'offline-directory';
  const markers = new Map(), rowsById = new Map();
  const callout = createMapRouteCallout(container.ownerDocument, {label: 'Active walking route'});
  let edgeMarker = null, regionMarker = null, regionOverview = false, regionState = null, regionLevel = 0;
  let unmountAreas = null, malaysiaLayers = null, boundaryInteraction = null, boundarySelection = null;
  function selectBoundary(...args) { boundarySelection = args.length ? args : null; void boundaryInteraction?.select(...args); }
  let located = [], selectedId = null, previewId = null, groups = [], groupOf = new Map(), loaded = false;
  let activeWalk = null, showBadges = false, onFail, reachOverlay = null, reachLayer;
  let viewportWidth = container.clientWidth, viewportHeight = container.clientHeight;
  let viewportFrame = 0;
  function syncCallout() {
    if (online || !activeWalk) {
      callout.clear();
      callout.element.style.insetInlineStart = '';
      callout.element.style.insetBlockStart = '';
      return;
    }
    const text = formatWalkSummary(activeWalk.meters);
    const anchor = polylineMidpoint(activeWalk.coordinates);
    callout.setText(text);
    const w = container.clientWidth, h = container.clientHeight - sheetOverlap(container);
    const cw = callout.element.offsetWidth || 140, ch = callout.element.offsetHeight || 28;
    const pt = anchor ? map.project(anchor) : null;
    if (pt && w >= cw + 24 && h >= ch + 24 && pt.x >= 0 && pt.x <= w && pt.y >= 0 && pt.y <= h) {
      const left = Math.round(Math.max(8, Math.min(w - cw - 8, pt.x - cw / 2)));
      let top = Math.round(Math.max(8, Math.min(h - ch - 8, pt.y - ch - 10)));
      if (left + cw > w - 58 && top < 112) top = Math.min(h - ch - 8, 112);
      callout.element.style.insetInlineStart = left + 'px';
      callout.element.style.insetBlockStart = top + 'px';
    } else {
      callout.element.style.insetInlineStart = '';
      callout.element.style.insetBlockStart = '';
    }
  }
  function queueViewport() {
    if (!viewportFrame) viewportFrame = requestAnimationFrame(() => {
      viewportFrame = 0;
      syncCallout();
      onViewport();
    });
  }
  function attach(next) {
    map = next; loaded = false;
    reachLayer = createReachLayer(map, Marker, container, onError);
    const {zoomIn, zoomOut} = next;
    next.zoomIn = (opts, data) => zoomIn.call(next, {duration: 80, ...opts}, data);
    next.zoomOut = (opts, data) => zoomOut.call(next, {duration: 80, ...opts}, data);
    map.addControl(new NavigationControl({showCompass: false}), 'top-right');
    map.on('error', event => {
      if (next !== map) return;
      if (!online) return onError(event);
      // The offline map still works, so a failed online view returns to it. Leaving waits a tick: this runs inside the map's own event.
      setTimeout(() => {
        if (next === map && online) { const fail = onFail; setView('offline-directory'); fail?.(); }
      });
    });
    map.on('zoom', () => { layoutGroups(); syncCallout(); });
    map.on('move', queueViewport);
    map.on('resize', queueViewport);
    map.once('style.load', () => {
      if (next !== map) return;
      boundaryInteraction = mountMapBoundaryInteraction(map, container, pack, palette,
        () => regionState ? Math.max(regionLevel === 3 ? 10 : 8, map.getZoom()) : map.getZoom(),
        hit => { boundarySelection = hit ? [hit.country, hit.level, hit.name, hit.parent] : null; }, onError);
      if (boundarySelection) void boundaryInteraction.select(...boundarySelection);
    });
    if (!online) map.once('style.load', () => {
      loaded = true; updateTheme(); drawWalk();
      map.setLayoutProperty('district-label', 'visibility', 'none');
      unmountAreas = mountMapAreas(map, directory.areas.features);
      malaysiaLayers = mountMalaysiaLayers(map, palette, onError);
      malaysiaLayers.focus(regionState, regionLevel);
      reachLayer.set(reachOverlay);
    });
    for (const marker of markers.values()) marker.addTo(map);
    container.append(callout.element);
    syncCallout();
  }
  function updateTheme() {
    if (loaded) { applyDirectoryPalette(map, pack, palette()); malaysiaLayers?.updateTheme(); }
    boundaryInteraction?.render();
  }
  function drawWalk() {
    if (!loaded) return;
    const data = activeWalk
      ? {type: 'LineString', coordinates: activeWalk.coordinates}
      : emptyRoutes;
    map.getSource('directory-route').setData(data).catch(onError);
  }
  function syncEdgeMarker() {
    edgeMarker?.remove();
    edgeMarker = null;
    if (!activeWalk || online) return;
    const from = rowsById.get(activeWalk.fromId)?.name ?? activeWalk.fromId;
    const to = rowsById.get(activeWalk.toId)?.name ?? activeWalk.toId;
    const selectionTarget = 'directory.edge.' + mapTargetToken(activeWalk.fromId) + '.' + mapTargetToken(activeWalk.toId);
    const target = createMapMarker(container.ownerDocument, {
      label: `Select walking route from ${from} to ${to}`,
      glyph: '↔',
      selectionTarget,
      onSelect: () => {
        const pad = safePadding(container, {top: 36, right: 48, bottom: 36 + sheetOverlap(container), left: 36});
        map.fitBounds(geographicBounds(activeWalk.coordinates), {padding: pad, maxZoom: 16, duration: 0});
      },
    });
    edgeMarker = new Marker({element: target}).setLngLat(polylineMidpoint(activeWalk.coordinates)).addTo(map);
  }
  // Same markers, groups, selection and camera on the other map. Nothing is kept for the next visit.
  function setView(id, fail) {
    if (!['offline-directory', '2d-modern', '3d-modern'].includes(id)) throw new RangeError('Unsupported map view: ' + id);
    if (id === viewId) return;
    let camera = {center: map.getCenter().toArray(), zoom: map.getZoom()};
    if (viewId === 'offline-directory') offlineCamera = regionMarker || regionOverview ? home : camera;
    regionMarker?.remove(); regionMarker = null; regionOverview = false; regionState = null; regionLevel = 0;
    if (id === 'offline-directory' && offlineCamera) { camera = offlineCamera; offlineCamera = null; flatCamera = null; }
    else if (id === '3d-modern') { flatCamera = camera; camera = {...camera, zoom: 6}; }
    else if (viewId === '3d-modern' && flatCamera) { camera = flatCamera; flatCamera = null; }
    unmountAreas?.(); unmountAreas = null;
    malaysiaLayers?.remove(); malaysiaLayers = null;
    boundaryInteraction?.remove(); boundaryInteraction = null;
    map.remove();
    edgeMarker = null;
    viewId = id; online = id !== 'offline-directory'; if (online) onFail = fail; activeWalk = null;
    try { attach(open(id, camera)); } catch (error) {
      if (!online) throw error;
      viewId = 'offline-directory'; online = false;
      attach(open(viewId, offlineCamera ?? camera)); offlineCamera = null; flatCamera = null;
      if (fail) setTimeout(fail);
    }
    container.dataset.view = viewId;
    layoutGroups(); queueViewport();
  }
  attach(map);
  function resizeMap(id = selectedId) {
    const marker = markers.get(id), anchor = marker?.getLngLat(), before = anchor && map.project(anchor);
    const width = container.clientWidth, height = container.clientHeight;
    map.resize();
    if (before) {
      const box = marker.getElement().getBoundingClientRect(), after = map.project(anchor);
      const x = keepVisibleAnchor(before.x, viewportWidth, width, box.width/2);
      const y = keepVisibleAnchor(before.y, viewportHeight, height, box.height/2);
      if (Math.abs(after.x-x) > 0.01 || Math.abs(after.y-y) > 0.01)
        map.panBy([after.x-x, after.y-y], {duration: 0});
    }
    viewportWidth = width; viewportHeight = height;
  }
  new ResizeObserver(() => {
    if (container.clientWidth && container.clientHeight) { resizeMap(); layoutGroups(); syncCallout(); }
  }).observe(container);
  function setWalk(walk, fitRoute = true) {
    activeWalk = walk;
    drawWalk();
    syncEdgeMarker();
    if (walk && fitRoute) {
      const pad = safePadding(container, {top: 36, right: 48, bottom: 36 + sheetOverlap(container), left: 36});
      map.fitBounds(geographicBounds(walk.coordinates), {padding: pad, maxZoom: 16, duration: 0});
    }
    syncCallout();
  }
  function setBadges(on) {
    showBadges = Boolean(on);
    for (const [id, marker] of markers) {
      const row = rowsById.get(id);
      setMapMarkerBadge(marker.getElement(), showBadges && row ? row.category : '');
    }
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
  function previewTarget(id) {
    preview(id);
    onPreview?.(id);
  }
  function fit() {
    if (regionMarker || regionOverview) focusRegion(null);
    resizeMap(null);
    const points = [...markers.values()].map(marker => marker.getLngLat().toArray());
    if (!points.length) { map.jumpTo(home); return; }
    // On a phone the list sheet covers the lower map, so the fitted points stay above it.
    const pad = safePadding(container, {top: 38, right: 64, bottom: 38 + sheetOverlap(container), left: 38});
    map.fitBounds(geographicBounds(points), {padding: pad, maxZoom: points.length === 1 ? 12 : 13, duration: 0});
  }
  function update(rows, selected, autoFit = true) {
    resizeMap(!autoFit && selected === selectedId ? selected : null);
    located = rows.filter(row => row.coords);
    rowsById.clear();
    for (const row of located) rowsById.set(row.id, row);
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
        const selectionTarget = 'directory.poi.' + mapTargetToken(row.id);
        const pin = createMapMarker(container.ownerDocument, {
          label: 'Select ' + row.name, glyph: [...row.name.trim()][0],
          badge: showBadges ? row.category : undefined,
          selectionTarget,
          onSelect: () => onPick(row.id, true),
        });
        pin.dataset.id = row.id;
        pin.addEventListener('pointerenter', () => previewTarget(row.id));
        pin.addEventListener('pointerleave', () => previewTarget(null));
        pin.addEventListener('focusin', () => previewTarget(row.id));
        pin.addEventListener('focusout', () => previewTarget(null));
        marker = new Marker({element: pin}).setLngLat(row.coords).addTo(map);
        // The native button owns the interaction role; MapLibre defaults custom markers to images.
        pin.setAttribute('role', 'button');
        markers.set(row.id, marker);
        changed = true;
      }
      const pin = marker.getElement();
      setMapMarkerBadge(pin, showBadges ? row.category : '');
      pin.setAttribute('aria-pressed', String(row.id === selected));
      if (row.id === selected || !areas.has(row.area)) pin.dataset.caption = row.id === selected ? row.name : row.area;
      else delete pin.dataset.caption;
      areas.add(row.area);
    }
    layoutGroups();
    if (changed && autoFit) fit();
  }
  // ML-V11: overlapping pins form one group whose members can be chosen without moving the map.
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
      const selectionTarget = 'directory.poi-group.' + group.ids.map(mapTargetToken).sort().join('.');
      const wrap = createMapGroupMarker(container.ownerDocument, {
        label: members.length + ' businesses here', countLabel: String(members.length), members,
        selectionTarget,
        onSelect: id => id.startsWith('reach-stop:') ? reachOverlay?.choose(id.slice(11)) : onPick(id, true),
        onActivate: () => { onGroup(members, wrap.querySelector('button'), id => onPick(id, true)); return true; },
      });
      const toggle = wrap.querySelector('.agentic-map-marker--group');
      toggle.setAttribute('aria-haspopup', 'dialog'); toggle.setAttribute('aria-controls', 'detail-drawer');
      // Group choices are rendered once in the shared panel; the marker's dormant list is not mounted.
      wrap.querySelector('.agentic-map-group-list').remove();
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
  function focusRegion(region) {
    regionMarker?.remove(); regionMarker = null; regionOverview = Boolean(region?.overview);
    regionState = region?.state ?? null;
    regionLevel = region?.level ?? 0;
    malaysiaLayers?.focus(regionState, regionLevel);
    if (!region) {
      map.setMinZoom(common.minZoom); map.setMaxBounds(directory.bounds); map.jumpTo(home); return;
    }
    if (online) return;
    // Allow the full country to fit narrow viewports while keeping the camera regional.
    const [[west,south],[east,north]] = directory.bounds;
    if (!region.overview) {
      const label = container.ownerDocument.createElement('div');
      label.className = 'malaysia-focus-marker';
      label.setAttribute('role', 'img'); label.setAttribute('aria-label', region.label);
      label.textContent = region.label;
      regionMarker = new Marker({element: label}).setLngLat(region.point).addTo(map);
    }
    const sheet = container.ownerDocument.querySelector('.feed[data-agentic-sheet-position]');
    const mapRect = container.getBoundingClientRect(), sheetRect = sheet?.getBoundingClientRect();
    const overlap = sheetRect && sheetRect.left < mapRect.right && sheetRect.right > mapRect.left &&
      sheetRect.top > mapRect.top && sheetRect.top < mapRect.bottom ? mapRect.bottom - sheetRect.top : 0;
    const padding = regionPadding(container).padding;
    padding.bottom = Math.max(padding.bottom, safePadding(container, {top:38,right:48,bottom:38+overlap,left:38}).bottom);
    const heightFactor = container.clientHeight / Math.max(32, container.clientHeight - padding.top - padding.bottom);
    const lngPad = Math.max(10, east-west), latPad = Math.max(10, (north-south) * heightFactor);
    map.setMinZoom(3);
    map.setMaxBounds([[Math.max(-180,west-lngPad),Math.max(-80,south-latPad)],
      [Math.min(180,east+lngPad),Math.min(80,north+latPad)]]);
    if (region.bounds) map.fitBounds(region.bounds, {padding, maxZoom:region.zoom, duration:0});
    else map.jumpTo({center: region.point, zoom: region.zoom});
  }
  return {
    renderer: 'maplibre', updateTheme, update, fit, focusPin, focusRegion, singaporeOverview, selectBoundary, preview, walks,
    setWalk, setBadges, restoreCamera, setView,
    setReach(value) { reachOverlay = value; reachLayer.set(value); }, get online() { return online; }, get viewId() { return viewId; },
    inView: point => isPointInMapViewport(map, point), bounds: () => { const b = map.getBounds(); return [[b.getWest(),b.getSouth()],[b.getEast(),b.getNorth()]]; },
    camera: () => ({center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch()}),
  };
}
function svgDirectory(container, onPick, palette, onPreview, onError) {
  let regionFocus = null, stateBoundary = null;
  let currentRows = [], ids = null, activeWalk = null, previewId = null, selectedEdgeId = null, reachOverlay = null, selectedId, lastAnchor = null;
  const targets = new Map(), callout = createMapRouteCallout(container.ownerDocument, {label: 'Active walking route'});
  let renderedSvg = null, boundaryInteraction = null;
  function frame(svg) {
    const path = svg?.querySelector('.agentic-geo-area'), rect = svg?.getBoundingClientRect(), matrix = path?.getScreenCTM();
    if (!path || !matrix || !rect.width || !rect.height) return null;
    const box = path.getBBox(), Point = container.ownerDocument.defaultView.DOMPoint;
    const a = new Point(box.x, box.y).matrixTransform(matrix), b = new Point(box.x + box.width, box.y + box.height).matrixTransform(matrix);
    if (b.x <= a.x || b.y <= a.y) return null;
    return {x:(a.x-rect.x)/rect.width, y:(a.y-rect.y)/rect.height, width:(b.x-a.x)/rect.width, height:(b.y-a.y)/rect.height};
  }
  function restoreFrame(svg, previous) {
    const path = svg.querySelector('.agentic-geo-area'), rect = svg.getBoundingClientRect();
    if (!path || !previous || !rect.width || !rect.height) return;
    const box = path.getBBox(), width = box.width / previous.width, height = box.height / previous.height;
    if (![width,height].every(value => Number.isFinite(value) && value > 0)) return;
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('viewBox', `${box.x - previous.x * width} ${box.y - previous.y * height} ${width} ${height}`);
    for (const point of svg.querySelectorAll('[data-place-id]'))
      point.setAttribute('transform', point.getAttribute('transform') + ` scale(${width/rect.width} ${height/rect.height})`);
  }
  function rememberAnchor() {
    const target = targets.get(selectedId), rect = renderedSvg?.getBoundingClientRect();
    if (!target || !rect?.width || !rect.height) { lastAnchor = null; return; }
    const box = target.getBoundingClientRect();
    lastAnchor = {id:selectedId, x:box.x + box.width/2 - rect.x, y:box.y + box.height/2 - rect.y, width:rect.width, height:rect.height};
  }
  function restoreAnchor(svg, anchor) {
    const target = targets.get(anchor?.id), rect = svg.getBoundingClientRect();
    if (!target || !rect.width || !rect.height) return;
    const box = target.getBoundingClientRect(), view = svg.viewBox.baseVal;
    const x = box.x + box.width/2 - rect.x, y = box.y + box.height/2 - rect.y;
    const wantedX = keepVisibleAnchor(anchor.x, anchor.width, rect.width, box.width/2);
    const wantedY = keepVisibleAnchor(anchor.y, anchor.height, rect.height, box.height/2);
    svg.setAttribute('viewBox', `${view.x + (x-wantedX)*view.width/rect.width} ${view.y + (y-wantedY)*view.height/rect.height} ${view.width} ${view.height}`);
  }
  function fit(preserve = false) {
    const previous = preserve && !regionFocus ? frame(renderedSvg) : null;
    const anchor = preserve && lastAnchor?.id === selectedId ? lastAnchor : null;
    const places = regionFocus
      ? [...(regionFocus.overview ? [] : [{id:'malaysia-focus', label:regionFocus.label, point:regionFocus.point, selectable:false}]),
        ...regionFocus.labels.filter(item => item.name !== regionFocus.label).map(item => ({
          id:'malaysia-area:'+item.name, label:item.name, point:item.point, selectable:false})),
        ...currentRows.filter(row => row.area === 'Malaysia').map(row => ({id:row.id, label:'Select '+row.name, point:row.coords}))]
      : currentRows.map(row => ({id: row.id, label: 'Select ' + row.name, point: row.coords}));
    if (reachOverlay && !regionFocus) places.push(...reachOverlay.stops.map(stop => ({id:'reach-stop:'+stop.id, label:'Start at '+stop.name, point:stop.coords})));
    const colors = palette();
    const layers = directorySvgLayers(pack, colors);
    if (stateBoundary) layers.push(svgMalaysiaBoundary(stateBoundary, colors));
    if (regionFocus?.boundary) layers.push(svgMalaysiaBoundary(regionFocus.boundary, colors));
    if (regionFocus) {
      const [lng, lat] = regionFocus.point, world = 512 * 2 ** regionFocus.zoom;
      const dx = 180 * container.clientWidth / world, dy = 180 * container.clientHeight / world;
      layers.push({lines:[regionFocus.bounds ?? [[lng-dx,lat-dy],[lng+dx,lat+dy]]], stroke:'none', strokeOpacity:0});
    }
    if (reachOverlay) {
      layers.push({polygons:reachOverlay.areas,fill:'rgba(66,181,216,.27)',stroke:'none',fit:false});
      layers.push({lines:reachOverlay.tracks.map(track=>track.coordinates),stroke:'#2451aa',strokeWidth:2,fit:false});
    }
    const lines = activeWalk ? [activeWalk.coordinates] : [];
    const lineIds = activeWalk ? [activeWalk.fromId + '-' + activeWalk.toId] : [];
    const lineLabels = activeWalk
      ? ['Walking route to ' + (currentRows.find(row => row.id === activeWalk.toId)?.name ?? activeWalk.toId)]
      : [];
    const selectedLineIds = selectedEdgeId && lineIds.includes(selectedEdgeId) ? [selectedEdgeId] : [];
    const svg = renderSvgView(container.ownerDocument, {
      label: 'Singapore and Malaysia business locations · Offline directory · SVG fallback', places, layers, water: colors.water,
      lines, lineIds, lineLabels, selectedLineIds,
      width: Math.max(1, container.clientWidth), height: Math.max(1, container.clientHeight),
      onSelect: id => id.startsWith('reach-stop:') ? reachOverlay?.choose(id.slice(11)) : onPick(id, true),
      onSelectEdge: id => { selectedEdgeId = id; fit(); },
    });
    // The fallback keeps the shared SVG map interactive for reach without a second canvas.
    let pointer = null;
    svg.addEventListener('pointerdown', event => {
      if (!reachOverlay || !event.isPrimary || event.button !== 0) return;
      const place = event.target.closest('[data-place-id]');
      if (place && place.dataset.placeId !== 'reach-stop:' + reachOverlay.origin.id) return;
      pointer = {id:event.pointerId, x:event.clientX, y:event.clientY, origin:Boolean(place)};
      svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener('pointerup', event => {
      if (!pointer || pointer.id !== event.pointerId || !reachOverlay) return;
      const wasOrigin = pointer.origin, moved = Math.hypot(event.clientX-pointer.x, event.clientY-pointer.y) > 5;
      pointer = null;
      if (wasOrigin && !moved) return;
      const stops = [...svg.querySelectorAll('[data-place-id^="reach-stop:"]')];
      const nearest = stops.map(target => {
        const box = target.getBoundingClientRect();
        return {id:target.dataset.placeId.slice(11), distance:Math.hypot(event.clientX-box.left-box.width/2,event.clientY-box.top-box.height/2)};
      }).sort((a,b) => a.distance-b.distance)[0];
      if (nearest) reachOverlay.choose(nearest.id);
    });
    svg.addEventListener('lostpointercapture', () => { pointer = null; });
    targets.clear();
    for (const target of svg.querySelectorAll('[data-place-id]')) {
      const id = target.dataset.placeId;
      if (id.startsWith('reach-stop:')) {
        const circle=target.querySelector('circle');
        circle?.setAttribute('fill',id.slice(11)===reachOverlay?.origin.id ? '#138578' : '#ffffff');
        circle?.setAttribute('stroke','#2451aa');
        continue;
      }
      target.addEventListener('pointerenter', () => onPreview?.(id));
      target.addEventListener('pointerleave', () => onPreview?.(null));
      target.addEventListener('focusin', () => onPreview?.(id));
      target.addEventListener('focusout', () => onPreview?.(null));
      targets.set(id, target);
    }
    const text = activeWalk ? formatWalkSummary(activeWalk.meters) : '';
    if (text) callout.setText(text); else callout.clear();
    if (renderedSvg?.parentElement === container) renderedSvg.replaceWith(svg);
    else container.prepend(svg);
    renderedSvg = svg; boundaryInteraction?.render();
    if (regionFocus) labelSvgAreas(svg, colors);
    restoreFrame(svg, previous);
    if (regionFocus && container.clientWidth && container.clientHeight) {
      const {padding, occluded} = regionPadding(container);
      if (occluded) {
        const w = container.clientWidth, h = container.clientHeight;
        const width = w-padding.left-padding.right, height = h-padding.top-padding.bottom;
        const scale = Math.min(width/w, height/h);
        const x = w/2-(padding.left+width/2)/scale, y = h/2-(padding.top+height/2)/scale;
        svg.setAttribute('viewBox', `${x} ${y} ${w/scale} ${h/scale}`);
        const water = svg.firstElementChild;
        if (water?.localName === 'rect') {
          water.setAttribute('x', x); water.setAttribute('y', y);
          water.setAttribute('width', w/scale); water.setAttribute('height', h/scale);
        }
      }
    }
    if (previous && anchor) restoreAnchor(svg, anchor);
    rememberAnchor();
    if (callout.element.parentElement !== container) container.append(callout.element);
  }
  function syncSelection() {
    for (const [id, target] of targets) {
      target.setAttribute('aria-pressed', String(id === selectedId));
      setMapMarkerPreview(target, id === previewId);
    }
    rememberAnchor();
  }
  // The container height can change after the first draw (the status line grows), so the drawing follows it.
  new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    const focused = container.contains(document.activeElement) ? document.activeElement.dataset.placeId : undefined;
    fit(true); syncSelection();
    targets.get(focused)?.focus({preventScroll: true});
  }).observe(container);
  function update(rows, selected, autoFit = true) {
    currentRows = rows.filter(row => row.coords);
    const nextIds = JSON.stringify(currentRows.map(row => row.id));
    if (nextIds !== ids) { fit(!autoFit); ids = nextIds; }
    selectedId = selected;
    syncSelection();
  }
  function preview(id) {
    previewId = id || null;
    syncSelection();
  }
  loadMalaysiaStateBoundary().then(boundary => { stateBoundary = boundary; fit(true); syncSelection(); })
    .catch(error => console.error('Malaysia boundaries could not be loaded', error));
  boundaryInteraction = mountSvgBoundaryInteraction(container, () => renderedSvg, () => regionFocus?.level === 3 ? 10 : regionFocus?.state ? Math.max(8, regionFocus.zoom) : regionFocus?.zoom ?? 8,
    pack, palette, () => {}, onError);
  return {
    renderer: 'svg', singaporeOverview, selectBoundary: (...args) => boundaryInteraction.select(...args), update, focusRegion(region) { regionFocus = region; fit(); syncSelection(); }, fit() { regionFocus = null; fit(); syncSelection(); }, updateTheme() { fit(true); syncSelection(); },
    focusPin: id => targets.get(id)?.focus(), preview, walks,
    setWalk(walk) { selectedEdgeId = null; activeWalk = walk; fit(); syncSelection(); },
    setBadges() {},
    setReach(value, autoFit = true) { reachOverlay = value; container.classList.toggle('reach-active',Boolean(value)); fit(!autoFit); syncSelection(); },
  };
}
