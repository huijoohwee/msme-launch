import {createDirectoryBoundaryPicker, directoryBoundaryLevel} from 'directory-boundaries';
import {loadMalaysiaStates, loadMalaysiaDistricts, loadMalaysiaConstituencies} from 'malaysia-admin-owner';
import {boundaryHighlightStyle} from 'directory-style';
import {svgGeographicPoint, setSvgBoundaryHighlight} from 'svg-view';

const empty = {type:'FeatureCollection', features:[]};
let pickerPromise;
function picker(pack) {
  return pickerPromise ??= loadMalaysiaStates().then(malaysiaStates => createDirectoryBoundaryPicker({
    countries:pack.land, malaysiaStates, singaporeAreas:pack.areas, loadDistricts:loadMalaysiaDistricts,
    loadConstituencies:loadMalaysiaConstituencies,
  })).catch(error => { pickerPromise = null; throw error; });
}

// Shared interaction state keeps a committed selection when a hover preview ends.
function interaction(container, pack, palette, paint, onSelect, onError) {
  let selected = null, hover = null, hoverRequest = 0, selectionRequest = 0, disposed = false, frame = 0, queued;
  const status = container.ownerDocument.createElement('span');
  status.className = 'sr-only'; status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  container.append(status);
  function render() {
    if (disposed) return;
    const hit = hover ?? selected;
    if (hit) container.dataset.boundaryHighlight = hit.id; else delete container.dataset.boundaryHighlight;
    paint(hit, boundaryHighlightStyle(palette()).paint);
  }
  function report(error) { if (!disposed) onError(error); }
  function leave() { ++hoverRequest; queued = null; hover = null; render(); }
  function move(point, zoom) {
    queued = {point, zoom};
    if (frame) return;
    frame = container.ownerDocument.defaultView.requestAnimationFrame(async () => {
      frame = 0;
      const next = queued, token = ++hoverRequest;
      if (!next || disposed) return;
      try {
        const hit = await (await picker(pack)).at(next.point, directoryBoundaryLevel(next.zoom));
        if (disposed || token !== hoverRequest) return;
        if (hit?.id !== hover?.id) { hover = hit; render(); }
      } catch (error) { report(error); }
    });
  }
  async function click(point, zoom) {
    const token = ++selectionRequest;
    try {
      const hit = await (await picker(pack)).at(point, directoryBoundaryLevel(zoom));
      if (disposed || token !== selectionRequest) return;
      selected = hit?.id === selected?.id ? null : hit;
      hover = null; ++hoverRequest;
      status.textContent = selected ? selected.name + ' · Adm ' + selected.level : 'Boundary selection cleared';
      onSelect(selected); render();
    } catch (error) { report(error); }
  }
  async function select(...args) {
    const token = ++selectionRequest;
    if (!args.length) {
      selected = null; hover = null; ++hoverRequest; status.textContent = '';
      onSelect(null); render(); return;
    }
    try {
      if (args[0] === 'Singapore' && args[1] === 2 && !args[3])
        args[3] = pack.areas.features.find(f => f.properties.name === args[2])?.properties.region ?? '';
      const hit = await (await picker(pack)).find(...args);
      if (disposed || token !== selectionRequest) return;
      selected = hit; hover = null; ++hoverRequest;
      status.textContent = hit ? hit.name + ' · Adm ' + hit.level : '';
      onSelect(hit); render();
    } catch (error) { report(error); }
  }
  const key = event => { if (event.key === 'Escape' && (selected || hover)) void select(); };
  container.addEventListener('keydown', key);
  return {move, leave, click, select, render, remove() {
    disposed = true; ++hoverRequest; ++selectionRequest;
    if (frame) container.ownerDocument.defaultView.cancelAnimationFrame(frame);
    container.removeEventListener('keydown', key); delete container.dataset.boundaryHighlight; status.remove();
  }};
}

export function mountMapBoundaryInteraction(map, container, pack, palette, getZoom, onSelect, onError) {
  const source = 'directory-boundary-highlight';
  map.addSource(source, {type:'geojson', data:empty});
  const style = boundaryHighlightStyle(palette());
  map.addLayer({id:source, source, ...style}, map.getLayer('district-border') ? 'district-border' : undefined);
  let last = null, lastColor = style.paint['fill-color'], disposed = false;
  const control = interaction(container, pack, palette, (hit, paint) => {
    if (lastColor !== paint['fill-color']) {
      lastColor = paint['fill-color'];
      map.setPaintProperty(source, 'fill-color', lastColor);
      map.setPaintProperty(source, 'fill-outline-color', paint['fill-outline-color']);
    }
    if (last === (hit?.id ?? null)) return;
    last = hit?.id ?? null;
    map.getSource(source).setData(hit?.feature ?? empty).catch(error => { if (!disposed) onError(error); });
  }, onSelect, onError);
  const overControl = event => event.originalEvent.target?.closest?.('button, [role="button"], .maplibregl-ctrl');
  const move = event => {
    if (overControl(event)) control.leave();
    else if (!event.originalEvent.buttons) control.move(event.lngLat.toArray(), getZoom());
  };
  const click = event => { if (!overControl(event)) void control.click(event.lngLat.toArray(), getZoom()); };
  const leave = () => control.leave();
  map.on('mousemove', move); map.on('click', click); map.on('dragstart', leave);
  container.addEventListener('pointerleave', leave);
  return {...control, remove() {
    disposed = true; control.remove(); map.off('mousemove', move); map.off('click', click); map.off('dragstart', leave);
    container.removeEventListener('pointerleave', leave);
  }};
}

export function mountSvgBoundaryInteraction(container, getSvg, getZoom, pack, palette, onSelect, onError) {
  const control = interaction(container, pack, palette, (hit, paint) => {
    const svg = getSvg();
    if (svg) setSvgBoundaryHighlight(svg, hit?.feature ?? null, paint);
  }, onSelect, onError);
  const point = event => {
    if (event.target.closest('button, [role="button"], .agentic-geo-edge-hit')) return null;
    const svg = getSvg();
    return svg && svgGeographicPoint(svg, event.clientX, event.clientY);
  };
  const move = event => {
    if (event.pointerType !== 'mouse') return;
    const p = point(event);
    if (p) control.move(p, getZoom()); else control.leave();
  };
  const click = event => { const p = point(event); if (p) void control.click(p, getZoom()); };
  const leave = () => control.leave();
  container.addEventListener('pointermove', move); container.addEventListener('pointerleave', leave);
  container.addEventListener('click', click);
  return {...control, remove() {
    control.remove(); container.removeEventListener('pointermove', move);
    container.removeEventListener('pointerleave', leave); container.removeEventListener('click', click);
  }};
}
