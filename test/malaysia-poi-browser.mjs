import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.mjs';

const owned = process.env.MSME_PREVIEW_URL ? null : await serve({venues:['--shared'], dev:true, port:0});
const url = process.env.MSME_PREVIEW_URL || owned.url;
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH, headless:true});
try {
  const page = await browser.newPage({viewport:{width:1044,height:953}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '/#map');
  await page.getByRole('button', {name:/^Area/}).first().click();
  const menu = page.locator('.toolbar-area-menu');
  await menu.getByRole('menuitem', {name:'Malaysia',exact:true}).click();
  await menu.getByRole('menuitem', {name:'Pahang',exact:true}).click();
  await menu.getByText('All Pahang', {exact:true}).click();
  await page.getByText(/[1-9]\d* Malaysian POIs shown in this view/).waitFor({timeout:45000});
  const pins = page.locator('.agentic-map-marker[data-id^="osm-"]');
  assert.ok(await pins.count(), 'Malaysian POIs are present on the map');
  assert.ok(await page.locator('.agentic-map-marker--group:visible').count(), 'Nearby POIs are grouped');
  const target = await pins.evaluateAll(nodes => nodes.find(node => {
    const r = node.getBoundingClientRect(), hit = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
    return r.width && r.height && hit?.closest('[data-id]') === node;
  })?.dataset.id);
  assert.ok(target, 'A Malaysian POI is reachable on the map');
  await page.locator('.agentic-map-marker[data-id="' + target + '"]').click();
  await page.locator('.agentic-map-selection-actions').getByRole('button', {name:/Save/}).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('msme-launch.malaysia-selected-pois')));
  assert.ok(saved.some(row => row.id === target), 'Saved POI persists on the device');
  await page.reload();
  await page.getByRole('button', {name:/^Shortlist/}).first().click();
  assert.ok(await page.getByText(saved.find(row => row.id === target).name, {exact:true}).count(), 'Saved POI is restored');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.context().setOffline(true);
  await page.goto(url + '/#map');
  await page.getByRole('button', {name:/^Area/}).first().click();
  await page.locator('.toolbar-area-menu').getByRole('menuitem', {name:'Malaysia',exact:true}).click();
  await page.locator('.toolbar-area-menu').getByRole('menuitem', {name:'Pahang',exact:true}).click();
  await page.locator('.toolbar-area-menu').getByText('All Pahang', {exact:true}).click();
  await page.getByText(/[1-9]\d* Malaysian POIs shown in this view/).waitFor({timeout:30000});
  assert.ok(await page.locator('.agentic-map-marker[data-id^="osm-"]').count(), 'Offline overview shows POIs');
  const mobileBrowser = await chromium.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--disable-webgl']});
  try {
    const mobile = await mobileBrowser.newPage({viewport:{width:390,height:844}, hasTouch:true});
    await mobile.goto(url + '/#map');
    await mobile.getByRole('button', {name:/^Area/}).first().click();
    const areas = mobile.locator('.toolbar-area-menu');
    await areas.getByRole('menuitem', {name:'Malaysia',exact:true}).click();
    await areas.getByRole('menuitem', {name:'Pahang',exact:true}).click();
    await areas.getByText('All Pahang', {exact:true}).click();
    await mobile.locator('[data-place-id^="osm-"]').first().waitFor({state:'attached', timeout:30000});
    assert.ok(await mobile.locator('[data-place-id^="osm-"]').count(), 'Mobile SVG map shows POIs');
  } finally { await mobileBrowser.close(); }
  assert.deepEqual(errors, []);
  console.log('Malaysian map markers and device shortlist verified');
} finally {
  await browser.close();
  if (owned) await new Promise(resolve => owned.server.close(resolve));
}
