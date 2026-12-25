// What the browser tests share: one way to open the site, and one way to reach the map, the list and the map options.
import assert from 'node:assert/strict';

export const selected = page => page.getByRole('region', {name: 'Selected business'});
export const panel = page => page.locator('#detail-drawer');
export const pin = (page, id) => page.locator('.agentic-map-marker[data-id="' + id + '"]');
export const card = (page, id) => page.locator('#card-' + id);
export const ids = page => page.locator('#results .row').evaluateAll(nodes => nodes.map(node => node.dataset.id));
export const hashOf = page => page.evaluate(() => location.hash);
export const mapReady = page => page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden]), svg.agentic-geo-svg [aria-label^="Select"]').first().waitFor({timeout: 20000});
export const settled = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));

export async function open(browser, url, width, {height = 850, hasTouch = width < 500, noWebgl = false, serviceWorkers = 'allow', init} = {}) {
  const ctx = await browser.newContext({viewport: {width, height}, hasTouch, colorScheme: 'light', serviceWorkers});
  if (init) await ctx.addInitScript(init);
  if (noWebgl) await ctx.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) { return /webgl/i.test(type) ? null : native.call(this, type, ...args); };
  });
  const page = await ctx.newPage(), errors = [], warnings = [], external = [], sent = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/cannot fit within canvas/i.test(message.text())) warnings.push(message.text()); });
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(url + '/')) external.push(request.url());
    if (request.method() !== 'GET') sent.push(request.method() + ' ' + request.url());
  });
  return {ctx, page, errors, warnings, external, sent};
}
/** Opens a link whose panel opens with it: every page except the brief, and a phone link to one place on the map. */
export async function visit(page, address) {
  await page.goto(address);
  await panel(page).locator('.feed').waitFor({state: 'visible'});
}
export async function showList(page) {
  if (!await panel(page).isVisible()) await page.getByRole('button', {name: 'Listings', exact: true}).click();
  else if (!await panel(page).locator('.feed').isVisible()) await panel(page).getByRole('tab', {name: 'Listings'}).click();
  await panel(page).locator('.feed').waitFor({state: 'visible'});
}
export async function showMap(page) {
  if (await panel(page).isVisible()) await panel(page).locator('[data-agentic-panel-control="close"]').click();
  await panel(page).waitFor({state: 'hidden'});
}
/** Works with the Map menu and leaves it closed. */
export async function mapOption(page, name, role = 'menuitemradio') {
  const menu = page.getByRole('menu', {name: 'Map options'});
  if (!await menu.isVisible()) await page.locator('#browse-map').click();
  await menu.getByRole(role, {name, exact: true}).click();
  if (await menu.isVisible()) await page.keyboard.press('Escape');
}
/** Two pins can share a group at the fitted zoom. */
export async function zoomTo(page, id) {
  for (let zoom = 0; zoom < 5 && !await pin(page, id).isVisible(); zoom++) await page.getByRole('button', {name: 'Zoom in', exact: true}).click();
  await pin(page, id).waitFor();
}
export async function fillSearch(page, text) {
  if (!await page.locator('#search').isVisible()) await page.getByRole('button', {name: 'Search venues', exact: true}).click();
  await page.locator('#search').fill(text);
}
export const saved = page => page.evaluate(async () => {
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, {once: true}));
});
export async function assertNoPopularity(page) {
  assert.equal(await page.locator('#result-count,.area-count,.votes,.position,[aria-label="Current view totals"]').count(), 0);
  assert.doesNotMatch(await page.locator('main').innerText(), /\b(votes?|ranked|recorded votes)\b/i);
}
