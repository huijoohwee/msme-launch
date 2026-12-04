// Shows each applied category or area filter as a removable chip. Removing a chip clears that select.
export function mountFilterChips(anchor, onRemove) {
  const host = document.createElement('div');
  host.id = 'filter-chips';
  host.className = 'filter-chips';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Applied filters');
  host.hidden = true;
  anchor.after(host);
  return {
    update({category = '', area = ''}) {
      const chips = [['category', category], ['area', area]].filter(([, value]) => value).map(([key, value]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'agentic-toolbar-item filter-chip';
        chip.setAttribute('aria-label', 'Remove ' + key + ' filter ' + value);
        chip.textContent = value;
        const mark = document.createElement('span');
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = ' ×';
        chip.append(mark);
        chip.addEventListener('click', () => onRemove(key));
        return chip;
      });
      host.replaceChildren(...chips);
      host.hidden = chips.length === 0;
    },
  };
}
