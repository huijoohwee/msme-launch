import snapshot from 'edition-data';
import {hydrateDesignIcons} from 'design-icons';
import {SELECTION_TARGET_ATTRIBUTE} from 'annotation-targets-owner';
import {createCalendarNavigator} from 'calendar-owner';
import {mountBoardDates} from './board-dates.mjs';
import {mountInfoPanel} from './info-panel.mjs';
import {addServiceTabs} from './service-tabs.mjs';
import {mountBrowseFilters, setMapOptionChecked} from './toolbar-controls.mjs';
import {board, sortListings, validDay} from '../src/launches.mjs';
import {readFilter, setFilter, removeFilter, filterWithSelections} from './filter-values.mjs';
import {examplePhrases, phraseFilters} from '../src/phrase.mjs';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks, migrateTransitHash, bindListingTargets, reconcileListingTargets} from './selection-link.mjs';
import {mountCategoryChips} from './category-chips.mjs';
import {mountFilterChips} from './filter-chips.mjs';
import {createShortlist, mountShortlistPanel, saveButton} from './shortlist.mjs';
import {createListingView, metadata, mountBriefForm, mountTheme, walkingActions} from './listing-view.mjs';
import {createMapSession} from './map-session.mjs';
import {mountTravel} from './travel.mjs';
import {readMalaysiaSelections} from './malaysia-saved.mjs';
import {createRegionalListings} from './regional-listings.mjs';
import {$, el, link, button} from './dom.mjs';
// One layout serves every output. It shows what the edition holds and never asks which edition it is in (E4).
hydrateDesignIcons(document);
// The agent tools keep the edition itself. The map adds Malaysian places to its own list as it moves.
const toolEdition = {...snapshot, listings: [...snapshot.listings]}, rows = snapshot.listings, links = createSelectionLinks(createRecordLinkCodec);
if (snapshot.mapPlaces) rows.push(...readMalaysiaSelections().filter((row, i, all) => all.findIndex(other => other.id === row.id) === i));
const hasUnits = rows.some(row => row.units), hasDates = rows.some(row => row.day), hasCoordinates = rows.some(row => row.coords);
const landing = location.hash ? null : rows.find(row => row.id === snapshot.landing);
mountInfoPanel(snapshot);
// A server that answers chat, social posts, the agent tools and the deal review says so in the build data. On a phone the panel covers the map, so a map link closes it.
const serviceTabs = snapshot.services ? addServiceTabs($('shortlist'), {onMap: () => { if (phone.matches) listingView.closePanel(); },
  place: () => rows.find(row => row.id === listingView.currentId) ?? rows.find(row => row.id === state.selected),
  centre: () => mapSession.camera()?.center ?? null}) : null;
const reachPanel = Object.assign(el('div', 'Loading travel-time controls…', 'transit-filter'), {hidden: true});
let reachView, routeRevision = 0, sinceDay = '', groupIds = null, panelShown = false;
$('filters').after(reachPanel);
const reachReady = (snapshot.transit ? import('transit-preview') : Promise.resolve(null)).then(module => {
  const rail = module?.createRailReach(rows, next => reachView?.set(next, true));
  if (rail) $('info-map-credit').before(...rail.information);
  reachView = mountTravel(reachPanel, rows, () => { render(); syncBrowseUrl(); }, () => rows.find(row => row.id === state.selected), rail);
  reachView.bindNavigation(currentFilters);
}).catch(error => {
  reachPanel.textContent = 'Travel-time filter unavailable. The listings remain available.';
  console.error(error);
});
const boardDates = mountBoardDates($('board-dates'), snapshot.day, day => {
  const hash = day === snapshot.day ? '#board' : '#board/' + day;
  if (location.hash !== hash) history.pushState(null, '', hash);
  render();
});
const sinceCalendar = createCalendarNavigator(document, {
  label: 'Launched since', value: sinceDay, max: snapshot.day, optional: true, showLabel: false,
  onSelect(day) { sinceDay = day; render(); syncBrowseUrl(); },
});
$('since-label').append(sinceCalendar.element);
const sinceField = sinceCalendar.element.querySelector('input');
if (sinceField) sinceField.id = sinceField.name = 'since-month';
if (hasUnits) {
  $('search').closest('label').firstChild.textContent = 'Find a venue or stall ';
  $('search').placeholder = 'Name, unit, address or postal code';
}
const [skipMain, skipList] = document.querySelectorAll('.skip');
const phone = matchMedia('(max-width:768px)');
// mapMode is true whenever the map and list are on screen. daily narrows both to one board date.
const state = {selected: null, mapMode: false, daily: false, visible: [], followMap: false, savedOnly: false, linkArea: false};
// Each skip link moves focus itself: a plain #hash link would change the route (ML-F29).
skipMain.addEventListener('click', event => { event.preventDefault(); $('main').focus(); });
skipList.addEventListener('click', event => { event.preventDefault(); void listingView.showVenues(); });
const labelsFor = key => [...new Set(rows.map(r => r[key]))].sort();
for (const key of ['area', 'category']) for (const value of labelsFor(key)) $(key).add(new Option(value, value));
const validListingIds = new Set(rows.map(row => row.id));
const shortlist = createShortlist(validListingIds);
const regional = createRegionalListings({rows, validIds:validListingIds, shortlist, enabled:snapshot.mapPlaces,
  addCategory(category) {
    if (![...$('category').options].some(option => option.value === category)) $('category').add(new Option(category, category));
  }, render});
const {onRows:onRegionalRows, onComparisonChange} = regional; mountShortlistPanel($('shortlist'), shortlist, rows, row => profileLink(row));
const filterMenus = mountBrowseFilters({state, mapSession:() => mapSession, render, reachPanel, planning:snapshot.planningAreas,
  example:examplePhrases(rows, 1)[0]});
const categoryChips = mountCategoryChips($('filters'), $('category'));
const shortlistFilter = $('shortlist-filter');
const syncShortlistFilter = () => shortlistFilter.setAttribute('aria-pressed', String(state.savedOnly));
shortlistFilter.addEventListener('click', () => { state.savedOnly = !state.savedOnly; syncShortlistFilter(); render(); });
shortlist.subscribe(() => { regional.persist(); if (state.savedOnly) render(); });
const phraseLabels = {categories: labelsFor('category'), areas: labelsFor('area')};
const chips = mountFilterChips($('filters'), (key, value) => {
  if (key === 'saved') { state.savedOnly = false; syncShortlistFilter(); }
  else { if (key === 'area') state.linkArea = false; removeFilter($(key), value); }
  render(); syncBrowseUrl(); (key === 'saved' ? $('shortlist-toggle') : document.querySelector('[data-filter-control="' + key + '"]'))?.focus();
});
// A phrase such as "food & drink in tiong bahru" sets exact category and area labels. Other words stay as the name search.
function applyPhrase() {
  const parsed = phraseFilters($('search').value, phraseLabels);
  if (parsed.category || parsed.area) {
    if (parsed.category) $('category').value = parsed.category;
    if (parsed.area) { $('area').value = parsed.area; state.linkArea = false; }
    $('search').value = parsed.query;
  }
  render(); syncBrowseUrl();
}
const browseState = () => ({
  hash: browseHash(), filters: currentFilters(), selected: state.selected, followMap: state.followMap,
  savedOnly: state.savedOnly, sort: $('sort').value, camera: mapSession.camera(), walkTo: mapSession.walkTo(),
});
const browseHash = () => location.hash || '#map';
const primaryClick = event => !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
const currentFilters = () => ({query: $('search').value, category: readFilter($('category')), area: readFilter($('area')), since: sinceDay});
const hasOption = (select, value) => [...select.options].some(option => option.value === value);
function setFilters({query = '', category = '', area = '', since = ''}) {
  $('search').value = query;
  setFilter($('category'), category); setFilter($('area'), area);
  sinceDay = validDay(since) && since <= snapshot.day ? since : '';
  sinceCalendar.setValue(sinceDay);
}
function currentBrowseHash() {
  const row = rows.find(item => item.id === state.selected);
  const filters = currentFilters();
  const reach = reachView?.state;
  const walk = reach?.mode === 'walk';
  const area = walk || Array.isArray(filters.area) ? filters.area : row ? row.area : (state.linkArea ? '' : filters.area);
  return links.href({view: 'map', listing: row?.id, area, category: filters.category, since: filters.since, q: filters.query,
    from: walk ? undefined : reach?.origin, minutes: reach?.minutes, at: reach?.time,
    walk: walk ? reach.origin : undefined, radius: walk ? reach.radius : undefined});
}
function syncBrowseUrl(push = false) {
  serviceTabs?.placeChanged();
  if (location.hash.startsWith('#listing/') || state.daily || !state.mapMode) return;
  const hash = currentBrowseHash();
  if (location.hash === hash) return;
  if (push) history.pushState(null, '', hash);
  else history.replaceState(history.state, '', hash);
}
function stationLink({access}) {
  if (!access) return el('p','No stop within 1.5 km in this network.','unit-note');
  const at=snapshot.transit.kind==='schedule'?'08:00':undefined;
  const walk=access.meters+' m direct · about '+access.minutes+' min on foot';
  return link('Start at '+access.name+' ('+access.id+') · '+walk,links.href({view:'map',from:access.id,minutes:30,at}),'transit-link');
}
function profileLink(row, cls, {locate = false} = {}) {
  const anchor = link(row.name, locate && row.coords ? links.href({listing:row.id, area:row.area}) : '#listing/' + encodeURIComponent(row.id), cls);
  if (!locate || !row.coords) anchor.setAttribute('aria-controls', 'listing');
  anchor.addEventListener('click', event => {
    if (!primaryClick(event)) return;
    event.preventDefault();
    if (locate && row.coords) {
      listingView.closePanel();
      if (state.mapMode && !location.hash.startsWith('#listing/')) { mapSession.choose(row.id); mapSession.focusPin(row.id); }
      else showOnMap(row);
      return;
    }
    if (location.hash.startsWith('#listing/')) history.replaceState(history.state, '', anchor.hash);
    void listingView.open(row, anchor);
  });
  return anchor;
}
function showOnMap(row) {
  state.linkArea = true; setFilters({area: row.area}); location.hash = links.href({listing: row.id, area: row.area});
}
function showReachable(row) {
  state.linkArea = false; state.savedOnly = false; state.followMap = false; syncShortlistFilter(); setFilters({});
  if (reachView && state.mapMode && !state.daily && state.selected === row.id) reachView.set({mode:'walk',origin:row.id,radius:5},true);
  else location.hash = links.href({listing: row.id, walk: row.id, radius: 5});
  void listingView.showVenues(false).then(() => { if ($('travel-toggle').getAttribute('aria-expanded') !== 'true') $('travel-toggle').click(); });
}
function walkOnMap(row, toId) {
  state.linkArea = true; setFilters({area: row.area});
  state.selected = row.id; state.followMap = false;
  const target = links.href({listing: row.id, area: row.area});
  if (location.hash === target) {
    mapSession.setPending(null, toId);
    void render();
  } else {
    state.pendingDrawerWalk = {fromId: row.id, toId};
    location.hash = target;
  }
}
const listingView = createListingView({
  snapshot, shortlist, profileLink, showOnMap, walkOnMap, showReachable, stationLink, validListingIds, onComparisonChange,
  onGroupFilter: ids => { groupIds = ids ? new Set(ids) : null; drawResults(); },
  onDismiss: () => { if (location.hash.startsWith('#listing/')) location.hash = '#map'; },
});
const mapSession = createMapSession({
  $, el, button, rows, phone, shortlist, metadata, saveButton, mapPlaces: snapshot.mapPlaces, onRegionalRows,
  walkingActions, profileLink, state, onDrawResults: drawResults, onSyncBrowseUrl: syncBrowseUrl, onGroup: (...args) => listingView.openGroup(...args), onShowList: id => listingView.showVenues(true, id), onPanelRequest: open => open ? listingView.showVenues(false) : listingView.closePanel(),
});
let resultKey = '';
function drawResults() {
  const limited = Boolean(state.mapMode && state.followMap && mapSession.canFilterByView());
  const useSaved = !state.daily && state.savedOnly, reach = state.daily ? null : reachView;
  const filters = currentFilters();
  $('clear-filters').hidden = !(groupIds || limited || useSaved || reach?.state || filters.query || filters.category || filters.area || (!state.daily && filters.since));
  const inView = limited ? state.visible.filter(row => mapSession.inView(row.coords)) : state.visible;
  const shown = groupIds ? inView.filter(row => groupIds.has(row.id)) : inView;
  if (limited && state.selected && !mapSession.hasActiveWalk() && !inView.some(row => row.id === state.selected)) mapSession.pick(null);
  const empty = limited && state.visible.length && state.visible.every(row => !row.coords) ? 'These venues have no published location. Turn off the map-area filter to see them.' :
    limited && state.visible.length ? 'No venues in this map area. Move the map, fit locations, or turn off the map-area filter.' :
    useSaved ? (shortlist.list().length ? 'No saved businesses match these filters.' : 'No saved businesses yet. Save a business to find it here.') :
    reach?.state ? 'No venues match these travel filters. Try a different origin or limit.' :
    state.daily || !rows.length ? hasDates ? 'No launches match this date and these filters.' : 'The first approved launch will appear here.' : 'No venues match these filters.';
  $('results-title').textContent = state.daily ? 'Daily launches' : reach?.state ? 'Reachable venues · ' + shown.length :
    'Listings · ' + shown.length + ' of ' + regional.sourceRows(state).length;
  const presentation = [state.mapMode, reach?.state, hasUnits ? filters.query : '']; const key = JSON.stringify([...presentation, shown.map(row => row.id), shown.length ? '' : empty]);
  if (key !== resultKey) {
    resultKey = key;
    mapSession.syncResultCards(shown);
    reconcileListingTargets($('results'), shown, resultRow, JSON.stringify(presentation));
    if (!shown.length) $('results').append(el('p', empty, 'empty'));
    listingView.reconcile();
    mapSession.applyCardAttributes();
  }
  mapSession.syncStatus(inView);
  const control = $('map-area-filter');
  setMapOptionChecked(control, limited);
}
function resultRow(row) {
  const card = el('article', undefined, 'row'); card.id = 'card-' + row.id; card.dataset.id = row.id; card.setAttribute('aria-label', row.name);
  const actions = saveButton(shortlist, row), preview = actions.querySelector('.preview-button');
  const mark = el('span', row.name.split(/\s+/).filter(word => /[\p{Letter}\p{Number}]/u.test(word)).slice(0, 2).map(word => [...word][0]).join(''), 'shop-mark');
  mark.setAttribute('aria-hidden', 'true'); preview.classList.add('listing-preview'); preview.dataset.iconOnly = ''; preview.title = 'Preview details';
  preview.replaceChildren(mark); preview.remove();
  const title = Object.assign(el('h3', row.name, 'row-title'), {tabIndex:-1});
  const info = el('div'); info.append(metadata(row, () => { setFilter($('category'), row.category); $('category').dispatchEvent(new Event('change', {bubbles:true})); }), title, el('p', row.summary));
  if (!state.daily && reachView?.state) info.append(el('p', reachView.detail(row.id), 'reach-time'));
  if (row.access !== undefined) info.append(stationLink(row));
  info.append(actions); card.append(preview, info); bindListingTargets(card, SELECTION_TARGET_ATTRIBUTE, row.id);
  if (row.coords) {
    card.addEventListener('pointerenter', () => mapSession.setHoveredCard(row.id));
    card.addEventListener('pointerleave', () => mapSession.setHoveredCard(null, row.id));
    const locate = profileLink(row, 'text-button', {locate:true}); locate.textContent = 'Locate on map'; info.append(locate);
  } else info.append(el('small', 'List only · location unavailable'));
  return card;
}
function render() {
  const hash = location.hash.slice(1);
  const isListing = hash.startsWith('listing/'), isPack = hash === 'opening-pack', daily = /^board(?:\/|$)/.test(hash);
  if (!isListing && !isPack && !daily && !/^(?:map|directory)(?:\?|$)/.test(hash)) history.replaceState(null, '', '#map');
  const archive = hash.slice(6), boardDay = validDay(archive) && archive <= snapshot.day ? archive : snapshot.day;
  Object.assign(state, {mapMode: !isPack, daily});
  $('workspace').hidden = isPack; $('pack').hidden = !isPack; skipList.hidden = isPack;
  document.querySelector('.agentic-toolbar').toggleAttribute('data-form', isPack);
  $('heading').textContent = isPack ? 'Launch with us' : daily ? 'Launch board' : 'Listings map';
  $('heading').classList.toggle('visually-hidden', !isPack);
  for (const id of ['nav-board', 'browse-map']) {
    if (!isPack && id === (daily ? 'nav-board' : 'browse-map')) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
  boardDates.show(daily ? boardDay : null);
  if (daily || isPack || isListing) sinceCalendar.close();
  if (isPack) { panelShown = false; listingView.closePanel(); return mapSession.refreshMap(); }
  // The list opens with the map and again on return from the brief. A linked listing opens the panel itself.
  // On a phone the panel covers the map, so a link to one place on the map leaves it closed.
  if (!panelShown) { panelShown = true; if (!isListing && !(phone.matches && state.selected && hash.includes('listing='))) void listingView.showVenues(false); }
  reachPanel.hidden = $('travel-toggle').hidden = daily || !hasCoordinates;
  $('all-listings').hidden = document.querySelector('.pack-link').hidden = !daily;
  $('since-label').hidden = $('sort-label').hidden = daily || !hasDates; shortlistFilter.hidden = daily;
  $('map-area-filter').hidden = !mapSession.canFilterByView() || mapSession.hasMapIssue();
  $('map-badges-toggle').hidden = mapSession.hasMapIssue();
  const sourceRows = daily ? board(rows, boardDay) : regional.sourceRows(state);
  categoryChips.update(readFilter($('category')), sourceRows);
  chips.update({category: readFilter($('category')), area: readFilter($('area')), saved: !daily && state.savedOnly});
  for (const menu of filterMenus) menu.refresh();
  if (isListing) { try { listingView.show(decodeURIComponent(hash.slice(8))); } catch { listingView.show(''); } }
  const ordered = daily ? sourceRows : regional.order(sourceRows, list => sortListings(list, $('sort').value));
  const filters = currentFilters();
  if (daily) filters.since = '';
  else if (state.savedOnly) filters.savedIds = new Set(shortlist.list());
  state.visible = filterWithSelections(ordered, filters);
  if (!daily && reachView?.result) {
    const rank = new Map(reachView.result.results.map((item, index) => [item.id, index]));
    state.visible = state.visible.filter(row => rank.has(row.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id));
  }
  mapSession.setReach(!daily ? reachView?.overlay ?? null : null);
  if (!state.visible.some(r => r.id === state.selected)) state.selected = null;
  // Only the map-area filter needs the restored view first. Every other list shows at once, before the map loads.
  if (!state.followMap || !mapSession.hasPendingCamera()) drawResults();
  return mapSession.refreshMap();
}
const linkNotices = {withdrawn: 'That listing is no longer in this edition.', 'unknown-area': 'That area is not in this edition.'};
function applySelectionLink(oldHash = '') {
  const notice = $('link-notice'); notice.hidden = true;
  const h = oldHash ? location.hash : browseHash();
  if (h !== '#map' && !h.startsWith('#map?')) return;
  const found = links.resolve(h, rows, snapshot.day, snapshot.planningAreas);
  if (reachView && !reachView.set(found.status === 'ok' ? found.reach : null)) {
    reachView.set(null);
    notice.textContent = 'Unknown travel-time link. Showing all venues.'; notice.hidden = false;
  }
  if (found.status !== 'ok') {
    const bare = found.status === 'none';
    const defaultVenue = bare && !oldHash ? landing : null;
    if (!bare) history.replaceState(null, '', '#map');
    state.selected = defaultVenue?.id ?? null;
    if (defaultVenue) {
      const [longitude, latitude] = defaultVenue.coords;
      mapSession.setPending({center: [longitude, latitude - 0.04], zoom: 12, bearing: 0, pitch: 0}, null);
    } else if (!bare || (oldHash.startsWith('#map?') && !state.linkArea)) {
      state.linkArea = false;
      setFilters({});
    }
    if (linkNotices[found.status]) { notice.textContent = linkNotices[found.status]; notice.hidden = false; }
    return;
  }
  state.linkArea = Boolean(found.row && found.reach?.mode !== 'walk' && !found.category && !found.since && !found.query);
  setFilters({area: found.area, category: found.category, since: found.since, query: found.query});
  state.selected = found.row?.id ?? null; state.followMap = false;
  const walkTo = found.row && state.pendingDrawerWalk?.fromId === found.row.id ? state.pendingDrawerWalk.toId : null;
  state.pendingDrawerWalk = null;
  mapSession.setPending(walkTo ? null : (found.row?.coords ? {center: found.row.coords, zoom: 14, bearing: 0, pitch: 0} : null), walkTo);
}
async function enterRoute(browse, oldHash = '') {
  const revision = ++routeRevision, requestedHash = location.hash; await Promise.all([reachReady, regional.loadLinked(location.hash)]);
  if (revision !== routeRevision || location.hash !== requestedHash) return;
  // The directory page became the listings panel. Its old links keep their filters.
  if (/^#directory(?:\?|$)/.test(location.hash)) history.replaceState(history.state, '', location.hash.replace(/^#directory/, '#map'));
  const migration = snapshot.transit && migrateTransitHash(location.hash, reachView, links);
  if (migration) history.replaceState(history.state, '', migration.hash);
  const routeHash = location.hash, restore = browse && browse.hash === browseHash();
  if (restore) {
    const found = links.resolve(browseHash(), rows, snapshot.day, snapshot.planningAreas);
    const reach = found.status === 'ok' ? found.reach : null;
    if (reachView && !reachView.set(reach)) reachView.set(null);
    state.linkArea = false;
    setFilters(browse.filters); state.selected = browse.selected; state.followMap = browse.followMap === true;
    state.savedOnly = browse.savedOnly === true; syncShortlistFilter();
    if (hasOption($('sort'), browse.sort)) $('sort').value = browse.sort;
    mapSession.setPending(browse.camera, browse.walkTo);
  } else applySelectionLink(oldHash);
  if (migration?.invalid) { $('link-notice').textContent = 'Unknown transit link. Showing the default starting stop.'; $('link-notice').hidden = false; }
  await render();
  if (revision !== routeRevision || location.hash !== routeHash) return;
  if (!restore) syncBrowseUrl();
}
mountBriefForm($('brief-form'), $('brief-status'));
$('search').addEventListener('input', applyPhrase);
$('map-area-filter').addEventListener('click', () => { state.followMap = !state.followMap; render(); });
$('clear-filters').addEventListener('click', () => {
  listingView.clearGroup();
  state.followMap = false;
  state.savedOnly = false; state.linkArea = false; syncShortlistFilter();
  reachView?.set(null);
  mapSession.resetBadges();
  $('sort').value = 'launch';
  setFilters({since: state.daily ? sinceDay : ''});
  render(); syncBrowseUrl(); $('search').focus();
});
$('area').addEventListener('change', () => { state.linkArea = false; render(); syncBrowseUrl(); });
$('category').addEventListener('change', () => { render(); syncBrowseUrl(); });
$('sort').addEventListener('change', render);
window.addEventListener('hashchange', event => {
  const oldHash = new URL(event.oldURL).hash, board = /^#board(?:\/|$)/;
  // The board and the listings share the panel, so moving between them opens it. A link to one listing shows the map.
  if (panelShown && (board.test(location.hash) || board.test(oldHash) && /^#map(?!.*listing=)/.test(location.hash))) void listingView.showVenues(false);
  void enterRoute(null, oldHash);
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
    if (!saved || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
    const parsed = JSON.parse(saved);
    if (parsed?.hash === browseHash() && ['query', 'since'].every(key => typeof parsed.filters?.[key] === 'string') && ['category', 'area'].every(key => typeof parsed.filters?.[key] === 'string' || Array.isArray(parsed.filters?.[key]))) return parsed;
  } catch { /* Fall back to the current history entry. */ }
}
phone.addEventListener('change', mapSession.positionMap);
mountTheme($('theme'), () => mapSession.updateTheme());
void enterRoute(reloadBrowse());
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
  $('connection').hidden = online; $('connection').toggleAttribute('data-offline', !online);
  if (!online) $('connection').textContent = 'Offline · Showing the saved ' + snapshot.label.toLowerCase() + ' for ' + snapshot.day + '.';
  mapSession.syncOnline();
}
window.addEventListener('online', connection); window.addEventListener('offline', connection); void connection();
const toolHost = document.modelContext ?? navigator.modelContext;
if (toolHost?.registerTool) import('./tools.mjs').then(m => m.register(toolHost, toolEdition)).catch(error => console.error('WebMCP registration unavailable', error));
