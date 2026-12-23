import assert from 'node:assert/strict';
// ML-V19: at 360 px one bar holds the list toggle, Filters and the map-area control; desktop keeps its layout.
const position=page=>page.locator('.feed').getAttribute('data-agentic-sheet-position');
const focused=page=>page.evaluate(()=>document.activeElement?.textContent?.trim() || document.activeElement?.id);
export async function checkPhoneBar(browser,url,width) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
  const page=await ctx.newPage(), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url+'/#map');
  await page.locator('.agentic-map-marker[data-id], .agentic-map-group').first().waitFor({state:'attached',timeout:20000});
  const list=page.getByRole('button',{name:'List',exact:true});
  const filters=page.locator('.phone-bar > button',{hasText:'Filters'});
  const mapArea=page.locator('#map-area-filter');
  const handle=page.getByRole('button',{name:'Resize list',exact:true});
  if (width!==360) {
    // Desktop is unchanged: no bar, no handle, the map-area control stays among the filters, no sheet attribute.
    assert.equal(await list.count(),0); assert.equal(await handle.count(),0); assert.equal(await filters.count(),0);
    assert.equal(await position(page),null);
    assert.equal(await mapArea.evaluate(node=>node.parentElement.id),'map-options-popup');
    await ctx.close(); return;
  }
  await page.waitForFunction(()=>document.querySelector('.feed')?.dataset.agenticSheetPosition==='half');
  await page.locator('#browse-map').click(); await mapArea.waitFor({state:'visible'});
  assert.equal(await mapArea.getAttribute('role'),'menuitemcheckbox'); await page.keyboard.press('Escape');
  await list.click();
  assert.equal(await position(page),'collapsed');
  assert.equal(await list.getAttribute('aria-expanded'),'false');
  // Collapsed: one bar, each control at least 48 px, no result count.
  const bar=await page.locator('.phone-bar').boundingBox();
  for (const control of [list,filters]) {
    const box=await control.boundingBox();
    assert.ok(box.width>=48 && box.height>=48,'touch target '+JSON.stringify(box));
    assert.ok(box.x>=bar.x-1 && box.x+box.width<=bar.x+bar.width+1 && box.y>=0 && box.y+box.height<=850);
  }
  await page.waitForFunction(()=>document.querySelector('.feed').getBoundingClientRect().height<=49);
  assert.doesNotMatch(await page.locator('.phone-bar').innerText(),/\d/);
  // Filters open inside the sheet; Escape steps down and returns focus to the control that opened it.
  await filters.click();
  assert.equal(await position(page),'half');
  assert.equal(await focused(page),'search');
  await page.keyboard.press('Escape');
  assert.equal(await position(page),'collapsed');
  assert.equal(await focused(page),'Filters');
  await page.keyboard.press('Escape');
  assert.equal(await position(page),'collapsed');
  await list.click();
  assert.equal(await position(page),'half');
  await page.locator('#search').focus();
  await page.keyboard.press('Escape');
  assert.equal(await position(page),'collapsed');
  assert.equal(await focused(page),'List');
  // Handle keys.
  await handle.focus();
  await page.keyboard.press('ArrowUp'); assert.equal(await position(page),'half');
  await page.keyboard.press('ArrowUp'); assert.equal(await position(page),'full');
  await page.keyboard.press('Escape'); assert.equal(await position(page),'half');
  assert.equal(await focused(page),'List');
  await handle.focus();
  await page.keyboard.press('End'); assert.equal(await position(page),'full');
  await page.keyboard.press('ArrowDown'); assert.equal(await position(page),'half');
  await page.keyboard.press('Home'); assert.equal(await position(page),'collapsed');
  // Active filters show through the chips inside the sheet and on the Filters control, with no count.
  await filters.click();
  await page.getByRole('searchbox').fill('food & drink in tiong bahru');
  assert.equal(await page.locator('#filter-chips button').count(),2);
  assert.equal(await filters.getAttribute('aria-label'),'Filters, applied: Food & drink, Tiong Bahru');
  assert.equal(await page.locator('#result-count,.area-count').count(),0);
  // Leaving the map restores the plain list and the map-area control.
  await page.getByRole('link',{name:'Directory',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.feed').dataset.agenticSheetPosition);
  assert.equal(await page.locator('.phone-bar').isVisible(),false);
  assert.equal(await handle.isVisible(),false);
  assert.equal(await mapArea.evaluate(node=>node.parentElement.id),'map-options-popup');
  await page.keyboard.press('Escape');
  assert.equal(await position(page),null);
  // Offline reload keeps the bar.
  await page.getByRole('link',{name:'Browse the map'}).click();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller) await new Promise(done=>navigator.serviceWorker.addEventListener('controllerchange',done,{once:true}));});
  await ctx.setOffline(true);
  await page.reload();
  await filters.waitFor({state:'visible'});
  assert.ok(await position(page));
  assert.deepEqual(errors,[]);
  await ctx.close();
  console.log(width+'px phone bar, sheet keys, focus return and desktop parity: passed');
}
