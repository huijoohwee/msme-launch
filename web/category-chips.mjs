import {readFilter, setFilter} from './filter-values.mjs';

// Visible category row: the #category select stays the only state.
export function mountCategoryChips(filters, select, categories, reviewRows) {
  const host = document.createElement('div');
  host.id = 'category-chips';
  host.className = 'agentic-toggle-group category-chips';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Category');
  const counts = new Map();
  if (reviewRows) {
    counts.set('', reviewRows.length);
    for (const row of reviewRows) counts.set(row.category, (counts.get(row.category) || 0) + 1);
  }
  const buttons = ['', ...categories].map(value => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'agentic-toolbar-item';
    button.dataset.category = value;
    button.textContent = (value || 'All') + (counts.has(value) ? ' (' + counts.get(value) + ')' : '');
    button.addEventListener('click', () => {
      if (select.multiple) {
        const current = readFilter(select), values = new Set(Array.isArray(current) ? current : current ? [current] : []);
        if (!value) values.clear(); else if (values.has(value)) values.delete(value); else values.add(value);
        setFilter(select, [...values]);
      } else select.value = value;
      select.dispatchEvent(new Event('change', {bubbles: true}));
    });
    return button;
  });
  host.append(...buttons);
  filters.append(host);
  return {
    update(value) {
      const values = Array.isArray(value) ? value : value ? [value] : [];
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category ? values.includes(button.dataset.category) : !values.length));
    },
  };
}
