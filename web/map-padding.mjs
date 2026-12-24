// Space around the map that panels and the phone sheet leave visible.
export function sheetOverlap(container) {
  const dock = container.ownerDocument.querySelector('.agentic-panel-bottom-dock');
  if (!dock) return 0;
  const cRect = container.getBoundingClientRect(), dRect = dock.getBoundingClientRect();
  return dRect.height > 0 ? Math.max(0, Math.round(cRect.bottom - dRect.top)) : 0;
}
export function safePadding(container, {top = 36, right = 36, bottom = 36, left = 36}) {
  const maxX = Math.max(0, (container.clientWidth || 0) - 32);
  const maxY = Math.max(0, (container.clientHeight || 0) - 32);
  let l = left, r = right, t = top, b = bottom;
  if (l + r > maxX) { const s = maxX / (l + r || 1); l = Math.floor(l * s); r = Math.floor(r * s); }
  if (t + b > maxY) { const s = maxY / (t + b || 1); t = Math.floor(t * s); b = Math.floor(b * s); }
  return {top: t, right: r, bottom: b, left: l};
}
// While a route is drawn on a phone, the business card sits at the bottom of the visible map and
// scrolls inside this height, so the route always has the space above it.
const cardGap = 8;
export function phoneRouteCard(container) {
  const visible = container.clientHeight - sheetOverlap(container);
  if (visible <= 0 || !matchMedia('(max-width:768px)').matches) return null;
  return {bottom: visible - cardGap, height: Math.max(0, Math.round(visible * 0.45) - 2 * cardGap)};
}
export function walkPadding(container) {
  const card = phoneRouteCard(container);
  const covered = card ? container.clientHeight - card.bottom + card.height + cardGap : sheetOverlap(container);
  return safePadding(container, {top: 36, right: 48, bottom: 36 + covered, left: 36});
}
// Fit regional bounds into the largest visible part of the map when a shared
// floating panel overlaps it. The phone sheet is already included in the inset.
export function regionPadding(container) {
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
