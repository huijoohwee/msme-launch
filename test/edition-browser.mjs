// V7 in the browser: the map and its agent tools read the same local edition as chat, MCP and the command line.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {bindDirectory} from '../scripts/gateway.mjs';
import {privateInputs} from '../scripts/edition.mjs';
import {serve} from '../scripts/serve.mjs';
import {MAP_PLACE, QUESTIONS, openLocal} from './edition-local.mjs';

const plain = value => JSON.parse(JSON.stringify(value));
async function checkWidth(browser, url, edition, expected, width) {
  const context = await browser.newContext({viewport: {width, height: 850}, hasTouch: width < 500, reducedMotion: 'reduce'});
  await context.addInitScript(() => Object.defineProperty(document, 'modelContext', {configurable: true, value: {
    registerTool(tool) { (window.editionTools ??= {})[tool.name] = tool; return tool; }}}));
  const page = await context.newPage(), errors = [], outside = [];
  page.setDefaultTimeout(20_000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url + '/')) outside.push(request.url()); });
  try {
    await page.goto(url + '/#map?listing=' + MAP_PLACE);
    // A link from chat names a Malaysian place by its ID alone, and the map has not loaded that region yet.
    await page.locator('#selection[data-id="' + MAP_PLACE + '"]').waitFor({state: 'visible'});
    assert.match(await page.locator('#selection').innerText(), /Restoran Basilic/);
    assert.equal(await page.locator('#selection .verification').innerText(), 'OpenStreetMap, unverified');
    assert.equal(await page.locator('#link-notice').isVisible(), false);
    assert.match(await page.locator('#edition-date').textContent(), new RegExp('Edition date ' + edition.day + ' · ' + edition.digest.slice(0, 12)));
    await page.waitForFunction(count => Object.keys(window.editionTools ?? {}).length === count, 8);
    for (const [index, [tool, args]] of QUESTIONS.entries()) {
      const answer = await page.evaluate(([name, input]) => window.editionTools[name].execute(input).then(value => JSON.parse(JSON.stringify(value))), [tool, args]);
      // Only the local host knows how many launch submissions the curator holds back.
      const local = plain(expected[index]);
      if ('withheld' in local.native) local.native.withheld = null;
      if ('withheld' in (answer.native ?? {})) answer.native.withheld = null;
      assert.deepEqual(answer, local, 'Browser tool: ' + tool + ' ' + JSON.stringify(args));
    }
    const refused = await page.evaluate(() => window.editionTools.search_pois.execute({edition: 'sample'}));
    assert.deepEqual([refused.ok, refused.reason], [false, 'edition-removed']);
    // The visible list gives the same places in the same order as the tools.
    for (const [hash, args] of [['#map?q=ah+kee', {phrase: 'ah kee'}], ['#map?area=Queenstown', {area: 'Queenstown'}]]) {
      await page.goto(url + '/' + hash);
      const wanted = await page.evaluate(async input => (await window.editionTools.search_pois.execute(input)).native.places.map(row => row.id), args);
      assert.ok(wanted.length > 0);
      await page.waitForFunction(ids => [...document.querySelectorAll('#results .row')].map(node => node.dataset.id).join() === ids.join(), wanted);
    }
    assert.equal(await page.locator('#results .row .verification').first().textContent(), 'Listed by NEA, trading not checked');
    assert.deepEqual(await page.locator('.private-file').allTextContents(), edition.privateFiles.map(file => 'Street network ' + file.id + ' · ' + file.sourceDate + ' · Private to this computer'));
    assert.equal(await page.locator('#edition').textContent(), 'Local edition');
    // The map has already added Malaysian places to its list. The tools still answer from the edition.
    await page.goto(url + '/#map');
    const ids = await page.evaluate(async () => (await window.editionTools.search_pois.execute({category: 'Hawker centre', limit: 10})).native.places.map(row => row.id));
    assert.ok(ids.length === 10 && ids.every(id => id.startsWith('nea-')));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No sideways scroll at ' + width);
    assert.deepEqual([errors, outside], [[], []]);
  } finally { await context.close(); }
}

const edition = await openLocal();
if (edition) {
  const {streets} = privateInputs(), api = await bindDirectory(edition);
  const expected = await Promise.all(QUESTIONS.map(([tool, args]) => api.callTool(tool, args)));
  const {server, url} = await serve({venues: ['--shared', ...(streets ? ['--streets=' + streets] : [])], port: 0});
  const browser = await chromium.launch({headless: true, args: ['--enable-unsafe-swiftshader'],
    ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})});
  try {
    await Promise.all([360, 1280].map(width => checkWidth(browser, url, edition, expected, width)));
    console.log('Local edition in the browser: ' + QUESTIONS.length + ' questions and the visible list agree with MCP at 360 px and 1280 px, and a chat link opens a Malaysian place.');
  } finally { await browser.close(); server.closeAllConnections(); await new Promise(done => server.close(done)); }
}
