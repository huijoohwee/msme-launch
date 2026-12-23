import assert from 'node:assert/strict';
import {scanTouchTargets} from './round5.mjs';

const selected = page => page.getByRole('region', {name: 'Selected business'});
const mapReady = page => page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden]), svg.agentic-geo-svg [aria-label^="Select"]').first().waitFor({timeout: 20000});

async function open(browser, url, width, {height = 850, hasTouch = width === 360, noWebgl = false} = {}) {
  const ctx = await browser.newContext({viewport: {width, height}, hasTouch, colorScheme: 'light'});
  if (noWebgl) await ctx.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) { return /webgl/i.test(type) ? null : native.call(this, type, ...args); };
  });
  const page = await ctx.newPage(), errors = [], warnings = [], external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (/cannot fit within canvas/i.test(msg.text())) warnings.push(msg.text()); });
  page.on('request', req => { if (/^https?:/.test(req.url()) && !req.url().startsWith(url + '/')) external.push(req.url()); });
  return {ctx, page, errors, warnings, external};
}

// 1. Plain-language #browse-discovery brief on #directory and #map (sole searchbox invariant, zero counts, Clear filters reset).
async function checkBrowseBriefAndFormHygiene(browser, url, width) {
  const {ctx, page, errors, warnings, external} = await open(browser, url, width);
  const checkFormAttrs = () => page.evaluate(() => [...document.querySelectorAll('input, select, textarea')]
    .filter(n => !n.id || !n.name)
    .map(n => n.outerHTML.slice(0, 80)));

  await page.goto(url + '/#board');
  await page.locator('.row').first().waitFor();
  assert.equal(await page.locator('#browse-discovery').isVisible(), false, 'Browse brief hidden on Launch board');
  assert.deepEqual(await checkFormAttrs(), []);

  await page.getByRole('link', {name: 'Directory', exact: true}).click();
  await page.getByRole('heading', {name: 'Business directory', exact: true}).waitFor();
  const brief = page.locator('#browse-discovery');
  const briefInput = page.locator('#browse-brief-input');
  const briefPreview = page.locator('#browse-brief-preview');
  assert.equal(await brief.isVisible(), true);
  assert.equal(await page.getByRole('searchbox').count(), 1, '#search stays the sole searchbox');

  const chip = brief.locator('.board-discovery-prompts button').first();
  await chip.click();
  assert.equal(await briefPreview.isVisible(), true);
  assert.doesNotMatch(await briefPreview.textContent(), /\d/);
  assert.equal(await page.getByRole('searchbox').inputValue(), '', 'Typing/chip in browse brief leaves #search untouched before Apply');

  await briefInput.fill('retail in joo chiat');
  assert.equal(await briefPreview.textContent(), 'Category: Retail · Area: Joo Chiat');
  await brief.getByRole('button', {name: 'Apply brief'}).click();
  assert.equal(await page.evaluate(() => location.hash), '#directory?area=Joo+Chiat&category=Retail');
  assert.deepEqual(await page.locator('#results .row').evaluateAll(ns => ns.map(n => n.dataset.id)), ['moss-and-mortar']);
  if (width === 360) assert.deepEqual(await scanTouchTargets(page), []);

  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  assert.equal(await briefInput.inputValue(), '');
  assert.equal(await briefPreview.isVisible(), false);

  // Verify form id/name completeness across drawer, listing, and opening-pack views too.
  await page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
  assert.deepEqual(await checkFormAttrs(), []);
  await page.keyboard.press('Escape');
  await page.goto(url + '/#listing/common-loaf');
  await page.getByRole('dialog', {name: 'Listing preview'}).getByRole('heading', {name: 'Common Loaf', exact: true}).waitFor();
  assert.deepEqual(await checkFormAttrs(), []);
  await page.goto(url + '/#opening-pack');
  await page.locator('#brief-form').waitFor();
  assert.deepEqual(await checkFormAttrs(), []);
  assert.deepEqual(warnings, []); assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 2. Shared preview, saved walks, category badges and the map handoff.
async function checkNearbyConnectorsAndBadges(browser, url, width) {
  const {ctx, page, errors, warnings, external} = await open(browser, url, width);
  await page.goto(url + '/#directory');
  await page.locator('.row').first().waitFor();

  // The shared preview offers the consolidated travel filter and saved walks.
  await page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
  const drawer = page.locator('#detail-drawer');
  await drawer.waitFor();
  assert.equal(await drawer.getByRole('button', {name: 'Reachable venues', exact: true}).count(), 1);

  const walkOnMapBtn = drawer.getByRole('button', {name: 'Walk on map to Paper Harbour', exact: true});
  await walkOnMapBtn.waitFor();
  await walkOnMapBtn.click();
  await mapReady(page);
  assert.equal(await drawer.isVisible(), false);
  const callout = page.locator('#map .agentic-map-route-callout');
  await page.waitForFunction(() => document.querySelector('#map .agentic-map-route-callout')?.textContent === '~10 min walk · 815 m');
  assert.equal(await selected(page).getByRole('button', {name: 'Walk to Paper Harbour · 815 m · ~10 min', exact: true}).getAttribute('aria-pressed'), 'true');

  // The saved walking path remains distinct from estimated straight-line reach.
  if (width === 360) await page.getByRole('button', {name: 'List', exact: true}).click();
  assert.equal(await selected(page).getByRole('button', {name: 'Nearby distances', exact: true}).count(), 0);

  // Map options own the category badge toggle on desktop and phone.
  await page.locator('#browse-map').click();
  const badgesBtn = page.locator('#map-badges-toggle');
  await badgesBtn.click();
  assert.equal(await badgesBtn.getAttribute('aria-checked'), 'true');
  await page.keyboard.press('Escape');
  const areaBadges = await page.locator('.agentic-map-marker[data-id] .agentic-map-marker-badge').allTextContents();
  assert.deepEqual([...areaBadges].sort(), ['Food & drink', 'Retail']);
  if (width === 360 && !await page.locator('#clear-filters').isVisible())
    await page.locator('.phone-bar').getByRole('button',{name:/^Filters/}).click();
  await page.locator('#clear-filters').click();
  assert.equal(await badgesBtn.getAttribute('aria-checked'), 'false', 'Clear filters resets Category badges');
  assert.equal(await page.locator('.agentic-map-marker-badge').count(), 0);
  await page.locator('#browse-map').click();
  await badgesBtn.click(); await page.keyboard.press('Escape');
  const badges = await page.locator('.agentic-map-marker[data-id] .agentic-map-marker-badge').allTextContents();
  assert.deepEqual([...new Set(badges)].sort(), ['Food & drink', 'Retail', 'Services']);
  assert.ok(badges.every(text => !/\d/.test(text)), JSON.stringify(badges));
  await page.locator('#browse-map').click(); await badgesBtn.click(); await page.keyboard.press('Escape');
  assert.equal(await page.locator('.agentic-map-marker-badge').count(), 0);
  assert.deepEqual(warnings, []); assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();

  // SVG fallback saved route callout check.
  const svgRun = await open(browser, url, width, {noWebgl: true});
  await svgRun.page.goto(url + '/#map');
  await mapReady(svgRun.page);
  if (width === 360) await svgRun.page.getByRole('button', {name: 'List', exact: true}).click();
  await svgRun.page.locator('svg.agentic-geo-svg').getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
  await selected(svgRun.page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  assert.match(await svgRun.page.locator('#map .agentic-map-route-callout').textContent(), /3\.1 km/);
  assert.deepEqual(svgRun.errors, []);
  await svgRun.ctx.close();
}

// 3. Desktop 1280px #detail-drawer + #comparison-tray non-overlap AND 640x425 short-viewport map ergonomics.
async function checkCoexistenceAndShortViewport(browser, url, width) {
  if (width === 1280) {
    const {ctx, page, errors, warnings} = await open(browser, url, 1280);
    await page.goto(url + '/#directory');
    await page.locator('.row').first().waitFor();
    for (const name of ['Common Loaf', 'Moss & Mortar', 'Second Stitch']) {
      await page.locator('#results').getByRole('button', {name: 'Add to comparison: ' + name, exact: true}).click();
    }
    const tray = page.locator('#comparison-tray.agentic-comparison-tray');
    await tray.getByRole('button', {name: 'Compare side by side', exact: true}).click();
    assert.equal(await tray.getAttribute('data-agentic-expanded'), 'true');
    await page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
    await page.locator('#detail-drawer .agentic-base-floating-panel').waitFor();
    const [trayBox, drawerBox] = await Promise.all([
      tray.boundingBox(),
      page.locator('#detail-drawer .agentic-base-floating-panel').boundingBox(),
    ]);
    assert.ok(trayBox.x + trayBox.width <= drawerBox.x - 8, JSON.stringify({trayBox, drawerBox}));
    assert.deepEqual(warnings, []); assert.deepEqual(errors, []);
    await ctx.close();

    // Short-viewport split window (640x425) ergonomics & zero fitBounds warnings.
    const shortRun = await open(browser, url, 640, {height: 425, hasTouch: false});
    await shortRun.page.goto(url + '/#map?area=Joo+Chiat&category=Retail');
    await mapReady(shortRun.page);
    await shortRun.page.waitForFunction(() => document.querySelector('.feed')?.dataset.agenticSheetPosition === 'half');
    assert.equal(await shortRun.page.locator('.filters').isVisible(), false, 'Half sheet hides full filter form at 640x425 so cards show immediately');
    const cardBox = await shortRun.page.locator('#card-moss-and-mortar').boundingBox();
    assert.ok(cardBox && cardBox.y < 420, JSON.stringify(cardBox));
    await shortRun.page.locator('.phone-bar > button', {hasText: 'Filters'}).click();
    assert.equal(await shortRun.page.locator('.filters').isVisible(), true, 'Tapping Filters reveals .filters via :focus-within');
    assert.deepEqual(shortRun.warnings, []); assert.deepEqual(shortRun.errors, []);
    await shortRun.ctx.close();
  } else {
    // 360px hasTouch:false + Linux Arial font-metrics check across all new Round 9 controls.
    const {ctx, page, errors} = await open(browser, url, 360, {hasTouch: false});
    const forceArial = () => page.evaluate(() => {
      const sheet = document.styleSheets[0];
      sheet.insertRule('* { font-family: Arial, sans-serif !important; }', sheet.cssRules.length);
    });
    await page.goto(url + '/#directory');
    await page.locator('.row').first().waitFor();
    await forceArial();
    assert.deepEqual(await scanTouchTargets(page), []);
    await page.locator('#card-common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
    await page.locator('#detail-drawer').getByRole('button', {name: 'Walk on map to Paper Harbour', exact: true}).waitFor();
    assert.deepEqual(await scanTouchTargets(page), []);

    await page.goto(url + '/#map?area=Tiong+Bahru&listing=common-loaf');
    await mapReady(page);
    await forceArial();
    await page.getByRole('button', {name: 'List', exact: true}).click();
    assert.equal(await selected(page).getByRole('button', {name: 'Nearby distances', exact: true}).count(), 0);
    const mapIssues = (await scanTouchTargets(page)).filter(item => !item.includes('agentic-map-marker'));
    assert.deepEqual(mapIssues, []);
    await page.locator('.phone-bar > button', {hasText: 'Filters'}).click();
    const filterIssues = (await scanTouchTargets(page)).filter(item => !item.includes('agentic-map-marker'));
    assert.deepEqual(filterIssues, []);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
}

export async function checkRound9(browser, url, width) {
  await checkBrowseBriefAndFormHygiene(browser, url, width);
  await checkNearbyConnectorsAndBadges(browser, url, width);
  await checkCoexistenceAndShortViewport(browser, url, width);
  console.log(width + 'px shared preview, browse brief, saved walks, badges and coexistence: passed');
}
