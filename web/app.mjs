import snapshot from 'edition-data';
import {mountDashboard} from './dashboard.mjs';
import {createDesignIcon} from 'design-icons';
import {createCalendarNavigator} from 'calendar-owner';
import {enhanceSelect} from 'dropdown-owner';
import {board, filterListings, sortListings, validDay} from '../src/launches.mjs';
import {examplePhrases, phraseFilters} from '../src/phrase.mjs';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks} from './selection-link.mjs';
import {mountFilterChips} from './filter-chips.mjs';
import {mountPhoneSheet} from './phone-sheet.mjs';
import {createShortlist, mountShortlistPanel, saveButton} from './shortlist.mjs';
import {createListingView, metadata, mountBriefForm, mountTheme, walkingActions} from './listing-view.mjs';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const link = (title, href, cls) => Object.assign(el('a', title, cls), {href});
const button = (title, cls, action) => {
  const node = el('button', title, cls); node.type = 'button'; node.addEventListener('click', action); return node;
};
const rows = snapshot.listings, links = createSelectionLinks(createRecordLinkCodec);
const edition = snapshot.sample ? 'Sample edition' : 'Local edition';
let boardDay = snapshot.day, sinceDay = '';
const boardCalendar = createCalendarNavigator(document, {
  label: 'Board date', value: boardDay, max: snapshot.day, showLabel: false, onSelect: selectBoardDay,
});
const sinceCalendar = createCalendarNavigator(document, {
  label: 'Launched since', value: sinceDay, max: snapshot.day, optional: true, showLabel: false,
  onSelect(day) { sinceDay = day; render(); syncBrowseUrl(); },
});
$('date-label').append(boardCalendar.element);
$('since-label').append(sinceCalendar.element);
function selectBoardDay(day) {
  const hash = day === snapshot.day ? '#board' : '#board/' + day;
  if (location.hash !== hash) history.pushState(null, '', hash);
  render();
}
const updateDashboard = mountDashboard(snapshot, selectBoardDay);
const [skipMain, skipList] = document.querySelectorAll('.skip');
const phone = matchMedia('(max-width:768px)');
let selected = null, mapMode = false, dirMode = false, mapView = null, loading = null, visible = [], route = 'board';
let followMap = false, savedOnly = false, fullMap = false, linkArea = false;
let pendingCamera = null, activeWalk = null, pendingWalkTo = null;
let hoveredCardId = null, focusedCardId = null, pinPreviewId = null, mapPanel, mapIssue = '';

// Each skip link moves focus itself: a plain #hash link would change the route (ML-F29).
skipMain.addEventListener('click', event => { event.preventDefault(); $('main').focus(); });
skipList.addEventListener('click', event => {
  event.preventDefault();
  if (fullMap) setFullMap(false);
  phoneSheet.reveal();
  $('results-title').focus();
});
const labelsFor = key => [...new Set(rows.map(r => r[key]))].sort();
for (const key of ['area', 'category']) for (const value of labelsFor(key)) $(key).add(new Option(value, value));
const shortlist = createShortlist(new Set(rows.map(row => row.id)));
mountShortlistPanel($('shortlist'), shortlist, rows, row => profileLink(row));
const filterMenus = ['area', 'category', 'sort'].map(id => enhanceSelect($(id)));
const savedToggle = $('saved-filter');
const syncSavedToggle = () => savedToggle.setAttribute('aria-pressed', String(savedOnly));
savedToggle.addEventListener('click', () => { savedOnly = !savedOnly; syncSavedToggle(); render(); });
shortlist.subscribe(() => { if (savedOnly) render(); });
const phraseLabels = {categories: labelsFor('category'), areas: labelsFor('area')};
const examples = $('phrase-examples');
for (const phrase of examplePhrases(rows)) examples.append(button(phrase, 'text-button', () => { $('search').value = phrase; applyPhrase(); $('search').focus(); }));
examples.hidden = !examples.children.length;
const chips = mountFilterChips($('filters'), key => {
  if (key === 'saved') { savedOnly = false; syncSavedToggle(); }
  else { if (key === 'area') linkArea = false; $(key).value = ''; }
  render(); syncBrowseUrl(); $('search').focus();
});
const phoneSheet = mountPhoneSheet(document.querySelector('.feed'), $('map-area-filter'), () => $('search').focus());
// A phrase such as "food & drink in tiong bahru" sets exact category and area labels. Other words stay as the name search.
function applyPhrase() {
  const parsed = phraseFilters($('search').value, phraseLabels);
  if (parsed.category || parsed.area) {
    if (parsed.category) $('category').value = parsed.category;
    if (parsed.area) { $('area').value = parsed.area; linkArea = false; }
    $('search').value = parsed.query;
  }
  examples.hidden = !examples.children.length || Boolean($('search').value);
  render(); syncBrowseUrl();
}
function browseState() {
  return {
    hash: browseHash(), filters: currentFilters(), selected, followMap,
    savedOnly, fullMap, sort: $('sort').value,
    camera: mapMode ? mapView?.camera?.() : null, walkTo: activeWalk?.toId,
  };
}
const browseHash = () => location.hash || '#board';
const primaryClick = event => !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
function currentFilters() {
  return {query: $('search').value, category: $('category').value, area: $('area').value, since: sinceDay};
}
function setFilters({query = '', category = '', area = '', since = ''}) {
  $('search').value = query;
  for (const [id, value] of [['category', category], ['area', area]]) {
    const select = $(id);
    select.value = [...select.options].some(option => option.value === value) ? value : '';
  }
  sinceDay = validDay(since) && since <= snapshot.day ? since : '';
  sinceCalendar.setValue(sinceDay);
  examples.hidden = !examples.children.length || Boolean(query);
}
function currentBrowseHash() {
  const view = mapMode ? 'map' : 'directory';
  const row = mapMode ? rows.find(item => item.id === selected) : null;
  const filters = currentFilters();
  const area = row ? row.area : (linkArea ? '' : filters.area);
  return links.href({view, listing: row?.id, area, category: filters.category, since: filters.since, q: filters.query});
}
function syncBrowseUrl(push = false) {
  if (!mapMode && !dirMode) return;
  const hash = currentBrowseHash();
  if (location.hash === hash) return;
  if (push) history.pushState(null, '', hash);
  else history.replaceState(history.state, '', hash);
}
function syncFullMap() {
  $('workspace').classList.toggle('map-full', Boolean(mapMode && !phone.matches && fullMap));
  if (mapPanel?.toggle) {
    mapPanel.toggle.hidden = phone.matches;
    if (mapPanel.expanded !== fullMap) mapPanel.setExpanded(fullMap);
  }
}
function setFullMap(next) {
  fullMap = Boolean(next);
  syncFullMap();
  if (mapMode) mapView?.update(visible, selected, false);
}
const syncCardPreview = () => mapView?.preview?.(mapMode ? (hoveredCardId ?? focusedCardId) : null);
function setPinPreview(id) {
  pinPreviewId = id || null;
  for (const card of $('results').children) card.toggleAttribute('data-preview', Boolean(pinPreviewId) && card.dataset.id === pinPreviewId);
}
$('results').addEventListener('focusin', event => {
  focusedCardId = event.target.closest?.('.row')?.dataset.id ?? null; syncCardPreview();
});
$('results').addEventListener('focusout', event => {
  focusedCardId = $('results').contains(event.relatedTarget) ? event.relatedTarget.closest?.('.row')?.dataset.id ?? null : null;
  syncCardPreview();
});

function profileLink(row, cls) {
  const anchor = link(row.name, '#listing/' + encodeURIComponent(row.id), cls);
  anchor.addEventListener('click', event => {
    if (!primaryClick(event)) return;
    const depth = history.state?.listingDepth || 0;
    const inListing = location.hash.startsWith('#listing/');
    const browse = inListing ? history.state?.browse : {
      ...browseState(), card: row.id, inPanel: Boolean(mapPanel?.selection.contains(anchor)),
    };
    if (!browse) return;
    event.preventDefault();
    if (!inListing) history.replaceState({...history.state, browse}, '');
    history.pushState({browse, listingDepth: depth + 1}, '', anchor.hash);
    render();
    $('heading').tabIndex = -1; $('heading').focus();
  });
  return anchor;
}
function browseReturnLink() {
  const {browse, listingDepth} = history.state ?? {};
  if (!browse || !listingDepth) return link('← Back to directory', '#directory');
  const name = browse.hash.startsWith('#map') ? 'map' : browse.hash.startsWith('#directory') ? 'directory' : 'launch board';
  const anchor = link('← Back to ' + name, browse.hash);
  anchor.addEventListener('click', event => {
    if (!primaryClick(event)) return;
    event.preventDefault();
    if (history.length > listingDepth) history.go(-listingDepth);
    else { history.replaceState({browse}, '', browse.hash); void enterRoute(true); }
  });
  return anchor;
}
function showOnMap(row) {
  linkArea = true; setFilters({area: row.area});
  location.hash = links.href({listing: row.id, area: row.area});
}
const listingView = createListingView({
  panel: $('listing'), heading: $('heading'), intro: $('intro'),
  snapshot, shortlist, profileLink, browseReturnLink, showOnMap,
});

// Close and Escape (ML-F28) do the same: clear the selection, then return focus to the map area filter or the pin.
function dismissSelection() {
  const row = rows.find(item => item.id === selected);
  if (!row) return;
  choose(null);
  if (followMap && mapView.inView && !mapView.inView(row.coords)) $('map-area-filter').focus();
  else mapView.focusPin(row.id);
}
function pick(id, fromMap = false) {
  const row = visible.find(item => item.id === id && item.coords);
  if (activeWalk && activeWalk.fromId !== row?.id) { activeWalk = null; mapView.setWalk(null); }
  selected = row?.id ?? null;
  for (const card of $('results').children) card.toggleAttribute('data-selected', card.dataset.id === selected);
  if (!mapPanel || !mapView) return;
  const detail = mapPanel.selection;
  detail.hidden = !row || !mapMode;
  if (detail.dataset.id !== (selected ?? '')) {
    detail.replaceChildren();
    detail.dataset.id = selected ?? '';
    if (row) {
      const info = el('div'); info.append(metadata(row), profileLink(row, 'row-title'));
      const actions = el('div', undefined, 'agentic-toolbar');
      actions.append(saveButton(shortlist, row), button('Show in list', 'agentic-toolbar-item', () => {
        if (fullMap) setFullMap(false);
        if (!document.getElementById('card-' + row.id)) { mapView.focusPin(row.id); drawResults(); }
        document.getElementById('card-' + row.id)?.querySelector('.row-title')?.focus();
      }), button('Close', 'agentic-toolbar-item', dismissSelection));
      const walks = mapView.online ? [] : [walkingActions({
        row, rows, mapView, getActiveWalk: () => activeWalk,
        onToggleWalk(walk) { activeWalk = activeWalk === walk ? null : walk; mapView.setWalk(activeWalk); drawResults(); return activeWalk; },
      })];
      detail.append(info, actions, ...walks);
    }
  }
  mapView?.update(visible, selected, !followMap);
  if (fromMap && row && !phone.matches && !fullMap) document.getElementById('card-' + row.id)?.scrollIntoView({block: 'nearest'});
  if (fromMap && row) detail.querySelector('a')?.focus({preventScroll: true});
}
function choose(id, fromMap) {
  pick(id, fromMap);
  if (mapMode) syncBrowseUrl(true);
}
function mapStatus(shown) {
  const located = visible.filter(row => row.coords).length;
  if (mapIssue) return mapIssue;
  if (!visible.length) return rows.length ? 'No locations match these filters.' : 'Locations appear here when a business is published.';
  if (!located) return followMap && mapView?.inView ? 'Turn off the map-area filter to see businesses without a location.' : 'These businesses have no published location. Browse them in the list.';
  const missing = visible.length - located;
  if (followMap && mapView?.inView) return shown.length + ' of ' + located + ' mapped businesses in view.' +
    (missing ? ' Turn off the map-area filter to include ' + missing + ' list-only ' + (missing === 1 ? 'business.' : 'businesses.') : '');
  const label = mapView?.renderer === 'svg' ? 'Offline directory · SVG fallback · ' : '';
  return label + located + ' mapped ' + (located === 1 ? 'business' : 'businesses') + (missing ? ' · ' + missing + ' in the list only.' : '.');
}
async function loadMap() {
  if (!mapPanel) {
    const {createMapPanel} = await import('map-panel-owner');
    mapPanel = createMapPanel(document, {
      title: 'Launch locations', fitLabel: 'Fit locations', onFit: () => mapView?.fit(),
      credit: $('map-credit').content.cloneNode(true), onDismiss: dismissSelection,
      toggleLabel: 'Full map', expandedLabel: 'Show list', expanded: fullMap, onToggle: setFullMap,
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
    followMap = false; $('map-area-filter').hidden = true; drawResults();
    mapPanel.status.textContent = mapIssue;
  }, () => { if (mapMode && followMap && mapView && !pendingCamera) drawResults(); }, setPinPreview);
  if (view.walks.length) mapPanel.element.querySelector('.agentic-map-attribution').append($('walk-credit').content.cloneNode(true));
  return view;
}
async function refreshMap() {
  $('map-dock').hidden = !mapMode;
  if (!mapMode) { setPinPreview(null); syncCardPreview(); return; }
  try {
    loading ??= loadMap().catch(error => { loading = null; throw error; });
    mapView = await loading;
    if (!mapMode) return;
    mapPanel.fit.disabled = !visible.some(row => row.coords);
    if (pendingWalkTo) {
      activeWalk = mapView.walks.find(walk => walk.fromId === selected && walk.toId === pendingWalkTo) ?? null;
      mapView.setWalk(activeWalk, false); pendingWalkTo = null;
      delete mapPanel.selection.dataset.id;
    }
    pick(selected);
    if (pendingCamera) { mapView.restoreCamera?.(pendingCamera); pendingCamera = null; }
    $('map-area-filter').hidden = !mapView.inView || Boolean(mapIssue);
    syncOnline(); syncCardPreview(); drawResults();
  } catch {
    followMap = false; pendingCamera = null; drawResults();
    (mapPanel?.status ?? $('map-loading')).textContent = 'Map unavailable. Browse the same businesses in the list.';
  }
}
// The online map (ML-F26) is the visitor's choice for this visit only: nothing stored, nothing in a link.
const onlineToggle = $('online-map-toggle'), onlineState = $('online-map-state');
let wasOffline = false;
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
  delete mapPanel.selection.dataset.id; pick(selected); drawResults();
}
onlineToggle.addEventListener('click', () => {
  const on = onlineToggle.getAttribute('aria-pressed') !== 'true';
  onlineState.textContent = ''; $('online-credit').hidden = !on;
  mapView.setOnline(on, () => { showOnline(false); onlineState.textContent = 'The online map could not load. Showing the offline map.'; });
  showOnline(on);
});
let resultKey = '';
function drawResults() {
  const limited = Boolean(mapMode && followMap && mapView?.inView);
  const useSaved = route !== 'board' && savedOnly;
  const filters = currentFilters();
  $('clear-filters').hidden = !(limited || useSaved || filters.query || filters.category || filters.area || (route !== 'board' && filters.since));
  const shown = limited ? visible.filter(row => mapView.inView(row.coords)) : visible;
  if (limited && selected && !activeWalk && !shown.some(row => row.id === selected)) pick(null);
  const empty = limited && visible.length && visible.every(row => !row.coords) ? 'Matching businesses have no published locations. Turn off the map-area filter to see them.' :
    limited && visible.length ? 'No businesses in this map area. Move the map, fit locations, or turn off the map-area filter.' :
    useSaved ? (shortlist.list().length ? 'No saved businesses match these filters.' : 'No saved businesses yet. Save a business to find it here.') :
    rows.length ? 'No launches match this date and these filters.' : 'The first approved launch will appear here.';
  const key = JSON.stringify([mapMode, shown.map(row => row.id), shown.length ? '' : empty]);
  if (key !== resultKey) {
    resultKey = key;
    const ids = new Set(shown.map(row => row.id));
    if (hoveredCardId && !ids.has(hoveredCardId)) hoveredCardId = null;
    if (focusedCardId && !ids.has(focusedCardId)) focusedCardId = null;
    $('results').replaceChildren(...shown.map(resultRow));
    if (!shown.length) $('results').append(el('p', empty, 'empty'));
    for (const card of $('results').children) {
      card.toggleAttribute('data-selected', card.dataset.id === selected);
      card.toggleAttribute('data-preview', Boolean(pinPreviewId) && card.dataset.id === pinPreviewId);
    }
    syncCardPreview();
  }
  if (mapPanel && mapMode) {
    const status = mapStatus(shown);
    if (mapPanel.status.textContent !== status) mapPanel.status.textContent = status;
  }
  const control = $('map-area-filter');
  if (control.getAttribute('aria-pressed') !== String(limited)) control.setAttribute('aria-pressed', String(limited));
}
function resultRow(row) {
  const card = el('article', undefined, 'row'); card.id = 'card-' + row.id; card.dataset.id = row.id;
  const mark = el('span', row.name.split(/\s+/).filter(word => /[\p{Letter}\p{Number}]/u.test(word)).slice(0, 2).map(word => [...word][0]).join(''), 'shop-mark');
  mark.setAttribute('aria-hidden', 'true');
  const info = el('div');
  info.append(metadata(row), profileLink(row, 'row-title'), el('p', row.summary), saveButton(shortlist, row));
  card.append(mark, info);
  if (mapMode) {
    if (row.coords) {
      card.addEventListener('pointerenter', () => { hoveredCardId = row.id; syncCardPreview(); });
      card.addEventListener('pointerleave', () => { if (hoveredCardId === row.id) { hoveredCardId = null; syncCardPreview(); } });
      info.append(button('Locate on map', 'text-button', () => { choose(row.id); mapView?.focusPin(row.id); }));
    } else info.append(el('small', 'List only · location unavailable'));
  }
  return card;
}
function areaIndex() {
  const box = $('overview'); box.replaceChildren();
  const areas = labelsFor('area');
  if (!areas.length) box.append(el('p', 'Neighbourhoods appear with the first approved openings.', 'empty'));
  for (const area of areas) {
    const node = button(area, 'area-link', () => { linkArea = false; setFilters({area}); location.hash = 'directory'; render(); syncBrowseUrl(); });
    node.dataset.area = area; node.append(createDesignIcon('ChevronDown')); box.append(node);
  }
}
function render() {
  const hash = location.hash.slice(1);
  const isListing = hash.startsWith('listing/'), isPack = hash === 'opening-pack';
  const archive = hash.startsWith('board/') ? hash.slice(6) : snapshot.day;
  boardDay = validDay(archive) && archive <= snapshot.day ? archive : snapshot.day;
  boardCalendar.setValue(boardDay);
  mapMode = hash === 'map' || hash.startsWith('map?');
  dirMode = hash === 'directory' || hash.startsWith('directory?');
  phoneSheet.setActive(mapMode);
  route = mapMode || dirMode || isListing ? 'directory' : 'board';
  const daily = route === 'board', useSaved = !daily && savedOnly;
  chips.update({category: $('category').value, area: $('area').value, saved: useSaved});
  phoneSheet.setFilters([$('category').value, $('area').value, useSaved ? 'Saved' : ''].filter(Boolean));
  $('planning-areas').hidden = !mapMode;
  $('map-area-filter').hidden = !mapMode || !mapView?.inView || Boolean(mapIssue);
  $('workspace').classList.toggle('map-workspace', mapMode);
  syncFullMap();
  const activeNav = isPack ? null : mapMode ? 'browse-map' : 'nav-' + route;
  for (const id of ['nav-board', 'nav-directory', 'browse-map']) {
    if (id === activeNav) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
  $('workspace').hidden = isListing || isPack; $('listing').hidden = !isListing; $('pack').hidden = !isPack;
  skipList.hidden = isListing || isPack;
  $('date-label').hidden = !daily; $('since-label').hidden = daily;
  $('sort-label').hidden = daily; savedToggle.hidden = daily;
  for (const menu of filterMenus) menu.refresh();
  listingView.clear();
  if (!daily) boardCalendar.close();
  if (daily || isListing) sinceCalendar.close();
  updateDashboard(daily && !isPack && !isListing ? boardDay : null);
  if (isPack) {
    boardCalendar.close(); sinceCalendar.close();
    $('heading').textContent = 'Launch with us'; $('intro').textContent = 'Concierge launch intake for independent Singapore businesses.';
    return;
  }
  if (isListing) { listingView.show(hash.slice(8)); return; }
  $('heading').textContent = daily ? 'Launch board' : mapMode ? 'Business map' : 'Business directory';
  $('intro').textContent = daily ? 'Singapore openings for the selected day, in alphabetical order.' : mapMode ? 'Explore mapped businesses and their neighbourhoods.' : 'Browse independent businesses by neighbourhood and category.';
  $('results-title').textContent = daily ? 'Daily launches' : 'Business listings';
  const ordered = daily ? board(rows, boardDay) : sortListings(rows, $('sort').value);
  const filters = currentFilters();
  if (daily) filters.since = '';
  else if (savedOnly) filters.savedIds = new Set(shortlist.list());
  visible = filterListings(ordered, filters);
  if (!visible.some(r => r.id === selected)) selected = null;
  for (const choice of $('overview').querySelectorAll('button')) {
    if (choice.dataset.area === $('area').value) choice.setAttribute('aria-current', 'true');
    else choice.removeAttribute('aria-current');
  }
  if (!mapMode || !pendingCamera) drawResults();
  return refreshMap();
}
const linkNotices = {withdrawn: 'That listing is no longer in this edition.', 'unknown-area': 'That area is not in this edition.'};
function applySelectionLink(oldHash = '') {
  const notice = $('link-notice'); notice.hidden = true;
  const h = location.hash;
  const onMap = h === '#map' || h.startsWith('#map?'), onDir = h === '#directory' || h.startsWith('#directory?');
  if (!onMap && !onDir) return;
  const found = links.resolve(h, rows, snapshot.day);
  if (found.status === 'none') {
    selected = null;
    if ((onDir && oldHash.startsWith('#directory?')) || (onMap && oldHash.startsWith('#map?') && !linkArea)) {
      linkArea = false; setFilters({});
    }
    return;
  }
  if (found.status !== 'ok') {
    history.replaceState(null, '', '#' + (found.view ?? (onDir ? 'directory' : 'map')));
    selected = null; linkArea = false; setFilters({});
    if (linkNotices[found.status]) { notice.textContent = linkNotices[found.status]; notice.hidden = false; }
    return;
  }
  linkArea = Boolean(found.row && !found.category && !found.since && !found.query);
  setFilters({area: found.area, category: found.category, since: found.since, query: found.query});
  selected = found.row?.id ?? null; followMap = false;
  pendingCamera = found.row?.coords ? {center: found.row.coords, zoom: 14, bearing: 0, pitch: 0} : null;
}
async function enterRoute(returning = false, browse = history.state?.browse, oldHash = '') {
  const restore = browse && browse.hash === browseHash();
  if (restore) {
    linkArea = false;
    setFilters(browse.filters); selected = browse.selected; followMap = browse.followMap === true;
    savedOnly = browse.savedOnly === true; fullMap = browse.fullMap === true; syncSavedToggle();
    if ([...$('sort').options].some(opt => opt.value === browse.sort)) $('sort').value = browse.sort;
    const onMap = browse.hash.startsWith('#map');
    pendingCamera = onMap ? browse.camera : null; pendingWalkTo = onMap ? browse.walkTo : null;
  } else applySelectionLink(oldHash);
  await render();
  if (!restore) syncBrowseUrl();
  if (returning && restore && browse.hash === browseHash()) {
    const card = $('card-' + browse.card)?.querySelector('.row-title');
    const pinLink = browse.inPanel && !mapPanel?.selection.hidden && mapPanel?.selection.querySelector('a');
    (pinLink || card || $('search')).focus();
  }
}
mountBriefForm($('brief-form'), $('brief-status'));
$('search').addEventListener('input', applyPhrase);
$('map-area-filter').addEventListener('click', () => { followMap = !followMap; render(); });
$('clear-filters').addEventListener('click', () => {
  if (mapMode) followMap = false;
  savedOnly = false; linkArea = false; syncSavedToggle();
  $('sort').value = 'launch';
  setFilters({since: route === 'board' ? sinceDay : ''});
  render(); syncBrowseUrl(); $('search').focus();
});
let planningAreasLoad;
$('planning-areas').addEventListener('toggle', () => {
  if (!$('planning-areas').open || planningAreasLoad) return;
  const host = $('planning-areas-table');
  planningAreasLoad = import('./planning-areas.mjs').then(({mountPlanningAreas}) => mountPlanningAreas(host))
    .catch(error => {
      const status = document.createElement('p');
      status.setAttribute('role', 'status'); status.textContent = error.message;
      host.shadowRoot?.replaceChildren(status);
      if (!host.shadowRoot) host.replaceChildren(status);
      planningAreasLoad = undefined;
    });
});
$('area').addEventListener('change', () => { linkArea = false; render(); syncBrowseUrl(); });
$('category').addEventListener('change', () => { render(); syncBrowseUrl(); });
$('sort').addEventListener('change', render);
window.addEventListener('hashchange', event => {
  const oldHash = new URL(event.oldURL).hash;
  void enterRoute(oldHash.startsWith('#listing/'), undefined, oldHash);
});
const reloadKey = 'msme-launch.browse.' + location.pathname;
window.addEventListener('pagehide', () => {
  try {
    if ($('workspace').hidden) sessionStorage.removeItem(reloadKey);
    else sessionStorage.setItem(reloadKey, JSON.stringify(browseState()));
  } catch { /* Browsing still works when tab storage is unavailable. */ }
});
function reloadBrowse() {
  try {
    const saved = sessionStorage.getItem(reloadKey);
    sessionStorage.removeItem(reloadKey);
    if (saved && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
      const state = JSON.parse(saved);
      if (state?.hash === browseHash() && ['query', 'category', 'area', 'since'].every(key => typeof state.filters?.[key] === 'string')) return state;
    }
  } catch { /* Fall back to the current history entry. */ }
}
function positionMap() {
  if (phone.matches) $('workspace').prepend($('map-dock'));
  else document.querySelector('.side').prepend($('map-dock'));
  syncFullMap();
  if (mapMode) mapView?.update(visible, selected, !followMap);
}
positionMap(); phone.addEventListener('change', positionMap);
mountTheme($('theme'), () => mapView?.updateTheme());
areaIndex(); void enterRoute(false, reloadBrowse());
if ('serviceWorker' in navigator) {
  const workers = navigator.serviceWorker;
  let controlled = Boolean(workers.controller);
  workers.addEventListener('controllerchange', () => {
    if (controlled) location.reload();
    controlled = Boolean(workers.controller);
  });
  workers.register('./sw.js').catch(() => {
    $('connection').hidden = false; $('connection').textContent = 'Offline saving is unavailable in this browser.';
  });
}
async function connection() {
  let online = navigator.onLine;
  if (online) try { online = (await fetch('./health.json', {cache: 'no-store'})).ok; } catch { online = false; }
  $('connection').hidden = online;
  if (!online) $('connection').textContent = 'Offline · Showing the saved ' + edition.toLowerCase() + ' for ' + snapshot.day + '.';
  syncOnline();
}
window.addEventListener('online', connection); window.addEventListener('offline', connection); void connection();

const toolHost = document.modelContext ?? navigator.modelContext;
if (toolHost?.registerTool) import('./tools.mjs').then(m => m.register(toolHost, snapshot)).catch(error => console.error('WebMCP registration unavailable', error));
