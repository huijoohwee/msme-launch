import {states} from 'malaysia-explorer-data';
import {loadMalaysiaStates, loadMalaysiaDistricts} from 'malaysia-admin-owner';
import {geographicBounds} from 'geo-owner';

function bounds(features) {
  return geographicBounds(features.flatMap(({geometry}) =>
    geometry.type === 'Polygon' ? geometry.coordinates.flat(1) : geometry.coordinates.flat(2)));
}

// The same local hierarchy supplies navigation and the map's administrative outlines.
export const malaysiaStates = states;

export function mountMalaysiaExplorer(host, onFocus) {
  const doc = host.ownerDocument;
  const details = doc.createElement('details');
  details.className = 'malaysia-explorer';
  const summary = doc.createElement('summary'); summary.textContent = 'Malaysia';
  summary.setAttribute('aria-label', 'Explore Malaysia administrative boundaries');
  const content = doc.createElement('div'); content.className = 'malaysia-explorer-content';
  const nativePopover = typeof content.showPopover === 'function';
  if (nativePopover) content.setAttribute('popover', 'auto');
  const status = doc.createElement('p'); status.setAttribute('role', 'status');
  const coverage = doc.createElement('p');
  coverage.textContent = states.length + ' states and territories · ' +
    states.reduce((count, item) => count + item.districts.length, 0) + ' districts';
  content.append(coverage);
  const field = (name, placeholder) => {
    const label = doc.createElement('label'), select = doc.createElement('select');
    select.className = 'agentic-form-control';
    label.append(name, select); select.add(new Option(placeholder, '')); content.append(label);
    return select;
  };
  const state = field('State or territory', 'Choose a state');
  const district = field('District', 'Choose a district');
  for (const item of [...states].sort((a,b) => a.name.localeCompare(b.name))) state.add(new Option(item.name, item.name));
  const reset = doc.createElement('button'); reset.type = 'button'; reset.textContent = 'Return to Singapore';
  reset.className = 'agentic-form-control';
  content.append(status, reset); details.append(summary, content);
  host.insertBefore(details, host.querySelector('.agentic-map-actions'));
  for (const type of ['pointerdown', 'wheel', 'dblclick']) details.addEventListener(type, event => event.stopPropagation());

  let request = 0, enabled = true;
  const selected = () => states.find(item => item.name === state.value);
  function fillDistricts() {
    district.replaceChildren(new Option('Choose a district', ''));
    for (const item of selected()?.districts ?? []) district.add(new Option(item.name, item.name));
    district.disabled = !selected()?.districts.length;
  }
  function clear() { request++; state.value = ''; status.textContent = ''; fillDistricts(); }
  function failure(token, error) {
    console.error('Malaysia boundaries failed to load', error);
    if (token === request) status.textContent = 'Could not load local boundaries. Select the area again to retry.';
  }
  async function navigate(stateName, districtName) {
    const token = ++request;
    try {
      const region = await loadMalaysiaRegion(stateName, districtName);
      if (token !== request || !enabled) return;
      status.textContent = ''; onFocus(region);
    } catch (error) { failure(token, error); }
  }
  const country = () => navigate();
  function positionPopover() {
    if (!nativePopover || !content.matches(':popover-open')) return;
    const anchor = summary.getBoundingClientRect(), box = content.getBoundingClientRect(), win = doc.defaultView;
    content.style.left = Math.max(8, Math.min(anchor.left, win.innerWidth - box.width - 8)) + 'px';
    content.style.top = Math.max(8, Math.min(anchor.bottom, win.innerHeight - box.height - 8)) + 'px';
  }
  details.addEventListener('toggle', () => {
    if (details.open && enabled) {
      if (nativePopover && !content.matches(':popover-open')) content.showPopover();
      positionPopover();
      if (!state.value) country();
    } else if (nativePopover && content.matches(':popover-open')) content.hidePopover();
  });
  if (nativePopover) {
    content.addEventListener('toggle', event => { if (event.newState === 'closed') details.open = false; });
    doc.defaultView.addEventListener('resize', positionPopover);
    doc.defaultView.addEventListener('scroll', positionPopover, true);
  }
  state.addEventListener('change', () => {
    fillDistricts(); void navigate(state.value);
  });
  district.addEventListener('change', () => { void navigate(state.value, district.value); });
  reset.addEventListener('click', () => { clear(); onFocus(null); details.open = false; });
  clear();
  return {
    setSelection(stateName, districtName) {
      request++; state.value = stateName ?? ''; fillDistricts(); district.value = districtName ?? '';
    },
    sync(value) { enabled = value; details.hidden = !value; if (!value) { clear(); details.open = false; } },
  };
}

// The Area menu and map share the same local administrative hierarchy.
export async function loadMalaysiaRegion(stateName, districtName) {
  if (!stateName) {
    const areas = await loadMalaysiaStates();
    return {point:[101.7,3.15], zoom:7, label:'Malaysia', areas,
      labels:states.map(item => ({name:item.name, point:item.center})), bounds:bounds(areas.features)};
  }
  const state = states.find(item => item.name === stateName);
  if (!state) throw new RangeError('Unknown Malaysia state or territory: ' + stateName);
  const [areas, allStates] = await Promise.all([loadMalaysiaDistricts(stateName), loadMalaysiaStates()]);
  const district = districtName ? state.districts.find(item => item.name === districtName) : null;
  if (districtName && !district) throw new RangeError('Unknown Malaysia district: ' + districtName);
  const feature = (district ? areas : allStates).features.find(item => item.properties.name === (district?.name ?? stateName));
  if (!feature) throw new Error('Missing Malaysia administrative boundary');
  return {point:district?.point ?? state.center, zoom:district ? 12 : state.zoom,
    label:district ? district.name + ' · ' + stateName : stateName, state:stateName, areas,
    labels:state.districts, bounds:bounds([feature])};
}
