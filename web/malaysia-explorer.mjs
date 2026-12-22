import {states} from 'malaysia-explorer-data';

// Navigation uses locally curated anchors. District coverage is deliberately partial.
export function mountMalaysiaExplorer(host, onFocus) {
  const doc = host.ownerDocument;
  const details = doc.createElement('details');
  details.className = 'malaysia-explorer';
  const summary = doc.createElement('summary'); summary.textContent = 'Malaysia'; summary.setAttribute('aria-label', 'Explore Malaysia · schematic');
  const content = doc.createElement('div'); content.className = 'malaysia-explorer-content';
  const note = doc.createElement('p');
  note.textContent = 'Schematic outline and approximate navigation points. District coverage is partial.';
  const field = (name, placeholder) => {
    const label = doc.createElement('label'), select = doc.createElement('select');
    select.className = 'agentic-form-control';
    label.append(name, select);
    select.add(new Option(placeholder, ''));
    content.append(label);
    return select;
  };
  const state = field('State or territory', 'Choose a state');
  const district = field('District', 'Choose a district');
  for (const item of [...states].sort((a,b) => a.name.localeCompare(b.name))) state.add(new Option(item.name, item.name));
  const reset = doc.createElement('button'); reset.type = 'button'; reset.textContent = 'Return to Singapore';
  reset.className = 'agentic-form-control';
  content.append(note, reset); details.append(summary, content);
  host.insertBefore(details, host.querySelector('.agentic-map-actions'));
  for (const type of ['pointerdown', 'wheel', 'dblclick']) details.addEventListener(type, event => event.stopPropagation());
  const selected = () => states.find(item => item.name === state.value);
  function fillDistricts() {
    district.replaceChildren(new Option('Choose a district', ''));
    for (const item of selected()?.districts ?? []) district.add(new Option(item.name, item.name));
    district.disabled = !selected()?.districts.length;
  }
  function clear() { state.value = ''; fillDistricts(); }
  state.addEventListener('change', () => {
    fillDistricts();
    const item = selected();
    if (item) onFocus({point:item.center, zoom:item.zoom, label:item.name});
    else onFocus(null);
  });
  district.addEventListener('change', () => {
    const item = selected(), place = item?.districts.find(d => d.name === district.value);
    if (place) onFocus({point:place.point, zoom:10, label:place.name + ' · ' + item.name});
    else if (item) onFocus({point:item.center, zoom:item.zoom, label:item.name});
  });
  reset.addEventListener('click', () => { clear(); onFocus(null); details.open = false; });
  clear();
  return {sync(enabled) { details.hidden = !enabled; if (!enabled) { clear(); details.open = false; } }};
}
