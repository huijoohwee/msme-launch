// The private deal form on a phone and a desktop width: figures, repricing, evidence, the brief and no outside request.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {openDossier, sampleDeal, serveDeal} from '../scripts/deal-review.mjs';

const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})}), servers = [];
try {
  await Promise.all([360, 1280].map(async width => {
    const {server, url} = await serveDeal(await openDossier(null, {start: sampleDeal}), {port: 0}); servers.push(server);
    const context = await browser.newContext({viewport: {width, height: 850}, acceptDownloads: true}), page = await context.newPage(), problems = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
    context.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url + '/')) problems.push(request.url()); });
    await page.goto(url);
    const decision = page.locator('#decision'), numbers = page.locator('#numbers'), status = page.locator('#status'), record = page.locator('#record');
    await decision.getByText('Hold', {exact: true}).waitFor();
    assert.deepEqual(await decision.locator('li b').allTextContents(), ['Sales and margin evidence. ', 'Site tenure and assignment. ', 'Title and condition of the assets. ']);
    assert.match(await decision.innerText(), /Supported ceiling\s+Withheld/);
    assert.match(await numbers.innerText(), /28 a day[\s\S]*37 a day[\s\S]*S\$7,860/);
    assert.deepEqual(await numbers.locator('tr', {hasText: 'Payback'}).locator('td').allTextContents(), ['No payback', '15.3 months', '4.9 months']);

    assert.doesNotMatch(await page.locator('main').innerText(), /undefined|NaN|null/);
    assert.equal(await page.locator('#inputs :invalid:not(fieldset)').count(), 0, 'the saved deal fills its own form');
    const rent = page.locator('#inputs').getByRole('group', {name: 'Rent'}).getByLabel('A month', {exact: true});
    await rent.fill('1000'); await page.getByRole('button', {name: 'Try without saving'}).click();
    await page.locator('#draft').getByText('S$455').waitFor();
    assert.match(await page.locator('#about').innerText(), /Revision 1\./, 'a draft saves nothing');
    await page.getByRole('button', {name: 'Save as a new revision'}).click(); await status.getByText('Saved as revision 2.').waitFor();
    assert.match(await page.locator('#last').innerText(), /S\$655\s+S\$455/);

    assert.equal(await page.evaluate(() => document.activeElement.id), 'h-last');
    const costs = page.locator('#inputs').getByRole('group', {name: 'Rent'});
    await costs.getByLabel('Later, a month').fill('1300');
    assert.equal(await costs.getByLabel('Starting in month').evaluate(node => node.validity.valueMissing), true, 'a later rent needs its month');
    await costs.getByLabel('Starting in month').fill('7'); await page.getByRole('button', {name: 'Try without saving'}).click();
    // Six months at S$455 and six at S$155.
    await page.locator('#draft').getByText('S$3,660').waitFor();
    await costs.getByLabel('Later, a month').fill(''); await costs.getByLabel('Starting in month').fill('');
    // Half-finished inputs survive a record being added, and are not saved with it.
    await rent.fill('1234');
    const site = page.locator('#conditions details', {hasText: 'Site tenure and assignment'});
    await site.locator('summary').focus(); await page.keyboard.press('Enter');
    await site.getByRole('button', {name: 'Add a record'}).click();
    assert.equal(await record.getByLabel('Condition').inputValue(), 'site');
    await record.getByLabel('Who it comes from').selectOption('landlord');
    await record.getByLabel('What was seen or said').fill('Said a transfer <b>should</b> be fine.');
    await record.getByRole('button', {name: 'Add record'}).click(); await status.getByText('Added site-1').waitFor();
    assert.match(await site.innerText(), /verbal assurance and nothing in writing/);
    assert.match(await site.innerText(), /<b>should<\/b>/, 'notes are shown as text');
    assert.equal(await rent.inputValue(), '1234'); assert.match(await numbers.innerText(), /S\$2,800/);
    await page.getByRole('button', {name: 'Try without saving'}).click(); await page.locator('#draft').getByText('S$221').waitFor();
    await page.locator('#inputs').getByLabel('Your cap').fill('-5'); await page.getByRole('button', {name: 'Save as a new revision'}).click();
    assert.match(await page.locator('#about').innerText(), /Revision 3\./, 'an impossible value is not saved');
    await page.locator('#inputs').getByLabel('Your cap').fill('');
    await record.getByLabel('What kind').selectOption('observation');
    assert.equal(await record.getByLabel('Observed from').isVisible(), true);

    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Download brief'}).click()]);
    const words = await readFile(await file.path(), 'utf8');
    assert.match(words, /\*\*Hold\*\*[\s\S]*`site-1`.*details kept private/); assert.doesNotMatch(words, /should/);
    assert.equal(words, await page.locator('#brief').textContent(), 'the preview is the file');

    assert.equal(await page.locator('.wide').evaluateAll(nodes => nodes.some(node => node.scrollWidth > node.clientWidth)), false, 'every column is visible at ' + width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll at ' + width);
    const small = await page.locator(':is(button, input, select, summary):visible').evaluateAll(nodes => nodes.filter(node => (node.closest('label') ?? node).getBoundingClientRect().height < 44).map(node => node.outerHTML.slice(0, 80)));
    assert.deepEqual(small, []); assert.deepEqual(problems, []);
    await context.close();
  }));
  console.log('Deal review passed at 360 and 1280 px.');
} finally { await browser.close(); for (const server of servers) { server.close(); server.closeAllConnections(); } }
