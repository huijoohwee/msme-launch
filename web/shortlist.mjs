// Device-only shortlist (ML-F13, ML-A8). Listing ids live in this browser's localStorage and are never sent anywhere.
const key = 'msme-launch.shortlist';
let cardActionFactory = null;

export function registerCardActions(factory) {
  cardActionFactory = factory;
}

export function createShortlist(validIds, storage = globalThis.localStorage) {
  const listeners = new Set();
  let ids = [];
  try {
    const stored = JSON.parse(storage.getItem(key));
    // Withdrawn listings drop out at the next edition; corrupt or foreign values are ignored.
    if (Array.isArray(stored)) ids = [...new Set(stored)].filter(id => validIds.has(id));
  } catch {}
  const save = () => {
    try { storage.setItem(key, JSON.stringify(ids)); } catch {}
    for (const listener of listeners) listener();
  };
  return {
    has: id => ids.includes(id),
    list: () => [...ids],
    toggle(id) {
      if (!validIds.has(id)) return;
      ids = ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
      save();
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

// Single Save/Saved toggle button for full listing and preview drawer surfaces.
export function saveButtonElement(store, row) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'agentic-toolbar-item save-button';
  const sync = () => {
    const saved = store.has(row.id);
    node.textContent = saved ? 'Saved' : 'Save';
    node.setAttribute('aria-pressed', String(saved));
    node.setAttribute('aria-label', (saved ? 'Remove from shortlist: ' : 'Save to shortlist: ') + row.name);
  };
  sync();
  node.addEventListener('click', () => store.toggle(row.id));
  // Cards are rebuilt on every render, so a button that left the page stops listening.
  const stop = store.subscribe(() => node.isConnected ? sync() : stop());
  return node;
}

// Browse-card and map-selection action set: Save plus any registered companion actions (Compare, Preview details).
export function saveButton(store, row) {
  const save = saveButtonElement(store, row);
  if (!cardActionFactory) return save;
  const group = document.createDocumentFragment();
  group.append(save, ...cardActionFactory(row));
  return group;
}

// The shortlist panel: a plain device-only notice (ML-Q10 default) and one link plus remove button per saved business.
export function mountShortlistPanel(host, store, rows, makeLink) {
  const byId = {get: id => rows.find(row => row.id === id)};
  const body = document.createElement('div');
  const notice = Object.assign(document.createElement('p'), {textContent: 'Your shortlist stays on this device only.'});
  const list = document.createElement('ul');
  const empty = Object.assign(document.createElement('p'), {textContent: 'Save a business to find it again here.'});
  body.append(notice, list, empty);
  host.append(body);
  const draw = () => {
    const ids = store.list();
    empty.hidden = ids.length > 0;
    list.replaceChildren(...ids.map(id => {
      const item = document.createElement('li');
      const remove = Object.assign(document.createElement('button'), {type: 'button', className: 'text-button', textContent: 'Remove'});
      remove.setAttribute('aria-label', 'Remove from shortlist: ' + byId.get(id).name);
      remove.addEventListener('click', () => { store.toggle(id); document.getElementById(host.id + '-tab')?.focus({preventScroll:true}); });
      item.append(makeLink(byId.get(id)), ' ', remove);
      return item;
    }));
  };
  store.subscribe(draw);
  draw();
}
