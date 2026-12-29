// The three-minute demo played in the panel's Chat tab, on a phone and a desktop width (V6).
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {localServices} from '../scripts/local-services.mjs';
import {prepareOwners} from '../scripts/owners.mjs';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {panel, selected, visit} from './fixtures/page.mjs';

prepareOwners();
const edition = await fixtureEdition();
const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})});
const servers = [];
try {
  // One server for each width, so each has its own chat. They start in turn because both build the same output.
  const hosts = [];
  for (const width of [360, 1280]) { const host = await serve({edition, port: 0, services: localServices(edition)}); servers.push(host.server); hosts.push([width, host.url]); }
  await Promise.all(hosts.map(async ([width, url]) => {
    const context = await browser.newContext({viewport: {width, height: 850}}), page = await context.newPage(), problems = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
    context.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url + '/')) problems.push(request.url()); });
    await visit(page, url);
    assert.deepEqual(await panel(page).getByRole('tab').allTextContents(), ['Listings', 'Shortlist', 'Social', 'Chat', 'Tools', 'Prospects', 'Deal', 'Info']);
    await panel(page).getByRole('tab', {name: 'Chat', exact: true}).click();
    await panel(page).getByRole('dialog', {name: 'Chat'}).waitFor();
    const records = page.locator('#chat-records > summary'); await records.click();
    const log = page.locator('#chat-log'), tap = name => log.getByRole('button', {name}).last().click();
    const say = async words => { await page.getByRole('textbox', {name: 'Message'}).fill(words); await page.keyboard.press('Enter'); };
    await say('What’s near me?'); await tap('Send location');
    await log.getByText('You are in Bukit Merah').waitFor();
    await tap(/^Common Loaf/); await tap('Walk from here');
    await log.getByText(/Paper Harbour, 667 m, about 9 min/).waitFor();
    await page.getByRole('button', {name: 'Send last message again'}).click();
    await log.getByText('Repeated message recognised. No second reply.').waitFor();
    assert.equal(await page.locator('#chat-outgoing details').count(), 4);
    // The map link stays in this page. On a phone the panel makes way for the map, and the chat is still there afterwards.
    await tap('Show on map'); await log.getByRole('link', {name: 'Open the map'}).click();
    await selected(page).getByText('Common Loaf').first().waitFor();
    assert.match(page.url(), /#map\?.*listing=common-loaf/); assert.equal(context.pages().length, 1);
    assert.equal(await panel(page).isVisible(), width > 768);
    if (width <= 768) { await page.getByRole('button', {name: 'Listings', exact: true}).click(); await panel(page).getByRole('tab', {name: 'Chat', exact: true}).click(); }
    await log.getByRole('link', {name: 'Open the map'}).waitFor();
    const resume = page.getByRole('button', {name: 'Return to automatic'}); assert.equal(await resume.isDisabled(), true);
    await tap('Ask a person'); await log.getByText(/A curator will reply here/).waitFor();
    const answer = page.getByRole('textbox', {name: 'Answer'});
    await answer.fill('Yes, from 8 am.'); await answer.press('Enter');
    await log.getByText('Answered by a curator').waitFor();
    // "Stop" ends a chat a curator is handling: one confirmation, no way to answer or resume, and silence until "start".
    assert.equal(await resume.isDisabled(), false);
    await say('Is there parking?'); await log.getByText('A person is handling this chat.').waitFor();
    await say('stop'); await log.getByText(/^Stopped\. You won’t get more automatic answers/).waitFor();
    await page.locator('#chat-queue').getByText('Chat stopped').first().waitFor();
    assert.deepEqual([await resume.isDisabled(), await answer.count()], [true, 0]);
    const sent = await page.locator('#chat-outgoing details').count();
    await say('hello?'); await log.getByText('No reply sent. Automatic answers are off.').waitFor();
    assert.equal(await page.locator('#chat-outgoing details').count(), sent);
    await say('start'); await log.getByText(/Find a place near you or in an area/).last().waitFor();
    await page.waitForFunction(count => document.querySelectorAll('#chat-outgoing details').length === count, sent + 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll at ' + width);
    assert.ok((await page.locator('#chat button:visible, #chat input:visible').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height))).every(height => height >= 44));
    // The Tools tab shows what an agent connected to the same address would see.
    await panel(page).getByRole('tab', {name: 'Tools', exact: true}).click();
    const tools = page.locator('#agent-tools'); await tools.getByText('8 tools. Open one to try it.').waitFor();
    assert.equal(await tools.locator('.tools-address code').textContent(), url + '/mcp');
    const poi = tools.locator('.tools-list > details').filter({has: page.locator('summary code', {hasText: /^get_poi$/})}); await poi.locator('summary').click();
    await poi.getByRole('button', {name: 'Run'}).click();
    assert.equal(await poi.locator('pre').isVisible(), false, 'a required field stops an empty run');
    await poi.getByLabel('id (required)').fill('common-loaf'); await poi.getByRole('button', {name: 'Run'}).click();
    await poi.locator('pre').getByText(/"Common Loaf"/).waitFor();
    const search = tools.locator('.tools-list > details').filter({has: page.locator('summary code', {hasText: /^search_pois$/})}); await search.locator('summary').click();
    await search.getByLabel('point').fill('103.83, 1.285'); await search.getByLabel('limit').fill('2'); await search.getByRole('button', {name: 'Run'}).click();
    await search.getByText('The answer an agent receives:').waitFor();
    assert.equal(JSON.parse(await search.locator('pre').textContent()).native.places.length, 2);
    await search.getByLabel('point').fill('here'); await search.getByRole('button', {name: 'Run'}).click();
    await search.locator('pre').waitFor({state: 'hidden'});
    await search.getByText('point needs numbers separated by commas.').waitFor();
    // The answer is still there after a visit to the chat.
    await panel(page).getByRole('tab', {name: 'Chat', exact: true}).click(); await panel(page).getByRole('tab', {name: 'Tools', exact: true}).click();
    assert.equal(await poi.locator('pre').isVisible(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll with the tools open at ' + width);
    assert.deepEqual(problems, []);
    await context.close();
  }));
  console.log('Place chat demo and agent tools passed at 360 and 1280 px.');
} finally { await browser.close(); for (const server of servers) { server.close(); server.closeAllConnections(); } }
