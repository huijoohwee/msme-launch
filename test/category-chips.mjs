import assert from 'node:assert/strict';

// The category chip row and the #category select never disagree; "All" clears the filter.
export async function checkCategoryChips(browser, url, width) {
  const ctx = await browser.newContext({viewport: {width, height: 850}, hasTouch: width === 360, colorScheme: 'light'});
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const ids = () => page.locator('.row').evaluateAll(nodes => nodes.map(n => n.dataset.id).sort());
  const chip = name => page.locator('#category-chips').getByRole('button', {name, exact: true});
  const pressed = async () => page.locator('#category-chips button[aria-pressed="true"]').evaluateAll(nodes => nodes.map(n => n.dataset.category));
  const options = async () => page.locator('#category option').evaluateAll(nodes => nodes.map(n => n.value).filter(Boolean));
  const agree = async () => assert.deepEqual(await pressed(), [await page.locator('#category').inputValue()]);

  await page.goto(url + '/#directory');
  await page.locator('.row').first().waitFor();
  const all = await ids(), categories = await options();
  assert.ok(categories.length > 1);
  assert.deepEqual(await page.locator('#category-chips button').evaluateAll(nodes => nodes.map(n => n.dataset.category)), ['', ...categories]);
  assert.equal(await page.locator('#category-chips button').first().innerText(), 'All');
  assert.doesNotMatch(await page.locator('#category-chips').innerText(), /\d/);
  await agree();
  assert.equal(await pressed().then(list => list[0]), '');

  // chip -> select, URL and list
  await chip(categories[0]).click();
  assert.equal(await page.locator('#category').inputValue(), categories[0]);
  assert.equal(new URL(page.url()).hash, '#directory?' + new URLSearchParams({category: categories[0]}));
  const filtered = await ids();
  assert.ok(filtered.length > 0 && filtered.length < all.length);
  await agree();

  // select -> chip
  await page.locator('#category').evaluate((select, value) => { select.value = value; select.dispatchEvent(new Event('change', {bubbles: true})); }, categories[1]);
  assert.deepEqual(await pressed(), [categories[1]]);
  await agree();

  // keyboard: focus a chip and press Enter
  await chip(categories[0]).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#category').inputValue(), categories[0]);
  await agree();

  // applied-filter chip removal -> chip row
  await page.getByRole('button', {name: 'Remove category filter ' + categories[0], exact: true}).click();
  assert.deepEqual(await pressed(), ['']);
  await agree();

  // All clears the filter and shows every listing
  await chip(categories[0]).click();
  await chip('All').click();
  assert.equal(await page.locator('#category').inputValue(), '');
  assert.equal(new URL(page.url()).hash, '#directory');
  assert.deepEqual(await ids(), all);
  await agree();

  // URL load -> select and chip
  await page.goto(url + '/#directory?' + new URLSearchParams({category: categories[0]}));
  await page.locator('.row').first().waitFor();
  assert.equal(await page.locator('#category').inputValue(), categories[0]);
  assert.deepEqual(await pressed(), [categories[0]]);
  assert.deepEqual(await ids(), filtered);

  // fits the viewport
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  assert.deepEqual(errors, []);
  await ctx.close();
}
