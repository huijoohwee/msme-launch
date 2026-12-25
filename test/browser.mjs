import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.mjs';
import {ownerFile} from '../scripts/owners.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {checkEditionUpdate, checkLegacyMigration} from './edition-update.mjs';
import {checkMapArea,checkSavedWalks} from './map-area.mjs';
import {checkRound4} from './round4.mjs';
import {checkRound5} from './round5.mjs';
import {checkRound6} from './round6.mjs';
import {checkRound7} from './round7.mjs';
import {checkPhoneBar} from './phone-bar.mjs';
import {checkVenueReview, checkUnitReview} from './venue-browser.mjs';
import {checkCategoryChips} from './category-chips.mjs';
import {checkCameraRegression,checkDevAnnotations,checkGroupClearance} from './transit-browser.mjs';
import {checkReachInteraction} from './reach-interaction.mjs';
import {checkOfflinePreview} from './travel-browser.mjs';
import './page-checks.mjs'; // These finish before the suite below starts.
const executable=process.env.CHROME_PATH;
// ML-V14 phrase filters, ML-V11 pin groups and ML-V12 phone sheet, on the sample edition.
async function checkWiring(browser,url,width) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
  const page=await ctx.newPage(), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url+'/#directory');
  await page.locator('.row').first().waitFor();
  const ids=()=>page.locator('.row').evaluateAll(nodes=>nodes.map(n=>n.dataset.id).sort());
  const search=page.getByRole('searchbox');
  await search.fill('food & drink in tiong bahru');
  assert.equal(await search.inputValue(),'');
  assert.equal(await page.locator('#category').inputValue(),'Food & drink');
  assert.equal(await page.locator('#area').inputValue(),'Tiong Bahru');
  assert.deepEqual(await ids(),['common-loaf']);
  await page.getByRole('button',{name:'Remove area filter Tiong Bahru',exact:true}).click();
  assert.equal(await page.locator('#area').inputValue(),'');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'search');
  assert.deepEqual(await ids(),['common-loaf','little-mill']);
  await page.getByRole('button',{name:'Remove category filter Food & drink',exact:true}).click();
  assert.equal(await page.locator('#filter-chips').isVisible(),false);
  await search.fill('moss');
  assert.equal(await search.inputValue(),'moss');
  assert.deepEqual(await ids(),['moss-and-mortar']);
  await search.fill('');
  assert.equal((await ids()).length,6);

  await page.getByRole('link',{name:'Browse the map'}).click();
  const sheet=page.locator('.feed');
  const handle=page.getByRole('button',{name:'Resize list',exact:true});
  const listToggle=page.getByRole('button',{name:'List',exact:true});
  // ML-V12: on a phone the map fills the viewport and the list is a bottom sheet with three positions.
  if (width===360) {
    await page.waitForFunction(()=>document.querySelector('.feed')?.dataset.agenticSheetPosition);
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),'half');
    const box=await page.locator('#map-dock').boundingBox();
    assert.ok(box.width>=359 && box.height>=600,'The map fills the phone viewport');
    await handle.click();
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),'full');
    await handle.press('Enter');
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),'collapsed');
    await handle.press('Enter');
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),'half');
    // The half sheet covers the lower map, so collapse it before the group pins are tapped.
    await listToggle.click();
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),'collapsed');
  } else {
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),null);
    assert.equal(await handle.isVisible(),false);
    assert.equal(await listToggle.isVisible(),false);
  }
  // ML-V11: overlapping pins open a member list without changing the map camera.
  const group=page.locator('.agentic-map-group').first();
  await group.waitFor({timeout:20000});
  const memberIds=(await group.getAttribute('data-member-ids')).split(' ');
  const toggle=group.locator('.agentic-map-marker--group');
  assert.match(await toggle.getAttribute('aria-label'),/^\d+ businesses here$/);
  const pin=page.locator('.agentic-map-marker[data-id="'+memberIds[0]+'"]');
  const position=()=>pin.evaluate(node=>node.style.transform.match(/translate\(([-.\d]+)px,\s*([-.\d]+)px\)/).slice(1).map(Number));
  await toggle.focus();
  await toggle.press('Shift');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const before=await position();
  await toggle.click();
  const panel=page.getByRole('dialog',{name:'Locations here'});
  const choice=panel.locator('.drawer-options button').first();
  await choice.waitFor();
  const listedIds=await page.locator('#results .row').evaluateAll(cards=>cards.map(card=>card.dataset.id));
  assert.ok(listedIds.length && listedIds.every(id=>memberIds.includes(id)), 'Unrelated listings are excluded from the selected group');
  assert.equal(await page.locator('.agentic-map-group-list').count(),0);
  const memberName=await choice.innerText();
  await choice.click();
  await pin.waitFor({state:'visible'});
  const after=await position();
  assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])<1,JSON.stringify({before,after}));
  assert.ok((await page.getByRole('region',{name:'Selected business'}).textContent()).includes(memberName));
  await page.getByRole('link',{name:'Board',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.feed').dataset.agenticSheetPosition);
  assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),null);
  assert.deepEqual(errors,[]);
  await ctx.close();
}
// ML-V13: save and remove listings; the shortlist stays on the device, works offline, survives reload and sends nothing.
async function checkShortlist(browser,url,width) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
  const page=await ctx.newPage(), errors=[], sent=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{if(req.method()!=='GET' || new URL(req.url()).search) sent.push(req.method()+' '+req.url());});
  await page.goto(url+'/#directory');
  await page.locator('.row').first().waitFor();
  await page.waitForFunction(()=>navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(()=>true));
  const panel=page.locator('#shortlist');
  await page.locator('#shortlist-toggle').click();
  assert.match(await panel.innerText(),/stays on this device only/);
  assert.equal(await panel.locator('li').count(),0);
  await page.locator('#shortlist-toggle').click();
  const save=name=>page.locator('#results').getByRole('button',{name:'Save to shortlist: '+name,exact:true});
  await save('Common Loaf').click();
  await save('Little Mill').click();
  await page.locator('#shortlist-toggle').click();
  assert.equal(await page.getByRole('button',{name:'Remove from shortlist: Common Loaf',exact:true}).first().getAttribute('aria-pressed'),'true');
  assert.deepEqual(await panel.locator('li a').allInnerTexts(),['Common Loaf','Little Mill']);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('msme-launch.shortlist'))),['common-loaf','little-mill']);
  assert.equal(await page.getByRole('tab',{name:'Shortlist',exact:true}).getAttribute('aria-selected'),'true');
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('.row').first().waitFor();
  await page.locator('#shortlist-toggle').click();
  assert.deepEqual(await panel.locator('li a').allInnerTexts(),['Common Loaf','Little Mill']);
  await panel.getByRole('button',{name:'Remove from shortlist: Little Mill',exact:true}).click();
  assert.deepEqual(await panel.locator('li a').allInnerTexts(),['Common Loaf']);
  assert.equal(await save('Little Mill').getAttribute('aria-pressed'),'false');
  await page.goto(url+'/#listing/common-loaf');
  await page.reload();
  assert.equal(await page.getByRole('button',{name:'Remove from shortlist: Common Loaf',exact:true}).first().getAttribute('aria-pressed'),'true');
  // A withdrawn listing drops out at the next load.
  await page.evaluate(()=>localStorage.setItem('msme-launch.shortlist',JSON.stringify(['common-loaf','gone-shop'])));
  await page.goto(url+'/#directory');
  await page.reload();
  await page.locator('#shortlist-toggle').click();
  assert.deepEqual(await page.locator('#shortlist li a').allInnerTexts(),['Common Loaf']);
  assert.deepEqual(sent,[]);
  assert.deepEqual(errors,[]);
  await ctx.close();
}
const {server,url}=await serve({port:0,edition:await fixtureEdition()});
let browser;
try {
  browser=await chromium.launch({...executable?{executablePath:executable}:{channel:'chrome'},headless:true,
    args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const snapshot=await fixtureEdition();
  // A selected pin must remain a real hit target when its detail panel is open.
  const selectionContext=await browser.newContext({viewport:{width:1104,height:900}});
  try {
    const selectionPage=await selectionContext.newPage();
    await selectionPage.goto(url+'/#map?listing=second-stitch');
    await selectionPage.locator('#selection').waitFor();
    // Match the larger panel produced by a centre with a stall roster.
    await selectionPage.locator('#selection').evaluate(panel=>{
      panel.style.width='336px'; panel.style.minHeight='276px';
    });
    const selectedPin=selectionPage.locator('.agentic-map-marker[data-id="second-stitch"]');
    await selectionPage.locator('.maplibregl-canvas').scrollIntoViewIfNeeded();
    const audit=await import(ownerFile('agentic-design-system','site/annotation-targets.js'));
    const target=await selectedPin.getAttribute('data-selection-target');
    assert.ok(target);
    await selectionPage.waitForFunction(()=>document.querySelector('#selection')?.dataset.selectionLayout==='docked');
    assert.equal((await selectedPin.evaluate(audit.assertAnnotationTargets,{requiredTargets:[target]})).ok,true);
    await selectionPage.locator('.directory-area-targets path').first().waitFor({state:'attached'});
    await selectionPage.waitForFunction(()=>{
      const map=document.querySelector('#map').getBoundingClientRect();
      for(let x=map.left+12;x<map.right-12;x+=16) for(let y=map.top+12;y<map.bottom-12;y+=16)
        if(document.elementFromPoint(x,y)?.matches('.directory-area-targets path')) return true;
      return false;
    });
    await selectionPage.locator('#selection').getByRole('button',{name:'Close',exact:true}).click();
    await selectionPage.waitForFunction(()=>getComputedStyle(document.querySelector('.agentic-map-selection-edge')).visibility==='hidden');
  } finally { await selectionContext.close(); }
  await checkSavedWalks(snapshot.listings);
  await checkVenueReview(browser);
  await checkDevAnnotations(browser);
  await checkCameraRegression(browser);
  await checkGroupClearance(browser);
  await checkReachInteraction();
  if (process.argv.length > 2) await checkUnitReview(browser, process.argv.slice(2));
  await checkEditionUpdate(browser);
  if (process.env.MSME_LEGACY_EDITION) await checkLegacyMigration(browser,process.env.MSME_LEGACY_EDITION,'.cache/fixture/'+snapshot.digest);
  const api=await bindDirectory(snapshot);
  const agentRows=(await api.invoke('@today')).native;
  assert.equal((await api.invoke('/launch')).native.reason,'concierge-only');
  for(const width of [360,1280]) {
    await checkOfflinePreview(browser,url,width);
    await checkMapArea(browser,url,width);
    await checkWiring(browser,url,width);
    await checkCategoryChips(browser,url,width);
    await checkShortlist(browser,url,width);
    await checkRound4(browser,url,width,snapshot.day);
    await checkRound5(browser,url,width);
    await checkRound6(browser,url,width);
    await checkRound7(browser,url,width);
    await checkPhoneBar(browser,url,width);
    const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
    await ctx.addInitScript(()=>Object.defineProperty(document,'modelContext',{configurable:true,value:{
      registerTool(tool){
        window.directoryTestTools ??= {};
        window.directoryTestTools[tool.name] = tool;
        window.directoryTestTool = tool;
      }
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
    assert.deepEqual(reply.edition,{day:snapshot.day,digest:snapshot.digest}); assert.equal(reply.fictionalSample,true);
    assert.deepEqual(reply.native,agentRows);
    const webMcpSummary=await page.evaluate(async()=>({
      names:Object.keys(window.directoryTestTools).sort(),
      annotations:window.directoryTestTools.query_launch_directory.annotations,
      phrase:(await window.directoryTestTools.query_launch_directory.execute({route:'#directory',phrase:'food & drink in tiong bahru'})).native.map(r=>r.id),
      listing:(await window.directoryTestTools.get_launch_listing.execute({slug:'common-loaf',radiusKm:20})).native,
      areas:(await window.directoryTestTools.list_planning_areas.execute({point:[103.832,1.284]})).native,
    }));
    assert.deepEqual(webMcpSummary.names,['compare_pois','get_launch_listing','get_poi','inspect_coverage','list_listing_journeys','list_planning_areas','query_launch_directory','search_pois']);
    // Place reads give a browser agent the same facts as MCP. Only the local host knows the withheld count.
    for(const [name,args] of [['search_pois',{point:[103.83,1.285]}],['get_poi',{id:'common-loaf'}],['compare_pois',{ids:['common-loaf','roving-repair']}],['inspect_coverage',{}]]) {
      const local=(await api.callTool(name,args)).native;
      const inPage=await page.evaluate(async([tool,input])=>(await window.directoryTestTools[tool].execute(input)).native,[name,args]);
      assert.deepEqual(inPage,JSON.parse(JSON.stringify('withheld' in local?{...local,withheld:null}:local)),name);
    }
    assert.deepEqual(webMcpSummary.annotations,{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false});
    assert.deepEqual(webMcpSummary.phrase,['common-loaf']);
    assert.equal(webMcpSummary.listing.walks[0].toSlug,'paper-harbour');
    assert.equal(webMcpSummary.areas.containingArea.id,'sg-planning-area:bukit-merah');
    assert.equal(webMcpSummary.areas.metadata.license,'Singapore Open Data Licence');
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
    await page.locator('#card-little-mill .row-title').click();
    await page.getByRole('dialog',{name:'Listing preview'}).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.activeElement?.closest('.row')?.id==='card-little-mill');
    assert.match(page.url(),/#board\/2026-12-01$/);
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
    await page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden])').first().waitFor({timeout:20000});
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
    assert.ok(await menu('Area').getByRole('menuitemradio',{checked:true}).evaluate(node=>node.offsetHeight)>=controlHeight);
    await page.screenshot({path:'.cache/checks/area-menu-'+width+'.png'});
    await trigger('Category').click();
    assert.equal(await menu('Area').count(),0);
    await page.keyboard.press('Escape');
    assert.equal(await trigger('Category').evaluate(node=>node===document.activeElement),true);
    const survivingPin=page.getByRole('button',{name:'Select Second Stitch',exact:true});
    const pinHandle=await survivingPin.elementHandle();
    await choose('Area','Queenstown'); await choose('Category','Services');
    assert.ok(await survivingPin.evaluate((node,original)=>node===original,pinHandle));
    const expected=(await api.invoke('#category',{category:'Services'})).native.filter(r=>r.area==='Queenstown');
    assert.deepEqual((await ids()).sort(),expected.map(r=>r.id).sort());
    const markers=page.locator('.agentic-map-marker[data-id]');
    assert.deepEqual(await markers.evaluateAll(nodes=>nodes.map(n=>n.dataset.id)),['second-stitch']);
    await page.locator('#card-second-stitch').getByText('Locate on map').click();
    assert.equal(await markers.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('nav [aria-current=page]').getAttribute('href'),'#map');
    await markers.press('Enter');
    const selection=page.getByRole('region',{name:'Selected business'});
    assert.equal(await selection.getByRole('link',{name:'Second Stitch'}).evaluate(n=>n===document.activeElement),true);
    await selection.getByRole('button',{name:'Close'}).click();
    assert.equal(await markers.evaluate(n=>n===document.activeElement),true);
    assert.equal(await selection.isVisible(),false);
    await markers.click();
    await selection.getByRole('button',{name:'Show in list'}).click();
    assert.equal(await page.locator('#card-second-stitch a').evaluate(n=>n===document.activeElement),true);
    await page.getByRole('searchbox').fill('Stitch');
    if (width===360) {
      assert.equal(await selection.isVisible(),false,'Filtering keeps Show in list active');
      assert.equal(await sinceTrigger.isVisible(),true);
    }
    await sinceTrigger.click();
    await latestDate.click();
    await markers.press('Enter');
    await selection.getByRole('link',{name:'Second Stitch'}).press('Enter');
    await page.getByRole('dialog',{name:'Listing preview'}).waitFor();
    await page.keyboard.press('Escape');
    await ctx.setOffline(true);
    await page.reload();
    await selection.getByRole('link',{name:'Second Stitch'}).press('Enter');
    await page.getByRole('dialog',{name:'Listing preview'}).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.activeElement?.closest('#selection'));
    if (width===360) await page.getByRole('button',{name:'List',exact:true}).click();
    assert.equal(await page.getByRole('searchbox').inputValue(),'Stitch');
    assert.equal(await page.locator('#area').inputValue(),'Queenstown');
    assert.equal(await page.locator('#category').inputValue(),'Services');
    await trigger('Launched since, 2026-12-02').waitFor();
    assert.equal(await markers.getAttribute('aria-pressed'),'true');
    assert.deepEqual(await ids(),['second-stitch']);
    await ctx.setOffline(false);
    if (width===360 && !await trigger('Category').isVisible()) await page.getByRole('button',{name:'List',exact:true}).click();
    await choose('Category','Retail');
    assert.equal(await markers.count(),0); assert.equal((await ids()).length,0);
    assert.equal(await trigger('Fit locations').isDisabled(),true);
    assert.equal(await selection.isVisible(),false);
    await trigger('Clear filters').click();
    assert.equal(await trigger('Clear filters').count(),0);
    assert.ok(await page.getByRole('searchbox').evaluate(node=>node===document.activeElement));
    assert.equal((await ids()).length,snapshot.listings.length);
    assert.equal(await markers.count(),5);
    await sinceTrigger.waitFor();
    assert.equal(await selection.isVisible(),false);
    // On a phone the full-screen map covers the neighbourhood list, so open the directory first.
    await page.getByRole('link',{name:'Directory',exact:true}).click();
    await page.locator('#overview').getByRole('button',{name:/Joo Chiat/}).click();
    assert.equal(await trigger('Area').locator('.agentic-menu-label').textContent(),'Joo Chiat');
    assert.equal(await trigger('Category').locator('.agentic-menu-label').textContent(),'All categories');
    await choose('Area','All areas');
    await page.getByRole('link',{name:'Browse the map'}).click();
    await page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden])').first().waitFor();
    await page.waitForFunction(()=>document.querySelector('.maplibregl-canvas')?.width>0);
    if ((await page.locator('#map-state').innerText()).includes('unavailable')) throw Error(await page.locator('#map-state').innerText());
    assert.match(await page.locator('#map-state').textContent(),/5 mapped businesses · 1 in the list only/);
    const panel=page.getByRole('region',{name:'Launch locations'});
    await panel.scrollIntoViewIfNeeded();
    const audit=await import(ownerFile('agentic-design-system','site/annotation-targets.js'));
    // Grouped map pins and a closed detail region retain dormant targets in the DOM; audit active targets.
    await page.evaluate(()=>{
      for(const node of document.querySelectorAll('[data-selection-target]')) {
        let hidden=false;
        for(let parent=node;parent;parent=parent.parentElement) {
          const style=getComputedStyle(parent);
          if(parent.hidden||parent.inert||parent.getAttribute('aria-hidden')==='true'||style.display==='none'
            ||style.visibility==='hidden'||style.visibility==='collapse'||Number.parseFloat(style.opacity)===0) {hidden=true;break;}
        }
        if(hidden) {
          node.dataset.auditOriginalSelectionTarget=node.getAttribute('data-selection-target');
          node.removeAttribute('data-selection-target');
        }
      }
    });
    let report;
    try {report=await page.evaluate(audit.assertAnnotationTargets,{requiredTargets:['directory.map'],scrollIntoView:true});}
    finally {await page.evaluate(()=>{
      for(const node of document.querySelectorAll('[data-audit-original-selection-target]')) {
        node.setAttribute('data-selection-target',node.dataset.auditOriginalSelectionTarget);
        delete node.dataset.auditOriginalSelectionTarget;
      }
    });}
    assert.equal(report.ok,true);
    const pixel=()=>page.locator('.agentic-map-marker[data-id]').evaluateAll(nodes=>nodes.map(node=>node.style.transform));
    await trigger('Fit locations').click();
    const initial=await pixel();
    await page.getByRole('button',{name:'Zoom in',exact:true}).click();
    await page.waitForFunction(initial=>[...document.querySelectorAll('.agentic-map-marker[data-id]')].some((node,index)=>node.style.transform!==initial[index]),initial);
    await trigger('Fit locations').click();
    await page.waitForFunction(initial=>[...document.querySelectorAll('.agentic-map-marker[data-id]')].every((node,index)=>node.style.transform===initial[index]),initial);
    await page.screenshot({path:'.cache/checks/map-'+width+'.png',fullPage:true});
    await trigger('Theme: System').click();
    await trigger('Theme: Light').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await ctx.setOffline(true);
    await page.reload();
    await page.locator('.agentic-map-marker[data-id]').first().waitFor({state:'attached'});
    await trigger('Fit locations').click();
    await page.goto(url+'/#listing/common-loaf');
    await page.reload(); await page.getByRole('dialog',{name:'Listing preview'}).getByRole('heading',{name:'Common Loaf'}).waitFor();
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
    const direct=await ctx.newPage();
    await direct.goto(url+'/#listing/common-loaf');
    await direct.getByRole('dialog',{name:'Listing preview'}).getByRole('heading',{name:'Common Loaf'}).waitFor();
    await direct.close();
    await page.locator('#listing').getByRole('button',{name:'Reachable venues',exact:true}).click();
    assert.equal(await page.getByLabel('Mode',{exact:true}).inputValue(),'walk');
    assert.match(page.url(),/walk=common-loaf/);
    await page.locator('#nav-board').click();
    await page.getByRole('heading',{name:'Launch board',exact:true}).waitFor();
    assert.equal(await page.locator('#results-title').textContent(),'Daily launches');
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
  const fallback=await browser.newContext({viewport:{width:390,height:780},hasTouch:true});
  await fallback.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      return /webgl/i.test(type) ? null : native.call(this,type,...args);
    };
  });
  const plain=await fallback.newPage();
  await plain.goto(url+'/#map');
  const svg=plain.locator('svg.agentic-geo-svg');
  await svg.waitFor();
  assert.ok(await svg.locator('path.agentic-geo-area').count() > 50, 'Bundled land and planning areas in SVG');
  const pin=svg.getByRole('button',{name:'Select Second Stitch'});
  await pin.waitFor();
  // The drawing re-fits to its container after layout settles, so wait for the final size.
  await plain.waitForFunction(()=>{const box=document.querySelector('svg.agentic-geo-svg [aria-label="Select Second Stitch"]')?.getBoundingClientRect();
    return box && box.width>=44 && box.height>=44;});
  const target=await pin.boundingBox();
  // SVG transforms can round a 44px box down by a few millionths in Playwright.
  assert.ok(target && target.width >= 43.95 && target.height >= 43.95, 'SVG business pin touch target');
  await pin.press('Enter');
  assert.equal(await pin.getAttribute('aria-pressed'),'true');
  assert.equal(await plain.getByRole('button',{name:'Filters',exact:true}).isVisible(),true);
  assert.equal(await plain.locator('#selection a.row-title').textContent(),'Second Stitch');
  assert.match(await plain.locator('#map-state').innerText(),/Offline directory · SVG fallback/);
  assert.equal(await plain.getByRole('button',{name:'Limit to map area'}).count(),0);
  await plain.getByRole('button',{name:/Walk to Paper Harbour/}).click();
  const edge=svg.getByRole('button',{name:'Select Walking route to Paper Harbour',exact:true});
  await edge.click();
  assert.equal(await svg.getByRole('button',{name:'Select Walking route to Paper Harbour',exact:true}).getAttribute('aria-pressed'),'true');
  const street=svg.locator('polyline.agentic-geo-line[aria-pressed]');
  await plain.evaluate(()=>navigator.serviceWorker.ready);
  assert.ok((await street.getAttribute('points')).split(' ').length>30);
  await fallback.setOffline(true);
  await plain.reload();
  await street.waitFor();
  assert.ok((await street.getAttribute('points')).split(' ').length>30);
  await plain.getByRole('button',{name:/Walk to Paper Harbour/}).click();
  assert.equal(await street.count(),0);
  await plain.locator('#selection a.row-title').press('Enter');
  await plain.getByRole('dialog',{name:'Listing preview'}).waitFor();
  await plain.keyboard.press('Escape');
  await plain.waitForFunction(()=>document.activeElement?.closest('#selection'));
  assert.equal(await pin.getAttribute('aria-pressed'),'true');
  if (await plain.getByRole('button',{name:'List',exact:true}).getAttribute('aria-expanded')==='false')
    await plain.getByRole('button',{name:'List',exact:true}).click();
  await plain.getByRole('searchbox').fill('Roving');
  await plain.reload();
  await svg.waitFor();
  assert.equal(await plain.getByRole('searchbox').inputValue(),'Roving');
  assert.equal(await svg.getByRole('button').count(),0);
  assert.equal(await plain.locator('#results article').count(),1);
  await plain.locator('#card-roving-repair .row-title').click();
  await plain.getByRole('dialog',{name:'Listing preview'}).waitFor();
  await plain.keyboard.press('Escape');
  await plain.waitForFunction(()=>document.activeElement?.closest('.row')?.id==='card-roving-repair');
  await fallback.close();
  console.log('WebGL unavailable: central SVG, keyboard selection and list-only result passed');
} finally { await browser?.close(); server.closeAllConnections(); await new Promise(done=>server.close(done)); }
