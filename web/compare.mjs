// Device-only comparison tray and shared walk summary formatters (ML-N10, ML-N15).
// Writes to localStorage only after explicit user selection, and removes the key when emptied.
const key = 'msme-launch.compare';
const LIMIT_NOTICE = 'Compare up to three businesses at once. Remove one to add another.';

export const formatDistance = meters => meters < 1000 ? Math.round(meters) + ' m' : (meters / 1000).toFixed(1) + ' km';
export const estimateWalkMinutes = meters => meters > 0 ? Math.max(1, Math.round(meters / 80)) : 0;
export const formatWalkSummary = meters => '~' + estimateWalkMinutes(meters) + ' min walk · ' + formatDistance(meters);

export function createComparison(validIds, storage = globalThis.localStorage, max = 3) {
  const listeners = new Set();
  let ids = [], notice = '';
  try {
    const raw = storage?.getItem(key);
    const stored = raw ? JSON.parse(raw) : null;
    if (Array.isArray(stored)) ids = [...new Set(stored)].filter(id => validIds.has(id)).slice(0, max);
  } catch {}
  const persist = () => {
    try {
      if (ids.length) storage?.setItem(key, JSON.stringify(ids));
      else storage?.removeItem(key);
    } catch {}
  };
  const notify = () => { for (const listener of listeners) listener(); };
  return {
    has: id => ids.includes(id),
    list: () => [...ids],
    notice: () => notice,
    toggle(id) {
      if (!validIds.has(id)) return {ok: false, reason: 'invalid'};
      if (ids.includes(id)) {
        ids = ids.filter(item => item !== id);
        notice = '';
        persist(); notify();
        return {ok: true, selected: false};
      }
      if (ids.length >= max) {
        notice = LIMIT_NOTICE;
        notify();
        return {ok: false, reason: 'limit'};
      }
      ids = [...ids, id];
      notice = '';
      persist(); notify();
      return {ok: true, selected: true};
    },
    clear() {
      if (!ids.length && !notice) return;
      ids = []; notice = '';
      persist(); notify();
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

export function compareButton(store, row) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'agentic-toolbar-item compare-button';
  const sync = () => {
    const active = store.has(row.id);
    node.textContent = active ? 'Comparing' : 'Compare';
    node.setAttribute('aria-pressed', String(active));
    node.setAttribute('aria-label', (active ? 'Remove from comparison: ' : 'Add to comparison: ') + row.name);
  };
  sync();
  node.addEventListener('click', () => store.toggle(row.id));
  const stop = store.subscribe(() => node.isConnected ? sync() : stop());
  return node;
}

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const time = day => Object.assign(el('time', day), {dateTime: day});

export function mountComparisonTray(host, {store, rows, profileLink, showOnMap}) {
  const byId = new Map(rows.map(row => [row.id, row]));
  let expanded = false;
  const bar = el('div', undefined, 'comparison-bar');
  const note = el('p', 'Comparison stays on this device only.', 'comparison-note');
  const status = el('p', '', 'comparison-status');
  status.setAttribute('role', 'status');
  const items = el('div', undefined, 'comparison-items');
  const actions = el('div', undefined, 'comparison-actions');
  const expandBtn = el('button', 'Compare side by side', 'agentic-toolbar-item touch-action');
  expandBtn.type = 'button';
  const clearBtn = el('button', 'Clear comparison', 'agentic-toolbar-item touch-action');
  clearBtn.type = 'button';
  const tableWrap = el('div', undefined, 'comparison-table-wrap');
  expandBtn.addEventListener('click', () => { expanded = !expanded; draw(); });
  clearBtn.addEventListener('click', () => { expanded = false; store.clear(); document.getElementById('search')?.focus(); });
  actions.append(expandBtn, clearBtn);
  bar.append(note, items, actions);
  host.append(bar, status, tableWrap);

  function buildTable(selectedRows) {
    const table = el('table', undefined, 'comparison-table');
    table.append(el('caption', 'Side-by-side business comparison'));
    const thead = el('thead'), headRow = el('tr');
    headRow.append(Object.assign(el('th', 'Business'), {scope: 'col'}));
    for (const row of selectedRows) {
      const th = Object.assign(el('th'), {scope: 'col'});
      th.append(profileLink(row, 'comparison-link'));
      headRow.append(th);
    }
    thead.append(headRow);
    const tbody = el('tbody');
    const specs = [
      ['Neighbourhood', row => row.area],
      ['Category', row => row.category],
      ['Opened', row => time(row.opened)],
      ['Launched', row => time(row.day)],
      ['Summary', row => row.summary],
      ['Opening offer', row => row.openingOffer ?? '—'],
      ['Founder note', row => row.founderNote ?? '—'],
      ['Location', row => {
        if (!row.coords) return 'List only';
        const btn = el('button', 'Locate', 'agentic-toolbar-item touch-action');
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Locate ' + row.name);
        btn.addEventListener('click', () => showOnMap(row));
        return btn;
      }],
    ];
    for (const [label, renderCell] of specs) {
      const tr = el('tr');
      tr.append(Object.assign(el('th', label), {scope: 'row'}));
      for (const row of selectedRows) {
        const td = el('td'), value = renderCell(row);
        td.append(value);
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    return table;
  }

  function draw() {
    const selectedRows = store.list().map(id => byId.get(id)).filter(Boolean);
    const onPack = location.hash === '#opening-pack';
    if (!selectedRows.length) expanded = false;
    host.hidden = !selectedRows.length || onPack;
    status.textContent = store.notice();
    status.hidden = !status.textContent;
    expandBtn.setAttribute('aria-expanded', String(expanded));
    items.replaceChildren(...selectedRows.map(row => {
      const pill = el('button', row.name, 'agentic-toolbar-item comparison-pill touch-action');
      pill.type = 'button';
      pill.setAttribute('aria-label', 'Remove from comparison: ' + row.name);
      const mark = el('span', ' ×');
      mark.setAttribute('aria-hidden', 'true');
      pill.append(mark);
      pill.addEventListener('click', () => store.toggle(row.id));
      return pill;
    }));
    tableWrap.hidden = !expanded;
    if (expanded) tableWrap.replaceChildren(buildTable(selectedRows));
    else tableWrap.replaceChildren();
  }
  store.subscribe(draw);
  window.addEventListener('hashchange', draw);
  draw();
}
