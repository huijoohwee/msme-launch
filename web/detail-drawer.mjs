import {unitRoster} from './venue-units.mjs';
import {enhanceSelect} from 'dropdown-owner';
import {sphericalDistanceMeters} from 'geo-owner';
import {estimateWalkingMinutes} from 'geo-routes';
import {nearbyAlternatives} from '../src/launches.mjs';
import {shareLink} from './share.mjs';
import {saveButtonElement} from './shortlist.mjs';
import {compareButton} from './compare.mjs';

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

export function mountDetailDrawer(host, {snapshot, shortlist, comparison, profileLink, showOnMap, walkOnMap, metadata, formatWalkSummary}) {
  const rows = snapshot.listings;
  let currentId = null, opener = null, radiusMenu;

  function syncAppBarOffset() {
    const bar = document.querySelector('.app-bar');
    if (bar) document.documentElement.style.setProperty('--app-bar-height', bar.offsetHeight + 'px');
  }

  function close(restoreFocus = true) {
    radiusMenu?.destroy();
    radiusMenu = undefined;
    if (host.hidden) return;
    host.hidden = true;
    currentId = null;
    host.replaceChildren();
    if (restoreFocus) {
      if (opener && opener.isConnected && opener.getClientRects().length > 0 && !opener.closest('[hidden],[inert]')) opener.focus();
      else document.getElementById('search')?.focus();
    }
    opener = null;
  }

  function open(rowOrId, triggerNode = document.activeElement) {
    const row = typeof rowOrId === 'string' ? rows.find(r => r.id === rowOrId) : rowOrId;
    if (!row) return;
    radiusMenu?.destroy();
    radiusMenu = undefined;
    if (host.hidden && triggerNode instanceof HTMLElement) opener = triggerNode;
    currentId = row.id;
    syncAppBarOffset();

    const header = el('div', undefined, 'agentic-inspector-drawer-header panel-heading detail-drawer-header');
    const title = el('h2', row.name);
    title.id = 'drawer-title';
    title.tabIndex = -1;
    const closeBtn = button('Close preview', 'agentic-toolbar-item touch-action', () => close(true));
    closeBtn.setAttribute('aria-label', 'Close listing preview');
    header.append(title, closeBtn);

    const body = el('div', undefined, 'detail-drawer-body');
    const dates = el('p', undefined, 'detail-drawer-dates');
    if (row.day) dates.append('Opened ', time(row.opened), ' · Launched ', time(row.day));
    else dates.textContent = 'Local venue review';

    const shareStatus = el('p', undefined, 'share-status');
    shareStatus.setAttribute('role', 'status');
    const actions = el('div', undefined, 'drawer-actions');
    const full = profileLink(row, 'agentic-toolbar-item touch-action');
    full.textContent = 'Full listing';
    full.setAttribute('aria-label', 'Full listing: ' + row.name);
    full.addEventListener('click', () => close(false));
    const share = button('Share', 'agentic-toolbar-item touch-action', async () => {
      shareStatus.textContent = await shareLink(row.name, new URL('#listing/' + encodeURIComponent(row.id), location.href).href);
    });
    actions.append(full, saveButtonElement(shortlist, row), compareButton(comparison, row));
    if (row.day) actions.append(share);
    const alreadySelectedOnMap = (location.hash === '#map' || location.hash.startsWith('#map?')) &&
      document.getElementById('selection')?.dataset.id === row.id && !document.getElementById('selection')?.hidden;
    if (row.coords && !alreadySelectedOnMap) {
      const viewMap = button('View on map', 'agentic-toolbar-item touch-action', () => { close(false); showOnMap(row); });
      viewMap.setAttribute('aria-label', 'View on map: ' + row.name);
      actions.append(viewMap);
    }

    body.append(metadata(row), el('p', row.summary), dates, actions, shareStatus);
    if (row.units) body.append(unitRoster(row, profileLink, {expanded:true}));
    if (row.founderNote) body.append(el('h3', 'From the founder'), el('p', row.founderNote));
    if (row.openingOffer) body.append(el('h3', 'Opening offer'), el('p', row.openingOffer));

    const savedWalksHost = el('div', undefined, 'detail-drawer-walks');
    savedWalksHost.hidden = true;
    import('edition-walks').then(({default: saved}) => {
      if (currentId !== row.id || !savedWalksHost.isConnected) return;
      const fromHere = saved.filter(w => w.fromId === row.id);
      if (!fromHere.length) return;
      const list = el('ul', undefined, 'drawer-alt-list');
      for (const path of fromHere) {
        const dest = rows.find(r => r.id === path.toId);
        if (!dest) continue;
        const item = el('li', undefined, 'drawer-alt-item');
        const line = el('p', undefined, 'drawer-alt-line');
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

    const radius = el('select');
    radius.id = 'drawer-radius';
    radius.name = 'drawer-radius';
    const radiusField = el('label', 'Nearby search radius', 'radius-field');
    radiusField.append(radius);
    for (const km of [1, 5, 10, 20]) radius.add(new Option(km + ' km', String(km)));
    radius.value = '5';
    const alternatives = el('div', undefined, 'detail-drawer-alternatives');

    function related() {
      const others = nearbyAlternatives(rows, row, Number(radius.value), (a, b) => sphericalDistanceMeters(a, b, 6371008.8));
      alternatives.replaceChildren();
      if (!row.coords) { alternatives.append(el('p', 'This listing has no map location.')); return; }
      if (!others.length) { alternatives.append(el('p', 'No other ' + row.category.toLowerCase() + ' listings within ' + radius.value + ' km.')); return; }
      const list = el('ul', undefined, 'drawer-alt-list');
      for (const {r, km} of others) {
        const item = el('li', undefined, 'drawer-alt-item');
        const line = el('p', undefined, 'drawer-alt-line');
        const walk = el('span');
        const directMeters = sphericalDistanceMeters(row.coords, r.coords, 6371008.8);
        line.append(
          el('strong', r.name),
          document.createTextNode(' · ' + km.toFixed(1) + ' km direct · ~' + estimateWalkingMinutes(directMeters) + ' min est. walk'),
          walk,
        );
        const itemActions = el('div', undefined, 'drawer-actions');
        const previewAlt = button('Preview', 'agentic-toolbar-item touch-action', () => open(r, opener));
        previewAlt.setAttribute('aria-label', 'Preview ' + r.name);
        itemActions.append(previewAlt);
        if (r.coords) {
          const locateAlt = button('View on map', 'agentic-toolbar-item touch-action', () => { close(false); showOnMap(r); });
          locateAlt.setAttribute('aria-label', 'View on map: ' + r.name);
          itemActions.append(locateAlt);
        }
        item.append(line, itemActions);
        list.append(item);
        import('edition-walks').then(({default: saved}) => {
          const path = saved.find(w => w.fromId === row.id && w.toId === r.id);
          if (path && walk.isConnected) {
            walk.textContent = ' · saved walk: ' + formatWalkSummary(path.meters);
            const walkBtn = button('Walk on map', 'agentic-toolbar-item touch-action', () => { close(false); walkOnMap?.(row, r.id); });
            walkBtn.setAttribute('aria-label', 'Walk on map to ' + r.name);
            itemActions.append(walkBtn);
          }
        }).catch(() => {});
      }
      alternatives.append(list);
    }

    body.append(savedWalksHost, el('h3', 'Nearby in this category'), radiusField, alternatives);
    host.replaceChildren(header, body);
    host.hidden = false;
    radiusMenu = enhanceSelect(radius);
    radius.addEventListener('change', related);
    related();
    title.focus({preventScroll: true});
  }

  window.addEventListener('keydown', event => {
    if (host.hidden || event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
    if (document.querySelector('.agentic-menu-popup')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close(true);
  }, true);

  return {open, close, get currentId() { return currentId; }};
}
