import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.mjs';
import {ownerFile} from '../scripts/owners.mjs';

const owned = process.env.MSME_PREVIEW_URL ? null : await serve({venues:['--shared'], dev:true, port:0});
const url = process.env.MSME_PREVIEW_URL || owned.url;
async function verifySharedCards(page) {
  const cards = await page.locator('#results .row').evaluateAll(nodes => nodes.map(card => {
    const target = card.getAttribute('data-selection-target');
    const preview = card.querySelector('.listing-preview'), category = card.querySelector('.listing-meta .tag');
    return {target, valid:Boolean(target && preview instanceof HTMLButtonElement && preview.type === 'button' &&
      preview.querySelector('.shop-mark') && preview.getAttribute('data-selection-target') === target + '.mark' &&
      category?.getAttribute('data-selection-target') === target + '.category')};
  }));
  assert.ok(cards.length > 0, 'Listing cards are present');
  assert.ok(cards.every(card => card.valid), 'Every card uses the shared preview and category targets');
  assert.equal(new Set(cards.map(card => card.target)).size, cards.length, 'Card targets are unique');
}
async function verifySelectableTitle(browser) {
  const page = await browser.newPage({viewport:{width:1044,height:953}, colorScheme:'dark'});
  try {
    await page.goto(url + '/#map');
    await page.locator('#results .row').first().waitFor({state:'attached'});
    await verifySharedCards(page);
    const card = page.locator('#card-nea-289876');
    const title = card.getByRole('heading', {name:'Adam Road Food Centre'});
    await title.scrollIntoViewIfNeeded();
    const original = await card.elementHandle();
    await title.click();
    assert.equal(new URL(page.url()).hash, '#map', 'Selecting a title must not navigate');
    const box = await title.evaluate(node => {
      const range = document.createRange(); range.selectNodeContents(node);
      const r = range.getBoundingClientRect(); return {x:r.x, y:r.y, width:r.width, height:r.height};
    });
    await page.mouse.move(box.x + 0.1, box.y + box.height / 2); await page.mouse.down();
    await page.mouse.move(box.x + box.width - 0.1, box.y + box.height / 2, {steps:20}); await page.mouse.up();
    assert.equal(await page.evaluate(() => getSelection().toString()), 'Adam Road Food Centre', 'Real pointer drag selects the title');
    assert.equal(await card.evaluate((node, previous) => node === previous, original), true, 'The annotated card remains connected');
    await card.getByRole('link', {name:'Locate on map'}).click();
    await page.locator('#selection[data-id="nea-289876"]').waitFor({state:'visible'});
  } finally { await page.close(); }
}
async function verifyListingMark(browser, area, id, name) {
  const page = await browser.newPage({viewport:{width:1044,height:953}});
  try {
    if (area === 'Malaysia') {
      await page.goto(url + '/#map');
      await page.getByRole('button', {name:/^Area/}).first().click();
      const menu = page.locator('.toolbar-area-menu');
      for (const region of ['Malaysia', 'Johor', 'Kota Tinggi']) await menu.getByRole('menuitem', {name:region, exact:true}).click();
    } else await page.goto(url + '/#map?area=' + encodeURIComponent(area) + '&listing=' + id);
    const card = page.locator('#card-' + id);
    await card.waitFor({state:'attached'});
    // The list opens with the page, a moment after its cards are drawn.
    await page.locator('#detail-drawer .feed').waitFor({state:'visible'});
    const mark = card.getByRole('button', {name:'Preview details: ' + name, exact:true});
    await mark.scrollIntoViewIfNeeded();
    await mark.hover();
    const target = await card.getAttribute('data-selection-target');
    assert.equal(await mark.getAttribute('data-selection-target'), target + '.mark');
    const {assertAnnotationTargets} = await import(ownerFile('agentic-design-system', 'site/annotation-targets.js'));
    assert.equal((await mark.evaluate(assertAnnotationTargets, {requiredTargets:[target + '.mark']})).ok, true);
    assert.equal(await mark.evaluate(node => {
      const r = node.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === node;
    }), true, 'The visible initials are the hit target');
    const box = await mark.locator('.shop-mark').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await card.locator('#listing').waitFor({state:'visible'});
    assert.equal(await mark.getAttribute('aria-expanded'), 'true', 'The initials open the existing preview');
    assert.equal(await card.locator('#drawer-title').textContent(), name);
  } finally { await page.close(); }
}
async function verifyRedhillTargets(browser) {
  const page = await browser.newPage({viewport:{width:1044,height:953}});
  try {
    await page.goto(url + '/#map?area=Bukit+Merah&listing=nea-150085');
    const card = page.locator('#card-nea-150085');
    await card.waitFor({state:'attached'});
    // The list opens with the page, a moment after its cards are drawn.
    await page.locator('#detail-drawer .feed').waitFor({state:'visible'});
    await card.waitFor({state:'visible'});
    const category = card.getByRole('button', {name:'Hawker centre', exact:true});
    const target = await card.getAttribute('data-selection-target');
    assert.ok(target);
    assert.equal(await category.getAttribute('data-selection-target'), target + '.category');
    const {assertAnnotationTargets} = await import(ownerFile('agentic-design-system', 'site/annotation-targets.js'));
    const report = await card.evaluate(assertAnnotationTargets, {requiredTargets:[target, target + '.category'], scrollIntoView:true});
    assert.equal(report.ok, true, 'Redhill card and category are shared annotation targets');
    await category.click();
    assert.deepEqual(await page.locator('#category').evaluate(select => [...select.selectedOptions].map(option => option.value)), ['Hawker centre']);
  } finally { await page.close(); }
}
async function verifyListingTarget(page, prefix) {
  await page.getByRole('button', {name:'Listings', exact:true}).click();
  const card = page.locator('#results .row[data-id^="' + prefix + '"]').first();
  await card.waitFor({state:'visible'});
  await card.evaluate(node => node.scrollIntoView({block:'center', behavior:'instant'}));
  const targetName = await card.getAttribute('data-selection-target');
  assert.match(targetName ?? '', /^directory\.listing\.[a-z0-9-]+$/);
  const {assertAnnotationTargets} = await import(ownerFile('agentic-design-system', 'site/annotation-targets.js'));
  const report = await card.evaluate(assertAnnotationTargets, {requiredTargets:[targetName], scrollIntoView:true});
  assert.equal(report.ok, true, 'Listing cards use the shared annotation contract');
  await page.waitForFunction(prefix => {
    const node = document.querySelector('#results .row[data-id^="' + prefix + '"]');
    const title = node?.querySelector('.row-title');
    if (!title) return false;
    const box = title.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit?.closest('[data-selection-target]') === node;
  }, prefix, {timeout:10000});
  await page.locator('#detail-drawer button[aria-label="Close"]').first().click();
}
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH, headless:true});
try {
  await verifySelectableTitle(browser);
  await verifyListingMark(browser, 'Geylang', 'nea-380117', 'Aljunied Ave 2 Blk 117 (Blk 117 Aljunied Market and Food Centre)');
  await verifyListingMark(browser, 'Bukit Merah', 'nea-150085', 'Redhill Lane Blk 85 (Redhill Food Centre)');
  await verifyListingMark(browser, 'Malaysia', 'osm-node-5199169121', 'Johor Waterworks');
  await verifyRedhillTargets(browser);
  const page = await browser.newPage({viewport:{width:1044,height:953}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '/#map');
  await page.locator('.shop-mark').first().waitFor({state:'attached'});
  await page.locator('.agentic-floating-panel-tab .agentic-icon').first().waitFor({state:'attached'});
  const appearance = await page.evaluate(() => {
    const preview = document.querySelector('.listing-preview');
    const reference = document.createElement('button');
    reference.className = 'agentic-toolbar-item'; reference.dataset.iconOnly = '';
    reference.setAttribute('aria-expanded', 'true'); reference.style.visibility = 'hidden';
    document.body.append(reference);
    const measure = node => {
      const {width, height} = node.getBoundingClientRect(), style = getComputedStyle(node);
      return {width, height, color:style.color, background:style.backgroundColor, fontSize:style.fontSize};
    };
    const result = {preview:measure(preview), reference:measure(reference)};
    reference.remove(); return result;
  });
  assert.deepEqual(appearance.preview, appearance.reference, 'Listing previews match the shared blue square control');
  await page.locator('#detail-drawer button[aria-label="Close"]').first().click();
  await verifyListingTarget(page, 'nea-');
  await page.locator('.maplibregl-ctrl-zoom-out').click();
  await page.waitForTimeout(800);
  const canvas = await page.locator('.maplibregl-canvas').boundingBox();
  await page.mouse.move(canvas.x + canvas.width * .4, canvas.y + canvas.height * .4);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width * .4, canvas.y + canvas.height * .52, {steps:10});
  await page.mouse.up();
  await page.waitForFunction(() => {
    const box = document.querySelector('.maplibregl-canvas').getBoundingClientRect();
    const visible = [...document.querySelectorAll('.agentic-map-marker[data-id]')].filter(node => {
      const r = node.getBoundingClientRect();
      return r.width && r.height && r.x > box.x && r.x < box.right && r.y > box.y && r.y < box.bottom &&
        getComputedStyle(node).display !== 'none';
    });
    return visible.some(node => node.dataset.id.startsWith('nea-')) &&
      visible.some(node => node.dataset.id.startsWith('osm-'));
  }, null, {timeout:30000});
  await page.getByRole('button', {name:/^Area/}).first().click();
  const menu = page.locator('.toolbar-area-menu');
  await menu.getByRole('menuitem', {name:'Malaysia',exact:true}).click();
  await menu.getByRole('menuitem', {name:'Pahang',exact:true}).click();
  await menu.getByText('All Pahang', {exact:true}).click();
  await page.locator('.malaysia-focus-marker').filter({hasText:'Pahang'}).waitFor();
  await page.waitForTimeout(1000);
  await page.getByText(/[1-9]\d* Malaysian POIs shown in this view/).waitFor({timeout:45000});
  await verifySharedCards(page);
  await verifyListingTarget(page, 'osm-');
  const pins = page.locator('.agentic-map-marker[data-id^="osm-"]');
  assert.ok(await pins.count(), 'Malaysian POIs are present on the map');
  assert.ok(await page.locator('.agentic-map-marker--group:visible').count(), 'Nearby POIs are grouped');
  const groups = page.locator('.agentic-map-marker--group');
  const reachableGroup = () => [...document.querySelectorAll('.agentic-map-marker--group')].findIndex(node => {
    const r = node.getBoundingClientRect();
    return r.width && node.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
  });
  await page.waitForFunction(reachableGroup, null, {timeout:30000});
  const groupIndex = await page.evaluate(reachableGroup);
  const memberIds = (await groups.nth(groupIndex).locator('..').getAttribute('data-member-ids')).split(' ');
  await groups.nth(groupIndex).click();
  await page.locator('.drawer-group').waitFor({state:'visible'});
  const displayedIds = await page.locator('#results .row').evaluateAll(cards => cards.map(card => card.dataset.id));
  assert.deepEqual(displayedIds.sort(), memberIds.sort(), 'Only the selected map group appears in Listings');
  await page.getByRole('button', {name:'Show all listings'}).click();
  await page.locator('.drawer-group').waitFor({state:'detached'});
  await page.waitForFunction(count => document.querySelectorAll('#results .row').length > count, memberIds.length);
  const nextGroupIndex = await page.evaluate(reachableGroup);
  await groups.nth(nextGroupIndex).click();
  await page.locator('.drawer-group').waitFor({state:'visible'});
  await page.locator('#results .row').first().getByRole('link',{name:'Locate on map'}).click();
  await page.locator('.agentic-map-selection-actions').getByRole('button', {name:/Save/}).click();
  await page.waitForFunction(() => Boolean(localStorage.getItem('msme-launch.malaysia-selected-pois')));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('msme-launch.malaysia-selected-pois')));
  assert.ok(saved.some(row => row.id.startsWith('osm-')), 'Saved POI persists on the device');
  const target = saved[0].id;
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
