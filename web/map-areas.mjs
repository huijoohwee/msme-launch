import {featureCentroid} from 'boundaries-owner';

// Keep the offline map's areas and labels available as individual DOM elements.
export function mountMapAreas(map, features, {
  label = 'Singapore planning areas', paths = true, center = featureCentroid, visibleAtZoom = zoom => zoom >= 10,
} = {}) {
  const doc = map.getCanvasContainer().ownerDocument;
  const ns = 'http://www.w3.org/2000/svg';
  const overlay = paths ? doc.createElementNS(ns, 'svg') : null;
  overlay?.classList.add('directory-area-targets');
  overlay?.setAttribute('aria-label', label);
  const areas = features.map(feature => {
    const name = feature.properties.name;
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    const path = paths ? doc.createElementNS(ns, 'path') : null;
    path?.setAttribute('role', 'img');
    path?.setAttribute('aria-label', name);
    if (path) overlay.append(path);
    const node = doc.createElement('span');
    node.className = 'directory-area-label' + (paths ? '' : ' malaysia-area-label');
    node.textContent = name;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', name);
    return {polygons, path, label:node, center:center(feature)};
  });
  map.getCanvasContainer().append(...(overlay ? [overlay] : []), ...areas.map(area => area.label));
  let frame = 0, disposed = false;
  function draw() {
    frame = 0;
    if (disposed) return;
    const container = map.getContainer();
    overlay?.setAttribute('width', String(container.clientWidth));
    overlay?.setAttribute('height', String(container.clientHeight));
    overlay?.setAttribute('viewBox', `0 0 ${container.clientWidth} ${container.clientHeight}`);
    const occupied = [];
    for (const {polygons, path, label, center} of areas) {
      if (path) {
        const d = polygons.map(polygon => polygon.map(ring => ring.map((point, index) => {
        const p = map.project(point);
        return (index ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      }).join(' ') + ' Z').join(' ')).join(' ');
        path.setAttribute('d', d);
      }
      const point = map.project(center);
      label.style.transform = `translate(-50%, -50%) translate(${point.x}px, ${point.y}px)`;
      const width = label.textContent.length * 7 + 12, height = 20;
      const box = {left: point.x - width / 2, right: point.x + width / 2,
        top: point.y - height / 2, bottom: point.y + height / 2};
      const visible = visibleAtZoom(map.getZoom()) && box.left >= 0 && box.right <= container.clientWidth &&
        box.top >= 0 && box.bottom <= container.clientHeight &&
        !occupied.some(b => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top);
      label.style.visibility = visible ? '' : 'hidden';
      if (visible) occupied.push(box);
    }
  }
  function schedule() { if (!frame && !disposed) frame = doc.defaultView.requestAnimationFrame(draw); }
  map.on('move', schedule);
  map.on('resize', schedule);
  draw();
  return () => {
    disposed = true;
    if (frame) doc.defaultView.cancelAnimationFrame(frame);
    map.off('move', schedule);
    map.off('resize', schedule);
    for (const {label} of areas) label.remove();
    overlay?.remove();
  };
}

// Use the shared SVG projection for labels when WebGL is unavailable.
export function labelSvgAreas(svg, palette) {
  const doc = svg.ownerDocument, ns = 'http://www.w3.org/2000/svg';
  const occupied = [];
  const focus = svg.querySelector('[data-place-id="malaysia-focus"]');
  if (focus) occupied.push(focus.getBoundingClientRect());
  for (const group of svg.querySelectorAll('[data-place-id^="malaysia-area:"]')) {
    group.querySelector('circle')?.remove();
    group.setAttribute('role', 'img');
    const text = doc.createElementNS(ns, 'text');
    for (const [key, value] of Object.entries({'text-anchor':'middle', dy:'.35em', 'font-size':'12',
      'font-weight':'600', fill:palette.label, stroke:palette.halo, 'stroke-width':'3', 'paint-order':'stroke'}))
      text.setAttribute(key, value);
    text.textContent = group.getAttribute('aria-label');
    group.append(text);
    const box = text.getBoundingClientRect();
    if (occupied.some(b => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top))
      group.setAttribute('visibility', 'hidden');
    else occupied.push(box);
  }
}
