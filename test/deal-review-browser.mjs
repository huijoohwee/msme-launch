// The private deal review in the panel's Deal tab, on a phone and a desktop width: figures, repricing, evidence, the brief and no outside request.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {localServices} from '../scripts/local-services.mjs';
import {prepareOwners} from '../scripts/owners.mjs';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {panel, visit} from './fixtures/page.mjs';

prepareOwners();
const edition = await fixtureEdition();
const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})}), servers = [];
try {
  // One server for each width, so each has its own deal. They start in turn because both build the same output.
  const hosts = [];
  for (const width of [360, 1280]) { const host = await serve({edition, port: 0, services: localServices(edition)}); servers.push(host.server); hosts.push([width, host.url]); }
  await Promise.all(hosts.map(async ([width, url]) => {
    const context = await browser.newContext({viewport: {width, height: 850}, acceptDownloads: true}), page = await context.newPage(), problems = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
    context.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url + '/')) problems.push(request.url()); });
    await visit(page, url);
    const tab = name => panel(page).getByRole('tab', {name, exact: true}).click(), deal = page.locator('#deal');
    await tab('Deal'); await panel(page).getByRole('dialog', {name: 'Deal review'}).waitFor();
    // A new review is empty. The fictional example fills it.
    await deal.getByText('Not saved to a file.').waitFor(); assert.doesNotMatch(await deal.innerText(), /undefined|NaN|null/);
    await deal.getByRole('button', {name: 'Open the fictional example'}).click(); await page.locator('#deal-about').getByText('Fictional example.').waitFor();
    assert.equal(await deal.getByRole('button', {name: 'Close the example'}).isVisible(), true);
    const decision = page.locator('#deal-decision'), numbers = page.locator('#deal-numbers'), status = page.locator('#deal-status'), record = page.locator('#deal-record');
    await decision.getByText('Hold', {exact: true}).waitFor();
    assert.deepEqual(await decision.locator('li b').allTextContents(), ['Sales and margin evidence. ', 'Site tenure and assignment. ', 'Title and condition of the assets. ']);
    assert.match(await decision.innerText(), /Supported ceiling\s+Withheld/);
    assert.match(await numbers.innerText(), /28 a day[\s\S]*37 a day[\s\S]*S\$7,860/);
    assert.deepEqual(await numbers.locator('tr', {hasText: 'Payback'}).locator('td').allTextContents(), ['No payback', '15.3 months', '4.9 months']);

    assert.doesNotMatch(await deal.innerText(), /undefined|NaN|null/);
    assert.equal(await page.locator('#deal-inputs :invalid:not(fieldset)').count(), 0, 'the saved deal fills its own form');
    const rent = page.locator('#deal-inputs').getByRole('group', {name: 'Rent'}).getByLabel('A month', {exact: true});
    await rent.fill('1000'); await page.getByRole('button', {name: 'Try without saving'}).click();
    await page.locator('#deal-draft').getByText('S$455').waitFor();
    assert.match(await page.locator('#deal-about').innerText(), /Revision 1\./, 'a draft saves nothing');
    await page.getByRole('button', {name: 'Save as a new revision'}).click(); await status.getByText('Saved as revision 2.').waitFor();
    assert.match(await page.locator('#deal-last').innerText(), /S\$655\s+S\$455/);

    assert.equal(await page.evaluate(() => document.activeElement.id), 'deal-h-last');
    const costs = page.locator('#deal-inputs').getByRole('group', {name: 'Rent'});
    await costs.getByLabel('Later, a month').fill('1300');
    assert.equal(await costs.getByLabel('Starting in month').evaluate(node => node.validity.valueMissing), true, 'a later rent needs its month');
    await costs.getByLabel('Starting in month').fill('7'); await page.getByRole('button', {name: 'Try without saving'}).click();
    // Six months at S$455 and six at S$155.
    await page.locator('#deal-draft').getByText('S$3,660').waitFor();
    await costs.getByLabel('Later, a month').fill(''); await costs.getByLabel('Starting in month').fill('');
    // The same sales from footfall and conversion. Fields for the other method are hidden and skipped.
    const kiosk = page.locator('#deal-inputs').getByRole('group', {name: 'Sales channel'});
    await kiosk.getByLabel('How you estimate sales').selectOption('traffic');
    assert.equal(await kiosk.getByLabel('Sales a day, base').isVisible(), false);
    for (const [name, value] of [['People a day, low', 800], ['People a day, base', 1000], ['People a day, high', 1250], ['Of those, buy %, low', 2.5], ['Of those, buy %, base', 3.5], ['Of those, buy %, high', 4]]) await kiosk.getByLabel(name).fill(String(value));
    await kiosk.getByText('about 20, 35, 50 sales a day').waitFor();
    await page.getByRole('button', {name: 'Save as a new revision'}).click(); await status.getByText('Saved as revision 3.').waitFor();
    // Rent is now S$1,000, so break-even is 31 a day: 886 people at 3.5%, or 3.1% of 1,000.
    await numbers.getByText('Break-even needs 886 people a day at 3.5%, or 3.1% buying at 1,000 people a day.').waitFor();
    assert.match(await numbers.innerText(), /still needs settled sales/); assert.equal(await kiosk.getByLabel('People a day, base').inputValue(), '1000');
    assert.equal(await page.locator('#deal-inputs :invalid:not(fieldset)').count(), 0);
    // Half-finished inputs survive a record being added, and are not saved with it.
    await rent.fill('1234');
    const site = page.locator('#deal-conditions details', {hasText: 'Site tenure and assignment'});
    await site.locator('summary').focus(); await page.keyboard.press('Enter');
    await site.getByRole('button', {name: 'Add a record'}).click();
    assert.equal(await record.getByLabel('Condition').inputValue(), 'site');
    await record.getByLabel('Who it comes from').selectOption('landlord');
    await record.getByLabel('What was seen or said').fill('Said a transfer <b>should</b> be fine.');
    await record.getByRole('button', {name: 'Add record'}).click(); await status.getByText('Added site-1').waitFor();
    assert.match(await site.innerText(), /verbal assurance and nothing in writing/);
    assert.match(await site.innerText(), /<b>should<\/b>/, 'notes are shown as text');
    assert.equal(await rent.inputValue(), '1234'); assert.match(await numbers.innerText(), /S\$2,800/);
    // A visit to another tab keeps them too.
    await tab('Info'); await tab('Deal'); assert.equal(await rent.inputValue(), '1234');
    await page.getByRole('button', {name: 'Try without saving'}).click(); await page.locator('#deal-draft').getByText('S$221').waitFor();
    await page.locator('#deal-inputs').getByLabel('Your cap').fill('-5'); await page.getByRole('button', {name: 'Save as a new revision'}).click();
    assert.match(await page.locator('#deal-about').innerText(), /Revision 4\./, 'an impossible value is not saved');
    await page.locator('#deal-inputs').getByLabel('Your cap').fill('');
    await record.getByLabel('What kind').selectOption('observation');
    assert.equal(await record.getByLabel('Observed from').isVisible(), true);
    await record.getByLabel('Who it comes from').selectOption('independent'); await record.getByLabel('Observed from').fill('2026-12-20T12:00'); await record.getByLabel('Observed to').fill('2026-12-20T12:30');
    await record.getByLabel('People counted, if any').fill('40'); await record.getByLabel('Of those, how many bought').fill('3');
    await record.getByRole('button', {name: 'Add record'}).click(); await status.getByText('Added cash-1').waitFor();
    await page.locator('#deal-conditions').getByText('40 counted, 3 bought (7.5%)').waitFor();

    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Download brief'}).click()]);
    const words = await readFile(await file.path(), 'utf8');
    assert.match(words, /\*\*Hold\*\*[\s\S]*`site-1`.*details kept private/); assert.doesNotMatch(words, /should/);
    assert.equal(words, await page.locator('#deal-brief').textContent(), 'the preview is the file');

    // Once the bank confirms the sales, the page stops asking for settled sales and still calls the figures an estimate.
    await record.getByLabel('What kind').selectOption('document'); await record.getByLabel('Who it comes from').selectOption('bank'); await record.getByLabel(/confirmed/i).check();
    await record.getByRole('button', {name: 'Add record'}).click(); await status.getByText('Added cash-2').waitFor();
    assert.match(await numbers.innerText(), /still needs settled sales/, 'a record without the sales period is not enough');
    const inputs = page.locator('#deal-inputs'); await rent.fill('1000');
    await inputs.getByLabel('I have settled sales for a full period').check(); await inputs.getByLabel('Months covered').fill('3');
    await inputs.getByLabel('Money received').fill('15750'); await inputs.getByLabel(/^Recorded sales/).fill('15750');
    await page.getByRole('button', {name: 'Save as a new revision'}).click(); await numbers.getByText('Settled sales match 3.5% buying at your base footfall.').waitFor();
    assert.match(await numbers.innerText(), /These sales are an estimate\./); assert.doesNotMatch(await numbers.innerText(), /still needs settled sales/);

    assert.equal(await deal.locator('.wide').evaluateAll(nodes => nodes.some(node => node.scrollWidth > node.clientWidth)), false, 'every column is visible at ' + width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll at ' + width);
    const small = await deal.locator(':is(button, input, select, summary):visible').evaluateAll(nodes => nodes.filter(node => (node.closest('label') ?? node).getBoundingClientRect().height < 44).map(node => node.outerHTML.slice(0, 80)));
    await deal.getByRole('button', {name: 'Close the example'}).click(); await page.locator('#deal-about').getByText('Revision 1. Not saved to a file.').waitFor();
    assert.deepEqual(small, []); assert.deepEqual(problems, []);
    await context.close();
  }));
  console.log('Deal review passed at 360 and 1280 px.');
} finally { await browser.close(); for (const server of servers) { server.close(); server.closeAllConnections(); } }
