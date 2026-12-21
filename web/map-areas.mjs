import {featureCentroid} from 'boundaries-owner';

// Keep the offline map's areas and labels available as individual DOM elements.
export function mountMapAreas(map, features) {
  const doc = map.getCanvasContainer().ownerDocument;
  const ns = 'http://www.w3.org/2000/svg';
  const overlay = doc.createElementNS(ns, 'svg');
  overlay.classList.add('directory-area-targets');
  overlay.setAttribute('aria-label', 'Singapore planning areas');
  const areas = features.map(feature => {
    const name = feature.properties.name;
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    const path = doc.createElementNS(ns, 'path');
    path.setAttribute('role', 'img');
    path.setAttribute('aria-label', name);
    overlay.append(path);
    const label = doc.createElement('span');
    label.className = 'directory-area-label';
    label.textContent = name;
    label.setAttribute('role', 'img');
    label.setAttribute('aria-label', name);
    return {polygons, path, label, center: featureCentroid(feature)};
  });
  map.getCanvasContainer().append(overlay, ...areas.map(area => area.label));
  let frame = 0, disposed = false;
  function draw() {
    frame = 0;
    if (disposed) return;
    const container = map.getContainer();
    overlay.setAttribute('width', String(container.clientWidth));
    overlay.setAttribute('height', String(container.clientHeight));
    overlay.setAttribute('viewBox', `0 0 ${container.clientWidth} ${container.clientHeight}`);
    const occupied = [];
    for (const {polygons, path, label, center} of areas) {
      const d = polygons.map(polygon => polygon.map(ring => ring.map((point, index) => {
        const p = map.project(point);
        return (index ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      }).join(' ') + ' Z').join(' ')).join(' ');
      path.setAttribute('d', d);
      const point = map.project(center);
      label.style.transform = `translate(-50%, -50%) translate(${point.x}px, ${point.y}px)`;
      const width = label.textContent.length * 7 + 12, height = 20;
      const box = {left: point.x - width / 2, right: point.x + width / 2,
        top: point.y - height / 2, bottom: point.y + height / 2};
      const visible = map.getZoom() >= 10 && box.left >= 0 && box.right <= container.clientWidth &&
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
    overlay.remove();
  };
}
