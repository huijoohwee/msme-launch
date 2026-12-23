// Load Malaysian POIs wherever the map viewport intersects Malaysia.
export function createMalaysiaPoiSession({review, getView, getState, onRegionalRows, setStatus}) {
  let fallback = null, timer = 0, request = 0, automatic = false, country;
  function clear() {
    fallback = null; automatic = false; ++request;
    clearTimeout(timer); onRegionalRows([], false);
  }
  function viewport() {
    const view = getView();
    if (!review?.malaysiaPoi || !getState().mapMode || !view) return;
    const bounds = view.bounds?.() ?? fallback?.bounds;
    if (!bounds) return;
    clearTimeout(timer);
    const token = ++request;
    timer = setTimeout(async () => {
      try {
        const [{intersection, loadMalaysiaPoi}, areas] = await Promise.all([
          import('./malaysia-poi.mjs'),
          country ??= import('./malaysia-areas.mjs').then(module => module.loadMalaysiaRegion())
            .catch(error => { country = null; throw error; }),
        ]);
        if (token !== request || !getState().mapMode) return;
        const visible = intersection(bounds, areas.bounds);
        if (!visible) { automatic = false; onRegionalRows([], false); return; }
        const result = await loadMalaysiaPoi(visible, areas.features, view.camera?.().zoom ?? fallback?.zoom ?? 10);
        if (token !== request || !getState().mapMode) return;
        automatic = Boolean(result.rows.length);
        onRegionalRows(result.rows, automatic);
        if (automatic) setStatus(result.rows.length + (result.offlineOverview
          ? ' Malaysian POIs from the offline overview. Reconnect for more.'
          : ' Malaysian POIs shown in this view. Zoom in for more.'));
      } catch (error) {
        if (token !== request) return;
        console.error('Malaysian POIs unavailable', error);
        setStatus('Malaysian POIs unavailable. Move the map to retry.');
      }
    }, 180);
  }
  return {clear, viewport, get automatic() { return automatic; },
    focus(region) { fallback = region; viewport(); }};
}
