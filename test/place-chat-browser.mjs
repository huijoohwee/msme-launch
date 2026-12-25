// The three-minute demo played on the rehearsal page, on a phone and a desktop width (V6).
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createRehearsal, loadChannel, servePlaceChat} from '../scripts/place-chat.mjs';
import {prepareOwners} from '../scripts/owners.mjs';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';

prepareOwners();
const channel = await loadChannel(), edition = await fixtureEdition(), map = await serve({edition, port: 0});
const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})});
const servers = [map.server];
try {
  await Promise.all([360, 1280].map(async width => {
    const {server, url} = await servePlaceChat(await createRehearsal({channel, edition, mapBase: map.url}), {port: 0});
    servers.push(server);
    const context = await browser.newContext({viewport: {width, height: 850}}), page = await context.newPage(), problems = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
    context.on('request', request => { if (/^https?:/.test(request.url()) && ![url, map.url].some(base => request.url().startsWith(base + '/'))) problems.push(request.url()); });
    await page.goto(url);
    const log = page.locator('#log'), tap = name => log.getByRole('button', {name}).last().click();
    const say = async words => { await page.getByRole('textbox', {name: 'Message'}).fill(words); await page.keyboard.press('Enter'); };
    await say('What’s near me?'); await tap('Send location');
    await log.getByText('You are in Bukit Merah').waitFor();
    await tap(/^Common Loaf/); await tap('Walk from here');
    await log.getByText(/Paper Harbour, 667 m, about 9 min/).waitFor();
    await page.getByRole('button', {name: 'Send last message again'}).click();
    await log.getByText('Repeated message recognised. No second reply.').waitFor();
    assert.equal(await page.locator('#outgoing details').count(), 4);
    await tap('Show on map');
    const [mapPage] = await Promise.all([context.waitForEvent('page'), log.getByRole('link', {name: 'Open the map'}).click()]);
    await mapPage.getByText('Common Loaf').first().waitFor();
    assert.match(mapPage.url(), /#map\?.*listing=common-loaf/); await mapPage.close();
    const resume = page.getByRole('button', {name: 'Return to automatic'}); assert.equal(await resume.isDisabled(), true);
    await tap('Ask a person'); await log.getByText(/A curator will reply here/).waitFor();
    const answer = page.getByRole('textbox', {name: 'Answer'});
    assert.ok(await page.locator('#queue tbody td').first().evaluate(cell => cell.clientWidth) >= 90, 'the question is readable at ' + width);
    await answer.fill('Yes, from 8 am.'); await answer.press('Enter');
    await log.getByText('Answered by a curator').waitFor();
    // "Stop" ends a chat a curator is handling: one confirmation, no way to answer or resume, and silence until "start".
    assert.equal(await resume.isDisabled(), false);
    await say('Is there parking?'); await log.getByText('A person is handling this chat.').waitFor();
    await say('stop'); await log.getByText(/^Stopped\. You won’t get more automatic answers/).waitFor();
    await page.locator('#queue').getByText('Chat stopped').first().waitFor();
    assert.deepEqual([await resume.isDisabled(), await answer.count()], [true, 0]);
    const sent = await page.locator('#outgoing details').count();
    await say('hello?'); await log.getByText('No reply sent. Automatic answers are off.').waitFor();
    assert.equal(await page.locator('#outgoing details').count(), sent);
    await say('start'); await log.getByText(/Find a place near you or in an area/).last().waitFor();
    await page.waitForFunction(count => document.querySelectorAll('#outgoing details').length === count, sent + 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll at ' + width);
    assert.ok((await page.locator('button:visible, input:visible').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height))).every(height => height >= 44));
    assert.deepEqual(problems, []);
    await context.close();
  }));
  console.log('Place chat demo passed at 360 and 1280 px.');
} finally { await browser.close(); for (const server of servers) { server.close(); server.closeAllConnections(); } }
