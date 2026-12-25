import assert from 'node:assert/strict';
import {scanTouchTargets} from './round5.mjs';
import {checkRound9} from './round9.mjs';
import {assertNoPopularity, card, hashOf, mapReady, open, panel, saved, selected, showMap, visit, zoomTo} from './fixtures/page.mjs';

const walkName = 'Walk to Paper Harbour · 3.1 km · ~38 min';

// 1. Details inside the listing's card, and the walking route's time and distance on the map, with and without WebGL.
export async function checkDrawerAndWalkCallout(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await visit(page, url + '/#map');
  const listing = page.locator('#listing');
  assert.equal(await listing.isVisible(), false);

  const opener = card(page, 'common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true});
  await opener.click();
  await card(page, 'common-loaf').locator('#listing').waitFor({state: 'visible'});
  assert.equal(await opener.getAttribute('aria-expanded'), 'true');
  assert.equal(await hashOf(page), '#map', 'Opening details keeps the link');
  assert.match(await listing.innerText(), /We bake before sunrise[\s\S]+Opening week tasting/);
  assert.equal(await listing.getByRole('button', {name: 'Reachable venues', exact: true}).count(), 1);
  // The card already shows its name, summary, Save and Compare, so the details do not repeat them.
  assert.equal(await card(page, 'common-loaf').getByRole('button', {name: 'Save to shortlist: Common Loaf', exact: true}).count(), 1);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);

  await listing.getByRole('button', {name: 'Preview Paper Harbour', exact: true}).click();
  await card(page, 'paper-harbour').locator('#drawer-title').getByText('Paper Harbour').waitFor({state: 'attached'});
  assert.equal(await opener.getAttribute('aria-expanded'), 'false');
  await card(page, 'paper-harbour').getByRole('button', {name: 'Preview details: Paper Harbour', exact: true}).click();
  assert.equal(await listing.isVisible(), false, 'The same button closes the details');
  await opener.click();
  await page.keyboard.press('Escape');
  await panel(page).waitFor({state: 'hidden'});
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'venues-toggle', 'Escape closes the panel and returns to its button');

  // A chosen pin, its walk, and details that leave both in place.
  await mapReady(page);
  await zoomTo(page, 'second-stitch');
  await page.getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
  await selected(page).waitFor({state: 'visible'});
  const callout = page.locator('#map .agentic-map-route-callout');
  assert.equal(await callout.isVisible(), false);
  // The card leaves the zoom controls free.
  await page.waitForFunction(() => {
    const card = document.getElementById('selection').getBoundingClientRect();
    return [...document.querySelectorAll('.maplibregl-ctrl-group button')].map(node => node.getBoundingClientRect())
      .every(box => card.right <= box.left || card.left >= box.right || card.bottom <= box.top || card.top >= box.bottom);
  });

  const walkBtn = selected(page).getByRole('button', {name: walkName, exact: true});
  await walkBtn.click();
  assert.equal(await callout.isVisible(), true);
  assert.equal(await callout.textContent(), '~38 min walk · 3.1 km');
  assert.equal(await callout.evaluate(node => getComputedStyle(node).pointerEvents), 'none');
  assert.match(await selected(page).innerText(), /Estimated walk: ~38 min \(3\.1 km\)/);

  const mapHashBefore = await hashOf(page);
  const mapPreviewBtn = selected(page).getByRole('button', {name: 'Preview details: Second Stitch', exact: true});
  await mapPreviewBtn.click();
  await card(page, 'second-stitch').locator('#listing').waitFor({state: 'visible'});
  assert.equal(await hashOf(page), mapHashBefore);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);
  assert.equal(await listing.getByRole('link', {name: /Full listing/}).count(), 0);
  await page.keyboard.press('Escape');
  await panel(page).waitFor({state: 'hidden'});
  assert.equal(await selected(page).isVisible(), true, 'Closing the panel keeps the chosen pin');
  assert.equal(await mapPreviewBtn.evaluate(node => node === document.activeElement), true);
  await walkBtn.click();
  assert.equal(await callout.isVisible(), false);
  await assertNoPopularity(page);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();

  const svgRun = await open(browser, url, width, {noWebgl: true});
  await visit(svgRun.page, url + '/#map');
  await mapReady(svgRun.page);
  await showMap(svgRun.page);
  await svgRun.page.locator('svg.agentic-geo-svg').getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
  await selected(svgRun.page).getByRole('button', {name: walkName, exact: true}).click();
  assert.equal(await svgRun.page.locator('#map .agentic-map-route-callout').textContent(), '~38 min walk · 3.1 km');
  await selected(svgRun.page).getByRole('button', {name: walkName, exact: true}).click();
  assert.equal(await svgRun.page.locator('#map .agentic-map-route-callout').isVisible(), false);
  assert.deepEqual(svgRun.errors, []);
  await svgRun.ctx.close();
}

// 2. Device-local side-by-side comparison tray & table (zero unopted storage, 3-item cap, offline persistence, clean clear).
export async function checkComparisonTray(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await visit(page, url + '/#map');
  await saved(page);
  const tray = page.locator('#comparison-tray');
  assert.equal(await tray.isVisible(), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('msme-launch.compare')), null);

  const toggleCompare = name => page.locator('#results').getByRole('button', {name: 'Add to comparison: ' + name, exact: true});
  await toggleCompare('Common Loaf').click();
  await toggleCompare('Moss & Mortar').click();
  await toggleCompare('Second Stitch').click();
  assert.equal(await tray.isVisible(), true);
  assert.match(await tray.innerText(), /Comparison stays on this device only\./);
  assert.equal(await hashOf(page), '#map');

  // 4th business announces limit without mutating selection.
  await toggleCompare('Paper Harbour').click();
  assert.match(await tray.locator('.comparison-status').textContent(), /Compare up to three businesses at once/);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('msme-launch.compare'))), ['common-loaf', 'moss-and-mortar', 'second-stitch']);

  const expandBtn = tray.getByRole('button', {name: 'Compare side by side', exact: true});
  await expandBtn.click();
  assert.equal(await expandBtn.getAttribute('aria-expanded'), 'true');
  const table = tray.locator('table.comparison-table');
  assert.equal(await table.locator('caption').textContent(), 'Side-by-side business comparison');
  assert.deepEqual(await table.locator('thead th a').allTextContents(), ['Common Loaf', 'Moss & Mortar', 'Second Stitch']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal document overflow with comparison table open');
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);

  await ctx.setOffline(true);
  await page.reload();
  await panel(page).waitFor({state: 'visible'});
  assert.equal(await tray.isVisible(), true);
  await tray.getByRole('button', {name: 'Remove from comparison: Moss & Mortar', exact: true}).click();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('msme-launch.compare'))), ['common-loaf', 'second-stitch']);

  await tray.getByRole('button', {name: 'Clear comparison', exact: true}).click();
  assert.equal(await tray.isVisible(), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('msme-launch.compare')), null);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'search');
  await assertNoPopularity(page);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 3. Linux headless parity: 360px with hasTouch:false (pointer:fine + max-width:768px) guarantees 44x44 min sizes and wrapped toolbars.
// With a mouse, map pins keep the Design System's 32 px. Every other control stays at 44 px.
const controls = async page => (await scanTouchTargets(page)).filter(item => !item.includes('agentic-map-marker'));
export async function checkPointerFineMobile(browser, url, width) {
  if (width !== 360) return;
  const {ctx, page, errors} = await open(browser, url, 360, {hasTouch: false});
  const checkTargetSizes = selector => page.locator(selector).evaluateAll(nodes => nodes
    .filter(n => !n.closest('[hidden],[inert]') && n.getBoundingClientRect().width > 0)
    .map(n => {
      const box = n.getBoundingClientRect();
      return {
        label: (n.getAttribute('aria-label') || n.textContent || n.id).trim(),
        width: box.width,
        height: box.height,
        left: Math.round(box.left),
        right: Math.round(box.right),
      };
    })
    .filter(x => x.width < 44 || x.height < 44 || x.left < 0 || x.right > 360));

  await visit(page, url + '/#board');
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), false);
  assert.deepEqual(await checkTargetSizes('.app-bar nav a, .app-bar nav button'), []);
  assert.deepEqual(await controls(page), []);

  await visit(page, url + '/#map');
  await page.locator('#results').getByRole('button', {name: 'Add to comparison: Common Loaf', exact: true}).click();
  await page.locator('#comparison-tray').getByRole('button', {name: 'Compare side by side', exact: true}).click();
  assert.deepEqual(await controls(page), []);
  assert.deepEqual(await checkTargetSizes('#comparison-tray button, #comparison-tray a'), []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.locator('#comparison-tray').getByRole('button', {name: 'Compare side by side', exact: true}).click();
  await page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
  assert.deepEqual(await controls(page), []);
  assert.deepEqual(await checkTargetSizes('#detail-drawer button, #detail-drawer a'), []);

  await showMap(page);
  await mapReady(page);
  await zoomTo(page, 'second-stitch');
  await page.getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
  await selected(page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  const mapTouchIssues = (await controls(page)).filter(item => !item.includes('agentic-map-marker'));
  assert.deepEqual(mapTouchIssues, []);
  assert.deepEqual(await checkTargetSizes('#selection button, #selection a'), []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await ctx.close();
}

export async function checkRound8(browser, url, width) {
  await checkDrawerAndWalkCallout(browser, url, width);
  await checkComparisonTray(browser, url, width);
  await checkPointerFineMobile(browser, url, width);
  console.log(width + 'px details in the card, walk callout and comparison tray: passed');
  await checkRound9(browser, url, width);
}
