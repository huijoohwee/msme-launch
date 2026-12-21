import {Map as CityMap, Marker, NavigationControl, setWorkerUrl} from 'map-engine';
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
import {mountMapAreas} from './map-areas.mjs';
import {createReachLayer} from './transit-map.mjs';
import 'map-panel-style';
import 'map-style';

const home = {center: [103.846, 1.33], zoom: 10};
// PRD ML-V11 fixes 32 px. shortcut: phone markers are 44 px, so pins 32-44 px apart still overlap. Upgrade if ML-V11 changes.
const GROUP_RADIUS_PX = 32;

function mapTargetToken(value) {
  return Array.from(String(value ?? ''), character => character.codePointAt(0).toString(36)).join('-') || '0';
}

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

function keepVisibleAnchor(value, oldSize, newSize, inset) {
  return value >= 0 && value <= oldSize ? Math.max(inset, Math.min(value, Math.max(inset, newSize-inset))) : value;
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
  const markers = new Map(), rowsById = new Map();
  const callout = createMapRouteCallout(container.ownerDocument, {label: 'Active walking route'});
  let edgeMarker = null;
  let unmountAreas = null;
  let located = [], selectedId = null, previewId = null, groups = [], groupOf = new Map(), loaded = false;
  let activeWalk = null, activeOverlay = null, showBadges = false, onFail, reachOverlay = null, reachLayer;
  let viewportWidth = container.clientWidth, viewportHeight = container.clientHeight;
  // Pixel distances change only with zoom, so groups are rebuilt on zoom and not on every pan frame.
  let viewportFrame = 0;

  function syncCallout() {
    if (online || (!activeWalk && !activeOverlay)) {
      callout.clear();
      callout.element.style.insetInlineStart = '';
      callout.element.style.insetBlockStart = '';
      return;
    }
    const text = activeWalk ? formatWalkSummary(activeWalk.meters) : activeOverlay.calloutText;
    const anchor = activeWalk ? polylineMidpoint(activeWalk.coordinates) : activeOverlay.anchorCoords;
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
      for (const group of groups) positionGroupList(group.getElement());
      onViewport();
    });
  }

  function positionGroupList(wrap) {
    const list = wrap.querySelector('.agentic-map-group-list');
    if (!list || list.hidden || !wrap.isConnected) return;
    const view = container.getBoundingClientRect(), marker = wrap.getBoundingClientRect();
    const edge = 8, width = Math.max(0, view.width - edge * 2);
    Object.assign(list.style, {minInlineSize: '0', inlineSize: 'max-content', maxInlineSize: width + 'px',
      maxBlockSize: 'none', overflowY: 'auto', overflowX: 'hidden', translate: 'none', boxSizing: 'border-box'});
    const listWidth = list.getBoundingClientRect().width;
    const left = Math.max(edge, Math.min(marker.left - view.left + (marker.width - listWidth) / 2, view.width - listWidth - edge));
    list.style.insetInlineStart = left - (marker.left - view.left) + 'px';
    const above = Math.max(0, marker.top - view.top - edge);
    const below = Math.max(0, view.bottom - sheetOverlap(container) - marker.bottom - edge);
    const placeAbove = list.scrollHeight > below && above > below;
    list.style.insetBlockStart = placeAbove ? 'auto' : '100%';
    list.style.insetBlockEnd = placeAbove ? '100%' : 'auto';
    list.style.maxBlockSize = (placeAbove ? above : below) + 'px';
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
      setTimeout(() => { if (online) { setOnline(false); onFail(); } });
    });
    map.on('zoom', () => { layoutGroups(); syncCallout(); });
    map.on('move', queueViewport);
    map.on('resize', queueViewport);
    if (!online) map.once('style.load', () => {
      loaded = true; updateTheme(); drawWalk();
      map.setLayoutProperty('district-label', 'visibility', 'none');
      unmountAreas = mountMapAreas(map, directory.areas.features);
      reachLayer.set(reachOverlay);
    });
    for (const marker of markers.values()) marker.addTo(map);
    container.append(callout.element);
    syncCallout();
  }
  function updateTheme() {
    if (loaded) applyDirectoryPalette(map, pack, palette());
  }
  function drawWalk() {
    if (!loaded) return;
    const data = activeWalk
      ? {type: 'LineString', coordinates: activeWalk.coordinates}
      : activeOverlay?.features?.length
        ? {type: 'FeatureCollection', features: activeOverlay.features.map(f => ({
            type: 'Feature', geometry: {type: 'LineString', coordinates: f.coordinates}, properties: {},
          }))}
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
  function setOnline(on, fail) {
    if (on === online) return;
    const camera = {center: map.getCenter().toArray(), zoom: map.getZoom()};
    unmountAreas?.(); unmountAreas = null;
    map.remove();
    edgeMarker = null;
    online = on; if (on) onFail = fail; activeWalk = null; activeOverlay = null;
    try { attach(open(on, camera)); } catch (error) {
      if (!on) throw error;
      online = false; attach(open(false, camera)); setTimeout(fail);
    }
    container.dataset.view = online ? '2d-modern' : 'offline-directory';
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
    if (walk) activeOverlay = null;
    drawWalk();
    syncEdgeMarker();
    if (walk && fitRoute) {
      const pad = safePadding(container, {top: 36, right: 48, bottom: 36 + sheetOverlap(container), left: 36});
      map.fitBounds(geographicBounds(walk.coordinates), {padding: pad, maxZoom: 16, duration: 0});
    }
    syncCallout();
  }
  function setOverlay(overlay, fitOverlay = true) {
    activeOverlay = overlay;
    if (overlay) activeWalk = null;
    drawWalk();
    syncEdgeMarker();
    if (overlay?.features?.length && fitOverlay) {
      const pts = overlay.features.flatMap(f => f.coordinates);
      const pad = safePadding(container, {top: 40, right: 56, bottom: 40 + sheetOverlap(container), left: 40});
      map.fitBounds(geographicBounds(pts), {padding: pad, maxZoom: 15, duration: 0});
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
    // Keep an open member list usable when a map redraw retains the same group.
    const openGroups = new Map(groups.flatMap(group => {
      const element = group.getElement();
      if (element.querySelector('.agentic-map-marker--group')?.getAttribute('aria-expanded') !== 'true') return [];
      const buttons = [...element.querySelectorAll('.agentic-map-group-list button')];
      return [[element.dataset.memberIds, buttons.indexOf(container.ownerDocument.activeElement)]];
    }));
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
      });
      wrap.querySelector('.agentic-map-marker--group').addEventListener('click', () => positionGroupList(wrap));
      wrap.dataset.memberIds = group.ids.join(' ');
      const focusedChoice = openGroups.get(wrap.dataset.memberIds);
      if (focusedChoice !== undefined) {
        wrap.setOpen(true);
        if (focusedChoice >= 0) wrap.querySelectorAll('.agentic-map-group-list button')[focusedChoice]?.focus({preventScroll: true});
      }
      for (const id of group.ids) { markers.get(id).getElement().hidden = true; groupOf.set(id, wrap); }
      groups.push(new Marker({element: wrap}).setLngLat(map.unproject([group.x, group.y])).addTo(map));
      positionGroupList(wrap);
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
  return {
    renderer: 'maplibre', updateTheme, update, fit, focusPin, preview, walks,
    setWalk, setOverlay, setBadges, restoreCamera, setOnline,
    setReach(value) { reachOverlay = value; reachLayer.set(value); }, get online() { return online; },
    inView: point => isPointInMapViewport(map, point),
    camera: () => ({center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch()}),
  };
}

function svgDirectory(container, onPick, palette, onPreview) {
  let currentRows = [], ids = null, activeWalk = null, activeOverlay = null, previewId = null, selectedEdgeId = null, reachOverlay = null, selectedId, lastAnchor = null;
  const targets = new Map(), callout = createMapRouteCallout(container.ownerDocument, {label: 'Active walking route'});
  let renderedSvg = null;
  // Preserve the renderer's existing geographic frame when its filtered data is redrawn.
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
    const previous = preserve ? frame(renderedSvg) : null;
    const anchor = preserve && lastAnchor?.id === selectedId ? lastAnchor : null;
    const places = currentRows.map(row => ({id: row.id, label: 'Select ' + row.name, point: row.coords}));
    if (reachOverlay) places.push(...reachOverlay.stops.map(stop => ({id:'reach-stop:'+stop.id, label:'Start at '+stop.name, point:stop.coords})));
    const colors = palette();
    const layers = directorySvgLayers(pack, colors);
    if (reachOverlay) {
      layers.push({polygons:reachOverlay.areas,fill:'rgba(66,181,216,.27)',stroke:'none',fit:false});
      layers.push({lines:reachOverlay.tracks.map(track=>track.coordinates),stroke:'#2451aa',strokeWidth:2,fit:false});
    }
    const lines = activeWalk
      ? [activeWalk.coordinates]
      : activeOverlay?.features?.length ? activeOverlay.features.map(f => f.coordinates) : [];
    const lineIds = activeWalk
      ? [activeWalk.fromId + '-' + activeWalk.toId]
      : activeOverlay?.features?.map((feature,index) => feature.id ?? 'overlay-' + (index + 1)) ?? [];
    const lineLabels = activeWalk
      ? ['Walking route to ' + (currentRows.find(row => row.id === activeWalk.toId)?.name ?? activeWalk.toId)]
      : activeOverlay?.features?.map((_feature,index) => 'Route ' + (index + 1)) ?? [];
    const selectedLineIds = selectedEdgeId && lineIds.includes(selectedEdgeId) ? [selectedEdgeId] : [];
    const svg = renderSvgView(container.ownerDocument, {
      label: 'Singapore business locations · Offline directory · SVG fallback', places, layers, water: colors.water,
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
    const text = activeWalk ? formatWalkSummary(activeWalk.meters) : (activeOverlay ? activeOverlay.calloutText : '');
    if (text) callout.setText(text); else callout.clear();
    if (renderedSvg?.parentElement === container) renderedSvg.replaceWith(svg);
    else container.prepend(svg);
    renderedSvg = svg;
    restoreFrame(svg, previous);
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
  return {
    renderer: 'svg', update, fit() { fit(); syncSelection(); }, updateTheme() { fit(true); syncSelection(); },
    focusPin: id => targets.get(id)?.focus(), preview, walks,
    setWalk(walk) { selectedEdgeId = null; activeWalk = walk; if (walk) activeOverlay = null; fit(); syncSelection(); },
    setOverlay(overlay) { selectedEdgeId = null; activeOverlay = overlay; if (overlay) activeWalk = null; fit(); syncSelection(); },
    setBadges() {},
    setReach(value, autoFit = true) { reachOverlay = value; container.classList.toggle('reach-active',Boolean(value)); fit(!autoFit); syncSelection(); },
  };
}
