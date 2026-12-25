// V7 layout: one toolbar, map and panel serve the board, the list and the brief, at 360 px, at 1280 px and by keyboard.
import assert from 'node:assert/strict';
import {card, hashOf, ids, mapReady, open, panel, saved, showList, showMap, visit} from './fixtures/page.mjs';

const today = ['common-loaf', 'moss-and-mortar', 'second-stitch'], tuesday = ['little-mill', 'paper-harbour', 'roving-repair'];
const title = page => page.locator('#results-title');

// Every link a reader may have kept, from either old layout: address, address after opening, list heading, rows.
const links = [
  ['', '#map', 'Listings · 6 of 6', 6],
  ['#board', '#board', 'Daily launches', today],
  ['#board/2026-12-01', '#board/2026-12-01', 'Daily launches', tuesday],
  ['#board/2099-01-01', '#board/2099-01-01', 'Daily launches', today],
  ['#directory', '#map', 'Listings · 6 of 6', 6],
  ['#directory?area=Queenstown', '#map?area=Queenstown', 'Listings · 2 of 6', ['second-stitch', 'roving-repair']],
  ['#map?category=Services', '#map?category=Services', 'Listings · 2 of 6', ['second-stitch', 'roving-repair']],
  ['#listing/common-loaf', '#listing/common-loaf', 'Listings · 6 of 6', 6],
  ['#listing/gone-shop', '#listing/gone-shop', 'Listings · 6 of 6', 6],
  ['#somewhere-else', '#map', 'Listings · 6 of 6', 6],
];

export async function checkLinks(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  for (const [address, after, heading, rows] of links) {
    await page.goto('about:blank');
    await visit(page, url + '/' + address);
    await page.waitForFunction(([hash, text]) => location.hash === hash && document.querySelector('#results-title').textContent === text, [after, heading]);
    const shown = await ids(page);
    if (Array.isArray(rows)) assert.deepEqual(shown, rows, address); else assert.equal(shown.length, rows, address);
    const board = after.startsWith('#board');
    assert.equal(await page.locator('#board-dates').isVisible(), board, address);
    assert.equal(await page.locator('.app-bar nav [aria-current="page"]').getAttribute('id'), board ? 'nav-board' : 'browse-map', address);
    assert.equal(await page.locator('h1').count(), 1);
  }
  await visit(page, url + '/#listing/common-loaf');
  await card(page, 'common-loaf').locator('#listing').waitFor({state: 'visible'});
  await visit(page, url + '/#listing/gone-shop');
  await page.getByRole('heading', {name: 'Listing unavailable'}).waitFor();
  // The brief has the page to itself. Leaving it brings the list back.
  await page.goto(url + '/#opening-pack');
  await page.getByRole('heading', {name: 'Launch with us', exact: true}).waitFor();
  assert.deepEqual([await panel(page).isVisible(), await page.locator('#map-dock').isVisible()], [false, false]);
  for (const id of ['travel-toggle', 'venue-search-toggle', 'venues-toggle', 'shortlist-toggle']) assert.equal(await page.locator('#' + id).isVisible(), false, id);
  await page.getByRole('link', {name: 'Board', exact: true}).click();
  await panel(page).waitFor({state: 'visible'});
  assert.equal(await title(page).textContent(), 'Daily launches');
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  await ctx.close();
}

export async function checkPanelAndToolbar(browser, url, width) {
  const {ctx, page, errors} = await open(browser, url, width);
  await visit(page, url + '/#board');
  await mapReady(page);
  assert.ok(await page.locator('#board-dates [aria-pressed="true"]').evaluate(day => {
    const box = day.getBoundingClientRect(), strip = day.parentElement.getBoundingClientRect();
    return box.left >= strip.left - 1 && box.right <= strip.right + 1;
  }), 'The selected day shows in the date strip');
  assert.deepEqual(await panel(page).getByRole('tab').allTextContents(), ['Listings', 'Shortlist', 'Info']);
  const boxes = async () => page.evaluate(() => Object.fromEntries([['bar', '.app-bar nav'], ['map', '#map'], ['panel', '#detail-drawer [role="dialog"]']]
    .map(([name, selector]) => [name, document.querySelector(selector)?.getBoundingClientRect().toJSON()])));
  let box = await boxes();
  assert.ok(Math.abs(box.bar.x + box.bar.width / 2 - width / 2) < 2, 'The toolbar is centred');
  assert.ok(box.panel.top >= box.bar.bottom, 'The panel leaves the toolbar free');
  assert.ok(box.bar.height <= (width === 360 ? 110 : 60), 'The toolbar takes two rows on a phone and one on a desktop: ' + box.bar.height);
  if (width === 1280) assert.ok(box.map.left < box.panel.left - 300, 'The map shows beside the panel');
  // Without the panel the map has the whole width, and on a phone the whole screen below the toolbar.
  await showMap(page);
  box = await boxes();
  assert.ok(box.map.width >= width - 42, JSON.stringify(box.map));
  if (width === 360) assert.ok(box.map.height >= 600 && box.map.bottom <= 850, JSON.stringify(box.map));
  await showList(page);
  // From the board, Map opens the full list. From there it opens the map options.
  const map = page.getByRole('link', {name: 'Browse the map'}), menu = page.getByRole('menu', {name: 'Map options'});
  await map.click();
  await page.waitForFunction(() => location.hash === '#map');
  await title(page).getByText('Listings · 6 of 6').waitFor();
  assert.equal(await menu.isVisible(), false);
  assert.equal(await page.locator('#board-dates').isVisible(), false);
  await map.click();
  await menu.waitFor({state: 'visible'});
  // The menu names the outside host in full, so a reader can decide before choosing.
  for (const note of await menu.locator('[data-host]').all()) assert.ok(await note.evaluate(node => {
    const box = node.getBoundingClientRect(), menu = node.closest('[role="menu"]').getBoundingClientRect();
    return node.scrollWidth <= node.clientWidth + 1 && box.left >= menu.left && box.right <= menu.right;
  }), 'Host note fits: ' + await note.innerText());
  await page.keyboard.press('Escape');
  // Planning areas are one click away in the Info tab.
  await panel(page).getByRole('tab', {name: 'Info', exact: true}).click();
  await page.locator('#planning-areas > summary').click();
  await page.locator('#planning-areas-table').getByText('Bukit Merah').first().waitFor();
  assert.ok(await page.locator('.venue-credit a[href="./NOTICE.txt"]').isVisible());
  if (width === 1280) for (const size of [320, 500, 731, 769, 1000, 1280]) {
    await page.setViewportSize({width: size, height: 850});
    await page.waitForFunction(size => innerWidth === size, size);
    assert.ok(await page.evaluate(() => {
      const bar = document.querySelector('nav').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && bar.left >= 0 && bar.right <= innerWidth;
    }), 'No sideways scroll at ' + size);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
}

// The whole job with no pointer: skip to the list, pick a date, read the details, open the brief and come back.
export async function checkKeyboard(browser, url, width) {
  const {ctx, page, errors} = await open(browser, url, width);
  const focused = () => page.evaluate(() => { const node = document.activeElement; return node?.id || node?.getAttribute('aria-label') || node?.textContent.trim(); });
  const tabTo = async (test, limit = 40) => {
    for (let press = 0; press < limit; press++) { await page.keyboard.press('Tab'); if (test(await focused())) return; }
    assert.fail('Not reached by Tab. Last: ' + await focused());
  };
  await visit(page, url + '/#board');
  await saved(page);
  await page.reload();
  await panel(page).waitFor({state: 'visible'});
  await tabTo(name => name === 'Skip to the list', 3);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'results-title');
  await tabTo(name => name === 'View launches for Tuesday, 1 December 2026');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#board/2026-12-01');
  assert.deepEqual(await ids(page), tuesday);
  assert.equal(await focused(), 'View launches for Tuesday, 1 December 2026', 'Focus stays on the chosen date');
  await tabTo(name => name === 'Preview details: Little Mill');
  await page.keyboard.press('Enter');
  await card(page, 'little-mill').locator('#listing').waitFor({state: 'visible'});
  assert.equal(await focused(), 'Preview details: Little Mill');
  await page.keyboard.press('Enter');
  await page.locator('#listing').waitFor({state: 'hidden'});
  await tabTo(name => name.startsWith('Prepare a launch brief'), 60);
  await page.keyboard.press('Enter');
  await page.locator('#brief-form').waitFor({state: 'visible'});
  await page.goBack();
  await panel(page).waitFor({state: 'visible'});
  assert.equal(await hashOf(page), '#board/2026-12-01');
  await tabTo(name => name === 'Skip to the list', 8);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await panel(page).waitFor({state: 'hidden'});
  assert.equal(await focused(), 'venues-toggle', 'Escape closes the panel and returns to its button');
  await page.keyboard.press('Enter');
  await panel(page).waitFor({state: 'visible'});
  assert.deepEqual(errors, []);
  await ctx.close();
}

export async function checkLayout(browser, url, width) {
  await checkLinks(browser, url, width);
  await checkPanelAndToolbar(browser, url, width);
  await checkKeyboard(browser, url, width);
  console.log(width + 'px one layout: old links, toolbar, panel, planning areas, brief and keyboard: passed');
}
