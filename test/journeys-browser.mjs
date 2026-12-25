import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {bindDirectory} from '../scripts/gateway.mjs';
import {root} from '../scripts/owners.mjs';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {venueEdition} from './fixtures/venues.mjs';
import {showMap} from './fixtures/page.mjs';

// On a phone the drawn route, both places and its label stay in view above the card, and the chosen row stays in the card.
async function checkRouteInView(page, ids, when) {
  let last;
  for (let attempt = 0; attempt < 40; attempt++) {
    last = await page.evaluate(ids => {
      const box = node => { const {left, right, top, bottom} = node.getBoundingClientRect(); return {left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2}; };
      const map = box(document.querySelector('#map')), card = box(document.querySelector('#selection'));
      const pins = ids.map(id => document.querySelector(`#map .agentic-map-marker[data-id="${id}"], #map [data-place-id="${id}"] circle`)).map(box);
      const label = box(document.querySelector('.agentic-map-route-callout')), row = box(document.querySelector('#selection [aria-pressed="true"]:is(.agentic-map-routes *, .walk-actions *)'));
      const free = Math.min(card.top, innerHeight);
      // Only the route is drawn: the line from the pin to its card goes on the next frame.
      const edge = document.querySelector('.agentic-map-selection-edge').getAttribute('visibility');
      return {card, label, row, pins, edge, innerHeight, ok: edge === 'hidden' && pins.every(pin => pin.x > map.left && pin.x < map.right && pin.y > map.top && pin.y < free) &&
        label.bottom <= free && row.y > card.top && row.y < card.bottom && card.bottom <= Math.min(map.bottom, innerHeight)};
    }, ids);
    if (last.ok) return;
    await page.waitForTimeout(50);
  }
  assert.fail('Route is covered ' + when + ': ' + JSON.stringify(last));
}

// Resize while the card is changing size, so its placement runs in the same frame, before the map hears about the new size.
async function resizeBusyCard(page, size) {
  await page.evaluate(() => {
    const card = document.querySelector('#selection');
    let frames = 0;
    window.busyCard = true;
    const tick = () => {
      card.style.paddingBottom = window.busyCard && ++frames % 2 ? '1px' : '';
      if (window.busyCard) requestAnimationFrame(tick);
    };
    tick();
  });
  await page.setViewportSize(size);
  await page.waitForFunction(height => innerHeight === height, size.height);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => { window.busyCard = false; requestAnimationFrame(done); }))));
}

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
    await showMap(page);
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
    const ends = ['common-loaf', 'paper-harbour'];
    if (width < 500) await checkRouteInView(page, ends, 'by a street journey');
    // A saved walk and a street journey never appear active together.
    const saved = card.getByRole('button', {name: /^Walk to Paper Harbour/});
    await saved.click();
    assert.equal(await saved.getAttribute('aria-pressed'), 'true');
    assert.equal(await row.getAttribute('aria-pressed'), 'false');
    if (width < 500) {
      await checkRouteInView(page, ends, 'by a saved walk');
      for (let turn = 0; turn < 6; turn++) {
        await resizeBusyCard(page, {width, height: 640});
        await checkRouteInView(page, ends, 'on a shorter screen');
        await resizeBusyCard(page, {width, height: 844});
        await checkRouteInView(page, ends, 'after the screen grows');
      }
    }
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

// The private venue review takes a street file as an input. Two invented venues sit where sample businesses do.
async function venueReview(dir, listings) {
  const file = join(dir, 'venues.geojson'), manifest = join(dir, 'manifest.json');
  const data = JSON.stringify({type: 'FeatureCollection', features: listings.map(({id, name, coords}) => ({
    type: 'Feature', id: 'venue-' + id, geometry: {type: 'Point', coordinates: coords},
    properties: {name: name + ' Hall', category: 'Gallery', summary: 'Fictional address', status: 'approved'}}))});
  await writeFile(file, data);
  await writeFile(manifest, JSON.stringify({profile: 'directory', source: 'Synthetic source', licence: 'Test only',
    asOf: '2020-01-01', accessedOn: '2020-01-02', inputSha256: createHash('sha256').update(data).digest('hex')}));
  return serve({local: await venueEdition([file, manifest], {streets: join(root, 'data/sample-streets.json')}), port: 0});
}

async function checkVenues(browser, url, expected, width) {
  const ctx = await browser.newContext({viewport: {width, height: width < 500 ? 844 : 900}, hasTouch: width < 500, reducedMotion: 'reduce'});
  const page = await ctx.newPage(), errors = [], requests = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  try {
    await page.goto(url + '/#map?listing=venue-common-loaf');
    const card = page.locator('#selection');
    await card.waitFor({state: 'visible'});
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await showMap(page);
    await ctx.setOffline(true);
    await card.locator('.journeys > summary').click();
    const row = card.locator('.agentic-map-routes button');
    await row.first().waitFor();
    assert.equal(await row.count(), 1);
    assert.match(await row.innerText(), /Paper Harbour Hall/);
    assert.ok((await row.innerText()).includes(expected.quick.journeys[0].meters + ' m'), 'Venue and sample totals match');
    assert.match(await card.locator('.journey-credit').innerText(), /^Streets: Fictional sample streets · 2026/);
    assert.equal(await card.locator('.journey-credit a').count(), 0, 'Invented streets carry no map credit');
    await row.click();
    await page.locator('.agentic-map-route-callout').filter({hasText: expected.quick.journeys[0].meters + ' m'}).waitFor();
    await page.evaluate(() => { location.hash = '#map?listing=venue-common-loaf&q=Common'; });
    await card.locator('.journeys [role="status"]').filter({hasText: '0 places within 15 min · 1 more hidden by filters.'}).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(requests.every(value => !/^https?:/.test(value) || value.startsWith(url + '/')), 'No outside request');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
}

const {server, url} = await serve({edition: await fixtureEdition(), port: 0});
const dir = await mkdtemp(join(tmpdir(), 'msme-venue-streets-'));
let browser, venues;
try {
  const sample = (await fixtureEdition()).listings.filter(row => ['common-loaf', 'paper-harbour'].includes(row.id));
  assert.equal(sample.length, 2);
  venues = await venueReview(dir, sample);
  const api = await bindDirectory(await fixtureEdition());
  const read = async args => { const reply = await api.callTool('list_listing_journeys', {slug: 'common-loaf', ...args}); return reply.native; };
  const expected = {quick: await read({}), level: await read({avoidStairs: true})};
  browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'}),
    args: ['--enable-unsafe-swiftshader']});
  await Promise.all([{width: 360}, {width: 360, svg: true}, {width: 1280}, {width: 1280, svg: true}, {width: 360, colorScheme: 'dark'}]
    .map(options => checkJourneys(browser, url, expected, options)));
  await Promise.all([360, 1280].map(width => checkVenues(browser, venues.url, expected, width)));
  console.log('Street journeys passed: 360 px, 1280 px, dark, SVG fallback, keyboard, offline, agent parity and venue review');
} finally {
  await browser?.close();
  for (const host of [server, venues?.server].filter(Boolean)) { host.closeAllConnections(); await new Promise(done => host.close(done)); }
  await rm(dir, {recursive: true, force: true});
}
