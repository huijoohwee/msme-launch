import {MAP_PLACE_ID} from '../src/map-places.mjs';
import {validMalaysiaPoi, writeMalaysiaSelections} from './malaysia-saved.mjs';

export function createRegionalListings({rows, validIds, shortlist, enabled, addCategory, render}) {
  let ids = new Set(), active = false, compared = [];
  function persist() {
    if (!enabled) return;
    const selected = new Set([...shortlist.list(), ...compared]);
    writeMalaysiaSelections(rows.filter(row => selected.has(row.id) && validMalaysiaPoi(row)));
  }
  function onComparisonChange(next) { compared = next; persist(); }
  function onRows(next, enabled = true) {
    const nextIds = new Set(next.map(row => row.id));
    if (enabled === active && nextIds.size === ids.size && [...nextIds].every(id => ids.has(id))) return;
    active = enabled;
    const retained = new Set([...shortlist.list(), ...compared]);
    for (let i = rows.length-1; i >= 0; i--) if (ids.has(rows[i].id) && !retained.has(rows[i].id)) {
      validIds.delete(rows[i].id); rows.splice(i, 1);
    }
    ids = nextIds;
    for (const row of next) {
      if (!rows.some(existing => existing.id === row.id)) rows.push(row);
      validIds.add(row.id); addCategory(row.category);
    }
    render();
  }
  /** A link to a Malaysian place names only its ID, so load that place before the link is read. It stays listed while selected or saved. */
  async function loadLinked(hash) {
    const id = enabled && new URLSearchParams(hash.split('?')[1]).get('listing');
    if (!MAP_PLACE_ID.test(id || '') || validIds.has(id)) return;
    const row = await import('./malaysia-poi.mjs').then(module => module.loadMalaysiaPlace(id)).catch(() => null);
    if (row && !validIds.has(id)) { rows.push(row); validIds.add(id); addCategory(row.category); }
  }
  function sourceRows(state) {
    return rows.filter(row => !validMalaysiaPoi(row) || ids.has(row.id) ||
      state.savedOnly || state.selected === row.id);
  }
  return {loadLinked, onRows, onComparisonChange, persist, sourceRows};
}

/** Files only this computer has. The panel names them so nobody expects the same times elsewhere. */
export function appendPrivateFiles(content, files = [], el) {
  for (const {role, id, sourceDate} of files) content.append(el('div', (role === 'streets' ? 'Street network ' : 'File ') + id + ' · ' + sourceDate + ' · Private to this computer', 'agentic-panel-section-description private-file'));
}

export function appendMalaysiaCredit(content, attribution, el, credit) {
  const note = el('div', undefined, 'agentic-panel-section-description'), a = attribution;
  note.append(credit(a.credit, a.attributionUrl), ' · ', credit(a.source, a.sourceUrl),
    ' · ', credit(a.licence, a.licenceUrl), ' · Malaysian locations are indicative. Zoom in to reveal more POIs.');
  content.append(note);
}
