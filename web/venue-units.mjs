import {matchesUnit} from '../src/launches.mjs';

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};

export function unitRoster(venue, profileLink, {expanded=false, query=''}={}) {
  const {units} = venue;
  if (!units?.length) return node('small', 'No matched stall registrations', 'unit-note');
  const details = node('details', '', 'unit-roster');
  const matches = query.trim() ? units.filter(unit => matchesUnit(unit, query)) : [];
  const selected = matches.length ? matches : units;
  const label = matches.length ? 'Matching stalls' : 'Stall registrations';
  const summary = node('summary', label + ' (' + selected.length + ')');
  details.append(summary);
  function fill() {
    if (details.childElementCount > 1) return;
    const list = node('ul');
    for (const unit of selected) {
      const link = profileLink(unit,'unit-link');
      link.prepend(node('span', unit.unit, 'unit-number'));
      const item = node('li');
      item.append(link);
      list.append(item);
    }
    details.append(list);
  }
  if (expanded || matches.length) { fill(); details.open = true; }
  else details.addEventListener('toggle', () => { if (details.open) fill(); });
  return details;
}

export function showUnit({panel, heading, intro, venue, unit, profileLink, showOnMap, stationLink}) {
  heading.textContent = unit.name;
  intro.textContent = unit.unit + ' · ' + venue.summary;
  const block = node('section', '', 'unit-parent');
  const parent = profileLink(venue, 'row-title');
  const locate = node('button', 'Show centre on map', 'agentic-toolbar-item touch-action');
  locate.type = 'button';
  locate.addEventListener('click', () => showOnMap(venue));
  block.append(node('h2','Registered at'), parent, node('p',venue.area), locate);
  if (venue.access!==undefined) block.append(stationLink(venue));
  panel.append(block);
}
