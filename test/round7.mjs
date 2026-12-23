import assert from 'node:assert/strict';
import {scanTouchTargets} from './round5.mjs';
import {checkRound8} from './round8.mjs';

const selected = page => page.getByRole('region', {name: 'Selected business'});
const mapReady = page => page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden]), svg.agentic-geo-svg [aria-label^="Select"]').first().waitFor({timeout: 20000});

async function open(browser, url, width, {noWebgl = false, serviceWorkers = 'allow'} = {}) {
  const ctx = await browser.newContext({viewport: {width, height: 850}, hasTouch: width === 360, colorScheme: 'light', serviceWorkers});
  if (noWebgl) await ctx.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) { return /webgl/i.test(type) ? null : native.call(this, type, ...args); };
  });
  const page = await ctx.newPage(), errors = [], external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (/^https?:/.test(req.url()) && !req.url().startsWith(url + '/')) external.push(req.url()); });
  return {ctx, page, errors, external};
}

async function assertNoPopularity(page) {
  assert.equal(await page.locator('#result-count,.area-count,.votes,.position,[aria-label="Current view totals"]').count(), 0);
  assert.doesNotMatch(await page.locator('main').innerText(), /\b(votes?|ranked|recorded votes)\b/i);
}

async function dragSheetHandle(page, deltaY) {
  const handle = page.getByRole('button', {name: 'Resize list', exact: true});
  const box = await handle.boundingBox();
  const x = Math.round(box.x + box.width / 2), startY = Math.round(box.y + box.height / 2);
  const endY = Math.max(4, Math.min(page.viewportSize().height - 4, startY + deltaY));
  await page.mouse.move(x, startY);
  await page.mouse.down();
  await page.mouse.move(x, endY, {steps: 8});
  await page.mouse.up();
}

async function assertHitTarget(page, locator, label) {
  const ok = await locator.evaluate(node => {
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return Boolean(hit && (hit === node || node.contains(hit)));
  });
  assert.equal(ok, true, label + ' must be hit-testable and unobstructed');
}

// 1. Phone bottom-sheet pointer-drag snapping + full-height top-bar clearance + desktop full-map toggle (ML-F12, ML-F21, ML-F30).
async function checkLayoutAndSheet(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  if (width === 360) await page.setViewportSize({width: 360, height: 800});
  await page.goto(url + '/#map');
  await mapReady(page);
  const fullToggle = page.locator('[data-agentic-map-toggle="true"]');
  if (width === 360) {
    await page.waitForFunction(() => document.querySelector('.feed')?.dataset.agenticSheetPosition === 'half');
    assert.equal(await fullToggle.isVisible(), false, 'Desktop full-map toggle stays hidden on phone');
    const sheet = page.locator('.feed');
    const handle = page.getByRole('button', {name: 'Resize list', exact: true});
    const listBtn = page.getByRole('button', {name: 'List', exact: true});
    const filtersBtn = page.locator('.phone-bar > button', {hasText: 'Filters'});
    // Real hit-tested pointer drag half -> full; wait for 200ms CSS transition to settle below .app-bar.
    await dragSheetHandle(page, -260);
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'), 'full');
    await page.waitForTimeout(260);
    const clearance = await page.evaluate(() => {
      const appBar = document.querySelector('.app-bar').getBoundingClientRect();
      const dock = document.querySelector('.feed').getBoundingClientRect();
      return {appBottom: appBar.bottom, dockTop: dock.top, dockHeight: dock.height};
    });
    assert.ok(clearance.dockTop >= clearance.appBottom - 0.5 && clearance.dockHeight > 600, JSON.stringify(clearance));
    for (const [ctrl, name] of [[handle, 'handle'], [listBtn, 'List'], [filtersBtn, 'Filters']]) {
      await assertHitTarget(page, ctrl, 'full-sheet ' + name);
    }
    // Scrolling .feed at full keeps the handle and phone-bar sticky and tappable.
    await sheet.evaluate(node => { node.scrollTop = 240; });
    assert.ok(await sheet.evaluate(node => node.scrollTop > 80));
    await assertHitTarget(page, handle, 'scrolled full-sheet handle');
    await assertHitTarget(page, listBtn, 'scrolled full-sheet List');
    await handle.tap();
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'), 'collapsed');
    await page.waitForFunction(() => document.querySelector('.feed').getBoundingClientRect().height <= 50);
    await dragSheetHandle(page, -260);
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'), 'half');
    await page.waitForTimeout(260);
    await dragSheetHandle(page, -260);
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'), 'full');
    await page.waitForTimeout(260);
    await dragSheetHandle(page, 620);
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'), 'collapsed');
    await page.waitForFunction(() => document.querySelector('.feed').getBoundingClientRect().height <= 50);
    await listBtn.tap();
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'), 'half');
    assert.doesNotMatch(await page.locator('.phone-bar').innerText(), /\d/);
    // Verify #online-map does not occlude the Queenstown marker at 360 px.
    const onlineBox = await page.locator('#online-map').boundingBox();
    const mapBox = await page.locator('#map').boundingBox();
    assert.ok(onlineBox.y + onlineBox.height <= mapBox.y + 1, 'Online-map disclosure sits cleanly above map viewport');
  } else {
    assert.equal(await fullToggle.isVisible(), true);
    assert.equal(await fullToggle.getAttribute('aria-pressed'), 'false');
    assert.equal(await fullToggle.textContent(), 'Full map');
    const splitBox = await page.locator('#map').boundingBox();
    await fullToggle.click();
    assert.equal(await fullToggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await fullToggle.textContent(), 'Show list');
    assert.equal(await page.locator('.feed').isVisible(), false);
    const fullBox = await page.locator('#map').boundingBox();
    assert.ok(fullBox.width > splitBox.width + 250, 'Full map expands across the workspace width');
    // Selecting a pin and clicking Show in list restores the list and focuses the card.
    await page.getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
    await selected(page).getByRole('button', {name: 'Show in list', exact: true}).click();
    assert.equal(await page.locator('.feed').isVisible(), true);
    assert.equal(await fullToggle.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.evaluate(() => document.activeElement?.closest('.row')?.id), 'card-second-stitch');
    // Skip to the list also reveals the list when full-map mode collapsed it.
    await fullToggle.click();
    assert.equal(await page.locator('.feed').isVisible(), false);
    await page.locator('.skip').first().focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to the list');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.feed').isVisible(), true);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'results-title');
  }
  await assertNoPopularity(page);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 2. Shortlist ("Saved") filter + Sort selector across Directory & Map, offline and with zero public counts (ML-A5, ML-N3).
async function checkSavedFilterAndSort(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  const ids = () => page.locator('#results .row').evaluateAll(nodes => nodes.map(n => n.dataset.id));
  const chooseMenu = async (name, label) => {
    const trigger = page.getByRole('button', {name, exact: true});
    if (width === 360) await trigger.tap(); else await trigger.click();
    await page.getByRole('menu', {name, exact: true}).getByRole('menuitemradio', {name: label, exact: true}).click();
  };
  await page.goto(url + '/#board');
  await page.locator('.row').first().waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, {once: true}));
  });
  assert.equal(await page.locator('#sort-label').isVisible(), false, 'Board keeps strict alphabetical order');
  assert.equal(await page.locator('#shortlist-filter').isVisible(), false);

  await page.getByRole('link', {name: 'Directory', exact: true}).click();
  await page.getByRole('heading', {name: 'Business directory', exact: true}).waitFor();
  assert.deepEqual(await ids(), ['common-loaf', 'moss-and-mortar', 'second-stitch', 'little-mill', 'paper-harbour', 'roving-repair']);
  await chooseMenu('Sort', 'Name (A–Z)');
  assert.deepEqual(await ids(), ['common-loaf', 'little-mill', 'moss-and-mortar', 'paper-harbour', 'roving-repair', 'second-stitch']);
  await chooseMenu('Sort', 'Opening date');
  assert.equal((await ids()).length, 6);
  // Board stays strictly alphabetical even after changing Directory sort.
  await page.getByRole('link', {name: 'Board', exact: true}).click();
  await page.getByRole('heading', {name: 'Launch board', exact: true}).waitFor();
  assert.deepEqual(await ids(), ['common-loaf', 'moss-and-mortar', 'second-stitch']);
  await page.getByRole('link', {name: 'Directory', exact: true}).click();
  await page.getByRole('heading', {name: 'Business directory', exact: true}).waitFor();
  await chooseMenu('Sort', 'Name (A–Z)');

  await page.locator('#results').getByRole('button', {name: 'Save to shortlist: Second Stitch', exact: true}).click();
  await page.locator('#results').getByRole('button', {name: 'Save to shortlist: Common Loaf', exact: true}).click();
  const savedBtn = page.locator('#shortlist-filter');
  await page.locator('#shortlist-toggle').click(); await savedBtn.click(); await page.keyboard.press('Escape');
  assert.equal(await savedBtn.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await ids(), ['common-loaf', 'second-stitch']);
  assert.equal(await page.locator('#shortlist-toggle').getAttribute('data-active'), null, 'Closed panel leaves the filter applied');
  assert.equal(/saved|shortlist/i.test(await page.evaluate(() => location.hash)), false);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);
  await assertNoPopularity(page);

  await page.getByRole('link', {name: 'Browse the map'}).click();
  await mapReady(page);
  await ctx.setOffline(true);
  await page.reload();
  await mapReady(page);
  assert.deepEqual(await ids(), ['common-loaf', 'second-stitch']);
  assert.deepEqual(await page.locator('.agentic-map-marker[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id).sort()), ['common-loaf', 'second-stitch']);
  if (width === 360) {
    assert.doesNotMatch(await page.locator('.phone-bar').innerText(), /\d/);
    assert.deepEqual(await scanTouchTargets(page), []);
  }
  await page.locator('#results').getByRole('button', {name: 'Remove from shortlist: Second Stitch', exact: true}).click();
  assert.deepEqual(await ids(), ['common-loaf']);
  assert.deepEqual(await page.locator('.agentic-map-marker[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id)), ['common-loaf']);
  await page.locator('#shortlist-toggle').click(); await savedBtn.click(); await page.keyboard.press('Escape');
  assert.equal(await savedBtn.getAttribute('aria-pressed'), 'false');
  assert.equal((await ids()).length, 6);
  await page.locator('#shortlist-toggle').click(); await savedBtn.click(); await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  assert.equal(await savedBtn.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await ids(), ['common-loaf', 'moss-and-mortar', 'second-stitch', 'little-mill', 'paper-harbour', 'roving-repair']);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 3. Bidirectional Card <-> Pin hover/focus preview, desktop card scroll, SVG preview, and ML-V11 group member lists.
async function checkPreviewAndGroups(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await page.goto(url + '/#map');
  await mapReady(page);
  const stitchPin = page.locator('.agentic-map-marker[data-id="second-stitch"]');
  await stitchPin.waitFor();
  // Card focus -> standalone pin preview without changing selection or URL.
  await page.locator('#card-second-stitch .row-title').focus();
  assert.equal(await stitchPin.getAttribute('data-agentic-preview'), 'true');
  assert.equal(await page.evaluate(() => location.hash), '#map');
  assert.equal(await selected(page).isVisible(), false);
  // Card focus on a grouped business -> group marker preview.
  await page.locator('#card-moss-and-mortar .row-title').focus();
  assert.equal(await stitchPin.getAttribute('data-agentic-preview'), null);
  assert.equal(await page.locator('.agentic-map-group .agentic-map-marker--group[data-agentic-preview="true"]').count(), 1);
  // Pin focus -> card preview; pin select on desktop -> card scrolls into view.
  await stitchPin.focus();
  assert.equal(await page.locator('#card-second-stitch').getAttribute('data-preview'), '');
  if (width === 1280) {
    await page.locator('#results').evaluate(node => { node.style.maxHeight = '140px'; node.style.marginTop = '500px'; node.scrollTop = 0; });
    await page.evaluate(() => window.scrollTo(0, 0));
    const before = await page.evaluate(() => window.scrollY);
    await page.locator('.agentic-map-marker[data-id="paper-harbour"]:not([hidden])').click();
    assert.equal(await page.evaluate(() => window.scrollY), before, 'Selecting a pin must not scroll the page away from the map');
    const scrolled = await page.locator('#results').evaluate(node => node.scrollTop > 0);
    assert.equal(scrolled, true, 'Selecting a lower list business on the map scrolls its card into view');
  }
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();

  // SVG fallback preview check.
  const svgRun = await open(browser, url, width, {noWebgl: true});
  await svgRun.page.goto(url + '/#map');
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
  await colocated.page.goto(url + '/#map');
  await mapReady(colocated.page);
  if (width === 360) await colocated.page.getByRole('button', {name: 'List', exact: true}).click();
  // Co-located pair (Moss & Mortar + Little Mill at identical coords): single click opens member list immediately.
  const sameSpot = colocated.page.locator('.agentic-map-group[data-member-ids*="moss-and-mortar"]');
  await sameSpot.locator('.agentic-map-marker--group').click();
  const groupPanel = colocated.page.getByRole('dialog', {name: 'Locations here'});
  await groupPanel.waitFor({state: 'visible'});
  await groupPanel.evaluate(node => { window.groupDialog = node; });
  await colocated.page.keyboard.press('Escape');
  assert.equal(await sameSpot.locator('.agentic-map-marker--group').evaluate(node => document.activeElement === node), true);
  await sameSpot.locator('.agentic-map-marker--group').click();
  await groupPanel.waitFor({state: 'visible'});
  await groupPanel.locator('.drawer-options button').first().click();
  assert.equal(await selected(colocated.page).isVisible(), true);
  await selected(colocated.page).getByRole('button', {name: /^Preview details:/}).click();
  const preview = colocated.page.getByRole('dialog', {name: 'Listing preview'});
  await preview.waitFor({state: 'visible'});
  assert.equal(await preview.evaluate(node => node === window.groupDialog), true);
  await preview.getByRole('button', {name: 'Close', exact: true}).click();
  await selected(colocated.page).getByRole('button', {name: 'Close', exact: true}).click();
  // Sub-10m distinct pair (Common Loaf + Paper Harbour): one click opens the list without zooming.
  const nearSpot = colocated.page.locator('.agentic-map-group[data-member-ids*="common-loaf"]');
  const transform = await nearSpot.evaluate(node => node.style.transform);
  await nearSpot.locator('.agentic-map-marker--group').click();
  await groupPanel.waitFor({state: 'visible'});
  assert.equal(await nearSpot.evaluate(node => node.style.transform), transform);
  assert.deepEqual(colocated.errors, []);
  await colocated.ctx.close();
}

// 4. Multi-filter shareable #directory?... and #map?... links + Back/Forward history (ML-F20, ML-Q17, ML-N15).
async function checkMultiFilterLinks(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  const ids = () => page.locator('#results .row').evaluateAll(nodes => nodes.map(n => n.dataset.id));
  await page.goto(url + '/#directory?area=Tiong+Bahru&category=Food+%26+drink&since=2026-12-01&q=loaf');
  await page.locator('.row').first().waitFor();
  assert.equal(await page.locator('#area').inputValue(), 'Tiong Bahru');
  assert.equal(await page.locator('#category').inputValue(), 'Food & drink');
  assert.equal(await page.getByRole('searchbox').inputValue(), 'loaf');
  assert.deepEqual(await ids(), ['common-loaf']);
  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  assert.equal(await page.evaluate(() => location.hash), '#directory');

  await page.goto(url + '/#map');
  await mapReady(page);
  await page.goto(url + '/#map?area=Joo+Chiat&category=Retail&since=2026-12-01&q=moss&listing=moss-and-mortar');
  await page.waitForFunction(() => document.querySelector('.agentic-map-marker[data-id="moss-and-mortar"]')?.getAttribute('aria-pressed') === 'true');
  assert.equal(await page.locator('#area').inputValue(), 'Joo Chiat');
  assert.equal(await page.locator('#category').inputValue(), 'Retail');
  assert.ok((await selected(page).textContent()).includes('Moss & Mortar'));
  if (width === 360) await selected(page).getByRole('button', {name: 'Show in list', exact: true}).click();
  await page.getByRole('searchbox').waitFor({state: 'visible'});
  assert.equal(await page.getByRole('searchbox').inputValue(), 'moss');
  await page.goBack();
  assert.equal(await page.evaluate(() => location.hash), '#map');
  assert.equal(await page.locator('#category').inputValue(), '');
  await page.goForward();
  assert.equal(await page.locator('#category').inputValue(), 'Retail');
  assert.ok((await selected(page).textContent()).includes('Moss & Mortar'));
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

export async function checkRound7(browser, url, width) {
  await checkLayoutAndSheet(browser, url, width);
  await checkSavedFilterAndSort(browser, url, width);
  await checkPreviewAndGroups(browser, url, width);
  await checkMultiFilterLinks(browser, url, width);
  console.log(width + 'px sheet drag, full-map toggle, shortlist filter, sort, pin preview, group selection and multi-filter links: passed');
  await checkRound8(browser, url, width);
}
