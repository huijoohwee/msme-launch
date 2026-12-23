// Shows each applied category, area or shortlist filter as a removable chip.
export function mountFilterChips(anchor, onRemove) {
  const host = document.createElement('div');
  host.id = 'filter-chips';
  host.className = 'filter-chips';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Applied filters');
  host.hidden = true;
  anchor.after(host);
  return {
    update({category = '', area = '', saved = false}) {
      const list = value => Array.isArray(value) ? value : value ? [value] : [];
      const items = [
        ...list(category).map(value => ['category', value, 'Remove category filter ' + value]),
        ...list(area).map(value => ['area', value, 'Remove area filter ' + value]),
        ['saved', saved ? 'Shortlist' : '', 'Remove shortlist filter'],
      ];
      const chips = items.filter(([, value]) => value).map(([key, value, label]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'agentic-toolbar-item filter-chip';
        chip.setAttribute('aria-label', label);
        chip.textContent = value;
        const mark = document.createElement('span');
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = ' ×';
        chip.append(mark);
        chip.addEventListener('click', () => onRemove(key, value));
        return chip;
      });
      host.replaceChildren(...chips);
      host.hidden = chips.length === 0;
    },
  };
}
