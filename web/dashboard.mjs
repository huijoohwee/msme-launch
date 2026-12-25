import {shortDigest} from '../src/edition-name.mjs';
import {createNativeDashboard} from 'dashboard-owner';
import {createDesignIcon, hydrateDesignIcons} from 'design-icons';
import {createRecordLinkCodec} from 'record-links-owner';
import {examplePhrases, phraseFilters} from '../src/phrase.mjs';
import {createSelectionLinks} from './selection-link.mjs';

const {DashboardCanvasLayout, DashboardPrimitive} = createNativeDashboard(document);
const fullDate = new Intl.DateTimeFormat('en-SG', {dateStyle: 'full', timeZone: 'UTC'});
const weekday = new Intl.DateTimeFormat('en-SG', {weekday: 'short', timeZone: 'UTC'});

function recentBoardDates(lastDay, selectDay) {
  const group = document.createElement('div');
  group.className = 'edition-calendar';
  const label = document.createElement('span');
  label.className = 'calendar-caption';
  const strip = document.createElement('div');
  strip.className = 'agentic-toggle-group';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Recent board dates');
  const buttons = [];
  const last = new Date(lastDay + 'T12:00:00Z');
  for (let offset = -6; offset <= 0; offset++) {
    const date = new Date(last);
    date.setUTCDate(date.getUTCDate() + offset);
    const day = date.toISOString().slice(0, 10);
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.day = day;
    button.setAttribute('aria-label', 'View launches for ' + fullDate.format(date));
    const lines = document.createElement('span');
    lines.className = 'calendar-day';
    const name = document.createElement('small');
    name.textContent = weekday.format(date);
    const number = document.createElement('strong');
    number.textContent = date.getUTCDate();
    lines.append(name, number);
    button.append(lines);
    button.addEventListener('click', () => selectDay(day));
    strip.append(button);
    buttons.push(button);
    if (offset === -6) {
      const dates = [day, lastDay].map(value => Object.assign(document.createElement('time'), {dateTime: value, textContent: value}));
      label.append(dates[0], 'to', dates[1]);
    }
  }
  label.prepend(createDesignIcon('CalendarClock'));
  group.append(label, strip);
  return {group, select(day) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.day === day));
  }};
}

function createDiscoveryBrief(rows) {
  const links = createSelectionLinks(createRecordLinkCodec);
  const labels = {
    categories: [...new Set(rows.map(r => r.category))].sort(),
    areas: [...new Set(rows.map(r => r.area))].sort(),
  };
  const form = document.createElement('form');
  form.id = 'board-discovery';
  form.className = 'board-discovery agentic-form-controls';
  form.setAttribute('aria-label', 'Explore launches by brief');

  const field = document.createElement('label');
  field.textContent = 'Explore by neighbourhood, category or opening brief';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'board-brief-input';
  input.name = 'brief';
  input.placeholder = 'Describe an opening, category, or neighbourhood…';
  input.autocomplete = 'off';
  field.append(input);

  const preview = document.createElement('p');
  preview.id = 'board-brief-preview';
  preview.setAttribute('role', 'status');
  preview.hidden = true;

  function updatePreview() {
    if (!input.value.trim()) { preview.textContent = ''; preview.hidden = true; return; }
    const parsed = phraseFilters(input.value, labels);
    const parts = [];
    if (parsed.category) parts.push('Category: ' + parsed.category);
    if (parsed.area) parts.push('Area: ' + parsed.area);
    if (parsed.query) parts.push('Search: ' + parsed.query);
    preview.textContent = parts.join(' · ');
    preview.hidden = !parts.length;
  }
  input.addEventListener('input', updatePreview);

  const prompts = document.createElement('div');
  prompts.className = 'board-discovery-prompts';
  for (const phrase of examplePhrases(rows)) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'agentic-toolbar-item touch-action';
    chip.textContent = phrase;
    chip.addEventListener('click', () => { input.value = phrase; updatePreview(); input.focus(); });
    prompts.append(chip);
  }
  prompts.hidden = !prompts.children.length;

  function go(view) {
    const parsed = phraseFilters(input.value, labels);
    const search = document.getElementById('search');
    const category = document.getElementById('category');
    const area = document.getElementById('area');
    if (search) search.value = parsed.query ?? '';
    if (category) category.value = parsed.category ?? '';
    if (area) area.value = parsed.area ?? '';
    location.hash = links.href({view, area: parsed.area, category: parsed.category, q: parsed.query});
  }
  const actions = document.createElement('div');
  actions.className = 'board-discovery-actions';
  const mapBtn = document.createElement('button');
  mapBtn.type = 'submit';
  mapBtn.className = 'agentic-toolbar-item touch-action';
  mapBtn.append(createDesignIcon('Map'), 'Explore on map');
  const dirBtn = document.createElement('button');
  dirBtn.type = 'button';
  dirBtn.id = 'board-brief-directory';
  dirBtn.className = 'agentic-toolbar-item touch-action';
  dirBtn.append(createDesignIcon('List'), 'Browse directory');
  dirBtn.addEventListener('click', () => go('directory'));
  actions.append(mapBtn, dirBtn);

  form.addEventListener('submit', event => { event.preventDefault(); go('map'); });
  form.append(field, prompts, preview, actions);
  return form;
}

export function mountDashboard(snapshot, selectDay) {
  hydrateDesignIcons(document);
  const main = document.getElementById('main');
  const heading = DashboardPrimitive({kind: 'heading', level: 1, children: 'Launch board'});
  heading.id = 'heading';
  const intro = DashboardPrimitive({kind: 'text', children: ''});
  intro.id = 'intro';
  const source = document.createElement('p');
  source.className = 'edition-line';
  const edition = document.createElement('span');
  edition.id = 'edition';
  edition.textContent = snapshot.sample ? 'Sample edition' : 'Local edition';
  const editionDate = document.createElement('span');
  editionDate.id = 'edition-date';
  editionDate.append('Edition date ', Object.assign(document.createElement('time'), {dateTime: snapshot.day, textContent: snapshot.day}), ...(snapshot.digest ? [' · ' + shortDigest(snapshot.digest)] : []));
  source.append(createDesignIcon('Globe2'), 'Singapore', document.createTextNode(' / '), edition, document.createTextNode(' · '), editionDate);
  const title = document.createElement('div');
  title.append(source, heading);
  const calendar = recentBoardDates(snapshot.day, selectDay);
  const discovery = createDiscoveryBrief(snapshot.listings);
  const connection = document.getElementById('connection');
  const content = document.createDocumentFragment();
  content.append(...['workspace', 'comparison-tray', 'detail-drawer', 'pack'].map(id => document.getElementById(id)).filter(Boolean));
  main.replaceChildren(DashboardCanvasLayout({
    ariaLabel: 'Dashboard content', beforeHeader: connection, title, description: intro,
    hero: calendar.group, overview: discovery, children: content,
  }));
  return function updateDashboard(boardDay) {
    calendar.select(boardDay);
    calendar.group.parentElement.hidden = !boardDay;
    discovery.parentElement.hidden = !boardDay;
  };
}
