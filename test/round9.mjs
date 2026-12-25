import assert from 'node:assert/strict';
import {scanTouchTargets} from './round5.mjs';
import {card, mapOption, mapReady, open, panel, selected, showList, showMap, visit} from './fixtures/page.mjs';

// 1. Every field has an id and a name on every page, and Search is the only search box.
export async function checkFormHygiene(browser, url, width) {
  const {ctx, page, errors, warnings, external} = await open(browser, url, width);
  const checkFields = async name => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')]
      .filter(n => !n.id || !n.name).map(n => n.outerHTML.slice(0, 80))), [], name);
    assert.equal(await page.locator('input[type="search"], [role="searchbox"]').count(), 1, name);
  };
  await visit(page, url + '/#board');
  await checkFields('board');
  await visit(page, url + '/#map');
  await page.getByRole('button', {name: 'Travel time', exact: true}).click();
  await page.locator('#travel-enabled').waitFor({state: 'visible'});
  await checkFields('travel');
  await page.keyboard.press('Escape');
  await visit(page, url + '/#listing/common-loaf');
  await card(page, 'common-loaf').locator('#listing').waitFor({state: 'visible'});
  await checkFields('listing');
  await page.goto(url + '/#opening-pack');
  await page.locator('#brief-form').waitFor();
  await checkFields('brief');
  assert.deepEqual(warnings, []); assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();
}

// 2. Shared preview, saved walks, category badges and the map handoff.
export async function checkNearbyConnectorsAndBadges(browser, url, width) {
  const {ctx, page, errors, warnings, external} = await open(browser, url, width);
  await visit(page, url + '/#map');
  await card(page, 'common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
  await page.locator('#listing').getByRole('button', {name: 'Walk on map to Paper Harbour', exact: true}).click();
  await mapReady(page);
  await panel(page).waitFor({state: 'hidden'});
  const callout = page.locator('#map .agentic-map-route-callout');
  await page.waitForFunction(() => document.querySelector('#map .agentic-map-route-callout')?.textContent === '~10 min walk · 815 m');
  assert.equal(await selected(page).getByRole('button', {name: 'Walk to Paper Harbour · 815 m · ~10 min', exact: true}).getAttribute('aria-pressed'), 'true');

  // The saved walking path remains distinct from estimated straight-line reach.
  assert.equal(await selected(page).getByRole('button', {name: 'Nearby distances', exact: true}).count(), 0);

  // Map options own the category badge toggle at every width.
  const badgesBtn = page.locator('#map-badges-toggle'), toggleBadges = () => mapOption(page, 'Category badges', 'menuitemcheckbox');
  await toggleBadges();
  assert.equal(await badgesBtn.getAttribute('aria-checked'), 'true');
  const areaBadges = await page.locator('.agentic-map-marker[data-id] .agentic-map-marker-badge').allTextContents();
  assert.deepEqual([...areaBadges].sort(), ['Food & drink', 'Retail']);
  await showList(page);
  await page.locator('#clear-filters').click();
  await page.keyboard.press('Escape');
  assert.equal(await badgesBtn.getAttribute('aria-checked'), 'false', 'Clear filters resets Category badges');
  assert.equal(await page.locator('.agentic-map-marker-badge').count(), 0);
  await toggleBadges();
  const badges = await page.locator('.agentic-map-marker[data-id] .agentic-map-marker-badge').allTextContents();
  assert.deepEqual([...new Set(badges)].sort(), ['Food & drink', 'Retail', 'Services']);
  assert.ok(badges.every(text => !/\d/.test(text)), JSON.stringify(badges));
  await toggleBadges();
  assert.equal(await page.locator('.agentic-map-marker-badge').count(), 0);
  assert.deepEqual(warnings, []); assert.deepEqual(external, []); assert.deepEqual(errors, []);
  await ctx.close();

  // SVG fallback saved route callout check.
  const svgRun = await open(browser, url, width, {noWebgl: true});
  await visit(svgRun.page, url + '/#map');
  await mapReady(svgRun.page);
  await showMap(svgRun.page);
  await svgRun.page.locator('svg.agentic-geo-svg').getByRole('button', {name: 'Select Second Stitch', exact: true}).click();
  await selected(svgRun.page).getByRole('button', {name: 'Walk to Paper Harbour · 3.1 km · ~38 min', exact: true}).click();
  assert.match(await svgRun.page.locator('#map .agentic-map-route-callout').textContent(), /3\.1 km/);
  assert.deepEqual(svgRun.errors, []);
  await svgRun.ctx.close();
}

// 3. The comparison tray and the panel never cover each other on a desktop, and a short window still shows results at once.
// With a mouse, map pins keep the Design System's 32 px. Every other control stays at 44 px.
const controls = async page => (await scanTouchTargets(page)).filter(item => !item.includes('agentic-map-marker'));
export async function checkCoexistenceAndShortViewport(browser, url, width) {
  if (width === 1280) {
    const {ctx, page, errors, warnings} = await open(browser, url, 1280);
    await visit(page, url + '/#map');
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
    await visit(shortRun.page, url + '/#map?area=Joo+Chiat&category=Retail');
    await mapReady(shortRun.page);
    const cardBox = await card(shortRun.page, 'moss-and-mortar').boundingBox();
    assert.ok(cardBox && cardBox.y < 380, 'The first result shows without scrolling: ' + JSON.stringify(cardBox));
    await showMap(shortRun.page);
    const mapBox = await shortRun.page.locator('#map').boundingBox();
    assert.ok(mapBox.width >= 638 && mapBox.height >= 180, JSON.stringify(mapBox));
    assert.deepEqual(shortRun.warnings, []); assert.deepEqual(shortRun.errors, []);
    await shortRun.ctx.close();
  } else {
    // 360px hasTouch:false + Linux Arial font-metrics check across all new Round 9 controls.
    const {ctx, page, errors} = await open(browser, url, 360, {hasTouch: false});
    const forceArial = () => page.evaluate(() => {
      const sheet = document.styleSheets[0];
      sheet.insertRule('* { font-family: Arial, sans-serif !important; }', sheet.cssRules.length);
    });
    await visit(page, url + '/#map');
    await forceArial();
    assert.deepEqual(await controls(page), []);
    await card(page, 'common-loaf').getByRole('button', {name: 'Preview details: Common Loaf', exact: true}).click();
    await page.locator('#listing').getByRole('button', {name: 'Walk on map to Paper Harbour', exact: true}).waitFor();
    assert.deepEqual(await controls(page), []);
    await visit(page, url + '/#board');
    assert.deepEqual(await controls(page), []);

    await page.goto(url + '/#map?area=Tiong+Bahru&listing=common-loaf');
    await mapReady(page);
    await selected(page).waitFor({state: 'visible'});
    if (await panel(page).isVisible()) await showMap(page);
    const mapIssues = await controls(page);
    assert.deepEqual(mapIssues, []);
    assert.ok((await page.locator('.app-bar nav').boundingBox()).height <= 110, 'Two toolbar rows with wider letters');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
}

export async function checkRound9(browser, url, width) {
  await checkFormHygiene(browser, url, width);
  await checkNearbyConnectorsAndBadges(browser, url, width);
  await checkCoexistenceAndShortViewport(browser, url, width);
  console.log(width + 'px form fields, saved walks, badges and coexistence: passed');
}
