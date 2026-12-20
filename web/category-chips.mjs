// Visible category row: "All" plus one chip per category in the loaded data. The #category select stays the only state.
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
      select.value = value;
      select.dispatchEvent(new Event('change', {bubbles: true}));
    });
    return button;
  });
  host.append(...buttons);
  filters.append(host);
  return {
    update(value) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category === value));
    },
  };
}
