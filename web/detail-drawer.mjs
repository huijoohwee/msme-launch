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

export function mountDetailDrawer(host, {snapshot, shortlist, comparison, profileLink, showOnMap, walkOnMap, showReachable, metadata, formatWalkSummary, stationLink, onDismiss, onGroupFilter}) {
  const rows = snapshot.listings;
  const units = new Map(rows.flatMap(venue => (venue.units ?? []).map(unit => [unit.id, {unit, venue}])));
  const feed = host.querySelector('.feed'), list = document.getElementById('results');
  const trigger = document.getElementById('venues-toggle');
  const shortlistTrigger = document.getElementById('shortlist-toggle');
  const page = el('section', undefined, 'detail-drawer-body');
  page.id = 'listing';
  // Details open inside the listing's own card. Without a card in the list they stand above it.
  function park(hidden = true) { page.hidden = hidden; feed.insertBefore(page, list); }
  park();
  let currentId = null, opener = null, groupOpener = null, groupWatcher = null, shared, loading, revision = 0, closing = false;
  let groupContent = null, groupFiltered = false;

  function clearGroupOpener() {
    groupWatcher?.disconnect(); groupWatcher = null;
    groupOpener?.setAttribute('aria-expanded', 'false');
    groupOpener = null;
    groupContent?.remove(); groupContent = null;
    if (groupFiltered) { groupFiltered = false; onGroupFilter?.(null); }
  }

  function syncTriggers() {
    for (const node of document.querySelectorAll('.preview-button'))
      node.setAttribute('aria-expanded', String(Boolean(shared?.isOpen && !page.hidden && currentId) && node.dataset.previewId === page.dataset.venueId));
  }
  function returnFocus() {
    if (opener && opener !== document.body && opener.isConnected && opener.getClientRects().length > 0 && !opener.closest('[hidden],[inert]')) opener.focus({preventScroll:true});
    else trigger.focus({preventScroll:true});
    opener = null;
  }
  function syncPanelTriggers(open, key) {
    shortlistTrigger.setAttribute('aria-expanded', String(open));
    shortlistTrigger.toggleAttribute('data-active', open && key === 'shortlist');
    trigger.toggleAttribute('data-active', open && key === 'venues');
  }
  function ensurePanel() {
    loading ??= import('floating-panel-owner').then(({mountFloatingPanel}) => {
      shared = mountFloatingPanel(trigger, host, {
        label: 'Listings', activeKey: 'venues', returnFocus,
        onChange({open, key}) {
          syncPanelTriggers(open, key);
          if (!open) { revision++; currentId = null; clearGroupOpener(); park(); if (!closing) onDismiss?.(); }
          else {
            host.querySelector('[role="dialog"]')?.setAttribute('aria-label', {shortlist: 'Shortlist', chat: 'Chat', 'agent-tools': 'Agent tools', social: 'Social posts', deal: 'Deal review'}[key] ?? 'Listings');
            host.querySelector('[data-panel-tab="' + key + '"]')?.dispatchEvent(new Event('panelshow'));
          }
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
    // Focus returns to the last control outside the panel, such as the venue card on the map.
    if (triggerNode instanceof HTMLElement && (!shared?.isOpen || !host.contains(triggerNode))) opener = triggerNode;
    currentId = id;
    syncAppBarOffset();
    let panel;
    try { panel = await ensurePanel(); }
    catch (error) {
      if (pending === revision) { currentId = null; syncTriggers(); }
      const notice = document.getElementById('link-notice');
      if (notice) { notice.textContent = id ? 'Details unavailable. Try again.' : 'Locations unavailable. Try again.'; notice.hidden = false; }
      console.error(error);
      return;
    }
    return pending === revision ? panel : null;
  }

  function showPage(panel, title) {
    const card = document.getElementById('card-' + page.dataset.venueId);
    if (card) card.querySelector(':scope > div').append(page);
    else {
      title.classList.remove('inline-detail-heading'); park(false);
      page.append(button('Close details', 'agentic-toolbar-item touch-action listing-alone', () => {
        revision++; currentId = null; park(); syncTriggers(); onDismiss?.(); document.getElementById('results-title').focus();
      }));
    }
    page.hidden = false;
    panel.open('venues', {focus:false});
    if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
    host.querySelector('[role="dialog"]').setAttribute('aria-label', 'Listings');
    syncTriggers();
    page.scrollIntoView({block:'nearest'});
    (title.classList.contains('inline-detail-heading') ? card?.querySelector('.preview-button') : title)?.focus({preventScroll:true});
  }

  async function showVenues(focus = true, id = null) {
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
  shortlistTrigger.setAttribute('aria-controls', host.id);
  shortlistTrigger.setAttribute('aria-haspopup', 'dialog');
  shortlistTrigger.addEventListener('click', () => {
    if (shared?.isOpen && shared.activeKey === 'shortlist') shared.close();
    else void showShortlist();
  });
  trigger.addEventListener('click', event => {
    if (shared?.isOpen && shared.activeKey !== 'venues') {
      opener = trigger; event.stopImmediatePropagation(); void showVenues();
    }
  }, {capture:true});
  trigger.addEventListener('click', () => { if (!shared) void showVenues(); });

  async function openGroup(members, triggerNode) {
    clearGroupOpener();
    park();
    if (triggerNode instanceof HTMLElement) opener = triggerNode;
    const panel = await prepare(triggerNode, null);
    if (!panel) return;
    if (!triggerNode?.isConnected) { close(); return; }
    groupOpener = triggerNode; groupOpener?.setAttribute('aria-expanded', 'true');
    const title = el('h2', members.length + ' locations here'); title.tabIndex = -1;
    groupFiltered = true; onGroupFilter?.(members.map(member => member.id));
    groupContent = el('section', undefined, 'drawer-group');
    groupContent.append(title, button('Show all listings', 'agentic-toolbar-item touch-action', () => {
      clearGroupOpener(); document.getElementById('results-title')?.focus();
    }));
    feed.insertBefore(groupContent, list);
    panel.open('venues', {focus:false});
    if (panel.isMinimized) panel.setMinimized(false, {focusControl:false});
    syncTriggers(); groupContent.scrollIntoView({block:'nearest'}); title.focus({preventScroll:true});
    const map = document.getElementById('map');
    if (map) {
      groupWatcher = new MutationObserver(() => {
        if (triggerNode.isConnected) return;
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
    if (currentId === id && !page.hidden && triggerNode?.closest?.('.row')) {
      revision++; currentId = null; park(); syncTriggers(); return;
    }
    if (!row) {
      const panel = await prepare(triggerNode, id);
      if (!panel) return;
      delete page.dataset.venueId;
      const title = el('h2', 'Listing unavailable'); title.tabIndex = -1;
      page.replaceChildren(title, el('p', 'This listing is outside the saved edition.'));
      showPage(panel, title);
      return;
    }
    const panel = await prepare(triggerNode, row.id);
    if (!panel) return;
    page.dataset.venueId = unit?.venue.id ?? row.id;
    const title = el('h2', row.name);
    title.id = 'drawer-title';
    title.tabIndex = -1;
    if (!unit) title.className = 'inline-detail-heading';
    const body = document.createDocumentFragment();
    if (unit) {
      const intro = el('p');
      showUnit({panel:body, heading:title, intro, ...unit, profileLink, showOnMap: venue => { close(false); showOnMap(venue); }, stationLink});
      page.replaceChildren(title, intro, body);
      showPage(panel, title);
      return;
    }
    const dates = el('p', undefined, 'detail-drawer-dates');
    if (row.day) dates.append('Opened ', time(row.opened), ' · Launched ', time(row.day));
    else if (row.status) dates.append('Source: ' + row.status.source + ' · ', time(row.status.sourceDate));
    dates.hidden = !dates.childNodes.length;

    const shareStatus = el('p', undefined, 'share-status');
    shareStatus.setAttribute('role', 'status');
    const actions = el('div', undefined, 'drawer-actions');
    const share = button('Share', 'agentic-toolbar-item touch-action', async () => {
      shareStatus.textContent = await shareLink(row.name, new URL('#listing/' + encodeURIComponent(row.id), location.href).href);
    });
    // A card already shows these. The style sheet hides them while the details sit inside one.
    const alone = el('div', undefined, 'listing-alone'), aloneActions = el('div', undefined, 'drawer-actions');
    if (row.coords) aloneActions.append(button('Show on the map', 'agentic-toolbar-item touch-action', () => { close(false); showOnMap(row); }));
    aloneActions.append(saveButtonElement(shortlist, row), compareButton(comparison, row));
    alone.append(metadata(row), el('p', row.summary), aloneActions);
    if (row.coords) {
      const osm = Object.assign(el('a', 'Open in OpenStreetMap', 'agentic-toolbar-item touch-action'), {href:openStreetMapPointLink(row.coords), target:'_blank', rel:'noopener noreferrer'});
      actions.append(osm);
    }
    if (row.day) actions.append(share);
    if (row.coords) actions.append(button('Reachable venues', 'agentic-toolbar-item touch-action', () => { close(false); showReachable(row); }));
    if (snapshot.services) actions.append(button('Social posts', 'agentic-toolbar-item touch-action', () => {
      document.getElementById('social').dataset.place = row.id; shared.open('social');
    }));
    body.append(alone, dates, actions, shareStatus);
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
    showPage(panel, title);
  }

  // The list was redrawn. Details follow their card, stand alone when they opened that way, and close when their card has gone.
  function reconcile() {
    if (page.hidden || !currentId) return;
    const card = document.getElementById('card-' + page.dataset.venueId);
    if (card) { page.querySelector('#drawer-title')?.classList.toggle('inline-detail-heading', page.dataset.venueId === currentId); card.querySelector(':scope > div').append(page); }
    else if (page.parentElement !== feed) { currentId = null; park(); }
    syncTriggers();
  }
  return {open, openGroup, showVenues, close, reconcile, clearGroup:clearGroupOpener, get currentId() { return currentId; }};
}
