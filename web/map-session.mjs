import {unitRoster} from './venue-units.mjs';
export function createMapSession({
  $, el, button, rows, phone, shortlist, metadata, saveButton, review,
  walkingActions, profileLink, state, onDrawResults, onSyncBrowseUrl,
}) {
  const onlineToggle = $('online-map-toggle'), onlineState = $('online-map-state'), badgesToggle = $('map-badges-toggle');
  let mapView = null, mapPanel, loading = null, mapIssue = '', reachOverlay = null, reachLegend;
  let pendingCamera = null, activeWalk = null, pendingWalkTo = null, showBadges = false;
  let nearbyState = {enabled: false, mode: 'walk'};
  let hoveredCardId = null, focusedCardId = null, pinPreviewId = null, wasOffline = false;
  let phoneFitTimer = 0, phoneSelectionRoomTimer = 0, phoneFitDone = false, autoFit = false, mapInitialized = false;
  let selectionEdge = null, selectionFrame = 0, selectionPlacement = null, compactSelection = null;
  let needsPhoneSelectionRoom = false;

  function cancelPhoneFit() {
    if (!autoFit && phoneFitTimer) { clearTimeout(phoneFitTimer); phoneFitTimer = 0; phoneFitDone = true; }
  }

  function setSelectionEdgeVisible(visible) {
    selectionEdge?.svg.setAttribute('visibility', visible ? 'visible' : 'hidden');
  }

  function syncSelectionEdge() {
    selectionFrame = 0;
    setSelectionEdgeVisible(false);
    if (!mapPanel || !selectionEdge || mapPanel.selection.hidden || !state.selected || !state.mapMode) {
      selectionPlacement = null;
      return;
    }
    const viewport = mapPanel.viewport;
    const width = viewport.clientWidth, height = viewport.clientHeight;
    if (!width || !height) return;
    const targets = viewport.querySelectorAll('.agentic-map-marker[data-id], [data-place-id]');
    const target = [...targets].find(node => node.dataset.id === state.selected || node.dataset.placeId === state.selected);
    if (!target || target.hidden) {
      setSelectionEdgeVisible(false);
      mapPanel.selection.style.left = '12px';
      mapPanel.selection.style.top = '12px';
      return;
    }
    const bounds = viewport.getBoundingClientRect(), pinBounds = target.getBoundingClientRect();
    const pinX = pinBounds.left + pinBounds.width / 2 - bounds.left;
    const pinY = pinBounds.top + pinBounds.height / 2 - bounds.top;
    const panel = mapPanel.selection;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    let visibleHeight = height;
    if (phone.matches) {
      const sheet = document.querySelector('.feed');
      const sheetBounds = sheet?.getBoundingClientRect();
      if (sheetBounds && sheetBounds.top > bounds.top && sheetBounds.top < bounds.bottom) {
        visibleHeight = clamp(sheetBounds.top - bounds.top, 0, height);
      }
    }
    if (compactSelection && (phone.matches || compactSelection.id !== state.selected ||
        compactSelection.width !== width || compactSelection.height !== visibleHeight)) {
      panel.style.inlineSize = ''; compactSelection = null;
    }
    const panelWidth = panel.offsetWidth, panelHeight = panel.offsetHeight, gap = phone.matches ? 54 : 36;
    if (!panelWidth || !panelHeight) return;
    const inset = phone.matches ? 8 : 12;
    const maxLeft = Math.max(inset, width - panelWidth - inset);
    const maxTop = Math.max(inset, visibleHeight - panelHeight - inset);
    const rightLeft = pinX + gap;
    const leftLeft = pinX - gap - panelWidth;
    const markers = [...viewport.querySelectorAll('.agentic-map-marker[data-id], .agentic-map-group > .agentic-map-marker--group')]
      .filter(marker => !marker.hidden).map(marker => {
        const rect = marker.getBoundingClientRect();
        return {x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height,
          group: marker.classList.contains('agentic-map-marker--group')};
      });
    const groups = markers.filter(marker => marker.group);
    if (compactSelection && !groups.length) {
      panel.style.inlineSize = ''; compactSelection = null; selectionPlacement = null;
      queueSelectionEdge();
      return;
    }
    const overlaps = (candidate, nodes) => nodes.reduce((count, marker) => count + Number(
      marker.x < candidate.left + panelWidth && marker.x + marker.width > candidate.left &&
      marker.y < candidate.top + panelHeight && marker.y + marker.height > candidate.top), 0);
    const centeredTop = clamp(pinY - panelHeight / 2, inset, maxTop);
    const candidates = [];
    const preferredSide = pinX < width / 2 ? 'right' : 'left';
    if (rightLeft >= inset && rightLeft <= maxLeft) candidates.push({left: rightLeft, top: centeredTop, side: 'right'});
    if (leftLeft >= inset && leftLeft <= maxLeft) candidates.push({left: leftLeft, top: centeredTop, side: 'left'});
    const centeredLeft = clamp((width - panelWidth) / 2, inset, maxLeft);
    const hasVerticalRoom = visibleHeight >= panelHeight + inset * 2;
    if (hasVerticalRoom) {
      candidates.push({left: centeredLeft, top: clamp(pinY + gap, inset, maxTop), side: 'below'});
      candidates.push({left: centeredLeft, top: clamp(pinY - gap - panelHeight, inset, maxTop), side: 'above'});
    }
    for (const left of [inset, maxLeft]) for (const top of [inset, maxTop])
      candidates.push({left, top, side: 'corner'});
    const preferredVerticalSide = pinY < visibleHeight / 2 ? 'below' : 'above';
    const preferredSideFor = side => side === 'below' || side === 'above' ? preferredVerticalSide : preferredSide;
    const coversSelected = candidate => pinX + pinBounds.width / 2 + 4 > candidate.left &&
      pinX - pinBounds.width / 2 - 4 < candidate.left + panelWidth &&
      pinY + pinBounds.height / 2 + 4 > candidate.top &&
      pinY - pinBounds.height / 2 - 4 < candidate.top + panelHeight;
    candidates.sort((a, b) => Number(coversSelected(a)) - Number(coversSelected(b)) ||
      overlaps(a, groups) - overlaps(b, groups) || overlaps(a, markers) - overlaps(b, markers) ||
      Number(a.side !== preferredSideFor(a.side)) - Number(b.side !== preferredSideFor(b.side)));
    const old = selectionPlacement;
    const stable = old && old.id === state.selected && Math.abs(old.pinX - pinX) < 1 && Math.abs(old.pinY - pinY) < 1 &&
      old.width === width && old.visibleHeight === visibleHeight && old.panelWidth === panelWidth && old.panelHeight === panelHeight &&
      old.left >= inset && old.left <= maxLeft && old.top >= inset && old.top <= maxTop && !coversSelected(old) &&
      overlaps(old, groups) <= overlaps(candidates[0], groups);
    const candidate = stable ? old : candidates[0];
    if (!phone.matches && !compactSelection && panelWidth > 240 && overlaps(candidate, groups)) {
      panel.style.inlineSize = 'min(15rem, calc(100% - 1rem))';
      compactSelection = {id: state.selected, width, height: visibleHeight};
      selectionPlacement = null;
      queueSelectionEdge();
      return;
    }
    // When the panel and selected pin cannot both fit, keep the pin reachable.
    if (!phone.matches && (coversSelected(candidate) || compactSelection && overlaps(candidate, groups))) {
      if (panel.parentElement === viewport) {
        panel.style.width = panelWidth + 'px';
        panel.dataset.selectionLayout = 'docked';
        mapPanel.element.insertBefore(panel, mapPanel.status);
      }
      selectionPlacement = null;
      setSelectionEdgeVisible(false);
      return;
    }
    if (panel.dataset.selectionLayout === 'docked') {
      delete panel.dataset.selectionLayout;
      panel.style.width = '';
      viewport.append(panel);
      queueSelectionEdge();
      return;
    }
    const {left, top} = candidate;
    selectionPlacement = {id: state.selected, pinX, pinY, width, visibleHeight, panelWidth, panelHeight, left, top};
    panel.style.left = Math.round(left) + 'px';
    panel.style.top = Math.round(top) + 'px';
    const panelBounds = panel.getBoundingClientRect();
    const edgeX = clamp(pinX, panelBounds.left - bounds.left, panelBounds.right - bounds.left);
    const edgeY = clamp(pinY, panelBounds.top - bounds.top, panelBounds.bottom - bounds.top);
    const dx = edgeX - pinX, dy = edgeY - pinY, distance = Math.hypot(dx, dy) || 1;
    const bend = Math.min(22, distance * 0.22);
    const controlX = (pinX + edgeX) / 2 - dy / distance * bend;
    const controlY = (pinY + edgeY) / 2 + dx / distance * bend;
    selectionEdge.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    selectionEdge.path.setAttribute('d', `M ${pinX} ${pinY} Q ${controlX} ${controlY} ${edgeX} ${edgeY}`);
    const insidePanel = pinX >= panelBounds.left - bounds.left && pinX <= panelBounds.right - bounds.left &&
      pinY >= panelBounds.top - bounds.top && pinY <= panelBounds.bottom - bounds.top;
    setSelectionEdgeVisible(!insidePanel && pinX >= 0 && pinY >= 0 && pinX <= width && pinY <= height);
    const selectedMarker = target.closest('.maplibregl-marker');
    for (const marker of viewport.querySelectorAll('.maplibregl-marker')) marker.style.zIndex = '';
    if (selectedMarker) selectedMarker.style.zIndex = '4';
  }

  function queueSelectionEdge() {
    if (!selectionFrame) selectionFrame = window.requestAnimationFrame(syncSelectionEdge);
  }

  function makeSelectionRoom() {
    if (!needsPhoneSelectionRoom) return;
    if (!phone.matches || !mapPanel || mapPanel.selection.hidden) { needsPhoneSelectionRoom = false; return; }
    const sheet = document.querySelector('.feed');
    if (!sheet?.dataset.agenticSheetPosition) return;
    if (sheet.dataset.agenticSheetPosition === 'collapsed') { needsPhoneSelectionRoom = false; return; }
    const viewportTop = mapPanel.viewport.getBoundingClientRect().top;
    const visibleHeight = sheet.getBoundingClientRect().top - viewportTop;
    if (mapPanel.selection.scrollHeight <= visibleHeight - 24) { needsPhoneSelectionRoom = false; return; }
    const listToggle = document.querySelector('.phone-bar > button[aria-expanded="true"]');
    if (listToggle) { listToggle.click(); needsPhoneSelectionRoom = false; }
  }

  function queuePhoneSelectionRoom() {
    if (!needsPhoneSelectionRoom || phoneSelectionRoomTimer) return;
    phoneSelectionRoomTimer = window.setTimeout(() => {
      phoneSelectionRoomTimer = 0;
      makeSelectionRoom();
      queueSelectionEdge();
    }, 0);
  }

  function mountSelectionOverlay() {
    if (!mapPanel || selectionEdge) return;
    const doc = mapPanel.viewport.ownerDocument;
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.classList.add('agentic-map-selection-edge');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('visibility', 'hidden');
    svg.setAttribute('focusable', 'false');
    svg.append(path);
    selectionEdge = {svg, path};
    mapPanel.selection.dataset.agenticMapSelectionOverlay = 'true';
    mapPanel.selection.classList.add('agentic-panel-card');
    mapPanel.viewport.append(svg, mapPanel.selection);
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => { makeSelectionRoom(); queueSelectionEdge(); });
      observer.observe(mapPanel.viewport);
      observer.observe(mapPanel.selection);
      const sheet = document.querySelector('.feed');
      if (sheet) observer.observe(sheet);
    }
  }

  function fitPhoneMap() {
    if (!phone.matches || !state.mapMode || !mapView || phoneFitDone) return;
    clearTimeout(phoneFitTimer);
    phoneFitTimer = window.setTimeout(() => {
      phoneFitTimer = 0;
      if (!phone.matches || !state.mapMode) return;
      mapView?.fit?.();
      phoneFitDone = true;
    }, 250);
  }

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

  function scrollResultIntoView(id) {
    const list = $('results'), card = document.getElementById('card-' + id);
    if (!card || !list.contains(card)) return;
    const item = card.getBoundingClientRect(), frame = list.getBoundingClientRect();
    if (item.top < frame.top || item.height > frame.height) list.scrollTop += item.top - frame.top;
    else if (item.bottom > frame.bottom) list.scrollTop += item.bottom - frame.bottom;
  }

  function pick(id, fromMap = false, keepList = false) {
    const row = state.visible.find(item => item.id === id && item.coords);
    const restoredSelection = Boolean(row && state.selected === row.id);
    if (activeWalk && activeWalk.fromId !== row?.id) { activeWalk = null; mapView?.setWalk(null); }
    state.selected = row?.id ?? null;
    if (state.selected) cancelPhoneFit();
    needsPhoneSelectionRoom = Boolean(row && !keepList && state.mapMode && phone.matches && (fromMap || restoredSelection));
    for (const card of $('results').children) card.toggleAttribute('data-selected', card.dataset.id === state.selected);
    if (!mapPanel || !mapView) return;
    const detail = mapPanel.selection;
    detail.hidden = !row || !state.mapMode || keepList;
    detail.classList.toggle('agentic-selection-outline', !detail.hidden);
    if (detail.dataset.id !== (state.selected ?? '')) {
      nearbyState = {enabled: false, mode: nearbyState.mode};
      mapView?.setOverlay?.(null, false);
      detail.replaceChildren();
      detail.dataset.id = state.selected ?? '';
      if (row) {
        const info = el('div'); info.append(metadata(row), profileLink(row, 'row-title'));
        const actions = el('div', undefined, 'agentic-toolbar agentic-map-selection-actions');
        actions.append(saveButton(shortlist, row), button('Show in list', 'agentic-toolbar-item', () => {
          if (state.fullMap) setFullMap(false);
          if (!document.getElementById('card-' + row.id)) {
            mapView.focusPin(row.id);
            onDrawResults();
          }
          if (phone.matches) {
            needsPhoneSelectionRoom = false;
            if (phoneSelectionRoomTimer) {
              clearTimeout(phoneSelectionRoomTimer);
              phoneSelectionRoomTimer = 0;
            }
            mapPanel.selection.hidden = true;
            setSelectionEdgeVisible(false);
            document.querySelector('.phone-bar > button[aria-expanded="false"]')?.click();
          }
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
        detail.append(info, actions);
        if (row.units) {
          const roster = unitRoster(row, profileLink);
          roster.addEventListener('toggle', () => {
            if (roster.open && !detail.hidden) detail.scrollTop += roster.getBoundingClientRect().top - detail.getBoundingClientRect().top - 6;
          });
          detail.append(roster);
        }
        detail.append(...walks);
      }
    }
    makeSelectionRoom();
    mapView?.update(state.visible, state.selected, !state.followMap && (autoFit || !mapInitialized));
    if (mapView) mapInitialized = true;
    queueSelectionEdge();
    queuePhoneSelectionRoom();
    if (fromMap && row && !phone.matches && !state.fullMap) scrollResultIntoView(row.id);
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
    if (review) return state.followMap && mapView?.inView ? shown.length + ' of ' + located + ' venues in view.' :
      located + (located === 1 ? ' mapped venue.' : ' mapped venues.');
    const missing = state.visible.length - located;
    if (state.followMap && mapView?.inView) return shown.length + ' of ' + located + ' mapped businesses in view.' +
      (missing ? ' Turn off the map-area filter to include ' + missing + ' list-only ' + (missing === 1 ? 'business.' : 'businesses.') : '');
    const label = mapView?.renderer === 'svg' ? 'Offline directory · SVG fallback · ' : '';
    return label + located + ' mapped ' + (located === 1 ? 'business' : 'businesses') + (missing ? ' · ' + missing + ' in the list only.' : '.');
  }

  function syncOnline() {
    const off = !navigator.onLine || !$('connection').hidden;
    $('online-map').hidden = Boolean(review) || !mapView?.setOnline || Boolean(mapIssue);
    onlineToggle.disabled = Boolean(review) || off && onlineToggle.getAttribute('aria-pressed') !== 'true';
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
        title: review ? 'Venue locations' : 'Launch locations', fitLabel: 'Fit locations', onFit: () => mapView?.fit(),
        credit: $('map-credit').content.cloneNode(true), onDismiss: dismissSelection,
        selectionTarget: 'directory.selection',
        toggleLabel: 'Full map', expandedLabel: 'Show list', expanded: state.fullMap, onToggle: setFullMap,
      });
      mapPanel.element.id = 'map-panel';
      mapPanel.element.dataset.selectionTarget = 'directory.map';
      mapPanel.viewport.id = 'map';
      for (const type of ['pointerdown', 'keydown']) mapPanel.viewport.addEventListener(type, () => {
        if (!autoFit) { cancelPhoneFit(); phoneFitDone = true; }
      });
      mapPanel.selection.id = 'selection';
      mapPanel.selection.setAttribute('aria-label', 'Selected business');
      const autoFitButton = button('Auto-fit', 'agentic-toolbar-item', () => {
        autoFit = !autoFit;
        autoFitButton.setAttribute('aria-pressed', String(autoFit));
        cancelPhoneFit();
        if (autoFit) mapView?.fit();
      });
      autoFitButton.setAttribute('aria-label', 'Automatic map fitting');
      autoFitButton.setAttribute('aria-pressed', 'false');
      autoFitButton.title = 'Automatically fit locations when filters change';
      mapPanel.fit.before(autoFitButton);
      mountSelectionOverlay();
      reachLegend = el('div', undefined, 'reach-map-legend');
      for (const [name,kind] of [['Origin','origin'],['Walking reach','walk'],['Rail stops','rail'],['Venues','venue']])
        reachLegend.append(el('span', name, 'reach-key-' + kind));
      reachLegend.hidden = !reachOverlay;
      mapPanel.status.before(reachLegend);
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
    }, () => {
      queueSelectionEdge();
      if (state.mapMode && state.followMap && mapView && !pendingCamera) {
        onDrawResults();
      }
    }, setPinPreview);
    if (showBadges) view.setBadges?.(true);
    view.setReach?.(reachOverlay);
    if (view.walks.length) mapPanel.element.querySelector('.agentic-map-attribution').append($('walk-credit').content.cloneNode(true));
    return view;
  }

  async function refreshMap() {
    $('map-dock').hidden = !state.mapMode;
    if (!state.mapMode) { setPinPreview(null); syncCardPreview(); return; }
    try {
      const hasPendingCamera = Boolean(pendingCamera);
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
      // A filter refresh after Show in list must leave the sheet open for continued input.
      // A pin click or a navigation with a pending camera selects the map again.
      const keepList = phone.matches && !hasPendingCamera && mapPanel.selection.hidden &&
        mapPanel.selection.dataset.id === state.selected;
      pick(state.selected, false, keepList);
      if (pendingCamera) { mapView.restoreCamera?.(pendingCamera); pendingCamera = null; }
      $('map-area-filter').hidden = !mapView.inView || Boolean(mapIssue);
      syncOnline(); syncCardPreview(); onDrawResults();
      if (phone.matches && state.selected && !mapPanel.selection.hidden) {
        needsPhoneSelectionRoom = true;
        queuePhoneSelectionRoom();
      }
      if (!hasPendingCamera && !activeWalk) fitPhoneMap();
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
    if (state.mapMode) {
      if (phone.matches) {
        phoneFitDone = mapInitialized && !autoFit;
        if (phoneFitDone && phoneFitTimer) { clearTimeout(phoneFitTimer); phoneFitTimer = 0; }
      }
      mapView?.update(state.visible, state.selected, !state.followMap && autoFit);
      fitPhoneMap();
      if (phone.matches && state.selected) {
        needsPhoneSelectionRoom = true;
        queuePhoneSelectionRoom();
      }
    }
  }

  return {
    pick, choose, refreshMap, syncFullMap, setFullMap, syncOnline, positionMap,
    setReach(value) {
      if (value === reachOverlay) return;
      cancelPhoneFit();
      reachOverlay = value;
      if (reachLegend) reachLegend.hidden = !value;
      mapView?.setReach?.(value, autoFit);
    },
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
        card.toggleAttribute('data-agentic-map-card', Boolean(state.mapMode));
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
