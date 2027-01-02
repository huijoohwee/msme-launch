// The main journeys on the one layout: board dates, list, map, search, details, shortlist, brief, agent parity and offline use.
import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {ownerFile} from '../scripts/owners.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {assertNoPopularity, card, fillSearch, hashOf, ids, mapOption, mapReady, open, panel, saved, selected, settled, showList, showMap, visit} from './fixtures/page.mjs';

const sorted = async page => (await ids(page)).sort();
const trigger = (page, name) => page.getByRole('button', {name, exact: true});
const menu = (page, name) => page.getByRole('menu', {name, exact: true});
// Area and Category name the filters in use, such as "Area: Queenstown".
const filter = (page, name) => page.getByRole('button', {name: new RegExp('^' + name + '(?::|$)')});
async function choose(page, name, ...labels) {
  await filter(page, name).click();
  for (const label of labels) await menu(page, name).getByRole('menuitemcheckbox', {name: label, exact: true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await filter(page, name).getAttribute('aria-expanded'), 'false');
}
const since = page => trigger(page, 'Launched since, Any date');
const sincePicker = page => page.locator('.agentic-calendar-picker[aria-label="Launched since navigator"]');
const latest = page => sincePicker(page).getByRole('button', {name: '2026-12-02', exact: true});

// ML-V14: a phrase sets the exact filters, and each filter can be removed from the list.
export async function checkPhrases(browser, url, width) {
  const {ctx, page, errors} = await open(browser, url, width);
  await visit(page, url + '/#map');
  const search = page.locator('#search');
  await fillSearch(page, 'food & drink in tiong bahru');
  assert.equal(await search.inputValue(), '');
  assert.equal(await page.locator('#category').inputValue(), 'Food & drink');
  assert.equal(await page.locator('#area').inputValue(), 'Tiong Bahru');
  assert.deepEqual(await sorted(page), ['common-loaf']);
  await page.keyboard.press('Escape');
  await trigger(page, 'Remove area filter Tiong Bahru').click();
  assert.equal(await page.locator('#area').inputValue(), '');
  assert.equal(await filter(page, 'Area').evaluate(node => node === document.activeElement), true, 'Focus moves to the Area menu');
  assert.deepEqual(await sorted(page), ['common-loaf', 'little-mill']);
  await trigger(page, 'Remove category filter Food & drink').click();
  assert.equal(await page.locator('#filter-chips').isVisible(), false);
  await fillSearch(page, 'moss');
  assert.equal(await search.inputValue(), 'moss');
  assert.deepEqual(await sorted(page), ['moss-and-mortar']);
  await search.fill('');
  assert.equal((await ids(page)).length, 6);
  assert.deepEqual(errors, []);
  await ctx.close();
}

// ML-V13: save and remove listings. The shortlist stays on the device, works offline, survives a reload and sends nothing.
export async function checkShortlist(browser, url, width) {
  const {ctx, page, errors, sent} = await open(browser, url, width);
  page.on('request', request => { if (new URL(request.url()).search) sent.push(request.url()); });
  const list = page.locator('#shortlist'), names = () => list.locator('li a').allInnerTexts();
  const showShortlist = async () => { await page.locator('#shortlist-toggle').click(); await list.waitFor({state: 'visible'}); };
  await visit(page, url + '/#map');
  await saved(page);
  await showShortlist();
  assert.match(await list.innerText(), /stays on this device only/);
  assert.equal(await list.locator('li').count(), 0);
  await page.locator('#shortlist-toggle').click();
  await panel(page).waitFor({state: 'hidden'});
  await showList(page);
  const save = name => page.locator('#results').getByRole('button', {name: 'Save to shortlist: ' + name, exact: true});
  await save('Common Loaf').click();
  await save('Little Mill').click();
  await showShortlist();
  assert.equal(await page.locator('#results').getByRole('button', {name: 'Remove from shortlist: Common Loaf', exact: true, includeHidden: true}).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await names(), ['Common Loaf', 'Little Mill']);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('msme-launch.shortlist'))), ['common-loaf', 'little-mill']);
  assert.equal(await page.getByRole('tab', {name: 'Shortlist', exact: true}).getAttribute('aria-selected'), 'true');
  await ctx.setOffline(true);
  await page.reload();
  await panel(page).waitFor({state: 'visible'});
  await showShortlist();
  assert.deepEqual(await names(), ['Common Loaf', 'Little Mill']);
  await list.getByRole('button', {name: 'Remove from shortlist: Little Mill', exact: true}).click();
  assert.deepEqual(await names(), ['Common Loaf']);
  await showList(page);
  assert.equal(await save('Little Mill').getAttribute('aria-pressed'), 'false');
  await visit(page, url + '/#listing/common-loaf');
  await page.reload();
  await card(page, 'common-loaf').locator('#listing').waitFor({state: 'visible'});
  assert.equal(await card(page, 'common-loaf').getByRole('button', {name: 'Remove from shortlist: Common Loaf', exact: true}).getAttribute('aria-pressed'), 'true');
  // A withdrawn listing drops out at the next load.
  await page.evaluate(() => localStorage.setItem('msme-launch.shortlist', JSON.stringify(['common-loaf', 'gone-shop'])));
  await visit(page, url + '/#map');
  await page.reload();
  await panel(page).waitFor({state: 'visible'});
  await showShortlist();
  assert.deepEqual(await names(), ['Common Loaf']);
  assert.deepEqual(sent, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// The board: agent parity, dates, both date controls, keyboard filters, theme and the brief download.
export async function checkBoard(browser, url, width) {
  const snapshot = await fixtureEdition(), api = await bindDirectory(snapshot);
  const agentRows = (await api.invoke('@today')).native, today = agentRows.map(row => row.id);
  const {ctx, page, errors, external} = await open(browser, url, width, {init: () => Object.defineProperty(document, 'modelContext', {configurable: true, value: {
    registerTool(tool) { window.directoryTestTools ??= {}; window.directoryTestTools[tool.name] = tool; },
  }})});
  const response = await page.goto(url + '/#board');
  assert.ok(response.headers()['content-security-policy']);
  await panel(page).waitFor({state: 'visible'});
  assert.deepEqual(await ids(page), today);
  await page.waitForFunction(() => window.directoryTestTools?.query_launch_directory);
  const reply = await page.evaluate(() => window.directoryTestTools.query_launch_directory.execute({route: '@today'}));
  assert.deepEqual(reply.edition, {day: snapshot.day, digest: snapshot.digest}); assert.equal(reply.fictionalSample, true);
  assert.deepEqual(reply.native, agentRows);
  const summary = await page.evaluate(async () => ({
    names: Object.keys(window.directoryTestTools).sort(),
    annotations: window.directoryTestTools.query_launch_directory.annotations,
    phrase: (await window.directoryTestTools.query_launch_directory.execute({route: '#directory', phrase: 'food & drink in tiong bahru'})).native.map(r => r.id),
    listing: (await window.directoryTestTools.get_launch_listing.execute({slug: 'common-loaf', radiusKm: 20})).native,
    areas: (await window.directoryTestTools.list_planning_areas.execute({point: [103.832, 1.284]})).native,
  }));
  assert.deepEqual(summary.names, ['compare_pois', 'get_launch_listing', 'get_poi', 'inspect_coverage', 'list_listing_journeys', 'list_planning_areas', 'query_launch_directory', 'search_pois']);
  // Place reads give a browser agent the same facts as MCP. Only the local host knows the withheld count.
  for (const [name, args] of [['search_pois', {point: [103.83, 1.285]}], ['get_poi', {id: 'common-loaf'}], ['compare_pois', {ids: ['common-loaf', 'roving-repair']}], ['inspect_coverage', {}]]) {
    const local = (await api.callTool(name, args)).native;
    const inPage = await page.evaluate(async ([tool, input]) => (await window.directoryTestTools[tool].execute(input)).native, [name, args]);
    assert.deepEqual(inPage, JSON.parse(JSON.stringify('withheld' in local ? {...local, withheld: null} : local)), name);
  }
  assert.deepEqual(summary.annotations, {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false});
  assert.deepEqual(summary.phrase, ['common-loaf']);
  assert.equal(summary.listing.walks[0].toSlug, 'paper-harbour');
  assert.equal(summary.areas.containingArea.id, 'sg-planning-area:bukit-merah');
  assert.equal(summary.areas.metadata.license, 'Singapore Open Data Licence');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mkdir('.cache/checks', {recursive: true});
  await page.screenshot({path: '.cache/checks/board-' + width + '.png'});
  assert.deepEqual(await page.locator('#board-dates .edition-calendar time').allTextContents(), ['2026-11-26', '2026-12-02']);
  await assertNoPopularity(page);

  // Theme: the system's choice until the reader makes one.
  const background = () => page.locator('html').evaluate(node => getComputedStyle(node).backgroundColor), light = await background();
  await page.emulateMedia({colorScheme: 'dark'});
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.notEqual(await background(), light);
  await page.emulateMedia({colorScheme: 'light'});
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

  // Dates, from the last seven days and from the calendar.
  const tuesday = ['little-mill', 'paper-harbour', 'roving-repair'], pickDay = name => trigger(page, 'View launches for ' + name).click();
  await pickDay('Tuesday, 1 December 2026');
  await trigger(page, 'Board date, 2026-12-01').waitFor();
  assert.deepEqual(await ids(page), tuesday);
  await trigger(page, 'Preview details: Little Mill').click();
  await card(page, 'little-mill').locator('#listing').waitFor({state: 'visible'});
  await trigger(page, 'Preview details: Little Mill').click();
  await page.locator('#listing').waitFor({state: 'hidden'});
  assert.equal(await hashOf(page), '#board/2026-12-01');
  assert.deepEqual(await ids(page), tuesday);
  await trigger(page, 'Board date, 2026-12-01').press('Enter');
  const picker = page.locator('.agentic-calendar-picker[aria-label="Board date navigator"]');
  await picker.waitFor();
  assert.equal(await picker.getByRole('button', {name: '2026-12-01', exact: true}).getAttribute('aria-pressed'), 'true');
  await picker.getByRole('button', {name: '2026-12-02', exact: true}).click();
  await trigger(page, 'Board date, 2026-12-02').waitFor();
  assert.deepEqual(await ids(page), today);

  // An area picked with the keyboard stays from one date to the next.
  await pickDay('Tuesday, 1 December 2026');
  await filter(page, 'Area').press('ArrowDown');
  assert.equal(await menu(page, 'Area').getByRole('menuitemcheckbox', {checked: true}).getAttribute('aria-label'), 'All areas');
  await menu(page, 'Area').getByRole('menuitemcheckbox', {name: 'Queenstown', exact: true}).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  assert.equal(await filter(page, 'Area').evaluate(node => node === document.activeElement), true);
  await pickDay('Wednesday, 2 December 2026');
  assert.deepEqual(await ids(page), ['second-stitch']);
  assert.equal(await hashOf(page), '#board');
  await choose(page, 'Area', 'All areas');
  assert.deepEqual(await ids(page), today);
  await assertNoPopularity(page);

  // Reachable venues starts from a board listing and opens the walking filter.
  await trigger(page, 'Preview details: Common Loaf').click();
  await page.locator('#listing').getByRole('button', {name: 'Reachable venues', exact: true}).click();
  await page.waitForFunction(() => /walk=common-loaf/.test(location.hash));
  assert.equal(await page.getByLabel('Mode', {exact: true}).inputValue(), 'walk');
  await page.keyboard.press('Escape');
  await page.locator('#nav-board').click();
  await page.locator('#results-title').getByText('Daily launches').waitFor();

  await page.getByRole('link', {name: /Prepare a launch brief/}).click();
  await page.getByLabel('Service', {exact: true}).selectOption('Opening Pack');
  await page.getByLabel('Business name').fill('Fixture Bakery');
  await page.getByLabel('Neighbourhood', {exact: true}).fill('Tiong Bahru');
  await page.getByLabel('What are you opening?').fill('A bakery for this test.');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Download launch brief'}).click();
  const brief = await downloaded;
  assert.equal(brief.suggestedFilename(), 'msme-launch-brief.txt');
  assert.match(await readFile(await brief.path(), 'utf8'), /Opening Pack[\s\S]+Fixture Bakery/);
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  await ctx.close();
}

// The launch date filter: a calendar that stays on screen, keeps its focus styles and never offers a future date.
export async function checkSinceCalendar(browser, url, width) {
  const {ctx, page, errors} = await open(browser, url, width), picker = sincePicker(page);
  await visit(page, url + '/#map');
  if (width === 360) await since(page).tap(); else await since(page).click();
  await picker.waitFor();
  await settled(page);
  assert.ok(await picker.evaluate(node => {
    const box = node.getBoundingClientRect();
    return node.matches('.agentic-popover-surface[popover="manual"]:popover-open') && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight &&
      node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }));
  await page.mouse.click(1, 1);
  assert.equal(await picker.isVisible(), true);
  const month = picker.getByRole('textbox', {name: 'Month (YYYY-MM)', exact: true});
  await month.press('ArrowLeft');
  assert.deepEqual(await month.evaluate(node => {
    const css = getComputedStyle(node), width = css.getPropertyValue('--agentic-control-border-width').trim();
    return [css.borderTopWidth, css.outlineWidth, css.outlineOffset, css.boxShadow, width, css.borderTopColor, css.outlineColor];
  }), ['1px', '1px', '-1px', 'none', '1px', 'oklch(0.623 0.214 259.815)', 'oklch(0.623 0.214 259.815)']);
  assert.equal(await picker.getByRole('button', {name: '2026-12-03', exact: true}).isDisabled(), true);
  assert.deepEqual(await picker.locator('th').allTextContents(), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  await mkdir('.cache/checks', {recursive: true});
  await page.screenshot({path: '.cache/checks/launch-calendar-' + width + '.png'});
  await page.evaluate(() => document.addEventListener('click', event => event.preventDefault(), {capture: true, once: true}));
  await latest(page).click();
  assert.equal(await picker.isVisible(), true);
  assert.equal((await ids(page)).length, 6);
  await latest(page).click();
  assert.equal(await picker.isVisible(), false);
  assert.deepEqual(await sorted(page), ['common-loaf', 'moss-and-mortar', 'second-stitch']);
  await trigger(page, 'Launched since, 2026-12-02').click();
  await picker.getByRole('button', {name: 'Clear date', exact: true}).click();
  await since(page).waitFor();
  assert.equal((await ids(page)).length, 6);
  // Escape closes the calendar and returns to its button.
  await since(page).press('Enter');
  await picker.getByRole('button', {name: 'Close', exact: true}).press('Escape');
  await picker.waitFor({state: 'hidden'});
  assert.equal(await since(page).evaluate(node => node === document.activeElement), true);
  assert.deepEqual(errors, []);
  await ctx.close();
}

// The list and the map agree under filters, by keyboard, after an offline reload and once the filters are cleared.
export async function checkListAndMap(browser, url, width) {
  const snapshot = await fixtureEdition(), api = await bindDirectory(snapshot);
  const {ctx, page, errors, external} = await open(browser, url, width);
  const selection = selected(page), pins = page.locator('.agentic-map-marker[data-id]');
  await visit(page, url + '/#board');
  await saved(page);
  await fillSearch(page, 'Moss');
  assert.deepEqual(await ids(page), ['moss-and-mortar']);
  await page.getByRole('searchbox').press('Escape');
  await page.getByRole('link', {name: 'Browse the map'}).click();
  await page.waitForFunction(() => /^#map/.test(location.hash));
  assert.deepEqual(await ids(page), ['moss-and-mortar'], 'A search stays from the board to the map');
  await fillSearch(page, '');
  await page.keyboard.press('Escape');
  await mapReady(page);
  assert.deepEqual([await page.locator('#area').isVisible(), await page.locator('#category').isVisible()], [false, false]);
  await filter(page, 'Area').click();
  assert.equal(await menu(page, 'Area').getByRole('menuitemcheckbox', {checked: true}).locator('.agentic-menu-mark').count(), 1);
  assert.ok(await menu(page, 'Area').evaluate(node => {
    const box = node.getBoundingClientRect();
    return node.matches('.agentic-menu.agentic-menu-popup') && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  }));
  const controlHeight = width === 360 ? 48 : 28;
  assert.ok(await filter(page, 'Area').evaluate(node => node.offsetHeight) >= controlHeight);
  assert.ok(await menu(page, 'Area').getByRole('menuitemcheckbox', {checked: true}).evaluate(node => node.offsetHeight) >= controlHeight);
  await mkdir('.cache/checks', {recursive: true});
  await page.screenshot({path: '.cache/checks/area-menu-' + width + '.png'});
  await filter(page, 'Category').click();
  assert.equal(await menu(page, 'Area').count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await filter(page, 'Category').evaluate(node => node === document.activeElement), true);

  const stitch = page.locator('.agentic-map-marker[data-id="second-stitch"]'), handle = await stitch.elementHandle();
  await choose(page, 'Area', 'Queenstown'); await choose(page, 'Category', 'Services');
  assert.ok(await stitch.evaluate((node, original) => node === original, handle), 'A pin that stays is not drawn again');
  const expected = (await api.invoke('#category', {category: 'Services'})).native.filter(row => row.area === 'Queenstown');
  assert.deepEqual(await sorted(page), expected.map(row => row.id).sort());
  assert.deepEqual(await pins.evaluateAll(nodes => nodes.map(node => node.dataset.id)), ['second-stitch']);
  await card(page, 'second-stitch').getByText('Locate on map').click();
  assert.equal(await stitch.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('nav [aria-current=page]').getAttribute('href'), '#map');
  await stitch.press('Enter');
  assert.equal(await selection.getByRole('link', {name: 'Second Stitch'}).evaluate(node => node === document.activeElement), true);
  await selection.getByRole('button', {name: 'Close', exact: true}).click();
  assert.equal(await stitch.evaluate(node => node === document.activeElement), true);
  assert.equal(await selection.isVisible(), false);
  await stitch.click();
  await selection.getByRole('button', {name: 'Show in list'}).click();
  await page.waitForFunction(() => document.activeElement?.closest('#card-second-stitch'));
  await fillSearch(page, 'Stitch');
  await page.keyboard.press('Escape');
  await since(page).click();
  await latest(page).click();
  await showMap(page);
  await stitch.press('Enter');
  const openDetails = async () => {
    await selection.getByRole('link', {name: 'Second Stitch'}).press('Enter');
    await card(page, 'second-stitch').locator('#listing').waitFor({state: 'visible'});
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.closest('#selection'));
  };
  await openDetails();
  await ctx.setOffline(true);
  await page.reload();
  await selection.waitFor({state: 'visible'});
  await openDetails();
  assert.equal(await page.locator('#search').inputValue(), 'Stitch');
  assert.equal(await page.locator('#area').inputValue(), 'Queenstown');
  assert.equal(await page.locator('#category').inputValue(), 'Services');
  await showList(page);
  await trigger(page, 'Launched since, 2026-12-02').waitFor();
  assert.equal(await stitch.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await ids(page), ['second-stitch']);
  await ctx.setOffline(false);
  await choose(page, 'Category', 'Services', 'Retail');
  assert.equal(await pins.count(), 0); assert.equal((await ids(page)).length, 0);
  assert.equal(await selection.isVisible(), false);
  await page.locator('#browse-map').click();
  assert.equal(await page.getByRole('menuitem', {name: 'Fit locations', exact: true}).isDisabled(), true);
  await page.keyboard.press('Escape');
  await trigger(page, 'Clear filters').click();
  assert.equal(await trigger(page, 'Clear filters').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'search', 'Search opens, ready for the next one');
  await page.keyboard.press('Escape');
  assert.equal((await ids(page)).length, 6);
  assert.equal(await pins.count(), 5);
  await since(page).waitFor();
  assert.equal(await page.locator('#map-state').textContent(), '5 mapped venues · 1 in the list only.');

  // Fit locations always returns to the same view.
  await showMap(page);
  const fit = () => mapOption(page, 'Fit locations', 'menuitem');
  const same = expected => page.waitForFunction(([before, equal]) => [...document.querySelectorAll('.agentic-map-marker[data-id]')]
    [equal ? 'every' : 'some']((node, index) => (node.style.transform === before[index]) === equal), expected);
  await fit();
  await settled(page);
  const initial = await pins.evaluateAll(nodes => nodes.map(node => node.style.transform));
  await page.getByRole('button', {name: 'Zoom in', exact: true}).click();
  await same([initial, false]);
  await fit();
  await same([initial, true]);
  await page.screenshot({path: '.cache/checks/map-' + width + '.png'});
  await auditTargets(page);
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  await ctx.close();
}

// Grouped pins and closed regions keep dormant targets in the DOM, so only the visible ones are audited.
async function auditTargets(page) {
  const audit = await import(ownerFile('agentic-design-system', 'site/annotation-targets.js'));
  await page.evaluate(() => {
    for (const node of document.querySelectorAll('[data-selection-target]')) {
      let hidden = false;
      for (let parent = node; parent && !hidden; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        hidden = parent.hidden || parent.inert || parent.getAttribute('aria-hidden') === 'true' || style.display === 'none' ||
          ['hidden', 'collapse'].includes(style.visibility) || Number.parseFloat(style.opacity) === 0;
      }
      if (!hidden) continue;
      node.dataset.auditOriginal = node.getAttribute('data-selection-target');
      node.removeAttribute('data-selection-target');
    }
  });
  try {
    assert.equal((await page.evaluate(audit.assertAnnotationTargets, {requiredTargets: ['directory.map'], scrollIntoView: true})).ok, true);
  } finally {
    await page.evaluate(() => {
      for (const node of document.querySelectorAll('[data-audit-original]')) {
        node.setAttribute('data-selection-target', node.dataset.auditOriginal); delete node.dataset.auditOriginal;
      }
    });
  }
}

// A listing's own link: chosen theme, outside links, review QR and dates, all from the saved copy.
export async function checkOfflineListing(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await visit(page, url + '/#map');
  await saved(page);
  await trigger(page, 'Theme: System').click();
  await trigger(page, 'Theme: Light').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('.agentic-map-marker[data-id]').first().waitFor({state: 'attached'});
  await visit(page, url + '/#listing/common-loaf');
  await page.reload();
  const details = card(page, 'common-loaf').locator('#listing');
  await details.waitFor({state: 'visible'});
  await page.locator('#connection').getByText(/Offline/).waitFor();
  await trigger(page, 'Theme: Dark').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await details.locator('time').count(), 2);
  const review = details.getByRole('link', {name: 'Open the founder’s review page'});
  assert.equal(await review.getAttribute('href'), 'https://reviews.example/common-loaf');
  for (const item of [review, details.getByRole('link', {name: 'social.example'})]) {
    assert.equal(await item.getAttribute('target'), '_blank'); assert.equal(await item.getAttribute('rel'), 'noopener noreferrer');
  }
  await page.getByText('Show review QR').click();
  const qr = page.getByAltText('QR code for the founder’s review page');
  await qr.evaluate(image => image.decode());
  assert.ok(await qr.evaluate(image => image.complete && image.naturalWidth > 0));
  await mkdir('.cache/checks', {recursive: true});
  await qr.screenshot({path: '.cache/checks/review-qr.png'});
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  await ctx.close();
}

// Without WebGL the same map is drawn as SVG, with working pins, routes, offline reload and list-only results.
export async function checkPlainMap(browser, url, width) {
  if (width !== 360) return;
  const {ctx, page: plain, errors} = await open(browser, url, 390, {height: 780, noWebgl: true});
  await visit(plain, url + '/#map');
  await showMap(plain);
  const svg = plain.locator('svg.agentic-geo-svg');
  await svg.waitFor();
  assert.ok(await svg.locator('path.agentic-geo-area').count() > 50, 'Bundled land and planning areas in SVG');
  const pin = svg.getByRole('button', {name: 'Select Second Stitch'});
  await pin.waitFor();
  // The drawing re-fits to its container after layout settles, so wait for the final size.
  await plain.waitForFunction(() => {
    const box = document.querySelector('svg.agentic-geo-svg [aria-label="Select Second Stitch"]')?.getBoundingClientRect();
    return box && box.width >= 43.95 && box.height >= 43.95;
  });
  await pin.press('Enter');
  assert.equal(await pin.getAttribute('aria-pressed'), 'true');
  assert.equal(await plain.locator('#selection a.row-title').textContent(), 'Second Stitch');
  assert.match(await plain.locator('#map-state').innerText(), /Offline directory · SVG fallback/);
  await plain.locator('#browse-map').click();
  assert.equal(await plain.locator('#map-area-filter').isVisible(), false, 'The drawing has no view to filter by');
  await plain.keyboard.press('Escape');
  const walk = plain.getByRole('button', {name: /Walk to Paper Harbour/}), street = svg.locator('polyline.agentic-geo-line[aria-pressed]');
  await walk.click();
  const edge = svg.getByRole('button', {name: 'Select Walking route to Paper Harbour', exact: true});
  await edge.click();
  assert.equal(await edge.getAttribute('aria-pressed'), 'true');
  await saved(plain);
  assert.ok((await street.getAttribute('points')).split(' ').length > 30);
  await ctx.setOffline(true);
  await plain.reload();
  await street.waitFor();
  assert.ok((await street.getAttribute('points')).split(' ').length > 30);
  await walk.click();
  assert.equal(await street.count(), 0);
  await plain.locator('#selection a.row-title').press('Enter');
  await card(plain, 'second-stitch').locator('#listing').waitFor({state: 'visible'});
  await plain.keyboard.press('Escape');
  await plain.waitForFunction(() => document.activeElement?.closest('#selection'));
  assert.equal(await pin.getAttribute('aria-pressed'), 'true');
  await fillSearch(plain, 'Roving');
  await plain.reload();
  await svg.waitFor();
  assert.equal(await plain.locator('#search').inputValue(), 'Roving');
  assert.equal(await svg.getByRole('button').count(), 0);
  await showList(plain);
  assert.deepEqual(await ids(plain), ['roving-repair']);
  await trigger(plain, 'Preview details: Roving Repair').click();
  await card(plain, 'roving-repair').locator('#listing').waitFor({state: 'visible'});
  assert.deepEqual(errors, []);
  await ctx.close();
}

// A selected pin must remain a real hit target when its detail card is open.
export async function checkSelectedPin(browser, url) {
  const {ctx, page} = await open(browser, url, 1104, {height: 900});
  try {
    await visit(page, url + '/#map?listing=second-stitch');
    const card = page.locator('#selection'), pin = page.locator('.agentic-map-marker[data-id="second-stitch"]');
    await card.waitFor();
    const audit = await import(ownerFile('agentic-design-system', 'site/annotation-targets.js'));
    const target = await pin.getAttribute('data-selection-target');
    assert.ok(target);
    // A card with a stall roster fits beside the pin and the open list. A card as wide as the map moves below it.
    for (const [width, layout] of [[336, undefined], [1000, 'docked']]) {
      await card.evaluate((node, width) => { node.style.width = width + 'px'; node.style.minHeight = '276px'; }, width);
      await page.waitForFunction(layout => document.querySelector('#selection').dataset.selectionLayout === layout, layout);
      await settled(page);
      assert.equal((await pin.evaluate(audit.assertAnnotationTargets, {requiredTargets: [target]})).ok, true, width + ' px card');
    }
    await page.locator('.directory-area-targets path').first().waitFor({state: 'attached'});
    await page.waitForFunction(() => {
      const map = document.querySelector('#map').getBoundingClientRect();
      for (let x = map.left + 12; x < map.right - 12; x += 16) for (let y = map.top + 12; y < map.bottom - 12; y += 16)
        if (document.elementFromPoint(x, y)?.matches('.directory-area-targets path')) return true;
      return false;
    });
    await showMap(page);
    await card.getByRole('button', {name: 'Close', exact: true}).click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.agentic-map-selection-edge')).visibility === 'hidden');
  } finally { await ctx.close(); }
}

export async function checkWalkthrough(browser, url, width) {
  for (const check of [checkPhrases, checkShortlist, checkBoard, checkSinceCalendar, checkListAndMap, checkOfflineListing, checkPlainMap]) await check(browser, url, width);
  console.log(width + 'px board dates, filters, list and map, shortlist, details, brief, agent parity and offline use: passed');
}
