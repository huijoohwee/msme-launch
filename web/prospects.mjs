// Local prospects in the panel: a search, one business with its gaps and checks, and the private follow-up list. The server scores every record. This page shows it.
import {el, link, button} from './dom.mjs';

const STOPPED = 'Prospects is not running. Start npm run dev, then try again.';
const STATE_WORDS = {yes: 'On the record', 'not-on-record': 'Not on the record', unknown: 'The record cannot say'};
const dated = new Intl.DateTimeFormat('en-SG', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
const onDay = value => value ? dated.format(new Date(value + 'T00:00:00Z')) : 'an unknown day';
const far = meters => meters < 1000 ? meters + ' m' : (meters / 1000).toFixed(1) + ' km';
const many = (count, one, more = one + 's') => count + ' ' + (count === 1 ? one : more);
const lower = text => text.charAt(0).toLowerCase() + text.slice(1);
const act = (title, run, main = false) => button(title, main ? 'main' : undefined, run);

async function call(path, body) {
  let response;
  try { response = await fetch('/prospects/' + path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {}); }
  catch { throw Error(STOPPED); }
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(answer.error ?? 'That did not work. Try again.');
  return answer;
}
function field(label, control) { const node = el('label', label); node.append(control); return node; }
function choice(name, options) {
  const node = el('select'); node.name = name;
  node.append(...options.map(([value, text]) => new Option(text, value)));
  return node;
}

/** place: the place chosen on the map, if any. centre: the middle of the map as [longitude, latitude], or null. */
export async function mountProspectsPanel(page, {place, centre}) {
  const known = await call('state');
  let list = known.list, found = null, shown = 'search', opened = null, request = 0;
  const views = el('div', undefined, 'prospect-row'), status = el('p', undefined, 'prospect-status'), body = el('div', undefined, 'prospect-body');
  views.setAttribute('role', 'group'); views.setAttribute('aria-label', 'Show'); status.setAttribute('role', 'status');

  const form = el('form', undefined, 'prospect-form');
  const category = choice('category', Object.entries(known.categories)), around = choice('around', []);
  const radius = choice('radius', known.radii.map(value => [value, far(value).replace('.0', '')])), missing = choice('missing', [['', 'Any gap'], ...known.gaps.map(({id, name}) => [id, 'No ' + lower(name)])]);
  radius.value = '1000'; missing.querySelector('[value="current"]').textContent = 'No update in three years';
  const chains = Object.assign(el('input'), {type: 'checkbox', name: 'chains'}), tick = el('label', undefined, 'tick'); tick.append(chains, 'Include chains');
  const go = Object.assign(el('button', 'Find businesses', 'main'), {type: 'submit'});
  form.append(field('Kind of business', category), field('Around', around), field('Within', radius), field('Missing', missing), tick, go);
  page.replaceChildren(views, form, status, body);

  function drawAround() {
    const current = place(), kept = around.value;
    const options = [['centre', 'Middle of the map'], ...(current?.coords ? [['place', current.name]] : []), ...known.areas.map(name => ['area:' + name, name])];
    around.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
    if (options.some(([value]) => value === kept)) around.value = kept;
  }
  function drawViews() {
    const names = {search: 'Find', saved: 'My list' + (list.saved.length ? ' · ' + list.saved.length : '')};
    const focused = views.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    views.replaceChildren(...Object.entries(names).map(([key, name]) => {
      const node = button(name, undefined, () => show(key)); node.dataset.key = key; node.setAttribute('aria-pressed', String(shown === key)); return node;
    }));
    if (focused) views.querySelector('[data-key="' + focused + '"]')?.focus({preventScroll: true});
  }
  function say(text, bad = false) { status.textContent = text; status.toggleAttribute('data-bad', bad); }
  /** Runs one request. A later request makes an earlier answer stale, so a slow search never replaces a newer page. */
  async function run(waiting, work, done) {
    const token = ++request;
    say(waiting); page.setAttribute('aria-busy', 'true');
    try { const answer = await work(); if (token === request) { page.removeAttribute('aria-busy'); say(''); done(answer); } }
    catch (error) { if (token === request) { page.removeAttribute('aria-busy'); say(error.message, true); } }
  }

  function card(row, facts, extra) {
    const node = el('li'), face = button('', 'prospect-card', () => open(row.id)), words = el('span');
    face.dataset.id = row.id;
    words.append(el('strong', row.name), ...facts.filter(Boolean).map(text => el('small', text)));
    face.append(...(extra ? [extra] : []), words); node.append(face);
    return node;
  }
  function badge(score) { const node = el('span', String(score), 'prospect-score'); node.setAttribute('aria-label', 'Listing score ' + score + ' out of 100.'); return node; }
  // An old record has its own line, so it is not repeated among the missing items.
  const gapNames = new Map(known.gaps.filter(({id}) => id !== 'current').map(({id, name}) => [id, lower(name)]));
  function drawFound() {
    if (!found) { body.replaceChildren(el('p', 'Search for local businesses whose public map record has gaps. Then check them, and bring a one-page brief to the call.', 'soft'), credit()); return; }
    const rows = found.prospects.map(row => card(row, [far(row.meters) + ' away · updated ' + onDay(row.lastSeen) + (row.chain ? ' · chain' : ''),
      row.gaps.some(id => gapNames.has(id)) ? 'Missing: ' + row.gaps.filter(id => gapNames.has(id)).map(id => gapNames.get(id)).join(', ') : 'Nothing missing from the record', row.current ? '' : 'Old record. Confirm it still trades.'], badge(row.score)));
    const items = el('ul', undefined, 'prospect-list'); items.append(...rows);
    const total = found.matched > rows.length ? 'Showing ' + rows.length + ' of ' + found.matched : String(rows.length);
    const heading = el('h2', found.label + ' · ' + total);
    const about = [found.truncated ? 'Too many businesses match, so some are missing. Choose a shorter distance.' : '', found.chainsLeftOut ? many(found.chainsLeftOut, 'chain') + ' left out.' : '',
      rows.length ? 'Records still kept up come first, then the most gaps.' : 'Nothing matches. Try a wider distance or another gap.', 'A gap means the public record lacks it. The business may have it.'].filter(Boolean).join(' ');
    body.replaceChildren(heading, el('p', about, 'soft'), items, credit(found.dataAsOf));
  }
  function drawSaved() {
    const heading = el('h2', 'My list'), parts = [heading];
    if (list.reason) parts.push(el('p', list.reason, 'prospect-bad'));
    else if (!list.saved.length) parts.push(el('p', 'Nothing here yet. Open a business and choose Save.', 'soft'));
    for (const [stage, name] of Object.entries(known.stages)) {
      const rows = list.saved.filter(row => row.stage === stage).sort((a, b) => b.updatedOn.localeCompare(a.updatedOn) || a.name.localeCompare(b.name));
      if (!rows.length) continue;
      const items = el('ul', undefined, 'prospect-list');
      items.append(...rows.map(row => card(row, [known.categories[row.category] ?? row.category, row.note.split('\n')[0].slice(0, 90), 'Changed ' + onDay(row.updatedOn)])));
      parts.push(el('h3', name + ' · ' + rows.length), items);
    }
    parts.push(el('p', list.kept ? 'This list is a private file on this computer. It is not encrypted.' : 'This list is not saved. It is lost when npm run dev stops.', 'soft'));
    body.replaceChildren(...parts);
  }
  function credit(day) {
    const node = el('p', 'Searching sends the place, distance and kind of business to OpenStreetMap’s public search service, which also sees this computer’s address. ' + (day ? 'Data of ' + onDay(day) + '. ' : ''), 'soft');
    node.append(Object.assign(link('© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'), {target: '_blank', rel: 'noopener noreferrer'}));
    return node;
  }

  function grid({size, points, spanMeters, closestAt, nearestThreeAt, others, businesses}, name) {
    const box = el('div', undefined, 'prospect-grid'), part = el('section');
    box.style.setProperty('--across', size); box.setAttribute('role', 'img');
    box.setAttribute('aria-label', name + ' is the closest at ' + closestAt + ' of ' + points.length + ' points and among the nearest three at ' + nearestThreeAt + '.');
    box.append(...points.map(({position, closest}) => { const cell = el('span', position > 20 ? '20+' : String(position)); cell.dataset.near = position === 1 ? 'first' : position <= 3 ? 'three' : 'far'; cell.title = 'Closest here: ' + closest; return cell; }));
    part.append(el('h3', 'Who is closest'), el('p', 'The business is in the middle of a ' + spanMeters / 1000 + ' km square. 1 means it is the closest of ' + businesses + ' here. A higher number means more are closer.', 'soft'), box,
      el('p', 'Closest at ' + closestAt + ' of ' + points.length + ' points.' + (others.length ? ' Elsewhere, often ' + new Intl.ListFormat('en-SG').format(others.map(item => item.name)) + '.' : '')),
      el('p', 'Straight-line distance between mapped businesses. This is not a search ranking.', 'soft'));
    return part;
  }
  function fixes({fixes: rows, peers, label}) {
    const part = el('section');
    for (const [confirmed, title, note] of [[true, 'Confirmed gaps', ''], [false, 'Check these first', 'The public record does not show these. The business may already have them.']]) {
      const wanted = rows.filter(item => item.confirmed === confirmed); if (!wanted.length) continue;
      const items = el('ol');
      items.append(...wanted.map(item => { const node = el('li', item.fix + '.'); if (item.peers?.have) node.append(' ' + item.peers.have + ' of the ' + item.peers.of + ' nearest ' + lower(label) + (item.peers.have === 1 ? ' lists it.' : ' list it.')); if (item.confirm) node.append(el('small', item.confirm)); return node; }));
      part.append(el('h3', title), ...(note ? [el('p', note, 'soft')] : []), items);
    }
    if (!rows.length) part.append(el('h3', 'Gaps'), el('p', 'No gaps so far. Answer the checks below to look further.'));
    if (peers.count) part.append(el('p', 'Compared with the ' + peers.count + ' nearest, all within ' + far(peers.withinMeters) + '.', 'soft'));
    return part;
  }
  function drawOpened(focus) {
    const {audit, entry} = opened, {business} = audit;
    const heading = Object.assign(el('h2', business.name), {tabIndex: -1}), head = el('header');
    const outside = (title, href) => Object.assign(link(title, href), {target: '_blank', rel: 'noopener noreferrer'});
    const facts = el('p', undefined, 'prospect-facts');
    facts.append(...[business.phone && link(business.phone, 'tel:' + business.phone.replace(/[^\d+]/g, '')), business.website && outside('Website', business.website), outside('Map record', business.url)].filter(Boolean));
    head.append(act('Back', () => { opened = null; draw(); (body.querySelector('[data-id="' + business.id + '"]') ?? views.querySelector('[aria-pressed="true"]')).focus(); }), heading,
      el('p', [audit.label, business.address, business.openingHours].filter(Boolean).join(' · '), 'soft'), facts);
    if (audit.current === false) head.append(el('p', 'Last updated ' + onDay(audit.lastSeen) + '. Confirm it still trades before anything else.', 'prospect-bad'));
    if (audit.chain) head.append(el('p', 'This looks like a chain. Its listing may be run by a head office.', 'soft'));
    const score = el('p', undefined, 'prospect-total');
    score.append(el('strong', String(audit.score)), ' out of 100', el('small', 'From ' + audit.answered + ' of ' + audit.of + ' checks.' + (audit.peers.medianScore === null ? '' : ' The middle score nearby is ' + audit.peers.medianScore + '.')));

    const own = el('form', undefined, 'prospect-form'), stage = choice('stage', Object.entries(known.stages)), note = Object.assign(el('textarea'), {name: 'note', rows: 3, maxLength: known.maxNote, value: entry?.note ?? ''});
    stage.value = entry?.stage ?? 'to-check';
    const checks = audit.checks.map(item => {
      const has = entry?.confirmed[item.id]?.has, control = choice('check-' + item.id, [['', STATE_WORDS[item.confirmedOn ? 'unknown' : item.state]], ['yes', 'I checked: yes'], ['no', 'I checked: no']]);
      if (item.confirmedOn) control.options[0].textContent = 'Use the record';
      control.value = has === undefined ? '' : has ? 'yes' : 'no'; control.dataset.check = item.id;
      return field(item.name, control);
    });
    const inside = el('details'), wide = field('Private note', note); wide.classList.add('full'); inside.append(el('summary', 'What you checked'), el('p', 'Your answers replace the public record in this score. They stay on this computer.', 'soft'), ...checks);
    inside.classList.add('full'); inside.open = Boolean(audit.confirmed);
    own.append(field('Stage', stage), Object.assign(el('button', entry ? 'Save changes' : 'Save', 'main'), {type: 'submit'}), wide, inside);
    own.addEventListener('submit', event => {
      event.preventDefault();
      const confirmed = Object.fromEntries([...own.querySelectorAll('[data-check]')].map(({dataset, value}) => [dataset.check, value === '' ? null : value === 'yes']));
      void run('Saving…', async () => { list = await call('save', {id: business.id, revision: list.revision, stage: stage.value, note: note.value, confirmed}); return call('audit', {id: business.id}); },
        answer => { opened = answer; list = answer.list; draw(); say('Saved' + (list.kept ? '.' : ' until npm run dev stops.')); });
    });
    const more = el('div', undefined, 'prospect-row');
    more.append(act('Download the brief', () => {
      const file = URL.createObjectURL(new Blob([audit.brief], {type: 'text/markdown'})), anchor = Object.assign(el('a'), {href: file, download: business.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() + '-brief.md'});
      anchor.click(); setTimeout(() => URL.revokeObjectURL(file), 1000);
    }));
    if (entry) more.append(act('Remove from my list', () => run('Removing…', () => call('remove', {id: business.id, revision: list.revision}), answer => { list = answer; opened = null; draw(); say(business.name + ' removed.'); })));
    const preview = el('details'), text = Object.assign(el('pre', audit.brief), {tabIndex: 0}); preview.append(el('summary', 'Preview the brief'), el('p', 'It leaves out your note and stage.', 'soft'), text);
    body.replaceChildren(head, score, fixes(audit), audit.reach ? grid(audit.reach, business.name) : el('p', 'Too many businesses match here to show who is closest.', 'soft'), own, preview, more,
      el('p', 'Nothing here contacts the business. Check the rules on marketing calls and messages before you do.', 'soft'), credit(audit.source.dataAsOf));
    if (focus) { heading.focus({preventScroll: true}); page.scrollIntoView({block: 'start'}); }
  }
  function draw(focus) {
    drawViews(); form.hidden = shown !== 'search' || Boolean(opened);
    if (opened) drawOpened(focus); else if (shown === 'saved') drawSaved(); else drawFound();
  }
  function show(key) { shown = key; opened = null; ++request; page.removeAttribute('aria-busy'); say(''); draw(); }
  const open = id => run('Reading the record…', () => call('audit', {id}), answer => { opened = answer; list = answer.list; draw(true); });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const [kind, area] = around.value.split(':'), point = kind === 'centre' ? centre() : kind === 'place' ? place()?.coords : undefined;
    if (kind !== 'area' && !point) { say('The map is not ready. Choose an area instead.', true); return; }
    void run('Searching…', () => call('find', {category: category.value, ...(kind === 'area' ? {area} : {point}), radiusMeters: Number(radius.value), missing: missing.value || null, chains: chains.checked}), answer => { found = answer; draw(); });
  });
  drawAround(); draw();
  return {placeChanged: drawAround, refresh: drawAround};
}
