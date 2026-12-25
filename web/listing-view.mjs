import {MAP_PLACE_ID} from '../src/map-places.mjs';
import {verificationLabel} from '../src/record-status.mjs';
import {createComparisonTray} from 'collection-layout-owner';
import {sphericalDistanceMeters} from 'geo-owner';
import {estimateWalkingMinutes} from 'geo-routes';
import {registerCardActions} from './shortlist.mjs';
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

export {estimateWalkMinutes, formatDistance, formatWalkSummary};

export function metadata(row, onCategory) {
  const meta = el('div', undefined, 'listing-meta');
  const category = onCategory ? button(row.category, 'tag touch-action', onCategory) : el('span', row.category, 'tag');
  if (onCategory) category.title = 'Filter by ' + row.category;
  meta.append(category, el('span', row.area));
  // A curator's own venue file carries no status. Malaysian places are added by ID as the map moves.
  const checked = row.status?.verification ?? (MAP_PLACE_ID.test(row.id) ? 'unverified' : null);
  if (checked) meta.append(el('span', verificationLabel(checked), 'verification'));
  return meta;
}

export function walkingActions({row, rows, mapView, getActiveWalk, onToggleWalk}) {
  const group = el('div', undefined, 'walk-actions');
  const routes = mapView.walks.filter(walk => walk.fromId === row.id);
  if (!routes.length) return el('small', 'No saved walking path from this business.');
  const note = el('p', undefined, 'agentic-map-status');
  note.setAttribute('role', 'status');
  const fit = button('Fit walk', 'agentic-toolbar-item touch-action', () => mapView.setWalk(getActiveWalk()));
  const toggles = [];
  function sync() {
    const active = routes.includes(getActiveWalk()) ? getActiveWalk() : null;
    for (const [index, toggle] of toggles.entries()) toggle.setAttribute('aria-pressed', String(Boolean(active) && routes[index] === active));
    fit.hidden = !active || !mapView.inView;
    note.hidden = !active;
    if (!active) { note.textContent = ''; return; }
    const destination = rows.find(item => item.id === active.toId);
    const direct = sphericalDistanceMeters(row.coords, destination.coords, 6371008.8);
    note.textContent = 'Saved walking path between the mapped street access points. Estimated walk: ~' +
      estimateWalkingMinutes(active.meters) + ' min (' + formatDistance(active.meters) + '). The business pins are ' +
      formatDistance(direct) + ' apart in a straight line.';
  }
  for (const walk of routes) {
    const name = rows.find(item => item.id === walk.toId).name;
    const label = 'Walk to ' + name + ' · ' + formatDistance(walk.meters) + ' · ~' + estimateWalkingMinutes(walk.meters) + ' min';
    const toggle = button(label, 'agentic-toolbar-item touch-action', () => {
      onToggleWalk(walk); sync();
    });
    toggles.push(toggle); group.append(toggle);
  }
  group.append(fit, note); sync();
  queueMicrotask(() => group.parentElement?.addEventListener('walkchange', () => { if (group.isConnected) sync(); }));
  return group;
}

// The routing module and street network load only when a buyer opens this section.
export function journeySection(options) {
  const section = el('details', undefined, 'journeys');
  section.append(el('summary', 'Nearby on foot'));
  let loading = null;
  section.addEventListener('toggle', () => {
    if (!section.open) return;
    loading ??= import('./journeys.mjs').then(({mountJourneys}) => mountJourneys(section, options)).catch(error => {
      loading = null; section.open = false; console.error('Journeys unavailable', error);
    });
  });
  return section;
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

export function createListingView({snapshot, shortlist, profileLink, showOnMap, walkOnMap, showReachable, stationLink, onDismiss, onPanelChange, onGroupFilter, validListingIds, onComparisonChange}) {
  const rows = snapshot.listings;
  const comparison = createComparison(validListingIds ?? new Set(rows.map(row => row.id)));
  if (onComparisonChange) { onComparisonChange(comparison.list()); comparison.subscribe(() => onComparisonChange(comparison.list())); }
  const drawerHost = document.getElementById('detail-drawer');
  const drawer = drawerHost ? mountDetailDrawer(drawerHost, {
    snapshot, shortlist, comparison, profileLink, showOnMap, walkOnMap, showReachable, metadata, formatWalkSummary, stationLink, onDismiss, onPanelChange, onGroupFilter,
  }) : null;
  const trayHost = document.getElementById('comparison-tray');
  if (trayHost) mountComparisonTray(trayHost, {createComparisonTray, store: comparison, rows, profileLink, showOnMap});
  registerCardActions(row => {
    const previewBtn = el('button', 'Preview details', 'agentic-toolbar-item preview-button');
    previewBtn.type = 'button';
    previewBtn.dataset.previewId = row.id;
    previewBtn.setAttribute('aria-label', 'Preview details: ' + row.name);
    if (!snapshot.review) previewBtn.setAttribute('aria-haspopup', 'dialog');
    previewBtn.setAttribute('aria-controls', snapshot.review ? 'listing' : 'detail-drawer');
    previewBtn.setAttribute('aria-expanded', String(drawer?.currentId === row.id));
    previewBtn.addEventListener('click', () => drawer?.open(row, previewBtn));
    return [compareButton(comparison, row), previewBtn];
  });

  let lastSurface = currentSurface();
  return {
    openGroup(members, trigger, onSelect) { return drawer?.openGroup(members, trigger, onSelect); },
    clearGroup() { drawer?.clearGroup(); },
    open(row, trigger) { return drawer?.open(row, trigger); },
    showVenues(focus = true, id = null) { return drawer?.showVenues(focus, id); },
    reconcile() { drawer?.reconcile(); },
    closePanel() { drawer?.close(false); },
    clear() {
      const surface = currentSurface();
      if (surface === 'pack' || (!snapshot.review && surface !== 'listing' && surface !== lastSurface)) drawer?.close(false);
      lastSurface = surface;
    },
    show(id) {
      if (drawer?.currentId !== id) return drawer?.open(id);
    },
  };
}
