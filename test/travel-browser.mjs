import assert from 'node:assert/strict';
import {card, open, saved, showList, showMap, visit} from './fixtures/page.mjs';

export async function checkOfflinePreview(browser, url, width) {
  const {ctx,page,errors}=await open(browser,url,width);
  try {
    await visit(page,url+'/#map');
    await saved(page);
    await ctx.setOffline(true);
    await card(page,'common-loaf').getByRole('button',{name:'Preview details: Common Loaf'}).click();
    const details=card(page,'common-loaf').locator('#listing');
    await details.getByRole('button',{name:'Walk on map to Paper Harbour'}).waitFor();
    assert.match(await details.innerText(),/Saved walking paths/);
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}

// Exercise the shared panel and both reach modes on the same directory and map.
export async function checkWalkingReach(browser, url, width, {rail = true} = {}) {
  const mobile = width < 500;
  const ctx = await browser.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,reducedMotion:'reduce'});
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.url().startsWith('http') && !request.url().startsWith(url+'/')) errors.push('external request');
  });
  try {
    await page.goto(url+'/#map?listing=place-0');
    const selection = page.locator('#selection');
    await selection.waitFor({state:'visible'});
    const areaFilter=page.locator('#map-area-filter');
    if (!mobile) {
      await page.locator('#browse-map').click(); await areaFilter.click();
      assert.equal(await areaFilter.getAttribute('aria-checked'),'true'); await page.keyboard.press('Escape');
    }
    const pin=page.locator('.agentic-map-marker[data-id="place-0"]');
    const position=()=>pin.evaluate(node=>{const point=node.getBoundingClientRect(), map=document.getElementById('map').getBoundingClientRect(); return [point.x-map.x,point.y-map.y];});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const before=mobile ? null : await position();
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    // A phone link to one place opens the map without the panel.
    assert.equal(await page.locator('#detail-drawer').isVisible(),!mobile);
    await showMap(page);
    // Details have never been opened online in this browser context.
    await ctx.setOffline(true);
    const opener=selection.getByRole('button',{name:'Preview details: Studio',exact:true});
    await opener.click();
    const panel=page.getByRole('dialog',{name:'Listings'});
    await panel.waitFor({state:'visible'});
    assert.equal(await panel.locator('#drawer-title').textContent(),'Studio');
    await panel.locator('[data-agentic-panel-control="minimize"]').click();
    assert.equal(await panel.locator('#listing').isVisible(),false);
    await panel.locator('[data-agentic-panel-control="restore"]').click();
    assert.equal(await panel.locator('#listing').isVisible(),true);
    await panel.locator('[data-agentic-panel-control="close"]').click();
    assert.equal(await opener.evaluate(node=>node===document.activeElement),true);
    await opener.click();
    await panel.waitFor({state:'visible'});
    assert.equal(await selection.locator('.unit-roster').count(),0);
    await panel.getByRole('button',{name:'Reachable venues',exact:true}).click();
    await page.waitForFunction(()=>location.hash.includes('walk=place-0') && document.querySelector('.reach-settings')?.open);
    if (!mobile) assert.equal(await areaFilter.getAttribute('aria-checked'),'false');
    if (before) {
      const after=await position();
      assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])<1,JSON.stringify({before,after}));
    }
    await page.getByRole('dialog',{name:'Listings'}).waitFor({state:'visible'});
    const mode=page.getByLabel('Mode',{exact:true});
    await mode.waitFor();
    assert.equal(await mode.inputValue(),'walk');
    assert.match(page.url(),/walk=place-0/);
    const enabled=page.getByRole('checkbox',{name:'Show only reachable venues'});
    const hit=page.locator('.reach-enabled'), box=await hit.boundingBox();
    await hit.click({position:{x:box.width-5,y:box.height/2}});
    assert.equal(await enabled.isChecked(),false);
    await hit.click({position:{x:box.width-5,y:box.height/2}});
    assert.equal(await enabled.isChecked(),true);
    assert.equal(await page.locator('#results .row').count(),2);
    assert.match(await page.locator('#card-place-1 .reach-time').innerText(),/4\.4 km direct · ~\d+ min estimated walk/);
    assert.match(await page.locator('.reach-settings').innerText(),/straight-line distance/);
    const radius=page.getByLabel('Walking distance limit');
    await radius.selectOption('1');
    assert.equal(await page.locator('#results .row').count(),1);
    await radius.selectOption('5');
    assert.equal(await page.locator('#results .row').count(),2);
    await page.getByRole('button',{name:'Travel time',exact:true}).click();
    await page.locator('#card-place-1').getByRole('link',{name:'Locate on map'}).click();
    await page.locator('#selection[data-id="place-1"]').waitFor({state:'visible'});
    assert.match(await page.locator('.reach-status').last().textContent(),/From Studio/);
    await showList(page);
    await page.getByRole('button',{name:'Travel time',exact:true}).click();
    await page.getByRole('button',{name:'Use selected venue'}).click();
    assert.match(page.url(),/walk=place-1/);
    assert.match(await page.locator('.reach-status').last().textContent(),/From Museum/);
    if (rail) {
      await mode.selectOption('rail');
      assert.equal(await page.getByLabel('Starting stop',{exact:true}).inputValue(),'002');
      await mode.selectOption('walk');
      assert.match(page.url(),/walk=place-1/);
    }
    const bookmark=page.url();
    await page.reload();
    assert.equal(await mode.inputValue(),'walk');
    assert.equal(page.url(),bookmark);
    assert.match(await page.locator('.reach-status').last().textContent(),/From Museum/);
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}
