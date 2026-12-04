// Phone map sheet (ML-F12) and browse bar (ML-F21). At 768 px and below, in map view, the result list becomes the
// design system's bottom dock. The design system's mountBottomSheet owns the handle, keyboard steps, Escape and focus
// return; this host only decides when the sheet applies and fills the bar: list toggle, Filters and the map-area control.
const phone = matchMedia('(max-width:768px)');
const DOCK = 'agentic-panel-bottom-dock';

export function mountPhoneSheet(sheet, mapArea, focusFilters) {
  let active = false, shown = false, sheetControl, loading, origin;
  const home = mapArea.parentNode;
  const bar = document.createElement('div');
  bar.className = 'phone-bar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'List and filters');
  bar.hidden = true;
  const make = (text, click) => {
    const node = document.createElement('button');
    node.type = 'button'; node.className = 'agentic-toolbar-item'; node.textContent = text;
    if (click) node.addEventListener('click', click);
    return node;
  };
  const list = make('List');
  const filters = make('Filters', () => {
    if (sheetControl.position === 'collapsed') { origin = filters; sheetControl.setPosition('half'); }
    focusFilters();
  });
  bar.append(list, filters);
  list.addEventListener('click', () => { origin = list; }, {capture: true});
  function show(on) {
    sheet.classList.toggle(DOCK, on);
    if (on) { if (!shown) sheetControl.setPosition('half'); }
    else { sheetControl.setPosition('collapsed'); delete sheet.dataset.agenticSheetPosition; }
    bar.hidden = !on;
    (on ? bar : home).append(mapArea);
    shown = on;
    // The map covers the page below the app bar, so the bar height is measured for the map's top edge.
    document.documentElement.style.setProperty('--app-bar-height', document.querySelector('.app-bar').offsetHeight + 'px');
  }
  async function apply() {
    if (active && phone.matches && !sheetControl) {
      loading ??= import('bottom-sheet-owner').then(({mountBottomSheet}) => {
        sheetControl = mountBottomSheet(sheet, {
          label: 'Resize list', opener: list, position: 'half',
          // Escape returns focus to whichever control opened the sheet, then forgets it once the sheet is closed.
          returnFocus: () => { (origin ?? list).focus(); if (sheetControl.position === 'collapsed') origin = list; },
        });
        sheetControl.handle.after(bar);
      });
      try { await loading; } catch { loading = undefined; return; }
    }
    if (sheetControl) show(active && phone.matches);
  }
  phone.addEventListener('change', apply);
  window.addEventListener('resize', apply);
  return {
    setActive(value) { active = value; void apply(); },
    // A collapsed sheet hides the list, so a skip link opens it before it moves focus there (ML-F29).
    reveal() { if (shown && sheetControl.position === 'collapsed') sheetControl.setPosition('half'); },
    // Names the applied filters on the Filters control, with no result count (ML-A5). The chips list them inside the sheet.
    setFilters(names) {
      filters.toggleAttribute('data-active', names.length > 0);
      filters.setAttribute('aria-label', names.length ? 'Filters, applied: ' + names.join(', ') : 'Filters');
    },
  };
}
