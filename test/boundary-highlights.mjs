import assert from 'node:assert/strict';
import {showMap, visit} from './fixtures/page.mjs';

export async function checkBoundaryHighlights(page, url, noWebgl) {
  await visit(page, url + '/#map'); await showMap(page);
  const map = page.locator('#map');
  async function selected(id) {
    await page.waitForFunction(value => document.querySelector('#map')?.dataset.boundaryHighlight === value, id);
  }
  async function menu() {
    await page.getByRole('button', {name:/^Area(?:\:|$)/}).click();
    const menu = page.getByRole('menu', {name:'Area', exact:true});
    const malaysia = menu.getByRole('menuitem', {name:'Malaysia', exact:true});
    if (await malaysia.getAttribute('aria-expanded') !== 'true') await malaysia.click();
    return menu;
  }
  let area = await menu();
  await area.getByRole('menuitem', {name:'All Malaysia', exact:true}).click();
  await selected('Malaysia|0||Malaysia');
  area = await menu();
  await area.getByRole('menuitem', {name:'Johor', exact:true}).click();
  await area.getByRole('menuitem', {name:'All Johor', exact:true}).click();
  await selected('Malaysia|1||Johor');
  const label = noWebgl
    ? page.locator('#map [data-place-id="malaysia-area:Kota Tinggi"]')
    : page.locator('#map .malaysia-area-label[aria-label="Kota Tinggi"]:visible');
  await label.first().waitFor();
  const box = await label.first().boundingBox();
  assert.ok(box, 'Kota Tinggi label is projected');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await selected('Malaysia|2|Johor|Kota Tinggi');
  await page.mouse.move(5, 5);
  await selected('Malaysia|1||Johor');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await selected('Malaysia|2|Johor|Kota Tinggi');
  await page.mouse.move(5, 5);
  await selected('Malaysia|2|Johor|Kota Tinggi');
  if (noWebgl) assert.equal(await map.locator('.agentic-geo-boundary-highlight').count(), 1);
  await map.evaluate(node => { node.tabIndex = -1; node.focus(); });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#map')?.dataset.boundaryHighlight);
  area = await menu();
  const johor = area.getByRole('menuitem', {name:'Johor', exact:true});
  if (await johor.getAttribute('aria-expanded') !== 'true') await johor.click();
  const dun = area.getByRole('menuitem', {name:'DUN constituencies', exact:true}).first();
  if (await dun.getAttribute('aria-expanded') !== 'true') await dun.click();
  await area.getByRole('menuitem', {name:'N.01 Buloh Kasap', exact:true}).click();
  await selected('Malaysia|3|Johor|N.01 Buloh Kasap');
  if (noWebgl) assert.equal(await map.locator('.agentic-geo-boundary-highlight').count(), 1);
  await page.getByRole('button', {name:/^Area(?:\:|$)/}).click();
  await page.getByRole('menu', {name:'Area', exact:true})
    .getByRole('menuitemcheckbox', {name:'Queenstown', exact:true}).click();
  await selected('Singapore|2|Central Region|Queenstown');
}
