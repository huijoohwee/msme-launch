// Coordinate viewport requests and discard results from superseded camera positions.
export function createMalaysiaPoiSession({review, getView, getState, isRegionFocused, onRegionalRows, setStatus}) {
  let region = null, timer = 0, request = 0, autoTimer = 0, automatic = false, country;
  function clear() {
    region = null; automatic = false; ++request;
    clearTimeout(timer); clearTimeout(autoTimer); onRegionalRows([], false);
  }
  function schedule() {
    const view = getView();
    if (!review?.malaysiaPoi || !region || !getState().mapMode || !view) return;
    clearTimeout(timer);
    const token = ++request, current = region;
    timer = setTimeout(async () => {
      const {intersection, loadMalaysiaPoi} = await import('./malaysia-poi.mjs');
      const bounds = intersection(current.bounds, view.bounds?.() ?? current.bounds);
      if (!bounds) { onRegionalRows([], true); return; }
      try {
        const result = await loadMalaysiaPoi(bounds, current.feature ?? current.features, view.camera?.().zoom ?? current.zoom);
        if (token !== request || !getState().mapMode) return;
        onRegionalRows(result.rows, true);
        setStatus(result.rows.length + (result.offlineOverview ? ' Malaysian POIs from the offline overview. Reconnect for more.' : ' Malaysian POIs shown in this view. Zoom in for more.'));
      } catch (error) {
        if (token !== request) return;
        console.error('Malaysian POIs unavailable', error);
        setStatus('Malaysian POIs unavailable. Move the map to retry.');
      }
    }, 180);
  }
  function nearby([x,y]) {
    return x >= 95 && x <= 120 && y >= 0 && y <= 8 &&
      !(x >= 103.55 && x <= 104.15 && y >= 1.15 && y <= 1.5);
  }
  function viewport() {
    const view = getView();
    if (!review?.malaysiaPoi || !getState().mapMode) return;
    if (!isRegionFocused() && view?.camera) {
      if (!nearby(view.camera().center)) {
        clearTimeout(autoTimer);
        if (automatic) clear();
        return;
      }
      if (!automatic) {
        clearTimeout(autoTimer);
        autoTimer = setTimeout(async () => {
          try {
            country ??= await (await import('./malaysia-areas.mjs')).loadMalaysiaRegion();
            if (isRegionFocused() || !getState().mapMode || !nearby(view.camera().center)) return;
            automatic = true; region = country; onRegionalRows([], true); schedule();
          } catch (error) { console.error('Malaysia viewport unavailable', error); }
        }, 180);
      }
    }
    schedule();
  }
  return {clear, viewport, get automatic() { return automatic; },
    focus(next) { region = next; automatic = false; onRegionalRows([], true); schedule(); }};
}
