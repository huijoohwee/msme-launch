export function createMapSession({
  $, el, button, rows, phone, shortlist, metadata, saveButton,
  walkingActions, profileLink, state, onDrawResults, onSyncBrowseUrl,
}) {
  const onlineToggle = $('online-map-toggle'), onlineState = $('online-map-state'), badgesToggle = $('map-badges-toggle');
  let mapView = null, mapPanel, loading = null, mapIssue = '';
  let pendingCamera = null, activeWalk = null, pendingWalkTo = null, showBadges = false;
  let nearbyState = {enabled: false, mode: 'walk'};
  let hoveredCardId = null, focusedCardId = null, pinPreviewId = null, wasOffline = false;

  badgesToggle?.addEventListener('click', () => {
    showBadges = !showBadges;
    badgesToggle.setAttribute('aria-pressed', String(showBadges));
    mapView?.setBadges?.(showBadges);
  });

  const syncCardPreview = () => mapView?.preview?.(state.mapMode ? (hoveredCardId ?? focusedCardId) : null);

  function setPinPreview(id) {
    pinPreviewId = id || null;
    for (const card of $('results').children) {
      card.toggleAttribute('data-preview', Boolean(pinPreviewId) && card.dataset.id === pinPreviewId);
    }
  }

  function syncFullMap() {
    $('workspace').classList.toggle('map-full', Boolean(state.mapMode && !phone.matches && state.fullMap));
    if (mapPanel?.toggle) {
      mapPanel.toggle.hidden = phone.matches;
      if (mapPanel.expanded !== state.fullMap) mapPanel.setExpanded(state.fullMap);
    }
  }

  function setFullMap(next) {
    state.fullMap = Boolean(next);
    syncFullMap();
    if (state.mapMode) mapView?.update(state.visible, state.selected, false);
  }

  // Close and Escape (ML-F28) do the same: clear the selection, then return focus to the map area filter or the pin.
  function dismissSelection() {
    const row = rows.find(item => item.id === state.selected);
    if (!row) return;
    choose(null);
    if (state.followMap && mapView.inView && !mapView.inView(row.coords)) $('map-area-filter').focus();
    else mapView.focusPin(row.id);
  }

  function pick(id, fromMap = false) {
    const row = state.visible.find(item => item.id === id && item.coords);
    if (activeWalk && activeWalk.fromId !== row?.id) { activeWalk = null; mapView?.setWalk(null); }
    state.selected = row?.id ?? null;
    for (const card of $('results').children) card.toggleAttribute('data-selected', card.dataset.id === state.selected);
    if (!mapPanel || !mapView) return;
    const detail = mapPanel.selection;
    detail.hidden = !row || !state.mapMode;
    if (detail.dataset.id !== (state.selected ?? '')) {
      nearbyState = {enabled: false, mode: nearbyState.mode};
      mapView?.setOverlay?.(null, false);
      detail.replaceChildren();
      detail.dataset.id = state.selected ?? '';
      if (row) {
        const info = el('div'); info.append(metadata(row), profileLink(row, 'row-title'));
        const actions = el('div', undefined, 'agentic-toolbar');
        actions.append(saveButton(shortlist, row), button('Show in list', 'agentic-toolbar-item', () => {
          if (state.fullMap) setFullMap(false);
          if (!document.getElementById('card-' + row.id)) { mapView.focusPin(row.id); onDrawResults(); }
          document.getElementById('card-' + row.id)?.querySelector('.row-title')?.focus();
        }), button('Close', 'agentic-toolbar-item', dismissSelection));
        const walks = mapView.online ? [] : [walkingActions({
          row, rows, mapView, getActiveWalk: () => activeWalk,
          onToggleWalk(walk) { activeWalk = activeWalk === walk ? null : walk; mapView.setWalk(activeWalk); onDrawResults(); return activeWalk; },
          getNearbyState: () => nearbyState,
          onChangeNearby(next, overlay) {
            nearbyState = next;
            if (overlay) activeWalk = null;
            mapView.setOverlay?.(overlay);
            onDrawResults();
          },
        })];
        detail.append(info, actions, ...walks);
      }
    }
    mapView?.update(state.visible, state.selected, !state.followMap);
    if (fromMap && row && !phone.matches && !state.fullMap) document.getElementById('card-' + row.id)?.scrollIntoView({block: 'nearest'});
    if (fromMap && row) detail.querySelector('a')?.focus({preventScroll: true});
  }

  function choose(id, fromMap) {
    pick(id, fromMap);
    if (state.mapMode) onSyncBrowseUrl(true);
  }

  function mapStatus(shown) {
    const located = state.visible.filter(row => row.coords).length;
    if (mapIssue) return mapIssue;
    if (!state.visible.length) return rows.length ? 'No locations match these filters.' : 'Locations appear here when a business is published.';
    if (!located) return state.followMap && mapView?.inView ? 'Turn off the map-area filter to see businesses without a location.' : 'These businesses have no published location. Browse them in the list.';
    const missing = state.visible.length - located;
    if (state.followMap && mapView?.inView) return shown.length + ' of ' + located + ' mapped businesses in view.' +
      (missing ? ' Turn off the map-area filter to include ' + missing + ' list-only ' + (missing === 1 ? 'business.' : 'businesses.') : '');
    const label = mapView?.renderer === 'svg' ? 'Offline directory · SVG fallback · ' : '';
    return label + located + ' mapped ' + (located === 1 ? 'business' : 'businesses') + (missing ? ' · ' + missing + ' in the list only.' : '.');
  }

  function syncOnline() {
    const off = !navigator.onLine || !$('connection').hidden;
    $('online-map').hidden = !mapView?.setOnline || Boolean(mapIssue);
    onlineToggle.disabled = off && onlineToggle.getAttribute('aria-pressed') !== 'true';
    if (off !== wasOffline) { wasOffline = off; onlineState.textContent = off ? 'Unavailable while you are offline.' : ''; }
  }

  function showOnline(on) {
    onlineToggle.setAttribute('aria-pressed', String(on));
    $('online-credit').hidden = !on;
    activeWalk = null;
    nearbyState = {enabled: false, mode: nearbyState.mode};
    delete mapPanel.selection.dataset.id; pick(state.selected); onDrawResults();
  }

  onlineToggle.addEventListener('click', () => {
    const on = onlineToggle.getAttribute('aria-pressed') !== 'true';
    onlineState.textContent = ''; $('online-credit').hidden = !on;
    mapView.setOnline(on, () => { showOnline(false); onlineState.textContent = 'The online map could not load. Showing the offline map.'; });
    showOnline(on);
  });

  async function loadMap() {
    if (!mapPanel) {
      const {createMapPanel} = await import('map-panel-owner');
      mapPanel = createMapPanel(document, {
        title: 'Launch locations', fitLabel: 'Fit locations', onFit: () => mapView?.fit(),
        credit: $('map-credit').content.cloneNode(true), onDismiss: dismissSelection,
        toggleLabel: 'Full map', expandedLabel: 'Show list', expanded: state.fullMap, onToggle: setFullMap,
      });
      mapPanel.element.id = 'map-panel';
      mapPanel.element.dataset.selectionTarget = 'directory.map';
      mapPanel.viewport.id = 'map';
      mapPanel.selection.id = 'selection';
      mapPanel.selection.setAttribute('aria-label', 'Selected business');
      mapPanel.status.id = 'map-state';
      mapPanel.status.textContent = 'Loading the neighbourhood map…';
      mapPanel.fit.disabled = true;
      syncFullMap();
      $('map-dock').append(mapPanel.element);
      $('map-loading').hidden = true;
    }
    if (!$('map-styles')?.sheet) await new Promise((resolve, reject) => {
      const sheet = document.createElement('link');
      sheet.id = 'map-styles'; sheet.rel = 'stylesheet'; sheet.href = new URL('./map-view.css', import.meta.url).href;
      sheet.onload = resolve; sheet.onerror = () => { sheet.remove(); reject(new Error('map-styles-unavailable')); };
      document.head.append(sheet);
    });
    const {openMap} = await import('./map.mjs');
    mapIssue = '';
    const view = openMap(mapPanel.viewport, choose, () => {
      mapIssue = 'Map data unavailable. Browse the same businesses in the list.';
      state.followMap = false; $('map-area-filter').hidden = true; onDrawResults();
      mapPanel.status.textContent = mapIssue;
    }, () => { if (state.mapMode && state.followMap && mapView && !pendingCamera) onDrawResults(); }, setPinPreview);
    if (showBadges) view.setBadges?.(true);
    if (view.walks.length) mapPanel.element.querySelector('.agentic-map-attribution').append($('walk-credit').content.cloneNode(true));
    return view;
  }

  async function refreshMap() {
    $('map-dock').hidden = !state.mapMode;
    if (!state.mapMode) { setPinPreview(null); syncCardPreview(); return; }
    try {
      loading ??= loadMap().catch(error => { loading = null; throw error; });
      mapView = await loading;
      if (!state.mapMode) return;
      mapPanel.fit.disabled = !state.visible.some(row => row.coords);
      if (pendingWalkTo) {
        activeWalk = mapView.walks.find(walk => walk.fromId === state.selected && walk.toId === pendingWalkTo) ?? null;
        nearbyState = {enabled: false, mode: nearbyState.mode};
        mapView.setWalk(activeWalk, !pendingCamera && Boolean(activeWalk)); pendingWalkTo = null;
        delete mapPanel.selection.dataset.id;
      }
      pick(state.selected);
      if (pendingCamera) { mapView.restoreCamera?.(pendingCamera); pendingCamera = null; }
      $('map-area-filter').hidden = !mapView.inView || Boolean(mapIssue);
      syncOnline(); syncCardPreview(); onDrawResults();
    } catch {
      state.followMap = false; pendingCamera = null; onDrawResults();
      (mapPanel?.status ?? $('map-loading')).textContent = 'Map unavailable. Browse the same businesses in the list.';
    }
  }

  $('results').addEventListener('focusin', event => {
    focusedCardId = event.target.closest?.('.row')?.dataset.id ?? null; syncCardPreview();
  });
  $('results').addEventListener('focusout', event => {
    focusedCardId = $('results').contains(event.relatedTarget) ? event.relatedTarget.closest?.('.row')?.dataset.id ?? null : null;
    syncCardPreview();
  });

  function positionMap() {
    if (phone.matches) $('workspace').prepend($('map-dock'));
    else document.querySelector('.side').prepend($('map-dock'));
    syncFullMap();
    if (state.mapMode) mapView?.update(state.visible, state.selected, !state.followMap);
  }

  return {
    pick, choose, refreshMap, syncFullMap, setFullMap, syncOnline, positionMap,
    canFilterByView: () => Boolean(mapView?.inView),
    hasMapIssue: () => Boolean(mapIssue),
    inView: coords => Boolean(mapView?.inView?.(coords)),
    hasActiveWalk: () => Boolean(activeWalk || nearbyState.enabled),
    resetBadges() {
      showBadges = false;
      badgesToggle?.setAttribute('aria-pressed', 'false');
      mapView?.setBadges?.(false);
    },
    hasPendingCamera: () => Boolean(pendingCamera),
    setPending(camera = null, walkTo = null) { pendingCamera = camera; pendingWalkTo = walkTo; },
    camera: () => (state.mapMode ? mapView?.camera?.() : null),
    walkTo: () => activeWalk?.toId,
    selectionContains: node => Boolean(mapPanel?.selection.contains(node)),
    panelFocusLink: () => (!mapPanel?.selection.hidden ? mapPanel?.selection.querySelector('a') : null),
    focusPin: id => mapView?.focusPin(id),
    updateTheme: () => mapView?.updateTheme(),
    setHoveredCard(id, clearOnlyFor = null) {
      if (clearOnlyFor && hoveredCardId !== clearOnlyFor) return;
      hoveredCardId = id; syncCardPreview();
    },
    syncResultCards(shown) {
      const ids = new Set(shown.map(row => row.id));
      if (hoveredCardId && !ids.has(hoveredCardId)) hoveredCardId = null;
      if (focusedCardId && !ids.has(focusedCardId)) focusedCardId = null;
    },
    applyCardAttributes() {
      for (const card of $('results').children) {
        card.toggleAttribute('data-selected', card.dataset.id === state.selected);
        card.toggleAttribute('data-preview', Boolean(pinPreviewId) && card.dataset.id === pinPreviewId);
      }
      syncCardPreview();
    },
    syncStatus(shown) {
      if (!mapPanel || !state.mapMode) return;
      const status = mapStatus(shown);
      if (mapPanel.status.textContent !== status) mapPanel.status.textContent = status;
    },
  };
}
