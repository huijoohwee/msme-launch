import {enhanceSelect} from 'dropdown-owner';
import {openStreetMapPointLink, sphericalDistanceMeters} from 'geo-owner';
import {nearbyAlternatives} from '../src/launches.mjs';
import {shareLink} from './share.mjs';
import {registerCardActions, saveButtonElement} from './shortlist.mjs';
import {compareButton, createComparison, estimateWalkMinutes, formatDistance, formatWalkSummary, mountComparisonTray} from './compare.mjs';
import {mountDetailDrawer} from './detail-drawer.mjs';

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
const time = day => Object.assign(el('time', day), {dateTime: day});
const outbound = (label, url, cls) => Object.assign(link(label, url, cls), {target: '_blank', rel: 'noopener noreferrer'});

export {estimateWalkMinutes, formatDistance, formatWalkSummary};

export function metadata(row) {
  const meta = el('div', undefined, 'listing-meta');
  meta.append(el('span', row.category, 'tag'), el('span', row.area));
  return meta;
}

export function walkingActions({row, rows, mapView, getActiveWalk, onToggleWalk}) {
  const group = el('div', undefined, 'walk-actions');
  const routes = mapView.walks.filter(walk => walk.fromId === row.id);
  if (!routes.length) return el('small', 'No saved walking path from this business.');
  const note = el('p', undefined, 'agentic-map-status');
  note.setAttribute('role', 'status');
  const fit = button('Fit walk', 'agentic-toolbar-item touch-action', () => mapView.setWalk(getActiveWalk()));
  function showWalkDetails() {
    const activeWalk = getActiveWalk();
    note.hidden = !activeWalk;
    fit.hidden = !activeWalk || !mapView.inView;
    if (!activeWalk) { note.textContent = ''; return; }
    const destination = rows.find(r => r.id === activeWalk.toId);
    const direct = sphericalDistanceMeters(row.coords, destination.coords, 6371008.8);
    note.textContent = 'Saved walking path between the mapped street access points. Estimated walk: ~' +
      estimateWalkMinutes(activeWalk.meters) + ' min (' + formatDistance(activeWalk.meters) + '). The business pins are ' +
      formatDistance(direct) + ' apart in a straight line.';
  }
  for (const walk of routes) {
    const name = rows.find(r => r.id === walk.toId).name;
    const label = 'Walk to ' + name + ' · ' + formatDistance(walk.meters) + ' · ~' + estimateWalkMinutes(walk.meters) + ' min';
    const toggle = button(label, 'agentic-toolbar-item touch-action', () => {
      const next = onToggleWalk(walk);
      for (const other of group.querySelectorAll('[aria-pressed]')) other.setAttribute('aria-pressed', String(other === toggle && Boolean(next)));
      showWalkDetails();
    });
    toggle.setAttribute('aria-pressed', String(getActiveWalk() === walk));
    group.append(toggle);
  }
  showWalkDetails();
  group.append(fit, note);
  return group;
}

export function mountTheme(toggle, onChange) {
  const key = 'msme-launch.theme';
  const options = ['system', 'light', 'dark'];
  const names = {system: 'System', light: 'Light', dark: 'Dark'};
  const system = matchMedia('(prefers-color-scheme: dark)');
  let mode = 'system';
  try {
    const stored = localStorage.getItem(key);
    if (options.includes(stored)) mode = stored;
  } catch {}
  function apply() {
    document.documentElement.dataset.theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    toggle.title = 'Theme: ' + names[mode];
    toggle.setAttribute('aria-label', toggle.title);
    onChange();
  }
  toggle.addEventListener('click', () => {
    mode = options[(options.indexOf(mode) + 1) % options.length];
    try { localStorage.setItem(key, mode); } catch {}
    apply();
  });
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    mode = options.includes(event.newValue) ? event.newValue : 'system';
    apply();
  });
  apply();
}

export function mountBriefForm(form, status) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const brief = ['MSME Launch', ...['service', 'business', 'area', 'summary'].map(key => key + ': ' + String(fields.get(key)).trim())].join('\n');
    const url = URL.createObjectURL(new Blob([brief + '\n'], {type: 'text/plain;charset=utf-8'}));
    const download = link('Download launch brief', url);
    download.download = 'msme-launch-brief.txt';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Brief prepared. Share the downloaded file privately with your curator.';
  });
}

function currentSurface() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('listing/')) return 'listing';
  if (hash === 'opening-pack') return 'pack';
  if (hash === 'map' || hash.startsWith('map?')) return 'map';
  if (hash === 'directory' || hash.startsWith('directory?')) return 'directory';
  return 'board';
}

export function createListingView({panel, heading, intro, snapshot, shortlist, profileLink, browseReturnLink, showOnMap}) {
  const rows = snapshot.listings;
  const comparison = createComparison(new Set(rows.map(row => row.id)));
  const drawerHost = document.getElementById('detail-drawer');
  const drawer = drawerHost ? mountDetailDrawer(drawerHost, {
    snapshot, shortlist, comparison, profileLink, showOnMap, metadata, formatWalkSummary,
  }) : null;
  const trayHost = document.getElementById('comparison-tray');
  if (trayHost) mountComparisonTray(trayHost, {store: comparison, rows, profileLink, showOnMap});
  registerCardActions(row => {
    const previewBtn = el('button', 'Preview details', 'agentic-toolbar-item preview-button');
    previewBtn.type = 'button';
    previewBtn.setAttribute('aria-label', 'Preview details: ' + row.name);
    previewBtn.addEventListener('click', () => drawer?.open(row, previewBtn));
    return [compareButton(comparison, row), previewBtn];
  });

  let radiusMenu, lastSurface = currentSurface();
  return {
    clear() {
      radiusMenu?.destroy();
      radiusMenu = undefined;
      const surface = currentSurface();
      if (surface === 'listing' || surface === 'pack' || surface !== lastSurface) drawer?.close(false);
      lastSurface = surface;
    },
    show(id) {
      const row = rows.find(r => r.id === id);
      panel.replaceChildren(browseReturnLink());
      heading.textContent = row?.name ?? 'Listing unavailable';
      intro.textContent = row?.summary ?? 'This listing is outside the saved edition.';
      if (!row) return;
      const shareStatus = el('p', undefined, 'share-status');
      shareStatus.setAttribute('role', 'status');
      const share = button('Share', 'text-button', async () => {
        shareStatus.textContent = await shareLink(row.name, new URL('#listing/' + encodeURIComponent(row.id), location.href).href);
      });
      panel.append(metadata(row));
      // ML-F26: the on-map action leads. The OpenStreetMap link (one public point, no request until followed) comes after it, as plain text.
      if (row.coords) panel.append(button('Show on the map', 'text-button', () => showOnMap(row)), ' ', outbound('Open in OpenStreetMap', openStreetMapPointLink(row.coords), 'text-button'));
      panel.append(saveButtonElement(shortlist, row), ' ', compareButton(comparison, row), ' ', share, shareStatus, el('h2', 'Launch details'));
      const dates = el('p');
      dates.append('Opened ', time(row.opened), ' · Launched ', time(row.day));
      panel.append(dates);
      if (row.founderNote) panel.append(el('h2', 'From the founder'), el('p', row.founderNote));
      if (row.openingOffer) panel.append(el('h2', 'Opening offer'), el('p', row.openingOffer));
      if (row.reviewUrl) {
        const qr = Object.assign(el('img'), {src: snapshot.reviewCodes[row.id], alt: 'QR code for the founder’s review page'});
        const details = el('details'); details.append(el('summary', 'Show review QR'), qr);
        panel.append(el('h2', 'First reviews'), outbound('Open the founder’s review page', row.reviewUrl), details);
      }
      if (row.socialUrls) {
        const socials = el('div', undefined, 'profile-links');
        for (const url of row.socialUrls) socials.append(outbound(new URL(url).hostname, url));
        panel.append(el('h2', 'Follow this business'), socials);
      }
      const radius = el('select');
      const radiusField = el('label', 'Alternative search radius', 'radius-field');
      radiusField.append(radius);
      for (const km of [1, 5, 10, 20]) radius.add(new Option(km + ' km', String(km)));
      radius.value = '5';
      const alternatives = el('div');
      function related() {
        const others = nearbyAlternatives(rows, row, Number(radius.value), (a, b) => sphericalDistanceMeters(a, b, 6371008.8));
        alternatives.replaceChildren();
        if (!row.coords) { alternatives.append(el('p', 'This listing has no map location.')); return; }
        if (!others.length) { alternatives.append(el('p', 'No other ' + row.category.toLowerCase() + ' listings within ' + radius.value + ' km.')); return; }
        const list = el('ul');
        for (const {r, km} of others) {
          const item = el('li'), walk = el('span');
          item.append(profileLink(r), document.createTextNode(' · ' + km.toFixed(1) + ' km straight-line distance'), walk);
          if (r.coords) item.append(' ', button('Show on map', 'text-button', () => showOnMap(r)));
          list.append(item);
          // Saved walking paths load with the map data, so this adds nothing to the first page load.
          import('edition-walks').then(({default: saved}) => {
            const path = saved.find(w => w.fromId === row.id && w.toId === r.id);
            if (path && walk.isConnected) {
              walk.textContent = ' · saved walking path ' + formatDistance(path.meters) + ' (~' + estimateWalkMinutes(path.meters) + ' min)';
            }
          }).catch(() => {});
        }
        alternatives.append(list);
      }
      panel.append(el('h2', 'Nearby alternatives'), radiusField, alternatives);
      radiusMenu = enhanceSelect(radius);
      radius.addEventListener('change', related); related();
      if (snapshot.sample) panel.append(el('p', 'This fictional listing illustrates a concierge launch.'));
    },
  };
}
