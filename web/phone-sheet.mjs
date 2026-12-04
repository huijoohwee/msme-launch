// Phone map sheet (ML-F12). At 768 px and below, in map view, the result list becomes the design system's
// bottom dock. The design system supplies the geometry for data-agentic-sheet-position; this host sets it.
const POSITIONS = ['collapsed', 'half', 'full'];
const phone = matchMedia('(max-width:768px)');

export function mountPhoneSheet(sheet, anchor) {
  let active = false, position = 'half';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'agentic-toolbar-item phone-sheet-toggle';
  button.hidden = true;
  anchor.before(button);
  button.addEventListener('click', () => {
    position = POSITIONS[(POSITIONS.indexOf(position) + 1) % POSITIONS.length];
    apply();
  });
  function apply() {
    const on = active && phone.matches;
    sheet.classList.toggle('agentic-panel-bottom-dock', on);
    if (on) sheet.dataset.agenticSheetPosition = position;
    else delete sheet.dataset.agenticSheetPosition;
    button.hidden = !on;
    button.textContent = 'List size: ' + position;
    button.setAttribute('aria-label', 'List size: ' + position + '. Activate to change size.');
    // The map covers the page below the app bar, so the bar height is measured for the map's top edge.
    document.documentElement.style.setProperty('--app-bar-height', document.querySelector('.app-bar').offsetHeight + 'px');
  }
  phone.addEventListener('change', apply);
  window.addEventListener('resize', apply);
  return {setActive(value) { active = value; apply(); }};
}
