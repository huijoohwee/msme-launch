import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {bindDirectory} from '../scripts/gateway.mjs';
import {serve} from '../scripts/serve.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';

// V5: the map list, drawn line and agent tool agree, offline, by keyboard, on a phone and without WebGL.
async function checkJourneys(browser, url, expected, {width, svg = false, colorScheme = 'light'}) {
  const ctx = await browser.newContext({viewport: {width, height: width < 500 ? 844 : 900}, hasTouch: width < 500,
    colorScheme, reducedMotion: 'reduce'});
  if (svg) await ctx.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : original.call(this, type, ...rest); };
  });
  const page = await ctx.newPage(), errors = [], requests = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  try {
    await page.goto(url + '/#map?listing=common-loaf');
    const card = page.locator('#selection');
    await card.waitFor({state: 'visible'});
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    // The section has never been opened online in this context.
    await ctx.setOffline(true);
    const summary = card.locator('.journeys > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    const row = card.locator('.agentic-map-routes button');
    await row.first().waitFor();
    assert.equal(await row.count(), 1);
    const minutes = seconds => Math.round(seconds / 60) + ' min · ';
    const quick = expected.quick.journeys[0], level = expected.level.journeys[0];
    assert.match(await row.innerText(), /Paper Harbour/);
    assert.ok((await row.innerText()).includes(minutes(quick.seconds) + quick.meters + ' m'));
    assert.match(await row.innerText(), /Along mapped streets · 33 m to street not included/);
    assert.match(await card.locator('.journeys').innerText(), /Fictional sample streets/);
    await row.focus();
    await page.keyboard.press('Enter');
    assert.equal(await row.getAttribute('aria-pressed'), 'true');
    const callout = page.locator('.agentic-map-route-callout');
    await callout.filter({hasText: quick.meters + ' m'}).waitFor();
    // A saved walk and a street journey never appear active together.
    const saved = card.getByRole('button', {name: /^Walk to Paper Harbour/});
    await saved.click();
    assert.equal(await saved.getAttribute('aria-pressed'), 'true');
    assert.equal(await row.getAttribute('aria-pressed'), 'false');
    await row.click();
    assert.equal(await saved.getAttribute('aria-pressed'), 'false');
    await card.getByLabel('Avoid stairs').check();
    assert.ok((await row.innerText()).includes(minutes(level.seconds) + level.meters + ' m'));
    await row.click();
    await callout.filter({hasText: level.meters + ' m'}).waitFor();
    await card.getByLabel('Show reachable streets').selectOption('5');
    assert.equal(await row.getAttribute('aria-pressed'), 'true', 'Reachable streets keep the drawn route');
    await callout.filter({hasText: level.meters + ' m'}).waitFor();
    if (svg) await page.locator('svg.agentic-geo-svg [stroke="#1f8a7a"]').first().waitFor({state: 'attached'});
    await mkdir('.cache/checks', {recursive: true});
    await page.screenshot({path: '.cache/checks/journeys-' + width + (svg ? '-svg' : '') + '-' + colorScheme + '.png'});
    await card.getByLabel('Measure').selectOption('straight-line');
    assert.match(await row.innerText(), /~7 min[\s\S]*Straight-line estimate/);
    assert.equal(await callout.filter({hasText: /\d/}).count(), 0);
    await card.getByLabel('Within').selectOption('5');
    assert.equal(await row.count(), 0);
    assert.match(await card.locator('.journeys [role="status"]').innerText(), /0 places within 5 min · 1 farther/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const heights = await card.locator('.journey-options label:not([hidden]), .journeys > summary').evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().height));
    assert.ok(heights.every(height => height >= 43.95), 'Journey controls are touch sized: ' + heights);
    assert.ok(requests.every(value => !/^https?:/.test(value) || value.startsWith(url + '/')), 'No outside request');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
}

const {server, url} = await serve({sample: true, port: 0});
let browser;
try {
  const api = await bindDirectory(await snapshotFor(true));
  const read = async args => { const reply = await api.callTool('list_listing_journeys', {slug: 'common-loaf', ...args}); return reply.native; };
  const expected = {quick: await read({}), level: await read({avoidStairs: true})};
  browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'}),
    args: ['--enable-unsafe-swiftshader']});
  await Promise.all([{width: 360}, {width: 1280}, {width: 1280, svg: true}, {width: 360, colorScheme: 'dark'}]
    .map(options => checkJourneys(browser, url, expected, options)));
  console.log('Street journeys passed: 360 px, 1280 px, dark, SVG fallback, keyboard, offline and agent parity');
} finally { await browser?.close(); server.closeAllConnections(); await new Promise(done => server.close(done)); }
