import {createMalaysiaPoiSession} from './malaysia-poi-session.mjs';
import {createDesignIcon, updatePanelControlGroup} from 'design-icons';
import {menuOptionClassName} from 'menu-owner';
import {journeySection} from './listing-view.mjs';
import {phoneRouteCard} from './map-padding.mjs';
import {mountGeoViewChoices} from './map-view-choices.mjs';
import {mountMapFilterOptions, setMapOptionChecked} from './toolbar-controls.mjs';
export function createMapSession({
  $, el, button, rows, phone, shortlist, metadata, saveButton, mapPlaces,
  walkingActions, profileLink, state, onRegionalRows, onDrawResults, onSyncBrowseUrl, onGroup, onShowList, onPanelRequest,
}) {
  const badgesToggle = $('map-badges-toggle');
  let mapView = null, mapPanel, loading = null, mapIssue = '', reachOverlay = null, reachLegend;
  let pendingCamera = null, activeWalk = null, pendingWalkTo = null, showBadges = false;
  let hoveredCardId = null, focusedCardId = null, pinPreviewId = null;
  let phoneFitTimer = 0, phoneFitDone = false, autoFit = false, mapInitialized = false;
  let selectionEdge = null, selectionFrame = 0, selectionPlacement = null, compactSelection = null;
  let viewChoices = null, viewNotice = '', malaysiaRequest = 0, regionFocused = false;
  let listOffered = false, cardPressed = false, followRoute = true, routeBottom = 0;
  const poi = createMalaysiaPoiSession({mapPlaces, getView:() => mapView, getState:() => state,
    onRegionalRows, setStatus:text => { if (mapPanel) mapPanel.status.textContent = text; }});
  function cancelPhoneFit() {
    if (!autoFit && phoneFitTimer) { clearTimeout(phoneFitTimer); phoneFitTimer = 0; phoneFitDone = true; }
  }
  function setSelectionEdgeVisible(visible) {
    selectionEdge?.svg.setAttribute('visibility', visible ? 'visible' : 'hidden');
  }
  function syncSelectionEdge() {
    selectionFrame = 0;
    if (cardPressed) return;
    setSelectionEdgeVisible(false);
    if (!mapPanel || !selectionEdge || mapPanel.selection.hidden || !state.selected || !state.mapMode) {
      selectionPlacement = null;
      return;
    }
    const viewport = mapPanel.viewport;
    const width = viewport.clientWidth, height = viewport.clientHeight;
    if (!width || !height) return;
    const panel = mapPanel.selection, route = activeWalk && phoneRouteCard(viewport), oldLimit = panel.style.maxBlockSize;
    panel.style.maxBlockSize = route ? route.height + 'px' : '';
    // The screen changed under a drawn route. A map the reader has moved stays where they put it.
    if (route && routeBottom && routeBottom !== route.bottom && followRoute) mapView.fitWalk();
    routeBottom = route ? route.bottom : 0;
    const targets = viewport.querySelectorAll('.agentic-map-marker[data-id], [data-place-id]');
    const target = [...targets].find(node => node.dataset.id === state.selected || node.dataset.placeId === state.selected);
    if (!target || target.hidden) {
      panel.style.left = '12px'; panel.style.top = (route ? route.bottom - panel.offsetHeight : 12) + 'px';
      return;
    }
    const bounds = viewport.getBoundingClientRect(), pinBounds = target.getBoundingClientRect();
    const pinX = pinBounds.left + pinBounds.width / 2 - bounds.left;
    const pinY = pinBounds.top + pinBounds.height / 2 - bounds.top;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    if (compactSelection && (route || compactSelection.id !== state.selected ||
        compactSelection.width !== width || compactSelection.height !== height)) {
      panel.style.inlineSize = ''; compactSelection = null;
    }
    const panelWidth = panel.offsetWidth, panelHeight = panel.offsetHeight, gap = phone.matches ? 54 : 36;
    if (!panelWidth || !panelHeight) return;
    const inset = phone.matches ? 8 : 12;
    const maxLeft = Math.max(inset, width - panelWidth - inset);
    const maxTop = Math.max(inset, height - panelHeight - inset);
    const rightLeft = pinX + gap;
    const leftLeft = pinX - gap - panelWidth;
    const markers = [...viewport.querySelectorAll('.agentic-map-marker[data-id], .agentic-map-group > .agentic-map-marker--group')]
      .filter(marker => !marker.hidden).map(marker => {
        const rect = marker.getBoundingClientRect();
        return {x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height,
          group: marker.classList.contains('agentic-map-marker--group')};
      });
    const groups = markers.filter(marker => marker.group);
    const controls = [...viewport.querySelectorAll('.maplibregl-ctrl-group button')]
      .filter(control => control.getClientRects().length).map(control => {
        const rect = control.getBoundingClientRect();
        return {x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height};
      });
    if (compactSelection && !(compactSelection.reason === 'controls' ? controls.length : groups.length)) {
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
    const hasVerticalRoom = height >= panelHeight + inset * 2;
    if (hasVerticalRoom) {
      candidates.push({left: centeredLeft, top: clamp(pinY + gap, inset, maxTop), side: 'below'});
      candidates.push({left: centeredLeft, top: clamp(pinY - gap - panelHeight, inset, maxTop), side: 'above'});
    }
    for (const left of [inset, maxLeft]) for (const top of [inset, maxTop])
      candidates.push({left, top, side: 'corner'});
    const preferredVerticalSide = pinY < height / 2 ? 'below' : 'above';
    const preferredSideFor = side => side === 'below' || side === 'above' ? preferredVerticalSide : preferredSide;
    const coversSelected = candidate => pinX + pinBounds.width / 2 + 4 > candidate.left &&
      pinX - pinBounds.width / 2 - 4 < candidate.left + panelWidth &&
      pinY + pinBounds.height / 2 + 4 > candidate.top &&
      pinY - pinBounds.height / 2 - 4 < candidate.top + panelHeight;
    candidates.sort((a, b) => Number(coversSelected(a)) - Number(coversSelected(b)) ||
      overlaps(a, controls) - overlaps(b, controls) ||
      overlaps(a, groups) - overlaps(b, groups) || overlaps(a, markers) - overlaps(b, markers) ||
      Number(a.side !== preferredSideFor(a.side)) - Number(b.side !== preferredSideFor(b.side)));
    const old = selectionPlacement;
    const stable = old && old.id === state.selected && Math.abs(old.pinX - pinX) < 1 && Math.abs(old.pinY - pinY) < 1 &&
      old.width === width && old.height === height && old.panelWidth === panelWidth && old.panelHeight === panelHeight &&
      old.left >= inset && old.left <= maxLeft && old.top >= inset && old.top <= maxTop && !coversSelected(old) &&
      overlaps(old, controls) <= overlaps(candidates[0], controls) &&
      overlaps(old, groups) <= overlaps(candidates[0], groups);
    const candidate = route ? {left: centeredLeft, top: maxTop} : stable ? old : candidates[0];
    const coversControls = !route && overlaps(candidate, controls);
    if (!compactSelection && panelWidth > 240 && (coversControls || !phone.matches && overlaps(candidate, groups))) {
      panel.style.inlineSize = 'min(15rem, calc(100% - 1rem))';
      compactSelection = {id: state.selected, width, height, reason: coversControls ? 'controls' : 'groups'};
      selectionPlacement = null;
      queueSelectionEdge();
      return;
    }
    // A small phone map can leave only a narrow gap between a pin and the zoom controls.
    if (phone.matches && coversControls && compactSelection?.reason === 'controls' && !compactSelection.narrow) {
      panel.style.inlineSize = 'min(12rem, calc(100% - 1rem))';
      compactSelection.narrow = true;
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
    selectionPlacement = {id: state.selected, pinX, pinY, width, height, panelWidth, panelHeight, left, top};
    panel.style.left = Math.round(left) + 'px';
    panel.style.top = Math.round(top) + 'px';
    if (route && panel.style.maxBlockSize !== oldLimit) panel.querySelector('.agentic-map-routes [aria-pressed="true"], .walk-actions [aria-pressed="true"]')?.scrollIntoView({block: 'nearest'});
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
    // Beside a route, the line from the pin to the card would read as part of the route.
    setSelectionEdgeVisible(!route && !insidePanel && pinX >= 0 && pinY >= 0 && pinX <= width && pinY <= height);
    const selectedMarker = target.closest('.maplibregl-marker');
    for (const marker of viewport.querySelectorAll('.maplibregl-marker')) marker.style.zIndex = '';
    if (selectedMarker) selectedMarker.style.zIndex = '4';
  }
  function queueSelectionEdge() {
    if (!selectionFrame) selectionFrame = window.requestAnimationFrame(syncSelectionEdge);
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
    // A card that moves between press and release loses the tap. A touch click can follow its release.
    mapPanel.selection.addEventListener('pointerdown', () => { cardPressed = true; });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => cardPressed &&
      window.setTimeout(() => { cardPressed = false; queueSelectionEdge(); }, 50), true);
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(queueSelectionEdge);
      observer.observe(mapPanel.viewport);
      observer.observe(mapPanel.selection);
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
    setMapOptionChecked(badgesToggle, showBadges);
    mapView?.setBadges?.(showBadges);
  });
  const syncCardPreview = () => mapView?.preview?.(state.mapMode ? (hoveredCardId ?? focusedCardId) : null);
  function setPinPreview(id) {
    pinPreviewId = id || null;
    for (const card of $('results').children) {
      card.toggleAttribute('data-preview', Boolean(pinPreviewId) && card.dataset.id === pinPreviewId);
    }
  }
  // Return focus to the Map menu when the selected pin has moved out of view.
  function dismissSelection() {
    const row = rows.find(item => item.id === state.selected);
    if (!row) return;
    choose(null);
    if (state.followMap && mapView.inView && !mapView.inView(row.coords)) $('browse-map').focus();
    else mapView.focusPin(row.id);
  }
  function scrollResultIntoView(id) {
    const list = document.querySelector('.feed'), card = document.getElementById('card-' + id);
    if (!card || !list.contains(card) || !list.getClientRects().length) return;
    const item = card.getBoundingClientRect(), frame = list.getBoundingClientRect();
    if (item.top < frame.top || item.height > frame.height) list.scrollTop += item.top - frame.top;
    else if (item.bottom > frame.bottom) list.scrollTop += item.bottom - frame.bottom;
  }
  function showSelection(show) {
    const detail = mapPanel.selection;
    detail.hidden = !show;
    detail.classList.toggle('agentic-selection-outline', show);
    if (show) detail.dataset.agenticSelected = 'true'; else delete detail.dataset.agenticSelected;
  }
  function pick(id, fromMap = false) {
    const row = state.visible.find(item => item.id === id && item.coords);
    if (mapPanel?.selection.dataset.id !== (row?.id ?? '')) mapView?.setStreets?.(null);
    if (activeWalk && activeWalk.fromId !== row?.id) { activeWalk = null; mapView?.setWalk(null); }
    state.selected = row?.id ?? null;
    if (state.selected) cancelPhoneFit();
    for (const card of $('results').children) card.toggleAttribute('data-selected', card.dataset.id === state.selected);
    if (!mapPanel || !mapView) return;
    const detail = mapPanel.selection;
    showSelection(Boolean(row && state.mapMode));
    if (detail.dataset.id !== (state.selected ?? '')) {
      detail.replaceChildren();
      detail.dataset.id = state.selected ?? '';
      if (row) {
        const header = el('header', undefined, 'agentic-panel-header');
        const controls = el('section', undefined, 'agentic-panel-control-group');
        controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Panel controls');
        updatePanelControlGroup(controls, {actions: {close: dismissSelection}});
        header.append(el('h3', 'Venue', 'agentic-panel-title'), controls);
        const info = el('div'); info.append(metadata(row), profileLink(row, 'row-title'));
        const actions = el('div', undefined, 'agentic-toolbar agentic-map-selection-actions');
        actions.append(saveButton(shortlist, row), button('Show in list', 'agentic-toolbar-item', () => {
          if (!document.getElementById('card-' + row.id)) {
            mapView.focusPin(row.id);
            onDrawResults();
          }
          void onShowList(row.id);
        }));
        const walkOptions = {row, rows, mapView, getActiveWalk: () => activeWalk, getVisible: () => state.visible,
          onToggleWalk(walk) { activeWalk = activeWalk === walk ? null : walk; followRoute = true; mapView.setWalk(activeWalk); queueSelectionEdge(); detail.dispatchEvent(new Event('walkchange')); onDrawResults(); return activeWalk; }};
        detail.append(header, info, actions, walkingActions(walkOptions), journeySection(walkOptions));
      }
    }
    detail.dispatchEvent(new Event('placeschange'));
    mapView?.update(state.visible, state.selected, !regionFocused && !poi.automatic && !state.followMap && (autoFit || !mapInitialized));
    if (mapView) mapInitialized = true;
    queueSelectionEdge();
    if (fromMap && row && !phone.matches) scrollResultIntoView(row.id);
    if (fromMap && row) detail.querySelector('a')?.focus({preventScroll: true});
  }
  function choose(id, fromMap) {
    pick(id, fromMap);
    if (state.mapMode) onSyncBrowseUrl(true);
  }
  function mapStatus(shown) {
    const located = state.visible.filter(row => row.coords).length;
    if (mapIssue) return mapIssue;
    if (viewNotice) return viewNotice;
    if (!state.visible.length) return state.daily ? 'No mapped launches on this date.' : rows.length ? 'No locations match these filters.' : 'Locations appear here when a business is published.';
    if (!located) return state.followMap && mapView?.inView ? 'Turn off the map-area filter to see venues without a location.' : 'These venues have no published location. Browse them in the list.';
    const missing = state.visible.length - located;
    if (state.followMap && mapView?.inView) return shown.length + ' of ' + located + ' venues in view.' +
      (missing ? ' Turn off the map-area filter to include ' + missing + ' list-only ' + (missing === 1 ? 'venue.' : 'venues.') : '');
    return located + (located === 1 ? ' mapped venue' : ' mapped venues') + (missing ? ' · ' + missing + ' in the list only.' : '.') +
      (mapView?.renderer === 'svg' ? ' Offline directory · SVG fallback.' : '');
  }
  function syncOnline() {
    const off = !navigator.onLine || $('connection').hasAttribute('data-offline');
    viewChoices?.sync(mapView?.viewId ?? 'offline-directory', !mapView?.setView || mapIssue ? 'Needs WebGL in this browser' : off ? 'Needs a connection' : '');
  }
  function showView() {
    syncOnline(); pick(state.selected); onDrawResults();
  }
  function selectView(id) {
    if (!mapView?.setView || mapView.viewId === id) return;
    viewNotice = '';
    mapView.setView(id, () => {
      viewNotice = 'The online map could not load. Showing the offline map.';
      showView();
    });
    showView();
  }

  async function loadMap() {
    if (!mapPanel) {
      const {createMapPanel} = await import('map-panel-owner');
      mapPanel = createMapPanel(document, {
        title: 'Venue locations', fitLabel: 'Fit locations', onFit: () => mapView?.fit(),
        credit: document.createDocumentFragment(), onDismiss: dismissSelection,
        selectionTarget: 'directory.selection',
      });
      mapPanel.element.id = 'map-panel';
      mapPanel.element.dataset.selectionTarget = 'directory.map';
      mapPanel.viewport.id = 'map';
      for (const type of ['pointerdown', 'keydown']) mapPanel.viewport.addEventListener(type, event => {
        if (!mapPanel.selection.contains(event.target)) followRoute = false;
        if (!autoFit) { cancelPhoneFit(); phoneFitDone = true; }
      });
      mapPanel.selection.id = 'selection';
      mapPanel.selection.setAttribute('aria-label', 'Selected business');
      const autoFitButton = button('Auto-fit', 'agentic-toolbar-item', () => {
        autoFit = !autoFit;
        autoFitButton.setAttribute('aria-checked', String(autoFit));
        cancelPhoneFit();
        if (autoFit) mapView?.fit();
      });
      autoFitButton.setAttribute('aria-label', 'Automatic map fitting');
      autoFitButton.setAttribute('aria-checked', 'false');
      autoFitButton.title = 'Automatically fit locations when filters change';
      const options = document.getElementById('map-options-popup');
      autoFitButton.setAttribute('role', 'menuitemcheckbox'); mapPanel.fit.setAttribute('role', 'menuitem');
      autoFitButton.prepend(createDesignIcon('Maximize2'));
      autoFitButton.className = mapPanel.fit.className = menuOptionClassName(false);
      viewChoices = mountGeoViewChoices(options, {onSelect: selectView});
      options.append(autoFitButton, mapPanel.fit);
      if (!options.hidden && document.activeElement === $('browse-map')) autoFitButton.focus({preventScroll:true});
      mountMapFilterOptions(options);
      // The Info tab holds every credit, so the map keeps its height.
      mapPanel.element.querySelector('.agentic-map-attribution').remove();
      mountSelectionOverlay();
      reachLegend = el('div', undefined, 'reach-map-legend');
      for (const [name,kind] of [['Origin','origin'],['Walking reach','walk'],['Rail stops','rail'],['Venues','venue']])
        reachLegend.append(el('span', name, 'reach-key-' + kind));
      reachLegend.hidden = !reachOverlay;
      mapPanel.status.before(reachLegend);
      mapPanel.status.id = 'map-state';
      mapPanel.status.textContent = 'Loading the neighbourhood map…';
      mapPanel.fit.disabled = true;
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
      poi.viewport();
      if (state.mapMode && state.followMap && mapView && !pendingCamera) {
        onDrawResults();
      }
    }, setPinPreview, onGroup);
    if (showBadges) view.setBadges?.(true);
    view.setReach?.(reachOverlay);
    if (view.walks.length) $('info-map-credit').append($('walk-credit').content.cloneNode(true));
    return view;
  }

  async function refreshMap() {
    $('map-dock').hidden = !state.mapMode;
    if (!state.mapMode) { setPinPreview(null); syncCardPreview(); return; }
    try {
      loading ??= loadMap().catch(error => { loading = null; throw error; });
      mapView = await loading;
      if (!state.mapMode) return;
      const camera = pendingCamera, hasPendingCamera = Boolean(camera);
      pendingCamera = null;
      mapPanel.fit.disabled = !state.visible.some(row => row.coords);
      if (pendingWalkTo) {
        activeWalk = mapView.walks.find(walk => walk.fromId === state.selected && walk.toId === pendingWalkTo) ?? null;
        followRoute = !camera; mapView.setWalk(activeWalk, !camera && Boolean(activeWalk)); pendingWalkTo = null;
        delete mapPanel.selection.dataset.id;
      }
      pick(state.selected);
      if (camera) mapView.restoreCamera?.(camera);
      $('map-area-filter').hidden = !mapView.inView || Boolean(mapIssue);
      syncOnline(); syncCardPreview(); onDrawResults(); poi.viewport();
      if (!hasPendingCamera && !activeWalk) fitPhoneMap();
    } catch {
      state.followMap = false; pendingCamera = null; onDrawResults();
      if (!mapPanel) $('map-options-popup').textContent = 'Map controls unavailable.';
      (mapPanel?.status ?? $('map-loading')).textContent = 'Map unavailable. Browse the same businesses in the list.';
      if (!mapView && !listOffered) { listOffered = true; onPanelRequest(true); }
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
    if (state.mapMode) {
      if (phone.matches) {
        phoneFitDone = mapInitialized && !autoFit;
        if (phoneFitDone && phoneFitTimer) { clearTimeout(phoneFitTimer); phoneFitTimer = 0; }
      }
      mapView?.update(state.visible, state.selected, !regionFocused && !poi.automatic && !state.followMap && autoFit);
      fitPhoneMap();
    }
  }

  async function focusMalaysia(stateName, districtName, constituencyName) {
    const token = ++malaysiaRequest;
    const overview = ['Singapore', 'West Malaysia', 'East Malaysia'].includes(stateName);
    try {
      const [view, areas] = await Promise.all([
        loading ??= loadMap().catch(error => { loading = null; throw error; }), import('./malaysia-areas.mjs'),
      ]);
      const region = stateName === 'Singapore' ? view.singaporeOverview() : overview
        ? await areas.loadMalaysiaOverview(stateName) : await areas.loadMalaysiaRegion(stateName, districtName, constituencyName);
      if (token !== malaysiaRequest || !state.mapMode) return;
      if (view.online) selectView('offline-directory');
      cancelPhoneFit(); phoneFitDone = true; regionFocused = true;
      view.focusRegion(region);
      if (phone.matches && stateName !== 'Singapore') onPanelRequest(false);
      poi.focus(region);
      if (overview) void view.selectBoundary();
      else view.selectBoundary('Malaysia', region.level,
        constituencyName ?? districtName ?? stateName ?? 'Malaysia', constituencyName || districtName ? stateName : '');
    } catch (error) {
      console.error('Map region unavailable', error);
      if (token === malaysiaRequest) (mapPanel?.status ?? $('map-loading')).textContent = 'Map region unavailable. Try again.';
    }
  }
  function focusSingapore(name, region) {
    ++malaysiaRequest;
    if (regionFocused) { mapView?.focusRegion(null); regionFocused = false; }
    if (name) void mapView?.selectBoundary('Singapore', 2, name, region);
    else void mapView?.selectBoundary();
    poi.focus(mapView?.singaporeOverview());
  }

  return {
    focusMalaysia, focusSingapore, focusOverview: name => focusMalaysia(name),
    pick, choose, refreshMap, syncOnline, positionMap,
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
    hasActiveWalk: () => Boolean(activeWalk),
    resetBadges() {
      showBadges = false;
      setMapOptionChecked(badgesToggle, false);
      mapView?.setBadges?.(false);
    },
    hasPendingCamera: () => Boolean(pendingCamera),
    setPending(camera = null, walkTo = null) { pendingCamera = camera; pendingWalkTo = walkTo; },
    camera: () => (state.mapMode ? mapView?.camera?.() : null),
    walkTo: () => mapView?.walks.includes(activeWalk) ? activeWalk.toId : undefined,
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
