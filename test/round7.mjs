import assert from 'node:assert/strict';
import {scanTouchTargets} from './round5.mjs';
import {checkRound8} from './round8.mjs';
import {assertNoPopularity, card, hashOf, ids, mapReady, open, panel, pin, saved, selected, showList, showMap, visit} from './fixtures/page.mjs';

// 1. Shortlist filter and Sort across the board and the full list, offline and with no public counts (ML-A5, ML-N3).
export async function checkSavedFilterAndSort(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  const chooseSort = async label => {
    await page.getByRole('button', {name: 'Sort', exact: true}).click();
    await page.getByRole('menu', {name: 'Sort', exact: true}).getByRole('menuitemradio', {name: label, exact: true}).click();
  };
  const toList = async () => { await page.locator('#all-listings').click(); await page.locator('#results-title').getByText(/^Listings/).waitFor(); };
  const toBoard = async () => { await page.getByRole('link', {name: 'Board', exact: true}).click(); await page.locator('#results-title').getByText('Daily launches').waitFor(); };
  const toggleSaved = async () => {
    await page.locator('#shortlist-toggle').click(); await page.locator('#shortlist-filter').click(); await showList(page);
  };
  await visit(page, url + '/#board');
  await saved(page);
  assert.equal(await page.locator('#sort-label').isVisible(), false, 'Board keeps strict alphabetical order');
  await page.locator('#shortlist-toggle').click();
  assert.equal(await page.locator('#shortlist-filter').isVisible(), false);
  await showList(page);

  await toList();
  assert.deepEqual(await ids(page), ['common-loaf', 'moss-and-mortar', 'second-stitch', 'little-mill', 'paper-harbour', 'roving-repair']);
  await chooseSort('Name (A–Z)');
  assert.deepEqual(await ids(page), ['common-loaf', 'little-mill', 'moss-and-mortar', 'paper-harbour', 'roving-repair', 'second-stitch']);
  await chooseSort('Opening date');
  assert.equal((await ids(page)).length, 6);
  // The board stays alphabetical whatever order the list has.
  await toBoard();
  assert.deepEqual(await ids(page), ['common-loaf', 'moss-and-mortar', 'second-stitch']);
  await toList();
  await chooseSort('Name (A–Z)');

  await page.locator('#results').getByRole('button', {name: 'Save to shortlist: Second Stitch', exact: true}).click();
  await page.locator('#results').getByRole('button', {name: 'Save to shortlist: Common Loaf', exact: true}).click();
  const savedBtn = page.locator('#shortlist-filter');
  await toggleSaved();
  assert.equal(await savedBtn.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await ids(page), ['common-loaf', 'second-stitch']);
  assert.equal(await page.locator('#filter-chips').getByRole('button').count(), 1, 'The list shows the filter that is applied');
  assert.equal(/saved|shortlist/i.test(await hashOf(page)), false);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);
  await assertNoPopularity(page);

  // The board shows its whole date, so a saved filter waits there.
  await toBoard();
  assert.deepEqual(await ids(page), ['common-loaf', 'moss-and-mortar', 'second-stitch']);
  await toList();
  await ctx.setOffline(true);
  await page.reload();
  await mapReady(page);
  await panel(page).waitFor({state: 'visible'});
  assert.deepEqual(await ids(page), ['common-loaf', 'second-stitch']);
  assert.deepEqual(await page.locator('.agentic-map-marker[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id).sort()), ['common-loaf', 'second-stitch']);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);
  await page.locator('#results').getByRole('button', {name: 'Remove from shortlist: Second Stitch', exact: true}).click();
  assert.deepEqual(await ids(page), ['common-loaf']);
  assert.deepEqual(await page.locator('.agentic-map-marker[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id)), ['common-loaf']);
  await toggleSaved();
  assert.equal(await savedBtn.getAttribute('aria-pressed'), 'false');
  assert.equal((await ids(page)).length, 6);
  await toggleSaved();
  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  assert.equal(await savedBtn.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await ids(page), ['common-loaf', 'moss-and-mortar', 'second-stitch', 'little-mill', 'paper-harbour', 'roving-repair']);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 2. Card and pin preview each other, a chosen pin scrolls its card into view, and pins that share a spot open their list.
export async function checkPreviewAndGroups(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await visit(page, url + '/#map');
  await mapReady(page);
  const stitch = pin(page, 'second-stitch');
  await stitch.waitFor();
  // Card focus shows its pin without changing the selection or the link.
  await card(page, 'second-stitch').locator('.row-title').focus();
  assert.equal(await stitch.getAttribute('data-agentic-preview'), 'true');
  assert.equal(await hashOf(page), '#map');
  assert.equal(await selected(page).isVisible(), false);
  // At the fitted phone zoom the next business shares a pin with its neighbour.
  await card(page, 'moss-and-mortar').locator('.row-title').focus();
  assert.equal(await stitch.getAttribute('data-agentic-preview'), null);
  if (width === 360) assert.equal(await page.locator('.agentic-map-group .agentic-map-marker--group[data-agentic-preview="true"]').count(), 1);
  else assert.equal(await pin(page, 'moss-and-mortar').getAttribute('data-agentic-preview'), 'true');
  // Pin focus shows its card.
  await stitch.focus();
  assert.equal(await card(page, 'second-stitch').getAttribute('data-preview'), '');
  if (width === 1280) {
    // The list and the map share the screen here, so the card for a chosen pin scrolls into view and the page stays put.
    const list = page.locator('.feed'), before = await page.evaluate(() => window.scrollY);
    await list.evaluate(node => { node.style.maxHeight = '260px'; node.scrollTop = 0; });
    await pin(page, 'paper-harbour').click();
    assert.equal(await page.evaluate(() => window.scrollY), before);
    assert.ok(await card(page, 'paper-harbour').evaluate(node => {
      const box = node.getBoundingClientRect(), frame = node.closest('.feed').getBoundingClientRect();
      return node.closest('.feed').scrollTop > 0 && box.top >= frame.top - 1 && box.top < frame.bottom;
    }));
  }
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();

  // SVG fallback preview check.
  const svgRun = await open(browser, url, width, {noWebgl: true});
  await visit(svgRun.page, url + '/#map');
  await mapReady(svgRun.page);
  await svgRun.page.locator('#card-second-stitch .row-title').focus();
  assert.equal(await svgRun.page.locator('svg.agentic-geo-svg [data-place-id="second-stitch"]').getAttribute('data-agentic-preview'), 'true');
  assert.deepEqual(svgRun.errors, []);
  await svgRun.ctx.close();

  // ML-V11 co-located and close points both open the accessible member list in place.
  const colocated = await open(browser, url, width, {serviceWorkers: 'block'});
  await colocated.ctx.route('**/app.js', async route => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace('103.905,1.309', '103.902,1.312')
      .replace('103.828,1.287', '103.83205,1.28405');
    await route.fulfill({response, body});
  });
  await visit(colocated.page, url + '/#map');
  await mapReady(colocated.page);
  await showMap(colocated.page);
  // Two businesses at one point: a single tap lists both, and Escape returns to the pin.
  const sameSpot = colocated.page.locator('.agentic-map-group[data-member-ids*="moss-and-mortar"] .agentic-map-marker--group');
  assert.match(await sameSpot.getAttribute('aria-label'), /^2 businesses here$/);
  await sameSpot.click();
  const group = colocated.page.locator('.drawer-group');
  await group.getByRole('heading', {name: '2 locations here'}).waitFor();
  assert.deepEqual((await ids(colocated.page)).sort(), ['little-mill', 'moss-and-mortar']);
  assert.equal(await sameSpot.getAttribute('aria-expanded'), 'true');
  await colocated.page.keyboard.press('Escape');
  await panel(colocated.page).waitFor({state: 'hidden'});
  assert.equal(await sameSpot.evaluate(node => document.activeElement === node), true);
  assert.equal((await ids(colocated.page)).length, 6);
  // The group list can grow back to every listing, or choose one place.
  await sameSpot.click();
  await group.getByRole('button', {name: 'Show all listings'}).click();
  assert.equal((await ids(colocated.page)).length, 6);
  await showMap(colocated.page);
  await sameSpot.click();
  await group.waitFor();
  await card(colocated.page, 'little-mill').getByText('Locate on map').click();
  await selected(colocated.page).getByRole('link', {name: 'Little Mill'}).waitFor();
  await selected(colocated.page).getByRole('button', {name: /^Preview details:/}).click();
  await card(colocated.page, 'little-mill').locator('#listing').waitFor({state: 'visible'});
  await showMap(colocated.page);
  await selected(colocated.page).getByRole('button', {name: 'Close', exact: true}).click();
  // Two points a few metres apart: one tap lists both without moving the map.
  const near = colocated.page.locator('.agentic-map-group[data-member-ids*="common-loaf"]');
  const transform = await near.evaluate(node => node.style.transform);
  await near.locator('.agentic-map-marker--group').click();
  await group.waitFor();
  assert.equal(await near.evaluate(node => node.style.transform), transform);
  assert.deepEqual(colocated.errors, []);
  await colocated.ctx.close();
}

// 3. Multi-filter links, from the old directory and the map, + Back/Forward history (ML-F20, ML-Q17, ML-N15).
export async function checkMultiFilterLinks(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await visit(page, url + '/#directory?area=Tiong+Bahru&category=Food+%26+drink&since=2026-12-01&q=loaf');
  // Old directory links open the list on the map with the same filters.
  await page.waitForFunction(() => location.hash === '#map?area=Tiong+Bahru&category=Food+%26+drink&since=2026-12-01&q=loaf');
  assert.equal(await page.locator('#area').inputValue(), 'Tiong Bahru');
  assert.equal(await page.locator('#category').inputValue(), 'Food & drink');
  assert.equal(await page.locator('#search').inputValue(), 'loaf');
  assert.deepEqual(await ids(page), ['common-loaf']);
  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  assert.equal(await hashOf(page), '#map');

  await mapReady(page);
  await page.goto(url + '/#map?area=Joo+Chiat&category=Retail&since=2026-12-01&q=moss&listing=moss-and-mortar');
  await page.waitForFunction(() => document.querySelector('.agentic-map-marker[data-id="moss-and-mortar"]')?.getAttribute('aria-pressed') === 'true');
  assert.equal(await page.locator('#area').inputValue(), 'Joo Chiat');
  assert.equal(await page.locator('#category').inputValue(), 'Retail');
  assert.ok((await selected(page).textContent()).includes('Moss & Mortar'));
  assert.equal(await page.locator('#search').inputValue(), 'moss');
  await page.goBack();
  await page.waitForFunction(() => location.hash === '#map' && !document.querySelector('#category').value);
  await page.goForward();
  await page.waitForFunction(() => document.querySelector('#category').value === 'Retail');
  await selected(page).waitFor({state: 'visible'});
  assert.ok((await selected(page).textContent()).includes('Moss & Mortar'));
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

export async function checkRound7(browser, url, width) {
  await checkSavedFilterAndSort(browser, url, width);
  await checkPreviewAndGroups(browser, url, width);
  await checkMultiFilterLinks(browser, url, width);
  console.log(width + 'px shortlist filter, sort, pin preview, group selection and multi-filter links: passed');
  await checkRound8(browser, url, width);
}
