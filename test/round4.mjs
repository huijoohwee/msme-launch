import assert from 'node:assert/strict';
import {fillSearch, hashOf, ids, mapOption, open, panel, saved, selected, showList, showMap, visit} from './fixtures/page.mjs';
// Browse round 4 consumer checks: ML-V18 selection link, ML-V20 example phrase, ML-V21 alternatives, ML-V22 edition date, ML-V23 share.
const codecHash=/^#map\?area=[^&=]+&listing=[^&=]+$/;
const pressed=(page,id)=>page.waitForFunction(id=>document.querySelector('.agentic-map-marker[data-id="'+id+'"]')?.getAttribute('aria-pressed')==='true',id);

// The card follows its pin. A press that starts on a card button must still end there while the map moves.
export async function checkSteadyCard(browser,url) {
  for (const touch of [false,true]) {
    const {ctx,page,errors}=await open(browser,url,360);
    await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
    // A phone link to one place shows the map and its card, not the list.
    await selected(page).waitFor({state:'visible'});
    assert.equal(await panel(page).isVisible(),false);
    // A linked place starts in the middle of the map, where zooming would not move its pin.
    await mapOption(page,'Fit locations','menuitem');
    const show=selected(page).getByRole('button',{name:'Show in list'});
    await show.click({trial:true});
    const box=await show.boundingBox(), point={x:box.x+box.width/2,y:box.y+box.height/2};
    const cdp=await ctx.newCDPSession(page);
    const send=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart' ? [point] : []});
    if (touch) await send('touchStart'); else { await page.mouse.move(point.x,point.y); await page.mouse.down(); }
    const held=await show.boundingBox();
    await page.evaluate(async()=>{
      const pin=document.querySelector('.agentic-map-marker[data-id=common-loaf]'), top=()=>pin.getBoundingClientRect().top;
      const start=top(); document.querySelector('.maplibregl-ctrl-zoom-in').click();
      while (Math.abs(top()-start)<=4) await new Promise(requestAnimationFrame);
      for (let last; last!==top();) { last=top(); await new Promise(done=>setTimeout(done,100)); }
    });
    assert.deepEqual(await show.boundingBox(),held,'The card holds still while pressed');
    if (touch) await send('touchEnd'); else await page.mouse.up();
    await page.waitForFunction(()=>document.activeElement?.closest('#card-common-loaf'));
    await page.locator('#card-paper-harbour').getByText('Locate on map').click();
    await panel(page).waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
}

// ML-V18: one link per map selection, history per selection, bad links open the plain map.
export async function checkSelectionLink(browser,url,width) {
  const {ctx,page,errors,sent}=await open(browser,url,width);
  await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await pressed(page,'common-loaf');
  assert.equal(await page.locator('#area').inputValue(),'Tiong Bahru');
  assert.ok((await selected(page).textContent()).includes('Common Loaf'));
  assert.equal(await hashOf(page),'#map?area=Tiong+Bahru&listing=common-loaf');
  // The link never picks up the shortlist, phrase, camera or category.
  const save=width===360 ? selected(page) : page.locator('#results');
  await save.getByRole('button',{name:'Save to shortlist: Common Loaf',exact:true}).click();
  // Both the card and the map controls remain reachable when the card is open.
  await showMap(page);
  await selected(page).getByRole('button',{name:'Close'}).click({trial:true});
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  await selected(page).getByRole('button',{name:'Show in list'}).click();
  await page.locator('#card-paper-harbour').getByText('Locate on map').click();
  const hash=()=>hashOf(page);
  assert.equal(await hash(),'#map?area=Tiong+Bahru&listing=paper-harbour');
  assert.ok((await selected(page).textContent()).includes('Paper Harbour'));
  await selected(page).getByRole('button',{name:'Close'}).click();
  assert.equal(await hash(),'#map');
  await page.goBack();
  assert.equal(await hash(),'#map?area=Tiong+Bahru&listing=paper-harbour');
  await pressed(page,'paper-harbour');
  await page.goBack();
  assert.equal(await hash(),'#map?area=Tiong+Bahru&listing=common-loaf');
  await pressed(page,'common-loaf');
  assert.ok((await selected(page).textContent()).includes('Common Loaf'));
  await page.goForward();
  await pressed(page,'paper-harbour');
  assert.match(await hash(),codecHash);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('msme-launch.shortlist'))),['common-loaf']);
  assert.deepEqual(sent,[]); assert.deepEqual(errors,[]);
  await ctx.close();
  // Links that cannot open a listing show the plain map; only a missing listing or area says why.
  const cases=[
    ['#map?listing=gone-shop',/no longer in this edition/],
    ['#map?area=Nowhere&listing=common-loaf',/area is not in this edition/],
    ['#map?listing=%E0%A4%A',null],['#map?x=1',null],['#map?',null],['#map?category=Retail&listing=common-loaf',null],
  ];
  for (const [bad,notice] of cases) {
    const bare=await open(browser,url,width);
    await bare.page.goto(url+'/'+bad);
    await panel(bare.page).waitFor({state:'visible'});
    assert.equal(await hashOf(bare.page),'#map',bad);
    assert.equal(await bare.page.locator('#area').inputValue(),'');
    assert.equal(await selected(bare.page).isVisible(),false,bad);
    const note=bare.page.locator('#link-notice'), text=await note.isVisible() ? await note.innerText() : '';
    if (notice) assert.match(text,notice,bad); else assert.equal(text,'',bad);
    assert.deepEqual(bare.errors,[]);
    await bare.ctx.close();
  }
  // When the map cannot load, the link still shows the list with the listing selected.
  const lost=await open(browser,url,width,{serviceWorkers:'block'});
  await lost.page.route('**/map-view.css',route=>route.abort());
  await lost.page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await lost.page.locator('#card-common-loaf[data-selected]').waitFor();
  await lost.page.getByText('Map unavailable. Browse the same businesses in the list.').waitFor();
  assert.equal(await lost.page.locator('#card-paper-harbour[data-selected]').count(),0);
  await lost.ctx.close();
}

// ML-V20: Search reads phrases on every page. Its example comes from published labels and works as written.
export async function checkExamples(browser,url,width) {
  const {ctx,page,errors,sent}=await open(browser,url,width);
  for (const [address,after] of [['#map','#map?area=Joo+Chiat&category=Food+%26+drink'],['#board/2026-12-01','#board/2026-12-01']]) {
    await visit(page,url+'/'+address);
    await page.getByRole('button',{name:'Search venues',exact:true}).click();
    const hint=page.locator('#search-hint'), search=page.getByRole('searchbox');
    assert.equal(await hint.innerText(),'Try “Food & drink in Joo Chiat”');
    assert.equal(await search.getAttribute('aria-describedby'),await hint.getAttribute('id'));
    await search.fill('Food & drink in Joo Chiat');
    assert.equal(await page.locator('#category').inputValue(),'Food & drink');
    assert.equal(await page.locator('#area').inputValue(),'Joo Chiat');
    assert.equal(await search.inputValue(),'');
    assert.deepEqual(await ids(page),['little-mill']);
    assert.equal(await hashOf(page),after);
    await search.press('Escape');
    // Clearing the filters opens Search again.
    await page.locator('#clear-filters').click();
    await search.press('Escape');
  }
  // Filters the reader picked on the board stay when they open the full list.
  await fillSearch(page,'retail in joo chiat');
  await page.getByRole('searchbox').press('Escape');
  await page.locator('#all-listings').click();
  await page.waitForFunction(()=>location.hash==='#map?area=Joo+Chiat&category=Retail');
  assert.deepEqual(await ids(page),['moss-and-mortar']);
  assert.deepEqual(sent,[]); assert.deepEqual(errors,[]);
  await ctx.close();
}

// Nearby discovery uses the shared travel filter and can select a reachable venue on the map.
export async function checkAlternatives(browser,url,width) {
  const {ctx,page,errors}=await open(browser,url,width);
  await visit(page,url+'/#listing/common-loaf');
  await page.locator('#listing').getByRole('button',{name:'Reachable venues'}).click();
  await page.waitForFunction(()=>location.hash.includes('walk=common-loaf'));
  await page.locator('#selection[data-id="common-loaf"]').waitFor({state:'visible'});
  await page.getByLabel('Walking distance limit').selectOption('10');
  await page.keyboard.press('Escape');
  await showList(page);
  await page.locator('#card-little-mill').getByText('Locate on map').click();
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=little-mill]')?.getAttribute('aria-pressed')==='true',undefined,{timeout:20000});
  assert.match(await page.evaluate(()=>location.hash),/walk=common-loaf.*listing=little-mill/);
  assert.ok((await selected(page).textContent()).includes('Little Mill'));
  // A listing without a location cannot start a distance search.
  await visit(page,url+'/#listing/roving-repair');
  // The walking filter hides this venue's card, so its details stand above the list.
  await page.locator('.feed > #listing').getByRole('heading',{name:'Roving Repair',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Show on the map'}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Reachable venues'}).count(),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V22: the Info tab gives the edition and its date from the snapshot, online and offline, on every browse view.
export async function checkEditionDate(browser,url,width,day) {
  const {ctx,page,errors}=await open(browser,url,width);
  for (const online of [true,false]) {
    if (!online) await ctx.setOffline(true);
    for (const hash of ['#board','#map']) {
      await visit(page,url+'/'+hash); if (online) await saved(page);
      await page.reload(); await panel(page).waitFor({state:'visible'});
      await panel(page).getByRole('tab',{name:'Info',exact:true}).click();
      assert.equal(await page.locator('#edition').innerText(),'Sample edition');
      assert.equal(await page.locator('#edition-date time').getAttribute('datetime'),day);
      assert.match(await page.locator('#edition-date').innerText(),new RegExp('Edition date '+day+' · [0-9a-f]{12}$'));
      if (!online) await page.getByText('Offline · Showing the saved sample edition for '+day+'.').waitFor();
      await showList(page);
    }
  }
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V23: Share uses the permanent listing link; the page never fails when sharing or copying is refused.
export async function checkShare(browser,url,width) {
  const {ctx,page,errors,sent}=await open(browser,url,width,{init:()=>{
    window.__shared=[]; window.__copied=[]; window.__mode='share'; window.__clip='ok';
    Object.defineProperty(navigator,'share',{configurable:true,writable:true,value:async data=>{
      window.__shared.push(data);
      if (window.__mode==='cancel') throw new DOMException('cancelled','AbortError');
    }});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
      if (window.__clip==='refuse') throw new DOMException('denied','NotAllowedError');
      window.__copied.push(text);
    }}});
  }});
  await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await page.goto(url+'/#listing/common-loaf');
  const share=page.getByRole('button',{name:'Share',exact:true});
  const status=page.locator('.share-status');
  const permanent=url+'/#listing/common-loaf';
  await share.click();
  await page.waitForFunction(()=>window.__shared.length===1);
  assert.deepEqual(await page.evaluate(()=>window.__shared),[{title:'Common Loaf',url:permanent}]);
  assert.equal(await status.innerText(),'');
  await page.evaluate(()=>{ window.__mode='cancel'; });
  await share.click();
  await page.waitForFunction(()=>window.__shared.length===2);
  assert.deepEqual(await page.evaluate(()=>window.__copied),[]);
  assert.equal(await status.innerText(),'');
  await page.evaluate(()=>{ window.__mode='share'; Object.defineProperty(navigator,'share',{configurable:true,value:undefined}); });
  await share.click();
  await page.getByText('Link copied to the clipboard.').waitFor();
  assert.deepEqual(await page.evaluate(()=>window.__copied),[permanent]);
  await page.evaluate(()=>{ window.__clip='refuse'; });
  await share.click();
  await page.getByText('Copy this link: '+permanent).waitFor();
  assert.deepEqual(sent,[]); assert.deepEqual(errors,[]);
  await ctx.close();
}

export async function checkRound4(browser,url,width,day) {
  await checkSelectionLink(browser,url,width);
  if (width===360) await checkSteadyCard(browser,url);
  await checkExamples(browser,url,width);
  await checkAlternatives(browser,url,width);
  await checkEditionDate(browser,url,width,day);
  await checkShare(browser,url,width);
  console.log(width+'px selection link, example phrase, travel reach, edition date and share: passed');
}
