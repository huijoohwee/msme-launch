import snapshot from 'edition-data';
import {mountDashboard} from './dashboard.mjs';
import {createDesignIcon} from 'design-icons';
import {SELECTION_TARGET_ATTRIBUTE} from 'annotation-targets-owner';
import {createCalendarNavigator} from 'calendar-owner';
import {mountBrowseFilters, setMapOptionChecked} from './toolbar-controls.mjs';
import {board, sortListings, validDay} from '../src/launches.mjs';
import {readFilter, setFilter, removeFilter, filterWithSelections} from './filter-values.mjs';
import {examplePhrases, phraseFilters} from '../src/phrase.mjs';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks, migrateTransitHash, bindListingTargets, reconcileListingTargets} from './selection-link.mjs';
import {mountCategoryChips} from './category-chips.mjs';
import {mountFilterChips} from './filter-chips.mjs';
import {mountPhoneSheet} from './phone-sheet.mjs';
import {createShortlist, mountShortlistPanel, saveButton} from './shortlist.mjs';
import {createListingView, metadata, mountBriefForm, mountTheme, walkingActions} from './listing-view.mjs';
import {mountBrowseBrief} from './browse-brief.mjs';
import {createMapSession} from './map-session.mjs';
import {mountTravel} from './travel.mjs';
import {readMalaysiaSelections} from './malaysia-saved.mjs';
import {createRegionalListings, appendMalaysiaCredit, appendPrivateFiles} from './regional-listings.mjs';
import {$, el, link, button} from './dom.mjs';
// The agent tools keep the edition itself. The map adds Malaysian places to its own list as it moves.
const toolEdition = {...snapshot, listings: [...snapshot.listings]}, rows = snapshot.listings, links = createSelectionLinks(createRecordLinkCodec);
const review = snapshot.review;
if (review?.malaysiaPoi) rows.push(...readMalaysiaSelections().filter((row, i, all) => all.findIndex(other => other.id === row.id) === i));
const units = review?.attribution.units;
const landingVenue = review && !location.hash ? rows.find(row => row.id === review.landing) : null;
const reachPanel = Object.assign(el('div', 'Loading travel-time controls…', 'transit-filter'), {hidden: true});
let reachView, routeRevision = 0;
$('filters').after(reachPanel);
const reachReady = (review?.transit ? import('transit-preview') : Promise.resolve(null)).then(module => {
  const rail = module?.createRailReach(rows, next => reachView?.set(next, true));
  if (rail) { const info = $('detail-drawer').querySelector('.venue-credit .agentic-panel-tab-body'); for (const node of rail.information) info.insertBefore(node, info.lastElementChild); }
  reachView = mountTravel(reachPanel, rows, () => { render(); syncBrowseUrl(); }, () => rows.find(row => row.id === state.selected), rail);
  reachView.bindNavigation(currentFilters);
}).catch(error => {
  reachPanel.textContent = 'Travel-time filter unavailable. The directory remains available.';
  console.error(error);
});
const edition = review && !snapshot.digest ? 'Local venue review' : snapshot.sample ? 'Sample edition' : 'Local edition';
let boardDay = snapshot.day, sinceDay = '', groupIds = null;
const boardCalendar = createCalendarNavigator(document, {
  label: 'Board date', value: boardDay, max: snapshot.day, showLabel: false, onSelect: selectBoardDay,
});
const sinceCalendar = createCalendarNavigator(document, {
  label: 'Launched since', value: sinceDay, max: snapshot.day, optional: true, showLabel: false,
  onSelect(day) { sinceDay = day; render(); syncBrowseUrl(); },
});
$('date-label').append(boardCalendar.element);
$('since-label').append(sinceCalendar.element);
for (const [cal, id] of [[boardCalendar, 'board-month'], [sinceCalendar, 'since-month']]) {
  const field = cal.element.querySelector('input');
  if (field) { field.id = id; field.name = id; }
}
function selectBoardDay(day) {
  const hash = day === snapshot.day ? '#board' : '#board/' + day;
  if (location.hash !== hash) history.pushState(null, '', hash);
  render();
}
const updateDashboard = mountDashboard(snapshot, selectBoardDay);
if (review) {
  $('venues-toggle').hidden = false; $('workspace').classList.add('venue-workspace');
  document.querySelector('.area-panel').remove(); $('planning-areas').remove();
  $('edition').textContent = snapshot.digest ? edition : 'Review';
  if (!snapshot.digest) $('edition-date').firstChild.textContent = 'As of ';
  document.querySelector('.skip').textContent = 'Skip to listings';
  for (const selector of ['#nav-board', '.pack-link']) document.querySelector(selector).hidden = true;
  const brand = document.querySelector('.brand'); brand.id = 'site-home'; brand.className = 'agentic-toolbar-item'; brand.href = '#map'; brand.replaceChildren(createDesignIcon('Rocket'), 'MSME Launch'); document.querySelector('.agentic-toolbar').prepend(brand); $('nav-directory').remove();
  document.querySelector('.search-field').firstChild.textContent = units ? 'Find a venue or stall ' : 'Find a venue ';
  $('search').placeholder = units ? 'Name, unit, address or postal code' : 'Name, address or postal code';
  document.title = 'Venue review · MSME Launch';
  const {source, sourceUrl, licence, licenceUrl, accessedOn} = review.attribution;
  const notice = el('div', undefined, 'venue-credit agentic-panel-tab-layout'), content = el('div', undefined, 'agentic-panel-tab-body'); notice.append(content);
  const credit = (text, url) => url ? Object.assign(link(text, url), {target:'_blank', rel:'noopener noreferrer'}) : text;
  const editionInfo = el('div', undefined, 'agentic-panel-section-description'); document.querySelector('.edition-line svg').remove(); editionInfo.append(...document.querySelector('.edition-line').childNodes);
  const sourceInfo = el('div', undefined, 'agentic-panel-section-description'); sourceInfo.append(credit(source, sourceUrl), ' · Accessed ', accessedOn, ' · ', credit(licence, licenceUrl)); content.append(editionInfo, sourceInfo);
  if (units) {
    const note = el('div', undefined, 'agentic-panel-section-description');
    note.append(credit(units.source, units.sourceUrl), ' · ', units.asOf, ' · Directory total of ', review.stalls,
      ' matched registrations. Current occupancy is unverified.');
    content.append(note);
  }
  if (review.malaysiaPoi) appendMalaysiaCredit(content, review.malaysiaPoi, el, credit); appendPrivateFiles(content, snapshot.privateFiles, el);
  const mapCredit = el('div', undefined, 'source-map-credit agentic-panel-section-description'); mapCredit.id = 'info-map-credit';
  const mapRendererInfo = el('div', $('online-map-note').textContent, 'agentic-panel-section-description');
  mapRendererInfo.append(' ', ...[...$('online-credit').childNodes].map(node => node.cloneNode(true)));
  content.append(mapRendererInfo);
  mapCredit.append($('map-credit').content.cloneNode(true)); const credits = document.querySelector('footer a'); credits.classList.add('agentic-panel-section-description'); content.append(mapCredit, credits); document.querySelector('footer').remove(); $('heading').closest('.agentic-dashboard-header').remove(); $('main').setAttribute('aria-label', 'Singapore venue directory'); $('detail-drawer').append(notice);
}
const [skipMain, skipList] = document.querySelectorAll('.skip');
const phone = matchMedia('(max-width:768px)');
const state = {
  selected: null, mapMode: false, dirMode: false, visible: [], route: 'board',
  followMap: false, savedOnly: false, fullMap: false, linkArea: false,
};
// Each skip link moves focus itself: a plain #hash link would change the route (ML-F29).
skipMain.addEventListener('click', event => { event.preventDefault(); $('main').focus(); });
skipList.addEventListener('click', event => {
  event.preventDefault();
  if (review) { void listingView.showVenues(); return; }
  if (state.fullMap) mapSession.setFullMap(false);
  phoneSheet.reveal();
  $('results-title').focus();
});
const labelsFor = key => [...new Set(rows.map(r => r[key]))].sort();
for (const key of ['area', 'category']) for (const value of labelsFor(key)) $(key).add(new Option(value, value));
const validListingIds = new Set(rows.map(row => row.id));
const shortlist = createShortlist(validListingIds);
const regional = createRegionalListings({rows, validIds:validListingIds, shortlist, enabled:review?.malaysiaPoi,
  addCategory(category) {
    if (![...$('category').options].some(option => option.value === category)) $('category').add(new Option(category, category));
  }, render});
const {onRows:onRegionalRows, onComparisonChange} = regional; mountShortlistPanel($('shortlist'), shortlist, rows, row => profileLink(row));
const filterMenus = mountBrowseFilters({review, state, mapSession:() => mapSession, render, reachPanel, hasCoordinates:rows.some(row => row.coords)});
const categoryChips = mountCategoryChips($('filters'), $('category'), labelsFor('category'), review ? rows : null);
const shortlistFilter = $('shortlist-filter');
const syncShortlistFilter = () => shortlistFilter.setAttribute('aria-pressed', String(state.savedOnly));
shortlistFilter.addEventListener('click', () => { state.savedOnly = !state.savedOnly; syncShortlistFilter(); render(); });
shortlist.subscribe(() => { regional.persist(); if (state.savedOnly) render(); });
const phraseLabels = {categories: labelsFor('category'), areas: labelsFor('area')};
const examples = $('phrase-examples');
for (const phrase of review ? [] : examplePhrases(rows)) examples.append(button(phrase, 'text-button', () => { $('search').value = phrase; applyPhrase(); $('search').focus(); }));
examples.hidden = !examples.children.length;
const browseBrief = review ? null : mountBrowseBrief($('browse-discovery'), {
  rows, phraseLabels,
  onApply(parsed) {
    state.linkArea = false;
    setFilters({query: parsed.query, category: parsed.category, area: parsed.area, since: sinceDay});
    render(); syncBrowseUrl(true);
  },
});
const chips = mountFilterChips($('filters'), (key, value) => {
  if (key === 'saved') { state.savedOnly = false; syncShortlistFilter(); }
  else { if (key === 'area') state.linkArea = false; removeFilter($(key), value); }
  render(); syncBrowseUrl(); (key === 'saved' ? $('shortlist-toggle') : review ? document.querySelector('[data-filter-control="' + key + '"]') : $('search'))?.focus();
});
const phoneSheet = mountPhoneSheet(document.querySelector('.feed'), () => $('search').focus());
// A phrase such as "food & drink in tiong bahru" sets exact category and area labels. Other words stay as the name search.
function applyPhrase() {
  const parsed = phraseFilters($('search').value, phraseLabels);
  if (parsed.category || parsed.area) {
    if (parsed.category) $('category').value = parsed.category;
    if (parsed.area) { $('area').value = parsed.area; state.linkArea = false; }
    $('search').value = parsed.query;
  }
  examples.hidden = !examples.children.length || Boolean($('search').value);
  render(); syncBrowseUrl();
}
const browseState = () => ({
  hash: browseHash(), filters: currentFilters(), selected: state.selected, followMap: state.followMap,
  savedOnly: state.savedOnly, fullMap: state.fullMap, sort: $('sort').value,
  camera: mapSession.camera(), walkTo: mapSession.walkTo(),
});
const browseHash = () => location.hash || (review ? '#map' : '#board');
const primaryClick = event => !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
const currentFilters = () => ({query: $('search').value, category: readFilter($('category')), area: readFilter($('area')), since: sinceDay});
const hasOption = (select, value) => [...select.options].some(option => option.value === value);
function setFilters({query = '', category = '', area = '', since = ''}) {
  $('search').value = query;
  setFilter($('category'), category); setFilter($('area'), area);
  sinceDay = !review && validDay(since) && since <= snapshot.day ? since : '';
  sinceCalendar.setValue(sinceDay);
  examples.hidden = !examples.children.length || Boolean(query);
}
function currentBrowseHash() {
  const view = state.mapMode ? 'map' : 'directory';
  const row = state.mapMode ? rows.find(item => item.id === state.selected) : null;
  const filters = currentFilters();
  const reach = reachView?.state;
  const walk = reach?.mode === 'walk';
  const area = walk || Array.isArray(filters.area) ? filters.area : row ? row.area : (state.linkArea ? '' : filters.area);
  return links.href({view, listing: row?.id, area, category: filters.category, since: filters.since, q: filters.query,
    from: walk ? undefined : reach?.origin, minutes: reach?.minutes, at: reach?.time,
    walk: walk ? reach.origin : undefined, radius: walk ? reach.radius : undefined});
}
function syncBrowseUrl(push = false) {
  if (location.hash.startsWith('#listing/') || (!state.mapMode && !state.dirMode)) return;
  const hash = currentBrowseHash();
  if (location.hash === hash) return;
  if (push) history.pushState(null, '', hash);
  else history.replaceState(history.state, '', hash);
}
function stationLink({access}) {
  if (!access) return el('p','No stop within 1.5 km in this network.','unit-note');
  const at=review.attribution.transit.kind==='schedule'?'08:00':undefined;
  const walk=access.meters+' m direct · about '+access.minutes+' min on foot';
  return link('Start at '+access.name+' ('+access.id+') · '+walk,links.href({view:'map',from:access.id,minutes:30,at}),'transit-link');
}
function profileLink(row, cls, {locate = false} = {}) {
  const anchor = link(row.name, locate && row.coords ? links.href({listing:row.id, area:row.area}) : '#listing/' + encodeURIComponent(row.id), cls);
  if (!locate || !row.coords) { if (!review) anchor.setAttribute('aria-haspopup', 'dialog'); anchor.setAttribute('aria-controls', review ? 'listing' : 'detail-drawer'); }
  anchor.addEventListener('click', event => {
    if (!primaryClick(event)) return;
    event.preventDefault();
    if (locate && row.coords) {
      listingView.closePanel();
      if (state.mapMode) { mapSession.choose(row.id); mapSession.focusPin(row.id); }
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
  if (reachView && state.mapMode && state.selected === row.id) reachView.set({mode:'walk',origin:row.id,radius:5},true);
  else location.hash = links.href({listing: row.id, walk: row.id, radius: 5});
  if (review) void listingView.showVenues(false).then(() => { if ($('travel-toggle').getAttribute('aria-expanded') !== 'true') $('travel-toggle').click(); });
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
  onDismiss: () => { if (location.hash.startsWith('#listing/')) location.hash = review ? '#map' : '#directory'; },
  onPanelChange: open => { if (review && state.mapMode) mapSession.notePanelVisible(open); },
});
if (review && !location.hash.startsWith('#listing/')) void listingView.showVenues(false);
const mapSession = createMapSession({
  $, el, button, rows, phone, shortlist, metadata, saveButton, review, onRegionalRows,
  walkingActions, profileLink, state, onDrawResults: drawResults, onSyncBrowseUrl: syncBrowseUrl, onGroup: (...args) => listingView.openGroup(...args), onShowList: id => listingView.showVenues(true, id), onPanelRequest: open => open ? listingView.showVenues(false) : listingView.closePanel(),
});
let resultKey = '';
function drawResults() {
  const limited = Boolean(state.mapMode && state.followMap && mapSession.canFilterByView());
  const useSaved = state.route !== 'board' && state.savedOnly, reach = state.route !== 'board' ? reachView : null;
  const filters = currentFilters();
  $('clear-filters').hidden = !(groupIds || limited || useSaved || reach?.state || filters.query || filters.category || filters.area || (state.route !== 'board' && filters.since));
  const inView = limited ? state.visible.filter(row => mapSession.inView(row.coords)) : state.visible;
  const shown = groupIds ? inView.filter(row => groupIds.has(row.id)) : inView;
  if (limited && state.selected && !mapSession.hasActiveWalk() && !inView.some(row => row.id === state.selected)) mapSession.pick(null);
  const empty = limited && state.visible.length && state.visible.every(row => !row.coords) ? 'Matching businesses have no published locations. Turn off the map-area filter to see them.' :
    limited && state.visible.length ? 'No businesses in this map area. Move the map, fit locations, or turn off the map-area filter.' :
    useSaved ? (shortlist.list().length ? 'No saved businesses match these filters.' : 'No saved businesses yet. Save a business to find it here.') :
    reach?.state ? 'No venues match these travel filters. Try a different origin or limit.' :
    review ? 'No venues match these filters.' : rows.length ? 'No launches match this date and these filters.' : 'The first approved launch will appear here.';
  if (reach?.state) $('results-title').textContent = 'Reachable venues · ' + shown.length;
  else if (review) $('results-title').textContent = 'Listings · ' + shown.length + ' of ' + regional.sourceRows(state).length;
  const presentation = [state.mapMode, reach?.state, review?.stalls ? filters.query : '']; const key = JSON.stringify([...presentation, shown.map(row => row.id), shown.length ? '' : empty]);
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
  const title = review ? Object.assign(el('h3', row.name, 'row-title'), {tabIndex:-1}) : profileLink(row, 'row-title');
  const info = el('div'); info.append(metadata(row, () => { setFilter($('category'), row.category); $('category').dispatchEvent(new Event('change', {bubbles:true})); }), title, el('p', row.summary));
  if (state.route !== 'board' && reachView?.state) info.append(el('p', reachView.detail(row.id), 'reach-time'));
  if (review?.transit && row.area !== 'Malaysia') info.append(stationLink(row));
  info.append(actions); card.append(preview, info); bindListingTargets(card, SELECTION_TARGET_ATTRIBUTE, row.id);
  if (state.mapMode && row.coords) {
    card.addEventListener('pointerenter', () => mapSession.setHoveredCard(row.id));
    card.addEventListener('pointerleave', () => mapSession.setHoveredCard(null, row.id));
    if (review) { const locate = profileLink(row, 'text-button', {locate:true}); locate.textContent = 'Locate on map'; info.append(locate); }
    else info.append(button('Locate on map', 'text-button', () => { mapSession.choose(row.id); mapSession.focusPin(row.id); }));
  } else if (state.mapMode) info.append(el('small', 'List only · location unavailable'));
  return card;
}
function areaIndex() {
  const box = $('overview'); box.replaceChildren();
  const areas = labelsFor('area');
  if (!areas.length) box.append(el('p', 'Neighbourhoods appear with the first approved openings.', 'empty'));
  for (const area of areas) {
    const node = button(area, 'area-link', () => { state.linkArea = false; setFilters({area}); location.hash = 'directory'; render(); syncBrowseUrl(); });
    node.dataset.area = area; node.append(createDesignIcon('ChevronDown')); box.append(node);
  }
}
function render() {
  if (review && !/^#(?:(?:directory|map)(?:\?|$)|listing\/)/.test(location.hash))
    history.replaceState(null, '', '#map');
  const hash = location.hash.slice(1);
  const isListing = hash.startsWith('listing/'), isPack = hash === 'opening-pack';
  const archive = hash.startsWith('board/') ? hash.slice(6) : snapshot.day;
  boardDay = validDay(archive) && archive <= snapshot.day ? archive : snapshot.day;
  boardCalendar.setValue(boardDay);
  state.mapMode = hash === 'map' || hash.startsWith('map?') || Boolean(review && isListing);
  state.dirMode = isListing || hash === 'directory' || hash.startsWith('directory?');
  phoneSheet.setActive(state.mapMode && !review);
  state.route = state.mapMode || state.dirMode || isListing ? 'directory' : 'board';
  const daily = state.route === 'board', useSaved = !daily && state.savedOnly;
  reachPanel.hidden = daily || !rows.some(row => row.coords);
  categoryChips.update(readFilter($('category')), regional.sourceRows(state));
  chips.update({category: readFilter($('category')), area: readFilter($('area')), saved: useSaved});
  phoneSheet.setFilters([readFilter($('category')), readFilter($('area')), useSaved ? 'Shortlist' : ''].filter(Boolean));
  if (!review) $('planning-areas').hidden = !state.mapMode;
  $('map-area-filter').hidden = !state.mapMode || !mapSession.canFilterByView() || mapSession.hasMapIssue();
  $('map-badges-toggle').hidden = !state.mapMode || mapSession.hasMapIssue();
  browseBrief?.setVisible((state.mapMode || state.dirMode) && !isListing && !isPack);
  $('workspace').classList.toggle('map-workspace', state.mapMode);
  mapSession.syncFullMap();
  const activeNav = isPack ? null : state.mapMode ? 'browse-map' : 'nav-' + state.route;
  for (const id of ['nav-board', 'nav-directory', 'browse-map']) {
    if (id === activeNav) $(id)?.setAttribute('aria-current', 'page'); else $(id)?.removeAttribute('aria-current');
  }
  $('workspace').hidden = isPack; $('pack').hidden = !isPack;
  skipList.hidden = isPack;
  $('date-label').hidden = !daily; $('since-label').hidden = daily || Boolean(review);
  $('sort-label').hidden = daily || Boolean(review); shortlistFilter.hidden = daily;
  for (const menu of filterMenus) menu.refresh();
  listingView.clear();
  if (!daily || isPack) boardCalendar.close();
  if (daily || isListing) sinceCalendar.close();
  updateDashboard(daily && !isPack && !isListing ? boardDay : null);
  if (isPack) {
    $('heading').textContent = 'Launch with us'; $('intro').textContent = 'Concierge launch intake for independent Singapore businesses.';
    return;
  }
  if (isListing) { try { listingView.show(decodeURIComponent(hash.slice(8))); } catch { listingView.show(''); } }
  if (!review) {
    $('heading').textContent = daily ? 'Launch board' : state.mapMode ? 'Business map' : 'Business directory';
    $('intro').textContent = daily ? 'Singapore openings for the selected day, in alphabetical order.' : state.mapMode ? 'Explore mapped businesses and their neighbourhoods.' : 'Browse independent businesses by neighbourhood and category.';
    $('results-title').textContent = daily ? 'Daily launches' : 'Business listings';
  }
  const sourceRows = regional.sourceRows(state);
  const ordered = review ? sourceRows : daily ? board(sourceRows, boardDay) : sortListings(sourceRows, $('sort').value);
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
  for (const choice of $('overview')?.querySelectorAll('button') ?? []) {
    if (choice.dataset.area === $('area').value) choice.setAttribute('aria-current', 'true');
    else choice.removeAttribute('aria-current');
  }
  if (!state.mapMode || !mapSession.hasPendingCamera()) drawResults();
  return mapSession.refreshMap();
}
const linkNotices = {withdrawn: 'That listing is no longer in this edition.', 'unknown-area': 'That area is not in this edition.'};
function applySelectionLink(oldHash = '') {
  const notice = $('link-notice'); notice.hidden = true;
  const h = oldHash ? location.hash : browseHash();
  const onMap = h === '#map' || h.startsWith('#map?'), onDir = h === '#directory' || h.startsWith('#directory?');
  if (!onMap && !onDir) return;
  const found = links.resolve(h, rows, snapshot.day, review?.planningAreas);
  if (reachView && !reachView.set(found.status === 'ok' ? found.reach : null)) {
    reachView.set(null);
    notice.textContent = 'Unknown travel-time link. Showing all venues.'; notice.hidden = false;
  }
  if (found.status !== 'ok') {
    const bare = found.status === 'none';
    const defaultVenue = bare && !oldHash && h === '#map' ? landingVenue : null;
    if (!bare) history.replaceState(null, '', '#' + (found.view ?? (onDir ? 'directory' : 'map')));
    state.selected = defaultVenue?.id ?? null;
    if (defaultVenue) {
      const [longitude, latitude] = defaultVenue.coords;
      mapSession.setPending({center: [longitude, latitude - 0.04], zoom: 12, bearing: 0, pitch: 0}, null);
    } else if (!bare || (onDir && oldHash.startsWith('#directory?')) || (onMap && oldHash.startsWith('#map?') && !state.linkArea)) {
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
async function enterRoute(returning = false, browse = history.state?.browse, oldHash = '') {
  const revision = ++routeRevision, requestedHash = location.hash; await Promise.all([reachReady, regional.loadLinked(location.hash)]);
  if (revision !== routeRevision || location.hash !== requestedHash) return;
  if (review && /^#directory(?:\?|$)/.test(location.hash)) history.replaceState(history.state, '', location.hash.replace(/^#directory(?=\?|$)/, '#map'));
  const migration = review?.transit && migrateTransitHash(location.hash, reachView, links);
  if (migration) history.replaceState(history.state, '', migration.hash);
  const routeHash = location.hash, restore = browse && browse.hash === browseHash();
  if (restore) {
    const found = links.resolve(browseHash(), rows, snapshot.day, review?.planningAreas);
    const reach = found.status === 'ok' ? found.reach : null;
    if (reachView && !reachView.set(reach)) reachView.set(null);
    state.linkArea = false;
    setFilters(browse.filters); state.selected = browse.selected; state.followMap = browse.followMap === true;
    state.savedOnly = browse.savedOnly === true; state.fullMap = browse.fullMap === true; syncShortlistFilter();
    if (hasOption($('sort'), browse.sort)) $('sort').value = browse.sort;
    const onMap = browse.hash.startsWith('#map');
    mapSession.setPending(onMap ? browse.camera : null, onMap ? browse.walkTo : null);
  } else applySelectionLink(oldHash);
  if (migration?.invalid) { $('link-notice').textContent = 'Unknown transit link. Showing the default starting stop.'; $('link-notice').hidden = false; }
  await render();
  if (revision !== routeRevision || location.hash !== routeHash) return;
  if (!restore) syncBrowseUrl();
  if (!returning || !restore || browse.hash !== browseHash()) return;
  const card = $('card-' + browse.card)?.querySelector('.row-title');
  const pinLink = browse.inPanel && mapSession.panelFocusLink();
  (pinLink || card || $('search')).focus();
}
mountBriefForm($('brief-form'), $('brief-status'));
$('search').addEventListener('input', applyPhrase);
$('map-area-filter').addEventListener('click', () => { state.followMap = !state.followMap; render(); });
$('clear-filters').addEventListener('click', () => {
  listingView.clearGroup();
  if (state.mapMode) state.followMap = false;
  state.savedOnly = false; state.linkArea = false; syncShortlistFilter();
  reachView?.set(null);
  browseBrief?.reset(); mapSession.resetBadges();
  $('sort').value = 'launch';
  setFilters({since: state.route === 'board' ? sinceDay : ''});
  render(); syncBrowseUrl(); $('search').focus();
});
let planningAreasLoad;
$('planning-areas')?.addEventListener('toggle', () => {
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
$('area').addEventListener('change', () => { state.linkArea = false; render(); syncBrowseUrl(); });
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
    if (!saved || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
    const parsed = JSON.parse(saved);
    if (parsed?.hash === browseHash() && ['query', 'since'].every(key => typeof parsed.filters?.[key] === 'string') && ['category', 'area'].every(key => typeof parsed.filters?.[key] === 'string' || Array.isArray(parsed.filters?.[key]))) return parsed;
  } catch { /* Fall back to the current history entry. */ }
}
mapSession.positionMap(); phone.addEventListener('change', mapSession.positionMap);
// Review defaults to the dark map palette while preserving an explicit theme choice.
if (units) {
  try {
    if (!localStorage.getItem('msme-launch.theme')) localStorage.setItem('msme-launch.theme', 'dark');
  } catch { /* The system theme remains available without storage. */ }
}
mountTheme($('theme'), () => mapSession.updateTheme());
if (!review) areaIndex(); void enterRoute(false, reloadBrowse());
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
  if (!online) $('connection').textContent = 'Offline · Showing the saved ' + edition.toLowerCase() + ' for ' + snapshot.day + '.';
  mapSession.syncOnline();
}
window.addEventListener('online', connection); window.addEventListener('offline', connection); void connection();
const toolHost = document.modelContext ?? navigator.modelContext;
if (snapshot.digest && toolHost?.registerTool) import('./tools.mjs').then(m => m.register(toolHost, toolEdition)).catch(error => console.error('WebMCP registration unavailable', error));
