import assert from 'node:assert/strict';
// Browse round 4 consumer checks: ML-V18 selection link, ML-V20 examples, ML-V21 alternatives, ML-V22 edition date, ML-V23 share.
const codecHash=/^#map\?area=[^&=]+&listing=[^&=]+$/;
async function open(browser,width,{init,serviceWorkers='allow'}={}) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light',serviceWorkers});
  if (init) await ctx.addInitScript(init);
  const page=await ctx.newPage(), errors=[], sent=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{ if (req.method()!=='GET') sent.push(req.method()+' '+req.url()); });
  return {ctx,page,errors,sent};
}
const selected=page=>page.getByRole('region',{name:'Selected business'});

// The card follows its pin. A press that starts on a card button must still end there while the map moves.
export async function checkSteadyCard(browser,url) {
  for (const touch of [false,true]) {
    const {ctx,page,errors}=await open(browser,360);
    await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
    await page.locator('.feed[data-agentic-sheet-position=collapsed]').waitFor();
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
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
}

// ML-V18: one link per map selection, history per selection, bad links open the plain map.
export async function checkSelectionLink(browser,url,width) {
  const {ctx,page,errors,sent}=await open(browser,width);
  await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await page.locator('.agentic-map-marker[data-id=common-loaf]').waitFor({state:'attached',timeout:20000});
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=common-loaf]')?.getAttribute('aria-pressed')==='true');
  assert.equal(await page.locator('#area').inputValue(),'Tiong Bahru');
  assert.ok((await selected(page).textContent()).includes('Common Loaf'));
  assert.equal(await page.evaluate(()=>location.hash),'#map?area=Tiong+Bahru&listing=common-loaf');
  // The link never picks up the shortlist, phrase, camera or category.
  const save=width===360
    ? selected(page).getByRole('button',{name:'Save to shortlist: Common Loaf',exact:true})
    : page.locator('#results').getByRole('button',{name:'Save to shortlist: Common Loaf',exact:true});
  await save.click();
  // Both the card and the map controls remain reachable when the card is open.
  await selected(page).getByRole('button',{name:'Close'}).click({trial:true});
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  if (width===360) await selected(page).getByRole('button',{name:'Show in list'}).click();
  await page.locator('#card-paper-harbour').getByText('Locate on map').click();
  const hash=()=>page.evaluate(()=>location.hash);
  assert.equal(await hash(),'#map?area=Tiong+Bahru&listing=paper-harbour');
  assert.ok((await selected(page).textContent()).includes('Paper Harbour'));
  await selected(page).getByRole('button',{name:'Close'}).click();
  assert.equal(await hash(),'#map');
  await page.goBack();
  assert.equal(await hash(),'#map?area=Tiong+Bahru&listing=paper-harbour');
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=paper-harbour]')?.getAttribute('aria-pressed')==='true');
  await page.goBack();
  assert.equal(await hash(),'#map?area=Tiong+Bahru&listing=common-loaf');
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=common-loaf]')?.getAttribute('aria-pressed')==='true');
  assert.ok((await selected(page).textContent()).includes('Common Loaf'));
  await page.goForward();
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=paper-harbour]')?.getAttribute('aria-pressed')==='true');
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
    const bare=await open(browser,width);
    await bare.page.goto(url+'/'+bad);
    await bare.page.locator('#map-dock').waitFor({state:'visible'});
    assert.equal(await bare.page.evaluate(()=>location.hash),'#map',bad);
    assert.equal(await bare.page.locator('#area').inputValue(),'');
    assert.equal(await selected(bare.page).isVisible(),false,bad);
    const text=await bare.page.locator('#link-notice').evaluate(node=>node.hidden?'':node.textContent);
    if (notice) assert.match(text,notice,bad); else assert.equal(text,'',bad);
    assert.deepEqual(bare.errors,[]);
    await bare.ctx.close();
  }
  // When the map cannot load, the link still shows the list with the listing selected.
  const lost=await open(browser,width,{serviceWorkers:'block'});
  await lost.page.route('**/map-view.css',route=>route.abort());
  await lost.page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await lost.page.locator('#card-common-loaf[data-selected]').waitFor();
  await lost.page.waitForFunction(()=>/unavailable/i.test(document.getElementById('map-state')?.textContent ?? ''));
  assert.equal(await lost.page.locator('#card-paper-harbour[data-selected]').count(),0);
  await lost.ctx.close();
}

// ML-V20: examples come from published labels, fill the box and apply through the phrase route.
async function checkExamples(browser,url,width) {
  const {ctx,page,errors,sent}=await open(browser,width);
  await page.goto(url+'/#directory');
  await page.locator('.row').first().waitFor();
  const examples=page.locator('#phrase-examples button');
  const expected=['Food & drink in Joo Chiat','Food & drink in Tiong Bahru','Retail in Joo Chiat'];
  assert.deepEqual(await examples.allInnerTexts(),expected);
  assert.doesNotMatch(await page.locator('#phrase-examples').innerText(),/\d/);
  await page.getByRole('searchbox').fill('moss');
  assert.equal(await page.locator('#phrase-examples').isVisible(),false);
  await page.getByRole('searchbox').fill('');
  await examples.nth(0).click();
  assert.equal(await page.locator('#category').inputValue(),'Food & drink');
  assert.equal(await page.locator('#area').inputValue(),'Joo Chiat');
  assert.equal(await page.getByRole('searchbox').inputValue(),'');
  assert.deepEqual(await page.locator('.row').evaluateAll(nodes=>nodes.map(n=>n.dataset.id)),['little-mill']);
  const again=await open(browser,width);
  await again.page.goto(url+'/#directory');
  await again.page.locator('.row').first().waitFor();
  assert.deepEqual(await again.page.locator('#phrase-examples button').allInnerTexts(),expected);
  assert.deepEqual(sent,[]); assert.deepEqual(errors,[]);
  await again.ctx.close(); await ctx.close();
}

// Nearby discovery uses the shared travel filter and can select a reachable venue on the map.
async function checkAlternatives(browser,url,width) {
  const {ctx,page,errors}=await open(browser,width);
  await page.goto(url+'/#listing/common-loaf');
  await page.locator('#listing').getByRole('button',{name:'Reachable venues'}).click();
  await page.waitForFunction(()=>location.hash.includes('walk=common-loaf'));
  await page.locator('#selection[data-id="common-loaf"]').waitFor({state:'visible'});
  if (width===360 && await page.getByRole('button',{name:'List',exact:true}).getAttribute('aria-expanded')==='false')
    await page.getByRole('button',{name:'List',exact:true}).click();
  await page.getByLabel('Walking distance limit').focus();
  await page.getByLabel('Walking distance limit').selectOption('10');
  if (width===360 && await page.getByRole('button',{name:'List',exact:true}).getAttribute('aria-expanded')==='false')
    await page.getByRole('button',{name:'List',exact:true}).click();
  await page.locator('#card-little-mill').getByRole('button',{name:'Locate on map'}).click();
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=little-mill]')?.getAttribute('aria-pressed')==='true',undefined,{timeout:20000});
  assert.match(await page.evaluate(()=>location.hash),/walk=common-loaf.*listing=little-mill/);
  assert.ok((await selected(page).textContent()).includes('Little Mill'));
  // A listing without a location cannot start a distance search.
  await page.goto(url+'/#listing/roving-repair');
  await page.getByRole('heading',{name:'Roving Repair',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Reachable venues'}).count(),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V22: the edition date comes from the snapshot, online and offline, on every browse view.
async function checkEditionDate(browser,url,width,day) {
  const {ctx,page,errors}=await open(browser,width);
  await page.goto(url);
  await page.waitForFunction(()=>navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(()=>true));
  await page.evaluate(async()=>{await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller) await new Promise(done=>navigator.serviceWorker.addEventListener('controllerchange',done,{once:true}));});
  for (const hash of ['#board','#directory','#map']) {
    await page.goto(url+'/'+hash); await page.reload();
    assert.equal(await page.locator('#edition').textContent(),'Sample edition');
    assert.equal(await page.locator('#edition-date time').getAttribute('datetime'),day);
    assert.match(await page.locator('#edition-date').innerText(),new RegExp('Edition date '+day));
  }
  await ctx.setOffline(true);
  for (const hash of ['#directory','#map']) {
    await page.goto(url+'/'+hash); await page.reload();
    assert.match(await page.locator('#edition-date').innerText(),new RegExp(day));
    assert.match(await page.locator('#connection').innerText(),new RegExp('Offline · Showing the saved sample edition for '+day));
  }
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V23: Share uses the permanent listing link; the page never fails when sharing or copying is refused.
async function checkShare(browser,url,width) {
  const {ctx,page,errors,sent}=await open(browser,width,{init:()=>{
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
  console.log(width+'px selection link, examples, travel reach, edition date and share: passed');
}
