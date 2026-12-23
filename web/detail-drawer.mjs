import {showUnit, unitRoster} from './venue-units.mjs';
import {shareLink} from './share.mjs';
import {saveButtonElement} from './shortlist.mjs';
import {compareButton} from './compare.mjs';
import {openStreetMapPointLink} from 'geo-owner';

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const button = (title, cls, action) => {
  const node = el('button', title, cls); node.type = 'button'; node.addEventListener('click', action); return node;
};
const time = day => Object.assign(el('time', day), {dateTime: day});

export function mountDetailDrawer(host, {snapshot, shortlist, comparison, profileLink, showOnMap, walkOnMap, showReachable, metadata, formatWalkSummary, stationLink, onDismiss, onPanelChange, onGroupFilter}) {
  const rows = snapshot.listings;
  const units = new Map(rows.flatMap(venue => (venue.units ?? []).map(unit => [unit.id, {unit, venue}])));
  const feed = snapshot.review ? document.querySelector('.feed') : null;
  const trigger = feed ? document.getElementById('venues-toggle') : el('button');
  const shortlistPage = document.getElementById('shortlist');
  const shortlistTrigger = document.getElementById('shortlist-toggle');
  shortlistPage.dataset.panelTab = 'shortlist'; shortlistPage.dataset.panelLabel = 'Shortlist';
  shortlistPage.dataset.panelIcon = 'ListChecks'; shortlistPage.hidden = true;
  const info = feed ? host.querySelector('.venue-credit') : null;
  if (!feed) { trigger.type = 'button'; trigger.hidden = true; host.before(trigger); }
  else { feed.dataset.panelTab = 'venues'; feed.dataset.panelLabel = 'Listings'; feed.dataset.panelIcon = 'Square'; info.dataset.panelTab = 'info'; info.dataset.panelLabel = 'Info'; info.dataset.panelIcon = 'HelpCircle'; }
  const page = el('section', undefined, 'detail-drawer-body');
  page.id = 'listing';
  if (!feed) { page.dataset.panelTab = 'details'; page.dataset.panelLabel = 'Preview details'; }
  page.append(el('p', 'Select a venue to see its details.'));
  if (feed) { page.hidden = true; feed.append(page); }
  host.replaceChildren(...(feed ? [feed, shortlistPage, info] : [page, shortlistPage]));
  let currentId = null, opener = null, groupOpener = null, groupWatcher = null, shared, loading, revision = 0, closing = false;
  let groupContent = null, groupFiltered = false;
  let detailLabel = 'Listing preview';

  function clearGroupOpener() {
    groupWatcher?.disconnect(); groupWatcher = null;
    groupOpener?.setAttribute('aria-expanded', 'false');
    groupOpener = null;
    groupContent?.remove(); groupContent = null;
    if (groupFiltered) { groupFiltered = false; onGroupFilter?.(null); }
  }

  function syncTriggers() {
    for (const node of document.querySelectorAll('.preview-button'))
      node.setAttribute('aria-expanded', String(Boolean(shared?.isOpen && (feed ? !page.hidden : shared.activeKey === 'details') && currentId) && node.dataset.previewId === (feed ? page.dataset.venueId : currentId)));
  }
  function returnFocus() {
    if (opener && opener !== document.body && opener.isConnected && opener.getClientRects().length > 0 && !opener.closest('[hidden],[inert]')) opener.focus({preventScroll:true});
    else (feed ? trigger : document.getElementById('search'))?.focus({preventScroll:true});
    opener = null;
  }
  function syncPanelTriggers(open, key) {
    shortlistTrigger.setAttribute('aria-expanded', String(open));
    shortlistTrigger.toggleAttribute('data-active', open && key === 'shortlist');
    if (feed) trigger.toggleAttribute('data-active', open && key === 'venues');
  }
  function ensurePanel() {
    loading ??= import('floating-panel-owner').then(({mountFloatingPanel}) => {
      shared = mountFloatingPanel(trigger, host, {
        label: feed ? 'Listings' : 'Listing preview', tablistLabel: feed ? 'Listings' : 'Preview', activeKey: feed ? 'venues' : 'details', returnFocus,
        onChange({open, key}) {
          syncPanelTriggers(open, key);
          if (!open) { revision++; currentId = null; clearGroupOpener(); page.replaceChildren(el('p', 'Select a venue to see its details.')); if (feed) { page.hidden = true; feed.append(page); } detailLabel = 'Listing preview'; setDetailsLabel('Preview details'); if (!closing) onDismiss?.(); }
          else host.querySelector('[role="dialog"]')?.setAttribute('aria-label', key === 'shortlist' ? 'Shortlist' : feed ? 'Listings' : detailLabel);
          if (feed) onPanelChange?.(open);
          syncTriggers();
        },
      });
      return shared;
    }).catch(error => { loading = undefined; throw error; });
    return loading;
  }

  function syncAppBarOffset() {
    const bar = document.querySelector('.app-bar');
    if (bar) document.documentElement.style.setProperty('--app-bar-height', bar.offsetHeight + 'px');
  }

  function close(restoreFocus = true) {
    revision++;
    if (shared?.isOpen) { closing = true; try { shared.close(restoreFocus); } finally { closing = false; } }
    else { currentId = null; clearGroupOpener(); syncTriggers(); }
    if (!restoreFocus) opener = null;
  }

  async function prepare(triggerNode, id) {
    const pending = ++revision;
    if (!shared?.isOpen && triggerNode instanceof HTMLElement) opener = triggerNode;
    currentId = id;
    syncAppBarOffset();
    let panel;
    try { panel = await ensurePanel(); }
    catch (error) {
      if (pending === revision) { currentId = null; syncTriggers(); }
      const notice = document.getElementById('link-notice');
      if (notice) { notice.textContent = id ? 'Details unavailable. Try again.' : 'Locations unavailable. Browse the directory instead.'; notice.hidden = false; }
      console.error(error);
      return;
    }
    return pending === revision ? panel : null;
  }

  function setDetailsLabel(label) {
    if (feed) return;
    page.dataset.panelLabel = label;
    const tab = host.querySelector('[data-agentic-floating-panel-tab-key="details"]');
    if (tab) { tab.setAttribute('aria-label', label); tab.title = label; tab.querySelector('span').textContent = label; }
  }

  function showPage(panel, title, dialogLabel, tabLabel) {
    detailLabel = dialogLabel;
    if (feed) {
      const card = document.getElementById('card-' + page.dataset.venueId);
      if (!card) title.classList.remove('inline-detail-heading');
      (card?.querySelector(':scope > div') ?? feed).append(page);
      page.hidden = false;
      panel.open('venues', {focus:false});
      if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
      host.querySelector('[role="dialog"]').setAttribute('aria-label', 'Listings');
      syncTriggers();
      page.scrollIntoView({block:'nearest'});
      (title.classList.contains('inline-detail-heading') ? card?.querySelector('.preview-button') : title)?.focus({preventScroll:true});
      return;
    }
    panel.open('details', {focus:false});
    if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
    host.querySelector('[role="dialog"]').setAttribute('aria-label', dialogLabel);
    setDetailsLabel(tabLabel);
    syncTriggers(); title.focus({preventScroll:true});
  }

  async function showVenues(focus = true, id = null) {
    if (!feed) return;
    const pending = ++revision;
    syncAppBarOffset();
    let panel;
    try { panel = await ensurePanel(); } catch (error) { console.error(error); return; }
    if (pending !== revision) return;
    panel.open('venues', {focus:false});
    if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
    host.querySelector('[role="dialog"]')?.setAttribute('aria-label', 'Listings');
    syncTriggers();
    const target = id ? document.getElementById('card-' + id)?.querySelector('.row-title') : document.getElementById('results-title');
    if (focus && target) { if (id) target.scrollIntoView({block:'nearest'}); target.focus({preventScroll:true}); }
  }

  async function showShortlist() {
    const pending = ++revision;
    opener = shortlistTrigger;
    syncAppBarOffset();
    let panel;
    try { panel = await ensurePanel(); } catch (error) { console.error(error); return; }
    if (pending !== revision) return;
    panel.open('shortlist');
    if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
    host.querySelector('[role="dialog"]')?.setAttribute('aria-label', 'Shortlist');
  }
  shortlistTrigger.hidden = false;
  shortlistTrigger.setAttribute('aria-controls', host.id);
  shortlistTrigger.setAttribute('aria-haspopup', 'dialog');
  shortlistTrigger.addEventListener('click', () => {
    if (shared?.isOpen && shared.activeKey === 'shortlist') shared.close();
    else void showShortlist();
  });
  if (feed) {
    trigger.addEventListener('click', event => {
      if (shared?.isOpen && shared.activeKey !== 'venues') {
        opener = trigger; event.stopImmediatePropagation(); void showVenues();
      }
    }, {capture:true});
    trigger.addEventListener('click', () => { if (!shared) void showVenues(); });
  }

  async function openGroup(members, triggerNode, onSelect) {
    clearGroupOpener();
    if (feed && !page.hidden) { page.hidden = true; feed.append(page); }
    if (triggerNode instanceof HTMLElement) opener = triggerNode;
    const panel = await prepare(triggerNode, null);
    if (!panel) return;
    if (!triggerNode?.isConnected) { close(); return; }
    groupOpener = triggerNode; groupOpener?.setAttribute('aria-expanded', 'true');
    const title = el('h2', members.length + ' locations here'); title.tabIndex = -1;
    groupFiltered = true; onGroupFilter?.(members.map(member => member.id));
    if (feed) {
      groupContent = el('section', undefined, 'drawer-group');
      groupContent.append(title, button('Show all listings', 'agentic-toolbar-item touch-action', () => {
        clearGroupOpener(); document.getElementById('results-title')?.focus();
      }));
      feed.insertBefore(groupContent, document.getElementById('results'));
      panel.open('venues', {focus:false});
      if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
      syncTriggers(); groupContent.scrollIntoView({block:'nearest'}); title.focus({preventScroll:true});
    } else {
      const list = el('ul', undefined, 'drawer-options');
      for (const member of members) {
        const item = el('li');
        item.append(button(member.label, 'agentic-toolbar-item touch-action', () => { close(false); onSelect(member.id); }));
        list.append(item);
      }
      page.replaceChildren(title, list); showPage(panel, title, 'Locations here', 'Locations here');
    }
    const map = document.getElementById('map');
    if (map) {
      groupWatcher = new MutationObserver(() => {
        if (triggerNode.isConnected) return;
        if (!feed) { close(); return; }
        const focus = groupContent?.contains(document.activeElement);
        clearGroupOpener();
        if (focus) document.getElementById('results-title')?.focus({preventScroll:true});
      });
      groupWatcher.observe(map, {childList:true, subtree:true});
    }
  }

  async function open(rowOrId, triggerNode = document.activeElement) {
    const id = typeof rowOrId === 'string' ? rowOrId : rowOrId?.id;
    const unit = units.get(id);
    const row = unit?.unit ?? rows.find(r => r.id === id);
    if (!feed) clearGroupOpener();
    if (feed && currentId === id && !page.hidden && triggerNode?.closest?.('.row')) {
      revision++; currentId = null; page.hidden = true; feed.append(page); syncTriggers(); return;
    }
    if (!row) {
      const panel = await prepare(triggerNode, id);
      if (!panel) return;
      if (feed) delete page.dataset.venueId;
      const title = el('h2', 'Listing unavailable'); title.tabIndex = -1;
      page.replaceChildren(title, el('p', 'This listing is outside the saved edition.'));
      showPage(panel, title, 'Listing preview', 'Preview details');
      return;
    }
    const panel = await prepare(triggerNode, row.id);
    if (!panel) return;
    if (feed) page.dataset.venueId = unit?.venue.id ?? row.id;
    const title = el('h2', row.name);
    title.id = 'drawer-title';
    title.tabIndex = -1;
    if (feed && !unit) { title.className = 'inline-detail-heading'; }
    const body = document.createDocumentFragment();
    if (unit) {
      const intro = el('p');
      showUnit({panel:body, heading:title, intro, ...unit, profileLink, showOnMap: venue => { close(false); showOnMap(venue); }, stationLink});
      page.replaceChildren(title, intro, body);
      showPage(panel, title, 'Listing preview', 'Preview details');
      return;
    }
    const dates = el('p', undefined, 'detail-drawer-dates');
    if (row.day) dates.append('Opened ', time(row.opened), ' · Launched ', time(row.day));
    else dates.textContent = snapshot.review ? 'Local review · ' + snapshot.review.attribution.source : 'Local venue review';

    const shareStatus = el('p', undefined, 'share-status');
    shareStatus.setAttribute('role', 'status');
    const actions = el('div', undefined, 'drawer-actions');
    const share = button('Share', 'agentic-toolbar-item touch-action', async () => {
      shareStatus.textContent = await shareLink(row.name, new URL('#listing/' + encodeURIComponent(row.id), location.href).href);
    });
    const alreadySelectedOnMap = (location.hash === '#map' || location.hash.startsWith('#map?')) &&
      document.getElementById('selection')?.dataset.id === row.id && !document.getElementById('selection')?.hidden;
    if (!feed && row.coords && !alreadySelectedOnMap) {
      const viewMap = button('Show on the map', 'agentic-toolbar-item touch-action', () => { close(false); showOnMap(row); });
      actions.append(viewMap);
    }
    if (row.coords) {
      const osm = Object.assign(el('a', 'Open in OpenStreetMap', 'agentic-toolbar-item touch-action'), {href:openStreetMapPointLink(row.coords), target:'_blank', rel:'noopener noreferrer'});
      actions.append(osm);
    }
    if (!feed) actions.append(saveButtonElement(shortlist, row), compareButton(comparison, row));
    if (row.day) actions.append(share);
    if (row.coords) actions.append(button('Reachable venues', 'agentic-toolbar-item touch-action', () => { close(false); showReachable(row); }));
    if (!feed) body.append(metadata(row), el('p', row.summary));
    body.append(dates, actions, shareStatus);
    if (!feed && snapshot.review?.transit && row.area !== 'Malaysia') body.append(stationLink(row));
    if (row.units) body.append(unitRoster(row, profileLink, {expanded:true, query:document.getElementById('search')?.value ?? ''}));
    if (row.founderNote) body.append(el('h3', 'From the founder'), el('p', row.founderNote));
    if (row.openingOffer) body.append(el('h3', 'Opening offer'), el('p', row.openingOffer));
    if (row.reviewUrl) {
      const qr = Object.assign(el('img'), {src:snapshot.reviewCodes[row.id], alt:'QR code for the founder’s review page'});
      const details = el('details'); details.append(el('summary', 'Show review QR'), qr);
      body.append(el('h3', 'First reviews'), Object.assign(el('a', 'Open the founder’s review page', 'agentic-toolbar-item touch-action'), {href:row.reviewUrl, target:'_blank', rel:'noopener noreferrer'}), details);
    }
    if (row.socialUrls) {
      const links = el('div', undefined, 'profile-links');
      for (const url of row.socialUrls) links.append(Object.assign(el('a', new URL(url).hostname), {href:url, target:'_blank', rel:'noopener noreferrer'}));
      body.append(el('h3', 'Follow this business'), links);
    }
    if (snapshot.sample) body.append(el('p', 'This fictional listing illustrates a concierge launch.'));

    const savedWalksHost = el('div', undefined, 'detail-drawer-walks');
    savedWalksHost.hidden = true;
    import('edition-walks').then(({default: saved}) => {
      if (currentId !== row.id || !savedWalksHost.isConnected) return;
      const fromHere = saved.filter(w => w.fromId === row.id);
      if (!fromHere.length) return;
      const list = el('ul', undefined, 'drawer-walk-list');
      for (const path of fromHere) {
        const dest = rows.find(r => r.id === path.toId);
        if (!dest) continue;
        const item = el('li', undefined, 'drawer-walk-item');
        const line = el('p');
        line.append(el('strong', dest.name), document.createTextNode(' · saved walk: ' + formatWalkSummary(path.meters)));
        const itemActions = el('div', undefined, 'drawer-actions');
        const previewDest = button('Preview', 'agentic-toolbar-item touch-action', () => open(dest, opener));
        previewDest.setAttribute('aria-label', 'Preview ' + dest.name);
        const walkBtn = button('Walk on map', 'agentic-toolbar-item touch-action', () => { close(false); walkOnMap?.(row, dest.id); });
        walkBtn.setAttribute('aria-label', 'Walk on map to ' + dest.name);
        itemActions.append(previewDest, walkBtn);
        item.append(line, itemActions);
        list.append(item);
      }
      if (list.children.length) {
        savedWalksHost.replaceChildren(el('h3', 'Saved walking paths'), list);
        savedWalksHost.hidden = false;
      }
    }).catch(() => {});

    body.append(savedWalksHost);
    page.replaceChildren(title, body);
    showPage(panel, title, 'Listing preview', 'Preview details');
  }

  function reconcile() {
    if (!feed || page.hidden || !currentId) return;
    const card = document.getElementById('card-' + page.dataset.venueId);
    if (card) card.querySelector(':scope > div')?.append(page);
    else { currentId = null; page.hidden = true; feed.append(page); }
    syncTriggers();
  }
  return {open, openGroup, showVenues, close, reconcile, clearGroup:clearGroupOpener, get currentId() { return currentId; }};
}
