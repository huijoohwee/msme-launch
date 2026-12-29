// The Prospects tab on a phone and a desktop width: a search, one business, a saved follow-up, the brief, failures and no outside request.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {localServices} from '../scripts/local-services.mjs';
import {prepareOwners} from '../scripts/owners.mjs';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {open, panel, visit} from './fixtures/page.mjs';

prepareOwners();
const edition = await fixtureEdition(), AT = [103.83, 1.285];
const shop = (id, name, extra = {}) => ({id: 'osm-node-' + id, name, category: 'cafe', tag: 'amenity:cafe', coords: [AT[0] + id / 10_000, AT[1]], phone: null, website: null, orderLink: null, social: [], openingHours: null, address: null, brand: null,
  editedOn: new Date().toISOString().slice(0, 10), checkedOn: null, url: 'https://www.openstreetmap.org/node/' + id, ...extra});
const rows = [shop(1, 'Kopi <b>One</b>', {phone: '+65 6000 0000'}), shop(2, 'Quiet Corner'), shop(3, 'Old Beans', {editedOn: '2015-01-01'}), shop(4, 'Big Chain', {brand: 'Big Chain'}),
  shop(5, 'Full House', {phone: '1', website: 'https://reviews.example/', orderLink: 'https://reviews.example/menu', social: ['Instagram'], openingHours: '24/7', address: '1 Any Street'})];
/** Stands in for the gateway's connector. down makes every search fail. held keeps one waiting. */
function fake() {
  const host = {asked: [], down: false, held: null};
  const ready = async () => { await host.held; if (host.down) throw Object.assign(Error('The OpenStreetMap search service is busy. Try again in a minute.'), {code: 'OSM_BUSINESSES_BUSY'}); };
  host.businesses = {categories: {cafe: 'Cafés', bar: 'Bars and pubs'},
    async search(query) { host.asked.push(query); await ready(); return {...query, truncated: false, businesses: query.categories[0] === 'cafe' ? rows : [], attribution: '© OpenStreetMap contributors', licence: 'ODbL', dataAsOf: '2026-12-28'}; },
    async get(id) { await ready(); return {business: rows.find(row => row.id === id) ?? null}; }};
  return host;
}
const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})}), servers = [];
try {
  const hosts = [];
  for (const width of [360, 1280]) { const host = fake(), site = await serve({edition, port: 0, services: localServices(edition, {businesses: host.businesses})}); servers.push(site.server); hosts.push([width, site.url, host]); }
  await Promise.all(hosts.map(async ([width, url, host]) => {
    const {ctx, page, errors, external} = await open(browser, url, width);
    await visit(page, url + '/#map');
    const box = page.locator('#prospects'), cards = box.locator('.prospect-card'), find = box.getByRole('button', {name: 'Find businesses'}), status = box.locator('.prospect-status');
    await panel(page).getByRole('tab', {name: 'Prospects', exact: true}).click(); await find.waitFor();
    assert.equal(host.asked.length, 0, 'nothing is searched before someone asks');
    await box.getByLabel('Around').selectOption('Bedok'); await find.click(); await cards.first().waitFor();
    assert.deepEqual(await cards.locator('strong').allTextContents(), ['Quiet Corner', 'Kopi <b>One</b>', 'Full House', 'Old Beans'], 'names are text, chains are left out and old records come last');
    assert.deepEqual(host.asked[0].categories, ['cafe']); assert.equal(host.asked[0].radiusMeters, 1000);
    assert.match(await cards.first().innerText(), /^12\s+Quiet Corner[\s\S]*Missing: website, phone number, opening hours/); assert.match(await cards.last().innerText(), /Old record\. Confirm it still trades\./);
    assert.match(await box.innerText(), /1 chain left out\.[\s\S]*The business may have it\.[\s\S]*© OpenStreetMap contributors/);
    await box.getByLabel('Missing').selectOption({label: 'No phone number'}); await find.click(); await box.getByRole('heading', {name: 'Cafés · 2'}).waitFor();

    // One business by keyboard: focus moves to its name, gaps stay questions, and Back returns to its card.
    await cards.first().focus(); await page.keyboard.press('Enter'); const title = box.getByRole('heading', {name: 'Quiet Corner', level: 2}); await title.waitFor();
    assert.equal(await title.evaluate(node => node === document.activeElement), true); assert.equal(await box.locator('.prospect-form').first().isVisible(), false);
    assert.match(await box.locator('.prospect-total').innerText(), /^12 out of 100/); assert.equal(await box.getByRole('heading', {name: 'Check these first'}).count(), 1); assert.equal(await box.getByRole('heading', {name: 'Confirmed gaps'}).count(), 0);
    const grid = box.getByRole('img', {name: /^Quiet Corner is the closest at \d+ of 25 points/}); assert.equal(await grid.locator('span').count(), 25); assert.match(await box.innerText(), /This is not a search ranking\./);

    // A confirmed answer changes the score and is kept with the note. The brief leaves the note out.
    await box.getByText('What you checked').click(); await box.locator('[data-check="website"]').selectOption('I checked: no'); await box.locator('[data-check="phone"]').selectOption('I checked: yes');
    await box.getByLabel('Stage').selectOption('Ready to contact'); await box.getByLabel('Private note').fill('Ask for Mei'); await box.getByRole('button', {name: 'Save', exact: true}).click();
    await status.getByText('Saved until npm run dev stops.').waitFor(); assert.match(await box.locator('.prospect-total').innerText(), /^29 out of 100/); assert.equal(await box.getByRole('heading', {name: 'Confirmed gaps'}).count(), 1);
    const [file] = await Promise.all([page.waitForEvent('download'), box.getByRole('button', {name: 'Download the brief'}).click()]);
    assert.equal(file.suggestedFilename(), 'quiet-corner-brief.md'); const brief = readFileSync(await file.path(), 'utf8'); assert.match(brief, /^# Quiet Corner\n/); assert.doesNotMatch(brief, /Mei|Ready to contact/);
    await box.getByRole('button', {name: 'Back'}).click(); assert.equal(await cards.first().evaluate(node => node === document.activeElement), true);
    await box.getByRole('button', {name: 'My list · 1'}).click(); await box.getByRole('heading', {name: 'Ready to contact · 1'}).waitFor(); assert.match(await cards.first().innerText(), /Ask for Mei/);
    await cards.first().click(); await box.getByRole('button', {name: 'Remove from my list'}).click(); await box.getByText('Nothing here yet.').waitFor();

    // A failure gives the reason. Leaving a slow search shows the other page at once, and the late answer never replaces it.
    await box.getByRole('button', {name: 'Find', exact: true}).click(); host.down = true; await find.click(); await status.getByText('busy. Try again in a minute').waitFor(); host.down = false;
    let release; host.held = new Promise(done => { release = done; }); await find.click(); await status.getByText('Searching…').waitFor();
    await box.getByRole('button', {name: 'My list', exact: true}).click(); release(); host.held = null; await page.waitForTimeout(300); assert.equal(await box.getByText('Nothing here yet.').isVisible(), true); assert.equal(await box.getAttribute('aria-busy'), null);
    await box.getByRole('button', {name: 'Find', exact: true}).click(); await box.getByLabel('Kind of business').selectOption('Bars and pubs'); await find.click(); await box.getByText('Nothing matches.').waitFor();

    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll at ' + width);
    const small = await box.locator(':is(button, select, summary):visible').evaluateAll(nodes => nodes.filter(node => node.getBoundingClientRect().height < 44).map(node => node.outerHTML.slice(0, 80)));
    assert.deepEqual(small, []); assert.deepEqual(errors, []); assert.deepEqual(external, [], 'the browser contacts only this computer');
    await ctx.close();
  }));
  console.log('Prospects passed at 360 and 1280 px.');
} finally { await browser.close(); for (const server of servers) { server.close(); server.closeAllConnections(); } }
