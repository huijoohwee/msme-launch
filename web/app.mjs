import {unitRoster} from './venue-units.mjs';
import snapshot from 'edition-data';
import {mountDashboard} from './dashboard.mjs';
import {createDesignIcon} from 'design-icons';
import {createCalendarNavigator} from 'calendar-owner';
import {enhanceSelect} from 'dropdown-owner';
import {board, filterListings, sortListings, validDay} from '../src/launches.mjs';
import {examplePhrases, phraseFilters} from '../src/phrase.mjs';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks} from './selection-link.mjs';
import {mountCategoryChips} from './category-chips.mjs';
import {mountFilterChips} from './filter-chips.mjs';
import {mountPhoneSheet} from './phone-sheet.mjs';
import {createShortlist, mountShortlistPanel, saveButton} from './shortlist.mjs';
import {createListingView, metadata, mountBriefForm, mountTheme, walkingActions} from './listing-view.mjs';
import {mountBrowseBrief} from './browse-brief.mjs';
import {createMapSession} from './map-session.mjs';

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
const review = snapshot.review;
// The review landing opens on the example venue when it is present in the imported data.
const landingVenue = review && !location.hash ? rows.find(row => row.name.startsWith('Maxwell Food Centre')) : null;
const reachPanel = el('section', undefined, 'transit-view');
reachPanel.hidden = true;
let reachView;
$('nav-transit').hidden = !review?.transit;
const edition = review ? 'Local venue review' : snapshot.sample ? 'Sample edition' : 'Local edition';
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
  $('workspace').before(reachPanel);
  $('edition').textContent = 'Review';
  $('edition-date').firstChild.textContent = 'As of ';
  document.querySelector('.skip').textContent = 'Skip to venues';
  $('nav-board').hidden = true;
  document.querySelector('.brand').href = '#directory';
  document.querySelector('.pack-link').hidden = true;
  document.querySelector('.search-field').firstChild.textContent = 'Find a venue ';
  $('search').placeholder = 'Name, address or postal code';
  document.title = 'Venue review · MSME Launch';
  const {source, sourceUrl, licence, licenceUrl, accessedOn} = review.attribution;
  const notice = el('div', undefined, 'venue-credit');
  const credit = (text, url) => url ? Object.assign(link(text, url), {target:'_blank', rel:'noopener noreferrer'}) : text;
  notice.append(credit(source, sourceUrl), ' · Accessed ', accessedOn, ' · ', credit(licence, licenceUrl));
  const units = review.attribution.units;
  if (units) {
    document.querySelector('.search-field').firstChild.textContent = 'Find a venue or stall ';
    $('search').placeholder = 'Name, unit, address or postal code';
    const note = el('div', undefined, 'unit-note');
    note.append(credit(units.source, units.sourceUrl), ' · ', units.asOf, ' · Directory total of ', review.stalls,
      ' matched registrations. Current occupancy is unverified.');
    notice.append(note);
  }
  $('intro').after(notice);
  const mapCredit = el('div', 'Local review · ', 'venue-map-credit');
  mapCredit.append(credit(source, sourceUrl), ' · ', credit(licence, licenceUrl));
  if (units) mapCredit.append(' · ', credit('ACRA registrations', units.sourceUrl));
  $('map-dock').prepend(mapCredit);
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
  if (state.fullMap) mapSession.setFullMap(false);
  phoneSheet.reveal();
  $('results-title').focus();
});
const labelsFor = key => [...new Set(rows.map(r => r[key]))].sort();
for (const key of ['area', 'category']) for (const value of labelsFor(key)) $(key).add(new Option(value, value));
const shortlist = createShortlist(new Set(rows.map(row => row.id)));
mountShortlistPanel($('shortlist'), shortlist, rows, row => profileLink(row));
const filterMenus = ['area', 'category', 'sort'].map(id => enhanceSelect($(id)));
const categoryChips = mountCategoryChips($('filters'), $('category'), labelsFor('category'), review ? rows : null);
const savedToggle = $('saved-filter');
const syncSavedToggle = () => savedToggle.setAttribute('aria-pressed', String(state.savedOnly));
savedToggle.addEventListener('click', () => { state.savedOnly = !state.savedOnly; syncSavedToggle(); render(); });
shortlist.subscribe(() => { if (state.savedOnly) render(); });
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
const chips = mountFilterChips($('filters'), key => {
  if (key === 'saved') { state.savedOnly = false; syncSavedToggle(); }
  else { if (key === 'area') state.linkArea = false; $(key).value = ''; }
  render(); syncBrowseUrl(); $('search').focus();
});
const phoneSheet = mountPhoneSheet(document.querySelector('.feed'), $('map-area-filter'), () => $('search').focus());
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
function browseState() {
  return {
    hash: browseHash(), filters: currentFilters(), selected: state.selected, followMap: state.followMap,
    savedOnly: state.savedOnly, fullMap: state.fullMap, sort: $('sort').value,
    camera: mapSession.camera(), walkTo: mapSession.walkTo(),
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
  sinceDay = !review && validDay(since) && since <= snapshot.day ? since : '';
  sinceCalendar.setValue(sinceDay);
  examples.hidden = !examples.children.length || Boolean(query);
}
function currentBrowseHash() {
  const view = state.mapMode ? 'map' : 'directory';
  const row = state.mapMode ? rows.find(item => item.id === state.selected) : null;
  const filters = currentFilters();
  const area = row ? row.area : (state.linkArea ? '' : filters.area);
  return links.href({view, listing: row?.id, area, category: filters.category, since: filters.since, q: filters.query});
}
function syncBrowseUrl(push = false) {
  if (!state.mapMode && !state.dirMode) return;
  const hash = currentBrowseHash();
  if (location.hash === hash) return;
  if (push) history.pushState(null, '', hash);
  else history.replaceState(history.state, '', hash);
}
function stationLink({access}) {
  if (!access) return el('p','No stop within 1.5 km in this network.','unit-note');
  const at=review.attribution.transit.kind==='schedule'?'08:00':undefined;
  const walk=access.meters+' m direct · about '+access.minutes+' min on foot';
  return link('Start at '+access.name+' ('+access.id+') · '+walk,links.transit(access.id,30,at),'transit-link');
}
function profileLink(row, cls) {
  const anchor = link(row.name, '#listing/' + encodeURIComponent(row.id), cls);
  anchor.addEventListener('click', event => {
    if (!primaryClick(event)) return;
    const depth = history.state?.listingDepth || 0;
    const inListing = location.hash.startsWith('#listing/');
    const browse = inListing ? history.state?.browse : {
      ...browseState(), card: row.parentId ?? row.id, inPanel: mapSession.selectionContains(anchor),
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
  const name = browse.hash.startsWith('#transit') ? 'transit' : browse.hash.startsWith('#map') ? 'map' : browse.hash.startsWith('#directory') ? 'directory' : 'launch board';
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
  state.linkArea = true; setFilters({area: row.area});
  location.hash = links.href({listing: row.id, area: row.area});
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
  panel: $('listing'), heading: $('heading'), intro: $('intro'),
  snapshot, shortlist, profileLink, browseReturnLink, showOnMap, walkOnMap, stationLink,
});
const mapSession = createMapSession({
  $, el, button, rows, phone, shortlist, metadata, saveButton, review,
  walkingActions, profileLink, state, onDrawResults: drawResults, onSyncBrowseUrl: syncBrowseUrl,
});

let resultKey = '';
function drawResults() {
  const limited = Boolean(state.mapMode && state.followMap && mapSession.canFilterByView());
  const useSaved = state.route !== 'board' && state.savedOnly;
  const filters = currentFilters();
  $('clear-filters').hidden = !(limited || useSaved || filters.query || filters.category || filters.area || (state.route !== 'board' && filters.since));
  const shown = limited ? state.visible.filter(row => mapSession.inView(row.coords)) : state.visible;
  if (limited && state.selected && !mapSession.hasActiveWalk() && !shown.some(row => row.id === state.selected)) mapSession.pick(null);
  const empty = limited && state.visible.length && state.visible.every(row => !row.coords) ? 'Matching businesses have no published locations. Turn off the map-area filter to see them.' :
    limited && state.visible.length ? 'No businesses in this map area. Move the map, fit locations, or turn off the map-area filter.' :
    useSaved ? (shortlist.list().length ? 'No saved businesses match these filters.' : 'No saved businesses yet. Save a business to find it here.') :
    review ? 'No venues match these filters.' : rows.length ? 'No launches match this date and these filters.' : 'The first approved launch will appear here.';
  if (review) $('results-title').textContent = 'Venues · ' + shown.length + ' of ' + rows.length;
  const key = JSON.stringify([state.mapMode, review?.stalls ? filters.query : '', shown.map(row => row.id), shown.length ? '' : empty]);
  if (key !== resultKey) {
    resultKey = key;
    mapSession.syncResultCards(shown);
    $('results').replaceChildren(...shown.map(resultRow));
    if (!shown.length) $('results').append(el('p', empty, 'empty'));
    mapSession.applyCardAttributes();
  }
  mapSession.syncStatus(shown);
  const control = $('map-area-filter');
  if (control.getAttribute('aria-pressed') !== String(limited)) control.setAttribute('aria-pressed', String(limited));
}
function resultRow(row) {
  const card = el('article', undefined, 'row'); card.id = 'card-' + row.id; card.dataset.id = row.id;
  const mark = el('span', row.name.split(/\s+/).filter(word => /[\p{Letter}\p{Number}]/u.test(word)).slice(0, 2).map(word => [...word][0]).join(''), 'shop-mark');
  mark.setAttribute('aria-hidden', 'true');
  const info = el('div');
  info.append(metadata(row), profileLink(row, 'row-title'), el('p', row.summary));
  if (review?.transit) info.append(stationLink(row));
  if (row.units) info.append(unitRoster(row, profileLink, {query:$('search').value}));
  info.append(saveButton(shortlist, row));
  card.append(mark, info);
  if (state.mapMode) {
    if (row.coords) {
      card.addEventListener('pointerenter', () => mapSession.setHoveredCard(row.id));
      card.addEventListener('pointerleave', () => mapSession.setHoveredCard(null, row.id));
      info.append(button('Locate on map', 'text-button', () => { mapSession.choose(row.id); mapSession.focusPin(row.id); }));
    } else info.append(el('small', 'List only · location unavailable'));
  }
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
  const transit=review?.transit && /^#transit(?:\?|$)/.test(location.hash);
  reachPanel.hidden=!transit;
  if (review?.transit) (transit ? reachPanel : $('intro')).after(document.querySelector('.venue-credit'));
  if (transit) {
    state.mapMode = state.dirMode = false;
    phoneSheet.setActive(false);
    listingView.clear();
    updateDashboard(null);
    for (const id of ['workspace','listing','pack']) $(id).hidden=true;
    skipList.hidden=true;
    for (const node of document.querySelectorAll('nav [aria-current]')) node.removeAttribute('aria-current');
    $('nav-transit').setAttribute('aria-current','page');
    $('heading').textContent='Transit reach';
    $('intro').textContent='Journeys start at the stop and include up to 1.5 km of direct walking.';
    return import('transit-preview').then(({mountReach})=>{
      if (reachPanel.hidden) return;
      reachView ??= mountReach(reachPanel,rows,profileLink);
      reachView.show(location.hash);
    }).catch(error=>{
      reachPanel.textContent='Transit unavailable. Return to the directory or reconnect to the local preview.';
      console.error(error);
    });
  }
  $('nav-transit').removeAttribute('aria-current');
  if (review && !/^#(?:(?:directory|map)(?:\?|$)|listing\/)/.test(location.hash))
    history.replaceState(null, '', location.hash ? '#directory' : '#map');
  const hash = location.hash.slice(1);
  const isListing = hash.startsWith('listing/'), isPack = hash === 'opening-pack';
  const archive = hash.startsWith('board/') ? hash.slice(6) : snapshot.day;
  boardDay = validDay(archive) && archive <= snapshot.day ? archive : snapshot.day;
  boardCalendar.setValue(boardDay);
  state.mapMode = hash === 'map' || hash.startsWith('map?');
  state.dirMode = hash === 'directory' || hash.startsWith('directory?');
  phoneSheet.setActive(state.mapMode);
  state.route = state.mapMode || state.dirMode || isListing ? 'directory' : 'board';
  const daily = state.route === 'board', useSaved = !daily && state.savedOnly;
  categoryChips.update($('category').value);
  chips.update({category: $('category').value, area: $('area').value, saved: useSaved});
  phoneSheet.setFilters([$('category').value, $('area').value, useSaved ? 'Saved' : ''].filter(Boolean));
  $('planning-areas').hidden = !state.mapMode;
  $('map-area-filter').hidden = !state.mapMode || !mapSession.canFilterByView() || mapSession.hasMapIssue();
  $('map-badges-toggle').hidden = !state.mapMode || mapSession.hasMapIssue();
  browseBrief?.setVisible((state.mapMode || state.dirMode) && !isListing && !isPack);
  $('workspace').classList.toggle('map-workspace', state.mapMode);
  mapSession.syncFullMap();
  const activeNav = isPack ? null : state.mapMode ? 'browse-map' : 'nav-' + state.route;
  for (const id of ['nav-board', 'nav-directory', 'browse-map']) {
    if (id === activeNav) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
  $('workspace').hidden = isListing || isPack; $('listing').hidden = !isListing; $('pack').hidden = !isPack;
  skipList.hidden = isListing || isPack;
  $('date-label').hidden = !daily; $('since-label').hidden = daily || Boolean(review);
  $('sort-label').hidden = daily || Boolean(review); savedToggle.hidden = daily;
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
  if (!review) {
    $('heading').textContent = daily ? 'Launch board' : state.mapMode ? 'Business map' : 'Business directory';
    $('intro').textContent = daily ? 'Singapore openings for the selected day, in alphabetical order.' : state.mapMode ? 'Explore mapped businesses and their neighbourhoods.' : 'Browse independent businesses by neighbourhood and category.';
    $('results-title').textContent = daily ? 'Daily launches' : 'Business listings';
  } else {
    $('heading').textContent = state.mapMode
      ? (review.attribution.units ? 'Singapore Venue Directory' : 'Venue map') : 'Venue directory';
    $('intro').textContent = 'Local review only · Awaiting consent and approval';
  }
  const ordered = review ? rows : daily ? board(rows, boardDay) : sortListings(rows, $('sort').value);
  const filters = currentFilters();
  if (daily) filters.since = '';
  else if (state.savedOnly) filters.savedIds = new Set(shortlist.list());
  state.visible = filterListings(ordered, filters);
  if (!state.visible.some(r => r.id === state.selected)) state.selected = null;
  for (const choice of $('overview').querySelectorAll('button')) {
    if (choice.dataset.area === $('area').value) choice.setAttribute('aria-current', 'true');
    else choice.removeAttribute('aria-current');
  }
  if (!state.mapMode || !mapSession.hasPendingCamera()) drawResults();
  return mapSession.refreshMap();
}
const linkNotices = {withdrawn: 'That listing is no longer in this edition.', 'unknown-area': 'That area is not in this edition.'};
function applySelectionLink(oldHash = '') {
  const notice = $('link-notice'); notice.hidden = true;
  const h = location.hash;
  const onMap = h === '#map' || h.startsWith('#map?'), onDir = h === '#directory' || h.startsWith('#directory?');
  if (!onMap && !onDir) return;
  const found = links.resolve(h, rows, snapshot.day);
  if (found.status === 'none') {
    state.selected = null;
    if (landingVenue && !oldHash && h === '#map') {
      state.selected = landingVenue.id;
      const [longitude, latitude] = landingVenue.coords;
      mapSession.setPending({center: [longitude, latitude - 0.04], zoom: 12, bearing: 0, pitch: 0}, null);
      return;
    }
    if ((onDir && oldHash.startsWith('#directory?')) || (onMap && oldHash.startsWith('#map?') && !state.linkArea)) {
      state.linkArea = false; setFilters({});
    }
    return;
  }
  if (found.status !== 'ok') {
    history.replaceState(null, '', '#' + (found.view ?? (onDir ? 'directory' : 'map')));
    state.selected = null; state.linkArea = false; setFilters({});
    if (linkNotices[found.status]) { notice.textContent = linkNotices[found.status]; notice.hidden = false; }
    return;
  }
  state.linkArea = Boolean(found.row && !found.category && !found.since && !found.query);
  setFilters({area: found.area, category: found.category, since: found.since, query: found.query});
  state.selected = found.row?.id ?? null; state.followMap = false;
  const walkTo = found.row && state.pendingDrawerWalk?.fromId === found.row.id ? state.pendingDrawerWalk.toId : null;
  state.pendingDrawerWalk = null;
  mapSession.setPending(walkTo ? null : (found.row?.coords ? {center: found.row.coords, zoom: 14, bearing: 0, pitch: 0} : null), walkTo);
}
async function enterRoute(returning = false, browse = history.state?.browse, oldHash = '') {
  const restore = browse && browse.hash === browseHash();
  if (restore) {
    state.linkArea = false;
    setFilters(browse.filters); state.selected = browse.selected; state.followMap = browse.followMap === true;
    state.savedOnly = browse.savedOnly === true; state.fullMap = browse.fullMap === true; syncSavedToggle();
    if ([...$('sort').options].some(opt => opt.value === browse.sort)) $('sort').value = browse.sort;
    const onMap = browse.hash.startsWith('#map');
    mapSession.setPending(onMap ? browse.camera : null, onMap ? browse.walkTo : null);
  } else applySelectionLink(oldHash);
  await render();
  if (!restore) syncBrowseUrl();
  if (returning && restore && browse.hash === browseHash()) {
    if (browse.hash.startsWith('#transit')) { reachView?.focus(browse.card); return; }
    const card = $('card-' + browse.card)?.querySelector('.row-title');
    const pinLink = browse.inPanel && mapSession.panelFocusLink();
    (pinLink || card || $('search')).focus();
  }
}
mountBriefForm($('brief-form'), $('brief-status'));
$('search').addEventListener('input', applyPhrase);
$('map-area-filter').addEventListener('click', () => { state.followMap = !state.followMap; render(); });
$('clear-filters').addEventListener('click', () => {
  if (state.mapMode) state.followMap = false;
  state.savedOnly = false; state.linkArea = false; syncSavedToggle();
  browseBrief?.reset(); mapSession.resetBadges();
  $('sort').value = 'launch';
  setFilters({since: state.route === 'board' ? sinceDay : ''});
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
    if (saved && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
      const parsed = JSON.parse(saved);
      if (parsed?.hash === browseHash() && ['query', 'category', 'area', 'since'].every(key => typeof parsed.filters?.[key] === 'string')) return parsed;
    }
  } catch { /* Fall back to the current history entry. */ }
}
mapSession.positionMap(); phone.addEventListener('change', mapSession.positionMap);
// Review defaults to the dark map palette while preserving an explicit theme choice.
if (review?.attribution.units) {
  try {
    if (!localStorage.getItem('msme-launch.theme')) localStorage.setItem('msme-launch.theme', 'dark');
  } catch { /* The system theme remains available without storage. */ }
}
mountTheme($('theme'), () => mapSession.updateTheme());
if (review && !location.hash) history.replaceState(null, '', '#map');
areaIndex(); void enterRoute(false, reloadBrowse()).then(() => {
  if (landingVenue) {
    const roster = document.querySelector('#selection .unit-roster');
    if (roster) {
      roster.addEventListener('toggle', () => requestAnimationFrame(() => {
        const selection = document.getElementById('selection');
        if (selection?.contains(roster) && roster.open) selection.scrollTop = 0;
      }), {once: true});
      roster.open = true;
    }
  }
});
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
  mapSession.syncOnline();
}
window.addEventListener('online', connection); window.addEventListener('offline', connection); void connection();

const toolHost = document.modelContext ?? navigator.modelContext;
if (!review && toolHost?.registerTool) import('./tools.mjs').then(m => m.register(toolHost, snapshot)).catch(error => console.error('WebMCP registration unavailable', error));
