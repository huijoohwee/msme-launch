import {readFilter, setFilter} from './filter-values.mjs';

// The category select remains the source of filter state.
export function mountCategoryChips(filters, select, categories, reviewRows) {
  const host = document.createElement('div');
  host.id = 'category-chips'; host.className = 'agentic-toggle-group category-chips';
  host.setAttribute('role', 'group'); host.setAttribute('aria-label', 'Category'); filters.append(host);
  let buttons = [], signature = '';
  function populate(values, rows) {
    const counts = new Map();
    if (rows) {
      counts.set('', rows.length);
      for (const row of rows) counts.set(row.category, (counts.get(row.category) || 0) + 1);
    }
    const next = JSON.stringify([values, [...counts]]);
    if (next === signature) return;
    signature = next;
    buttons = ['', ...values].map(value => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'agentic-toolbar-item'; button.dataset.category = value;
      button.textContent = (value || 'All') + (counts.has(value) ? ' (' + counts.get(value) + ')' : '');
      button.addEventListener('click', () => {
        if (select.multiple) {
          const current = readFilter(select), values = new Set(Array.isArray(current) ? current : current ? [current] : []);
          if (!value) values.clear(); else if (values.has(value)) values.delete(value); else values.add(value);
          setFilter(select, [...values]);
        } else select.value = value;
        select.dispatchEvent(new Event('change', {bubbles:true}));
      });
      return button;
    });
    host.replaceChildren(...buttons);
  }
  populate(categories, reviewRows);
  return {update(value, rows) {
    if (reviewRows && rows) populate([...new Set(rows.map(row => row.category))].sort(), rows);
    const values = Array.isArray(value) ? value : value ? [value] : [];
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category ? values.includes(button.dataset.category) : !values.length));
  }};
}
