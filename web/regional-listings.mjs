import {validMalaysiaPoi, writeMalaysiaSelections} from './malaysia-saved.mjs';

export function createRegionalListings({rows, validIds, shortlist, enabled, clearArea, addCategory, render}) {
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
    if (enabled && !active) clearArea();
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
  function sourceRows(state) {
    return rows.filter(row => active ? ids.has(row.id) :
      !validMalaysiaPoi(row) || state.savedOnly || state.selected === row.id);
  }
  return {onRows, onComparisonChange, persist, sourceRows};
}

export function appendMalaysiaCredit(content, attribution, el, credit) {
  const note = el('div', undefined, 'agentic-panel-section-description'), a = attribution;
  note.append(credit(a.credit, a.attributionUrl), ' · ', credit(a.source, a.sourceUrl),
    ' · ', credit(a.licence, a.licenceUrl), ' · Malaysian locations are indicative. Zoom in to reveal more POIs.');
  content.append(note);
}
