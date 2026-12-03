import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {checkEditionUpdate, checkLegacyMigration} from './edition-update.mjs';
const executable=process.env.CHROME_PATH;
const {server,url}=await serve({port:0,sample:true});
let browser;
try {
  browser=await chromium.launch({...executable?{executablePath:executable}:{channel:'chrome'},headless:true,
    args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const snapshot=await snapshotFor(true);
  await checkEditionUpdate(browser);
  if (process.env.MSME_LEGACY_EDITION) await checkLegacyMigration(browser,process.env.MSME_LEGACY_EDITION);
  const api=await bindDirectory(snapshot);
  const agentRows=(await api.invoke('@today')).native;
  assert.equal((await api.invoke('/launch')).native.reason,'concierge-only');
  for(const width of [360,1280]) {
    const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
    await ctx.addInitScript(()=>Object.defineProperty(document,'modelContext',{configurable:true,value:{
      registerTool(tool){ window.directoryTestTool=tool; }
    }}));
    const errors=[], external=[];
    const page=await ctx.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(url+'/')) external.push(req.url());});
    const response=await page.goto(url);
    assert.ok(response.headers()['content-security-policy']);
    await page.locator('.row').first().waitFor();
    const ids=()=>page.locator('.row').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
    const trigger=name=>page.getByRole('button',{name,exact:true});
    const menu=name=>page.getByRole('menu',{name,exact:true});
    async function choose(name,label) {
      if (width===360) await trigger(name).tap();
      else await trigger(name).click();
      await menu(name).getByRole('menuitemradio',{name:label,exact:true}).click();
      assert.equal(await trigger(name).getAttribute('aria-expanded'),'false');
      assert.equal(await trigger(name).locator('.agentic-menu-label').textContent(),label);
    }
    assert.deepEqual(await ids(),agentRows.map(r=>r.id));
    assert.equal(await page.locator('#edition').textContent(),'Sample edition');
    await page.waitForFunction(()=>window.directoryTestTool?.name==='query_launch_directory');
    const reply=await page.evaluate(()=>window.directoryTestTool.execute({route:'@today'}));
    assert.deepEqual(reply.native,agentRows);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(!await page.locator('.maplibregl-map').count());
    await page.evaluate(async()=>{await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller) await new Promise(done=>navigator.serviceWorker.addEventListener('controllerchange',done,{once:true}));});
    await mkdir('.cache/checks',{recursive:true});
    await page.screenshot({path:'.cache/checks/board-'+width+'.png',fullPage:true});
    const dashboard=page.getByRole('region',{name:'Dashboard content',exact:true});
    assert.equal(await dashboard.locator('.agentic-dashboard-header h1').count(),1);
    assert.deepEqual(await dashboard.locator('.edition-calendar time').allTextContents(),['2026-11-26','2026-12-02']);
    const light=await page.locator('html').evaluate(node=>getComputedStyle(node).backgroundColor);
    await page.emulateMedia({colorScheme:'dark'});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    assert.notEqual(await page.locator('html').evaluate(node=>getComputedStyle(node).backgroundColor),light);
    await page.emulateMedia({colorScheme:'light'});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
    if(width===1280) {
      for(const size of [320,500,731,1000,1233,1280]) {
        await page.setViewportSize({width:size,height:850});
        await page.waitForFunction(size=>innerWidth===size,size);
        assert.ok(await page.evaluate(()=>{
          const toolbar=document.querySelector('nav');
          return document.documentElement.scrollWidth<=innerWidth && toolbar.scrollWidth<=toolbar.clientWidth+1;
        }),'Toolbar or page overflows at '+size+' px');
      }
    }
    const noPopularity=async()=>{
      assert.equal(await page.locator('#result-count,.area-count,.votes,.position,[aria-label="Current view totals"]').count(),0);
      assert.doesNotMatch(await page.locator('main').innerText(),/\b(votes?|ranked|recorded votes)\b/i);
    };
    await noPopularity();
    await dashboard.getByRole('button',{name:'View launches for Tuesday, 1 December 2026'}).click();
    await trigger('Board date, 2026-12-01').waitFor();
    assert.deepEqual(await ids(),['little-mill','paper-harbour','roving-repair']);
    await trigger('Board date, 2026-12-01').press('Enter');
    const boardPicker=page.locator('.agentic-calendar-picker[aria-label="Board date navigator"]');
    await boardPicker.waitFor();
    assert.equal(await boardPicker.getByRole('button',{name:'2026-12-01',exact:true}).getAttribute('aria-pressed'),'true');
    await boardPicker.getByRole('button',{name:'2026-12-02',exact:true}).click();
    await trigger('Board date, 2026-12-02').waitFor();
    assert.deepEqual(await ids(),agentRows.map(r=>r.id));
    await dashboard.getByRole('button',{name:'View launches for Tuesday, 1 December 2026'}).click();
    await trigger('Area').press('ArrowDown');
    assert.equal(await menu('Area').getByRole('menuitemradio',{checked:true}).getAttribute('aria-label'),'All areas');
    await page.keyboard.press('q');
    assert.equal(await menu('Area').getByRole('menuitemradio',{name:'Queenstown'}).evaluate(node=>node===document.activeElement),true);
    await page.keyboard.press('Enter');
    assert.equal(await trigger('Area').evaluate(node=>node===document.activeElement),true);
    await dashboard.getByRole('button',{name:'View launches for Wednesday, 2 December 2026'}).click();
    assert.deepEqual(await ids(),['second-stitch']);
    assert.match(page.url(),/#board$/);
    await noPopularity();
    await choose('Area','All areas');

    await page.getByRole('link',{name:'Directory',exact:true}).click();
    await page.getByRole('searchbox').fill('Moss');
    assert.deepEqual(await ids(),['moss-and-mortar']);
    await page.getByRole('link',{name:'Browse the map'}).click();
    assert.deepEqual(await ids(),['moss-and-mortar']);
    await page.getByRole('searchbox').fill('');
    await page.getByRole('link',{name:'Directory',exact:true}).click();
    const sincePicker=page.locator('.agentic-calendar-picker[aria-label="Launched since navigator"]');
    const sinceTrigger=trigger('Launched since, Any date');
    if(width===360) await sinceTrigger.tap();
    else await sinceTrigger.click();
    await sincePicker.waitFor();
    // On a narrow viewport the anchored picker stays open while scrolling to its actions.
    if(width===360) await page.evaluate(()=>window.scrollBy(0,240));
    await page.waitForFunction(()=>{
      const node=document.querySelector('.agentic-calendar-picker[aria-label="Launched since navigator"]:popover-open');
      return node && node.getBoundingClientRect().bottom<=innerHeight;
    },undefined,{timeout:5000});
    assert.ok(await sincePicker.evaluate(node=>{
      const box=node.getBoundingClientRect();
      return node.matches('.agentic-popover-surface[popover="manual"]:popover-open') &&
        box.left>=0 && box.top>=0 && box.right<=innerWidth && box.bottom<=innerHeight &&
        node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
    }));
    await page.mouse.click(1,1);
    assert.equal(await sincePicker.isVisible(),true);
    const monthInput=sincePicker.getByRole('textbox',{name:'Month (YYYY-MM)',exact:true});
    await monthInput.press('ArrowLeft');
    assert.deepEqual(await monthInput.evaluate(node=>{
      const css=getComputedStyle(node);
      const width=css.getPropertyValue('--agentic-control-border-width').trim();
      return [css.borderTopWidth,css.outlineWidth,css.outlineOffset,css.boxShadow,width,css.borderTopColor,css.outlineColor];
    }),['1px','1px','-1px','none','1px','rgb(59, 130, 246)','rgb(59, 130, 246)']);
    assert.equal(await sincePicker.getByRole('button',{name:'2026-12-03',exact:true}).isDisabled(),true);
    assert.deepEqual(await sincePicker.locator('th').allTextContents(),['Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
    await page.screenshot({path:'.cache/checks/launch-calendar-'+width+'.png'});
    const latestDate=sincePicker.getByRole('button',{name:'2026-12-02',exact:true});
    await page.evaluate(()=>document.addEventListener('click',event=>event.preventDefault(),{capture:true,once:true}));
    await latestDate.click();
    assert.equal(await sincePicker.isVisible(),true);
    assert.equal((await ids()).length,snapshot.listings.length);
    await latestDate.click();
    assert.equal(await sincePicker.isVisible(),false);
    assert.deepEqual((await ids()).sort(),agentRows.map(r=>r.id).sort());
    await page.getByRole('link',{name:'Browse the map'}).click();
    await trigger('Launched since, 2026-12-02').click();
    await sincePicker.getByRole('button',{name:'Clear date',exact:true}).click();
    await sinceTrigger.waitFor();
    assert.equal((await ids()).length,snapshot.listings.length);
    await page.locator('.map-pin').first().waitFor({timeout:20000});
    assert.equal(await page.locator('#area').isVisible(),false);
    assert.equal(await page.locator('#category').isVisible(),false);
    await trigger('Area').click();
    assert.equal(await trigger('Area').locator('svg').count(),1);
    assert.equal(await menu('Area').getByRole('menuitemradio',{checked:true}).locator('svg').count(),1);
    assert.ok(await menu('Area').evaluate(node=>{
      const box=node.getBoundingClientRect();
      return node.matches('.agentic-menu.agentic-menu-popup') && box.left>=0 && box.top>=0 &&
        box.right<=innerWidth && box.bottom<=innerHeight;
    }));
    const controlHeight=width===360?48:28;
    assert.equal(await trigger('Area').evaluate(node=>node.offsetHeight),controlHeight);
    assert.equal(await menu('Area').getByRole('menuitemradio',{checked:true}).evaluate(node=>node.offsetHeight),controlHeight);
    await page.screenshot({path:'.cache/checks/area-menu-'+width+'.png'});
    await trigger('Category').click();
    assert.equal(await menu('Area').count(),0);
    await page.keyboard.press('Escape');
    assert.equal(await trigger('Category').evaluate(node=>node===document.activeElement),true);
    await choose('Area','Queenstown'); await choose('Category','Services');
    const expected=(await api.invoke('#category',{category:'Services'})).native.filter(r=>r.area==='Queenstown');
    assert.deepEqual((await ids()).sort(),expected.map(r=>r.id).sort());
    const markers=page.locator('.map-pin');
    assert.deepEqual(await markers.evaluateAll(nodes=>nodes.map(n=>n.dataset.id)),['second-stitch']);
    await page.locator('#card-second-stitch').getByText('Locate on map').click();
    assert.equal(await markers.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('nav [aria-current=page]').getAttribute('href'),'#map');
    await markers.click();
    assert.equal(await page.locator('#card-second-stitch a').evaluate(n=>n===document.activeElement),true);
    await choose('Category','Retail');
    assert.equal(await markers.count(),0); assert.equal((await ids()).length,0);
    await page.locator('#overview').getByRole('button',{name:/Joo Chiat/}).click();
    assert.equal(await trigger('Area').locator('.agentic-menu-label').textContent(),'Joo Chiat');
    assert.equal(await trigger('Category').locator('.agentic-menu-label').textContent(),'All categories');
    await choose('Area','All areas');
    await page.getByRole('link',{name:'Browse the map'}).click();
    await page.locator('.map-pin').first().waitFor();
    await page.waitForFunction(()=>document.querySelector('.maplibregl-canvas')?.width>0);
    if ((await page.locator('#map-state').innerText()).includes('unavailable')) throw Error(await page.locator('#map-state').innerText());
    await page.screenshot({path:'.cache/checks/map-'+width+'.png',fullPage:true});
    await trigger('Theme: System').click();
    await trigger('Theme: Light').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await ctx.setOffline(true);
    await page.goto(url+'/#listing/common-loaf');
    await page.reload(); await page.waitForFunction(()=>document.querySelector('h1').textContent==='Common Loaf');
    assert.match(await page.locator('#connection').innerText(),/Offline/);
    await trigger('Theme: Dark').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    assert.equal(await page.locator('#listing time').count(),2);
    const review=page.getByRole('link',{name:'Open the founder’s review page'});
    assert.equal(await review.getAttribute('href'),'https://reviews.example/common-loaf');
    for (const item of [review,page.getByRole('link',{name:'social.example'})]) {
      assert.equal(await item.getAttribute('target'),'_blank'); assert.equal(await item.getAttribute('rel'),'noopener noreferrer');
    }
    await page.getByText('Show review QR').click();
    const qr=page.getByAltText('QR code for the founder’s review page');
    assert.ok(await qr.evaluate(image=>image.complete && image.naturalWidth>0));
    await qr.screenshot({path:'.cache/checks/review-qr.png'});
    await page.getByRole('link',{name:'Directory',exact:true}).click();
    await sinceTrigger.click();
    await sincePicker.waitFor();
    await sincePicker.getByRole('button',{name:'Close',exact:true}).press('Escape');
    await sincePicker.waitFor({state:'hidden'});
    assert.equal(await sinceTrigger.evaluate(node=>node===document.activeElement),true);
    await sinceTrigger.press('Enter');
    await latestDate.click();
    assert.deepEqual((await ids()).sort(),agentRows.map(r=>r.id).sort());
    await page.locator('#nav-board').click();
    await page.getByRole('heading',{name:'Launch board',exact:true}).waitFor();
    assert.deepEqual(await ids(),agentRows.map(r=>r.id));
    await noPopularity();
    await page.locator('#card-common-loaf .row-title').click();
    await choose('Alternative search radius','20 km');
    assert.equal(await page.locator('#listing li a').textContent(),'Little Mill');
    await trigger('Alternative search radius').click();
    await page.locator('#nav-board').click();
    await menu('Alternative search radius').waitFor({state:'detached'});
    await page.getByRole('heading',{name:'Launch board',exact:true}).waitFor();
    await page.getByRole('link',{name:/Prepare a launch brief/}).click();
    await page.getByLabel('Service',{exact:true}).selectOption('Opening Pack');
    await page.getByLabel('Business name').fill('Fixture Bakery');
    await page.getByLabel('Neighbourhood',{exact:true}).fill('Tiong Bahru');
    await page.getByLabel('What are you opening?').fill('A bakery for this test.');
    const downloaded=page.waitForEvent('download');
    await page.getByRole('button',{name:'Download launch brief'}).click();
    const brief=await downloaded;
    assert.equal(brief.suggestedFilename(),'msme-launch-brief.txt');
    assert.match(await readFile(await brief.path(),'utf8'),/Opening Pack[\s\S]+Fixture Bakery/);
    assert.deepEqual(errors,[]); assert.deepEqual(external,[]);
    console.log(width+'px shared calendar, dropdown, route parity, list-map sync and offline browsing: passed');
    await ctx.close();
  }
} finally { await browser?.close(); server.closeAllConnections(); await new Promise(done=>server.close(done)); }
