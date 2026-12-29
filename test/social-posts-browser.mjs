// The Social tab on a phone and a desktop width: the ranked grid, one post's details, clips that preview by themselves, a place search from its listing, failures and no outside request.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {localServices} from '../scripts/local-services.mjs';
import {prepareOwners} from '../scripts/owners.mjs';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {card, open, panel, visit} from './fixtures/page.mjs';

prepareOwners();
const edition = await fixtureEdition(), row = edition.listings.find(item => item.coords);
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const names = [{label: 'Bluesky', network: 'bluesky', status: 'ok'}, {label: 'Mastodon', network: 'mastodon', status: 'ok'}];
const made = (index, reactions, extra = {}) => ({id: 'post-' + index, network: index % 2 ? 'mastodon' : 'bluesky', url: 'https://social.example/' + index, text: 'Post <b>' + index + '</b> about lunch',
  author: {name: 'Writer ' + index, handle: '@w' + index}, postedAt: new Date(Date.UTC(2026, 10, index + 1)).toISOString(), likes: reactions, reposts: 0, replies: 0, reactions,
  picture: {url: 'https://social.example/' + index + '.png', kind: 'photo', alt: ''}, clip: null, ...extra});
let film;
/** A short silent clip, drawn here so no media file is kept in the repository. */
async function record(browser) {
  const page = await browser.newPage();
  const bytes = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), {width: 48, height: 64}), pen = canvas.getContext('2d'), parts = [];
    const recorder = new MediaRecorder(canvas.captureStream(20), {mimeType: 'video/webm;codecs=vp8'});
    recorder.ondataavailable = event => parts.push(event.data);
    const done = new Promise(resolve => { recorder.onstop = resolve; }); recorder.start();
    for (let step = 0; step < 12; step++) { pen.fillStyle = step % 2 ? '#c00' : '#0a0'; pen.fillRect(0, 0, 48, 64); await new Promise(next => setTimeout(next, 50)); }
    recorder.stop(); await done;
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
  });
  await page.close(); return Uint8Array.from(bytes);
}
/** Stands in for the gateway's connector. down makes every network fail. held keeps a search waiting. */
function fake() {
  const host = {asked: [], played: [], down: false, held: null};
  host.connector = {
    async search(query) {
      host.asked.push(query); await host.held;
      if (host.down) return {posts: [], networks: names.map(item => ({...item, status: 'unavailable'}))};
      if (query.pictured) return {posts: [358300, 153100, 101000, 70300, 694, 1].map((count, index) => made(index, count, [0, 1, 3].includes(index) ? {clip: {url: 'https://social.example/' + index + '.mp4'}} : {})), networks: names};
      return {posts: [made(0, 7, {picture: null}), made(1, 2)], networks: names};
    },
    async thumbnail(url) { if (url.endsWith('/5.png')) throw Error('gone'); return {type: 'image/png', bytes: pixel}; },
    async clip(url) { host.played.push(url); if (url.endsWith('/1.mp4')) throw Error('gone'); return {type: 'video/webm', status: 200, length: film.length, contentRange: null, body: new Response(film).body}; },
    links: text => [{label: 'TikTok', url: 'https://social.example/?q=' + encodeURIComponent(text)}], mentions: () => false, hashtag: tag => tag.toLowerCase().replaceAll(' ', ''),
  };
  return host;
}
const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'})}), servers = [];
try {
  film = await record(browser);
  const hosts = [];
  for (const width of [360, 1280]) { const social = fake(), host = await serve({edition, port: 0, services: localServices(edition, {social: social.connector})}); servers.push(host.server); hosts.push([width, host.url, social]); }
  await Promise.all(hosts.map(async ([width, url, social]) => {
    const {ctx, page, errors, external} = await open(browser, url, width);
    await visit(page, url + '/#map');
    const tab = name => panel(page).getByRole('tab', {name, exact: true}).click(), box = page.locator('#social'), tiles = box.locator('.agentic-collection > li:not([aria-hidden], [data-agentic-collection-detail])'), counts = tiles.locator('.agentic-collection-trailing');
    assert.equal(social.asked.length, 0, 'nothing is searched before the tab opens');
    await tab('Social'); await panel(page).getByRole('dialog', {name: 'Social posts'}).waitFor();
    await tiles.first().waitFor();
    assert.deepEqual(await counts.allTextContents(), ['358.3K', '153.1K', '101K', '70.3K', '694', '1']);
    assert.equal(await tiles.locator('[data-emphasis="strong"]').count(), 3);
    assert.match(await box.locator('.social-status').innerText(), /^6 posts from the last 30 days · 3 with 100K or more reactions$/);
    assert.equal(social.asked.length, 1); assert.equal(social.asked[0].queries.some(item => item.phrase), false, 'opening the tab names no place');
    assert.equal(await box.getByRole('button', {name: 'Singapore', exact: true}).getAttribute('aria-pressed'), 'true');
    assert.match(await box.locator(':scope > p').last().innerText(), /^Sent to Bluesky: “singapore hawker”.* and “singapore cafe”\. Sent to Mastodon: #singaporefood.*\. Each network also sees/);
    // Tiles stand upright, in at least three columns, and a picture that is gone leaves its words.
    const shape = await tiles.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()).map(({x, y, width: w, height: h}) => [Math.round(x), Math.round(y), w / h]));
    assert.ok(shape.filter(([, y]) => y === shape[0][1]).length >= 3, 'columns at ' + width); assert.ok(shape.every(([,, ratio]) => Math.abs(ratio - .75) < .02));
    // The shared tokens decide the gap and the corners.
    assert.deepEqual(await tiles.first().evaluate(node => [getComputedStyle(node.parentElement).gap, getComputedStyle(node.firstElementChild).borderRadius]), ['8px', '6px']);

    // Clips preview without a click, muted and looping. One that cannot play leaves its picture. The button stops and starts them.
    const clip = tiles.first().locator('video'), still = () => box.locator('video').evaluateAll(nodes => nodes.map(node => node.paused));
    await tiles.first().locator('video[data-agentic-preview="ready"]').waitFor();
    assert.deepEqual(await clip.evaluate(node => [node.muted, node.loop, node.controls, node.paused]), [true, true, false, false]);
    await tiles.nth(1).locator('video').waitFor({state: 'detached'}); assert.equal(await tiles.nth(1).locator('img').count(), 1);
    await box.getByRole('button', {name: 'Pause previews'}).click(); assert.deepEqual(await still(), [true, true]);
    await box.getByRole('button', {name: 'Play previews'}).click(); await page.waitForFunction(() => !document.querySelector('#social video').paused);
    await tiles.nth(5).scrollIntoViewIfNeeded(); await tiles.nth(5).locator('.agentic-collection-title').waitFor();

    // One post opens beneath its picture, as text, and closes again.
    const second = tiles.nth(1).getByRole('button'); await second.focus(); await page.keyboard.press('Enter');
    const detail = box.locator('.social-detail'); await detail.waitFor();
    assert.match(await detail.innerText(), /Writer 1 @w1[\s\S]*Post <b>1<\/b> about lunch[\s\S]*2 Nov 2026 · 153\.1K likes · 0 reposts · 0 replies/);
    const out = detail.getByRole('link', {name: 'Open on social.example'});
    assert.deepEqual([await out.getAttribute('target'), await out.getAttribute('rel')], ['_blank', 'noopener noreferrer']);
    assert.equal(await second.getAttribute('aria-expanded'), 'true');
    await tiles.first().getByRole('button').click(); assert.equal(await detail.count(), 1, 'one post is open at a time');
    await tiles.first().getByRole('button').click(); assert.equal(await detail.count(), 0);
    await box.getByRole('button', {name: 'Newest first'}).click(); assert.equal(await counts.first().innerText(), '1');
    await box.getByRole('button', {name: 'Most reactions first'}).click(); assert.equal(await counts.first().innerText(), '358.3K');

    // A listing's button searches for that place. A return to the tab asks nothing again.
    await tab('Listings'); await card(page, row.id).locator('.preview-button').first().click();
    await page.locator('#listing').getByRole('button', {name: 'Social posts'}).click();
    await box.locator('.social-status').getByText('2 posts from the past year').waitFor();
    assert.equal(social.asked.length, 2); assert.equal(social.asked[1].queries[0].phrase, row.name);
    assert.equal(await box.getByRole('button', {name: row.name, exact: true}).getAttribute('aria-pressed'), 'true');
    assert.match(await tiles.first().innerText(), /Post <b>0<\/b> about lunch/, 'a post without a picture shows its words');
    await tiles.first().getByRole('button').click(); assert.match(await detail.innerText(), /matches the name only/); assert.equal(await detail.getByRole('link', {name: 'Open on Bluesky'}).count(), 1);
    await tab('Info'); await tab('Social'); await tiles.first().waitFor(); assert.equal(social.asked.length, 2);
    assert.equal(await box.getByRole('button', {name: /previews$/}).count(), 0, 'no clip, no button');

    // A failure gives the reason, and choosing the country again retries it.
    social.down = true; await box.getByRole('button', {name: 'Malaysia', exact: true}).click();
    await box.locator('.social-status').getByText('Bluesky and Mastodon did not answer.').waitFor(); assert.equal(await tiles.count(), 0);
    social.down = false; await box.getByRole('button', {name: 'Malaysia', exact: true}).click(); await tiles.first().waitFor();
    assert.equal(social.asked.length, 4);

    // Leaving a slow search for a view already loaded shows that view at once, and the late answer never replaces it.
    await tab('Listings'); const other = edition.listings.find(item => item.coords && item.id !== row.id);
    let release; social.held = new Promise(done => { release = done; });
    await card(page, other.id).locator('.preview-button').first().click(); await page.locator('#listing').getByRole('button', {name: 'Social posts'}).click();
    await box.locator('.social-status').getByText('Searching for posts…').waitFor(); assert.equal(await box.getAttribute('aria-busy'), 'true');
    await box.getByRole('button', {name: 'Singapore', exact: true}).click(); await tiles.nth(5).waitFor();
    assert.equal(await box.getAttribute('aria-busy'), null); release(); social.held = null; await page.waitForTimeout(300);
    assert.equal(await tiles.count(), 6); assert.equal(await box.getAttribute('aria-busy'), null);

    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll at ' + width);
    const small = await box.locator(':is(button, a):visible').evaluateAll(nodes => nodes.filter(node => node.getBoundingClientRect().height < 44).map(node => node.outerHTML.slice(0, 80)));
    assert.deepEqual(small, []); assert.deepEqual(errors, []); assert.deepEqual(external, [], 'the browser contacts only this computer');
    // Less motion means no clip plays, or is fetched, until it is asked for.
    const calm = await ctx.newPage(); await calm.emulateMedia({reducedMotion: 'reduce'}); const before = social.played.length;
    await visit(calm, url + '/#map'); await panel(calm).getByRole('tab', {name: 'Social', exact: true}).click();
    const play = calm.locator('#social').getByRole('button', {name: 'Play previews'}); await play.waitFor(); await calm.waitForTimeout(300);
    assert.equal(social.played.length, before); await play.click(); await calm.locator('#social video[data-agentic-preview="ready"]').first().waitFor();
    await ctx.close();
  }));
  console.log('Social posts passed at 360 and 1280 px.');
} finally { await browser.close(); for (const server of servers) { server.close(); server.closeAllConnections(); } }
