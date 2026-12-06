import assert from 'node:assert/strict';
import {scanTouchTargets} from './round5.mjs';
import {checkRound9} from './round9.mjs';

const selected = page => page.getByRole('region', {name: 'Selected business'});
const mapReady = page => page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden]), svg.agentic-geo-svg [aria-label^="Select"]').first().waitFor({timeout: 20000});

async function open(browser, url, width, {noWebgl = false} = {}) {
  const ctx = await browser.newContext({viewport: {width, height: 850}, hasTouch: width === 360, colorScheme: 'light'});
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

// 1. Landing discovery brief & direct handoff to #directory?... and #map?... (zero digits/counts, hidden off #board).
async function checkDiscoveryBrief(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await page.goto(url + '/#board');
  await page.locator('.row').first().waitFor();
  const form = page.locator('#board-discovery');
  const input = page.locator('#board-brief-input');
  const preview = page.locator('#board-brief-preview');
  assert.equal(await form.isVisible(), true);
  assert.equal(await preview.isVisible(), false);

  const firstPrompt = form.locator('.board-discovery-prompts button').first();
  const promptText = await firstPrompt.textContent();
  await firstPrompt.click();
  assert.equal(await input.inputValue(), promptText);
  assert.equal(await preview.isVisible(), true);
  assert.doesNotMatch(await preview.textContent(), /\d/);
  if (width === 360) {
    const small = await form.locator('input, button').evaluateAll(nodes => nodes
      .map(n => ({name: n.textContent || n.id, box: n.getBoundingClientRect()}))
      .filter(({box}) => box.width < 44 || box.height < 44));
    assert.deepEqual(small, [], 'Every discovery brief control meets 44x44 px at 360 px');
  }

  await page.locator('#board-brief-directory').click();
  await page.getByRole('heading', {name: 'Business directory', exact: true}).waitFor();
  assert.match(await page.evaluate(() => location.hash), /^#directory\?/);
  assert.equal(await form.isVisible(), false, 'Discovery brief stays scoped to Launch board');

  await page.getByRole('link', {name: 'Board', exact: true}).click();
  await page.getByRole('heading', {name: 'Launch board', exact: true}).waitFor();
  assert.equal(await form.isVisible(), true);
  await input.fill('food & drink in tiong bahru');
  assert.equal(await preview.textContent(), 'Category: Food & drink · Area: Tiong Bahru');
  await form.getByRole('button', {name: 'Explore on map'}).click();
  await mapReady(page);
  assert.equal(await page.evaluate(() => location.hash), '#map?area=Tiong+Bahru&category=Food+%26+drink');
  assert.equal(await form.isVisible(), false);
  assert.deepEqual(await page.locator('#results .row').evaluateAll(nodes => nodes.map(n => n.dataset.id)), ['common-loaf']);
  await assertNoPopularity(page);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 2. In-context detail preview drawer + active walking-route duration/distance callout across WebGL and SVG fallback.
async function checkDrawerAndWalkCallout(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await page.goto(url + '/#directory');
  await page.locator('.row').first().waitFor();
  const drawer = page.locator('#detail-drawer');
  assert.equal(await drawer.isVisible(), false);

  const opener = page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true});
  await opener.click();
  assert.equal(await drawer.isVisible(), true);
  assert.equal(await page.evaluate(() => location.hash), '#directory', 'Preview drawer preserves current route hash');
  assert.match(await drawer.innerText(), /We bake before sunrise[\s\S]+Opening week tasting/);

  const radiusTrigger = drawer.getByRole('button', {name: 'Nearby search radius', exact: true});
  if (width === 360) await radiusTrigger.tap(); else await radiusTrigger.click();
  await page.getByRole('menu', {name: 'Nearby search radius', exact: true}).getByRole('menuitemradio', {name: '10 km', exact: true}).click();
  assert.match(await drawer.locator('.detail-drawer-alternatives').innerText(), /Little Mill · \d+\.\d+ km direct/);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);

  await drawer.getByRole('button', {name: 'Preview Little Mill', exact: true}).click();
  assert.equal(await drawer.locator('#drawer-title').textContent(), 'Little Mill');
  await page.keyboard.press('Escape');
  assert.equal(await drawer.isVisible(), false);
  assert.equal(await opener.evaluate(node => node === document.activeElement), true, 'Escape restores focus to original card trigger');

  // Map selection + walk callout + Escape keeping underlying pin selection intact.
  await page.getByRole('link', {name: 'Browse the map'}).click();
  await mapReady(page);
  if (width === 360) await page.getByRole('button', {name: 'List', exact: true}).click();
  const stitchPin = page.getByRole('button', {name: 'Select Second Stitch', exact: true});
  for (let zoom = 0; zoom < 4 && !await stitchPin.isVisible(); zoom++) {
    await page.getByRole('button', {name: 'Zoom in', exact: true}).click();
  }
  await stitchPin.click();
  assert.equal(await selected(page).isVisible(), true);
  const callout = page.locator('#map .agentic-map-route-callout');
  assert.equal(await callout.isVisible(), false);

  const walkBtn = selected(page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true});
  await walkBtn.click();
  assert.equal(await callout.isVisible(), true);
  assert.equal(await callout.textContent(), '~38 min walk · 3.1 km');
  assert.equal(await callout.evaluate(node => getComputedStyle(node).pointerEvents), 'none');
  assert.match(await selected(page).innerText(), /Estimated walk: ~38 min \(3\.1 km\)/);
  if (width === 360) {
    // Verify half-sheet #selection stays clear below Zoom out even when #online-map wraps to 4+ lines on Linux.
    await page.getByRole('button', {name: 'List', exact: true}).click();
    assert.equal(await page.locator('.feed').getAttribute('data-agentic-sheet-position'), 'half');
    const clearance = await page.evaluate(async () => {
      const online = document.getElementById('online-map');
      online.style.minHeight = '68px';
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const zoomOut = document.querySelector('button[aria-label="Zoom out"]').getBoundingClientRect();
      const sel = document.getElementById('selection').getBoundingClientRect();
      online.style.minHeight = '';
      return {zoomOutBottom: zoomOut.bottom, selectionTop: sel.top};
    });
    assert.ok(clearance.selectionTop > clearance.zoomOutBottom, JSON.stringify(clearance));
    await page.getByRole('button', {name: 'List', exact: true}).click();
  }

  const mapHashBefore = await page.evaluate(() => location.hash);
  const mapPreviewBtn = selected(page).getByRole('button', {name: 'Preview details: Second Stitch', exact: true});
  await mapPreviewBtn.click();
  assert.equal(await drawer.isVisible(), true);
  assert.equal(await page.evaluate(() => location.hash), mapHashBefore);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);
  await page.keyboard.press('Escape');
  assert.equal(await drawer.isVisible(), false);
  assert.equal(await selected(page).isVisible(), true, 'Closing preview drawer keeps underlying map selection active');
  assert.equal(await mapPreviewBtn.evaluate(node => node === document.activeElement), true);

  await mapPreviewBtn.click();
  await drawer.getByRole('link', {name: 'Full listing: Second Stitch', exact: true}).click();
  await page.getByRole('heading', {name: 'Second Stitch', level: 1, exact: true}).waitFor();
  assert.equal(await drawer.isVisible(), false);
  await page.getByRole('link', {name: '← Back to map'}).click();
  await mapReady(page);
  if (width === 360) await page.getByRole('button', {name: 'List', exact: true}).click();
  await selected(page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  assert.equal(await callout.isVisible(), false);
  await assertNoPopularity(page);
  assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();

  // SVG fallback walk callout check.
  const svgRun = await open(browser, url, width, {noWebgl: true});
  await svgRun.page.goto(url + '/#map');
  await mapReady(svgRun.page);
  if (width === 360) await svgRun.page.getByRole('button', {name: 'List', exact: true}).click();
  await svgRun.page.locator('svg.agentic-geo-svg').getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
  await selected(svgRun.page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  assert.equal(await svgRun.page.locator('#map .agentic-map-route-callout').textContent(), '~38 min walk · 3.1 km');
  await selected(svgRun.page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  assert.equal(await svgRun.page.locator('#map .agentic-map-route-callout').isVisible(), false);
  assert.deepEqual(svgRun.errors, []);
  await svgRun.ctx.close();
}

// 3. Device-local side-by-side comparison tray & table (zero unopted storage, 3-item cap, offline persistence, clean clear).
async function checkComparisonTray(browser, url, width) {
  const {ctx, page, errors, external} = await open(browser, url, width);
  await page.goto(url + '/#directory');
  await page.locator('.row').first().waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, {once: true}));
  });
  const tray = page.locator('#comparison-tray');
  assert.equal(await tray.isVisible(), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('msme-launch.compare')), null);

  const toggleCompare = name => page.locator('#results').getByRole('button', {name: 'Add to comparison: ' + name, exact: true});
  await toggleCompare('Common Loaf').click();
  await toggleCompare('Moss & Mortar').click();
  await toggleCompare('Second Stitch').click();
  assert.equal(await tray.isVisible(), true);
  assert.match(await tray.innerText(), /Comparison stays on this device only\./);
  assert.equal(await page.evaluate(() => location.hash), '#directory');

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
  await page.locator('.row').first().waitFor();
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

// 4. Linux headless parity: 360px with hasTouch:false (pointer:fine + max-width:768px) guarantees 44x44 min sizes and wrapped toolbars.
async function checkPointerFineMobile(browser, url) {
  const ctx = await browser.newContext({viewport: {width: 360, height: 850}, hasTouch: false, colorScheme: 'light'});
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const checkMinSizes = selector => page.locator(selector).evaluateAll(nodes => nodes
    .filter(n => !n.closest('[hidden],[inert]') && n.getBoundingClientRect().width > 0)
    .map(n => {
      const cs = getComputedStyle(n), box = n.getBoundingClientRect();
      return {
        label: (n.getAttribute('aria-label') || n.textContent || n.id).trim(),
        minW: parseFloat(cs.minInlineSize) || 0,
        minH: parseFloat(cs.minBlockSize) || 0,
        left: Math.round(box.left),
        right: Math.round(box.right),
      };
    })
    .filter(x => x.minW < 44 || x.minH < 44 || x.left < 0 || x.right > 360));

  await page.goto(url + '/#board');
  await page.locator('.row').first().waitFor();
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), false);
  assert.deepEqual(await checkMinSizes('.app-bar nav a'), []);
  assert.deepEqual(await checkMinSizes('#board-discovery input, #board-discovery button'), []);

  await page.goto(url + '/#directory');
  await page.locator('.row').first().waitFor();
  await page.locator('#results').getByRole('button', {name: 'Add to comparison: Common Loaf', exact: true}).click();
  await page.locator('#comparison-tray').getByRole('button', {name: 'Compare side by side', exact: true}).click();
  assert.deepEqual(await scanTouchTargets(page), []);
  assert.deepEqual(await checkMinSizes('#comparison-tray button, #comparison-tray a'), []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.locator('#comparison-tray').getByRole('button', {name: 'Compare side by side', exact: true}).click();
  await page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
  const radiusTrigger = page.locator('#detail-drawer').getByRole('button', {name: 'Nearby search radius', exact: true});
  await radiusTrigger.click();
  await page.getByRole('menu', {name: 'Nearby search radius', exact: true}).getByRole('menuitemradio', {name: '10 km', exact: true}).click();
  assert.deepEqual(await scanTouchTargets(page), []);
  assert.deepEqual(await checkMinSizes('#detail-drawer button, #detail-drawer a'), []);

  await page.goto(url + '/#map');
  await mapReady(page);
  await page.getByRole('button', {name: 'List', exact: true}).click();
  const stitchPin = page.getByRole('button', {name: 'Select Second Stitch', exact: true});
  for (let zoom = 0; zoom < 4 && !await stitchPin.isVisible(); zoom++) {
    await page.getByRole('button', {name: 'Zoom in', exact: true}).click();
  }
  await stitchPin.click();
  await selected(page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  const mapTouchIssues = (await scanTouchTargets(page)).filter(item => !item.includes('agentic-map-marker'));
  assert.deepEqual(mapTouchIssues, []);
  assert.deepEqual(await checkMinSizes('#selection button, #selection a'), []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await ctx.close();
}

export async function checkRound8(browser, url, width) {
  await checkDiscoveryBrief(browser, url, width);
  await checkDrawerAndWalkCallout(browser, url, width);
  await checkComparisonTray(browser, url, width);
  if (width === 360) await checkPointerFineMobile(browser, url);
  console.log(width + 'px discovery brief, in-context preview drawer, walk callout and comparison tray: passed');
  await checkRound9(browser, url, width);
}
