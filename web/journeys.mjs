import network from 'edition-streets';
import {indexRouting} from 'street-routing';
import {sphericalDistanceMeters} from 'geo-owner';
import {createMapRouteList} from 'map-panel-owner';
import {REACH_MINUTES, createJourneys} from '../src/journeys.mjs';
import {estimateWalkMinutes, formatDistance} from './compare.mjs';

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const choice = (name, label, options) => {
  const wrap = el('label', label), select = el('select');
  select.name = name;
  for (const [value, text] of options) select.add(new Option(text, value));
  wrap.append(select);
  return {wrap, select};
};
// The credit sits above the list so it shows whenever streets or a route are on the map.
function streetCredit({attribution, licence, sourceDate}) {
  const node = el('p', undefined, 'journey-credit');
  const link = (text, href) => Object.assign(el('a', text), {href, target: '_blank', rel: 'noopener noreferrer'});
  const [name, url] = licence.split(/ (?=https:\/\/)/);
  node.append('Streets: ', attribution.includes('OpenStreetMap contributors')
    ? link(attribution, 'https://www.openstreetmap.org/copyright') : attribution,
  ' · ', sourceDate, ' · ', url ? link(name, url) : licence);
  return node;
}
const places = count => count + (count === 1 ? ' place' : ' places');
const distance = (a, b) => sphericalDistanceMeters(a, b, 6371008.8);

export function mountJourneys(host, {row, rows, mapView, getActiveWalk, getVisible, onToggleWalk}) {
  const journeys = createJourneys({network, indexRouting, listings: rows, distanceMeters: distance});
  const covered = journeys.reach({slug: row.id, minutes: 5}) !== null;
  const options = el('div', undefined, 'journey-options');
  const basis = choice('journey-basis', 'Measure', [['street-network', 'Along streets'], ['straight-line', 'Straight line (estimate)']]);
  const limit = choice('journey-limit', 'Within', [5, 10, 15, 30].map(value => [String(value), value + ' min walk']));
  limit.select.value = '15';
  const reach = choice('journey-reach', 'Show reachable streets', [['', 'Off'], ...REACH_MINUTES.map(value => [String(value), value + ' min'])]);
  const stairs = el('label', 'Avoid stairs'), avoid = el('input');
  avoid.type = 'checkbox'; avoid.name = 'journey-stairs'; stairs.append(avoid);
  if (!covered) basis.select.value = 'straight-line';
  basis.wrap.hidden = !covered;
  options.append(basis.wrap, limit.wrap, stairs, reach.wrap);
  const status = el('p'); status.setAttribute('role', 'status');
  const notes = el('p');
  const credit = network && covered ? [streetCredit(network)] : [];
  let drawn = null;
  const clear = () => { if (drawn && getActiveWalk() === drawn) { const last = drawn; drawn = null; onToggleWalk(last); } drawn = null; };
  const list = createMapRouteList(document, {
    label: 'Walking journeys from ' + row.name, emptyText: 'No places within this walk.',
    onSelect(id) {
      if (!id) return clear();
      const straight = basis.select.value === 'straight-line';
      const to = rows.find(item => item.id === id);
      const next = straight ? null : journeys.route({slug: row.id, toSlug: id, avoidStairs: avoid.checked});
      if (next) { drawn = next; onToggleWalk(next); } else { clear(); mapView.focusPin(to.id); }
    },
  });

  let shown = '';
  const visibleKey = () => getVisible().map(item => item.id).join(' ');
  function render() {
    shown = visibleKey();
    const straight = basis.select.value === 'straight-line';
    stairs.hidden = straight; reach.wrap.hidden = straight;
    const visible = new Set(getVisible().map(item => item.id));
    const request = {slug: row.id, basis: basis.select.value, maxMinutes: Number(limit.select.value), avoidStairs: avoid.checked};
    const result = journeys.list({...request, only: visible});
    // A nearby place in the next planning area is easy to miss when an area filter is on.
    const filtered = journeys.list({...request, only: new Set(rows.filter(item => !visible.has(item.id)).map(item => item.id))}).journeys.length;
    list.setRoutes(result.journeys.map(item => ({
      id: item.id, label: item.name + ' · ' + item.category, estimated: straight,
      detail: (straight ? '~' : '') + estimateWalkMinutes(item.meters) + ' min · ' + formatDistance(item.meters),
      basisLabel: straight ? 'Straight-line estimate' : 'Along mapped streets' +
        (item.accessMeters ? ' · ' + item.accessMeters + ' m to street not included' : ''),
      selectionTarget: 'directory.journey.' + item.id,
    })));
    const {offNetwork, unreachable, beyondLimit, noLocation} = result.omitted;
    status.textContent = [places(result.journeys.length) + ' within ' + limit.select.value + ' min',
      beyondLimit.length && beyondLimit.length + ' farther', unreachable.length && unreachable.length + ' with no connected route',
      offNetwork.length && offNetwork.length + ' outside street coverage', noLocation.length && noLocation.length + ' without a location',
      filtered && filtered + ' more hidden by filters',
    ].filter(Boolean).join(' · ') + '.';
    notes.textContent = [!network ? 'No street map covers this edition yet.' : !covered ? 'No mapped street is within 100 m of this business.' : '',
      ...result.assumptions, 'Uses the current directory filters.',
    ].filter(Boolean).join(' ');
  }
  function drawReach() {
    const minutes = Number(reach.select.value);
    mapView.setStreets(minutes && basis.select.value !== 'straight-line'
      ? journeys.reach({slug: row.id, minutes, avoidStairs: avoid.checked}) : null);
  }
  options.addEventListener('change', event => {
    // Reachable streets sit beside a drawn route. Every other option changes the route itself.
    if (event.target !== reach.select) { clear(); list.setSelected(null); render(); }
    drawReach();
  });
  host.addEventListener('toggle', () => {
    if (host.open) { render(); return; }
    clear(); list.setSelected(null); reach.select.value = ''; drawReach();
  });
  host.parentElement?.addEventListener('walkchange', () => {
    if (host.isConnected && getActiveWalk() !== drawn) { drawn = null; list.setSelected(null); }
  });
  // Directory filters decide which places are listed, so a change there refreshes an open list.
  host.parentElement?.addEventListener('placeschange', () => {
    if (!host.isConnected || !host.open || shown === visibleKey()) return;
    render();
    if (drawn && !list.selected) clear();
  });
  host.append(...credit, options, status, list.element, notes);
  render();
}
