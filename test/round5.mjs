import assert from 'node:assert/strict';
// Browse round 5 consumer checks: ML-V24 maps hand-off, ML-V25 touch targets, ML-V26 selection Escape, ML-V27 skip links.
const MIN=44;
const link=/^https:\/\/www\.openstreetmap\.org\/\?mlat=-?\d+\.\d{6}&mlon=-?\d+\.\d{6}#map=17\/-?\d+\.\d{6}\/-?\d+\.\d{6}$/;
const commonLoaf='https://www.openstreetmap.org/?mlat=1.284000&mlon=103.832000#map=17/1.284000/103.832000';
const selected=page=>page.getByRole('region',{name:'Selected business'});
async function open(browser,url,width,{noWebgl=false}={}) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
  if (noWebgl) await ctx.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) { return /webgl/i.test(type) ? null : native.call(this,type,...args); };
  });
  const page=await ctx.newPage(), errors=[], external=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{ if (/^https?:/.test(req.url()) && !req.url().startsWith(url+'/')) external.push(req.url()); });
  return {ctx,page,errors,external};
}
const mapReady=page=>page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden]), svg.agentic-geo-svg [aria-label^="Select"]').first().waitFor({timeout:20000});

// Every visible control that stands on its own. "Outside running text": an anchor is skipped when its parent holds text of
// its own, because an inline link follows the line height of its sentence. Buttons and summaries are never skipped.
// The skip links sit off screen until they are focused and are skipped too.
export function scanTouchTargets(page,min=MIN) {
  return page.evaluate(min=>{
    const out=[];
    for (const node of document.querySelectorAll('a[href],button,summary,select,input:not([type=hidden]),textarea,[role=button],[role=link],[role=menuitem],[role=menuitemradio],[tabindex="0"]')) {
      if (node.classList.contains('skip') || node.closest('[hidden],[inert]')) continue;
      const box=node.getBoundingClientRect(), style=getComputedStyle(node);
      if (!box.width || !box.height || style.visibility==='hidden') continue;
      if (node.matches('a') && [...node.parentElement.childNodes].some(child=>child.nodeType===3 && child.textContent.trim())) continue;
      if (node.matches('input[type=checkbox],input[type=radio]') && [...node.labels].some(label=>{
        const hit=label.getBoundingClientRect(); return hit.width>=min && hit.height>=min;
      })) continue;
      if (box.width>=min && box.height>=min) continue;
      const name=(node.getAttribute('aria-label') || node.textContent || node.id || node.className).trim().replace(/\s+/g,' ').slice(0,40);
      out.push(node.tagName.toLowerCase()+'.'+[...node.classList].join('.')+' "'+name+'" '+Math.round(box.width*10)/10+'x'+Math.round(box.height*10)/10);
    }
    return out;
  },min);
}

// ML-V24 (c): one text link with the business's public point on the listing page only; none without coordinates.
// Round 6 moved it off the selection panel (ML-A19). The on-map action (ML-V24 a) is checked in test/round6.mjs.
async function checkHandoff(browser,url,width) {
  const {ctx,page,errors,external}=await open(browser,url,width);
  await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=common-loaf]')?.getAttribute('aria-pressed')==='true',undefined,{timeout:20000});
  assert.equal(await selected(page).getByRole('link',{name:'Open in OpenStreetMap',exact:true}).count(),0);
  assert.equal(await page.getByRole('link',{name:'Open in OpenStreetMap'}).count(),0);
  assert.equal(/Place links/.test(await page.locator('.agentic-map-attribution').innerText()),false);
  // The profile link stays the first link, so selecting on the map still moves focus to it.
  assert.equal(await selected(page).locator('a').first().textContent(),'Common Loaf');
  await page.goto(url+'/#listing/common-loaf');
  const own=page.getByRole('link',{name:'Open in OpenStreetMap',exact:true});
  await own.waitFor();
  assert.equal(await own.count(),1);
  assert.equal(await own.getAttribute('href'),commonLoaf);
  assert.equal(await own.getAttribute('rel'),'noopener noreferrer');
  // The on-map action comes first, then the text link.
  assert.deepEqual(await page.locator('#listing').evaluate(node=>[...node.querySelectorAll('button,a')].map(item=>item.textContent).filter(text=>/map|OpenStreetMap/i.test(text)).slice(0,2)),['Show on the map','Open in OpenStreetMap']);
  // Every listing with a point gets a link of the same shape, and a listing without one gets none.
  for (const id of ['moss-and-mortar','second-stitch','little-mill','paper-harbour']) {
    await page.goto(url+'/#listing/'+id);
    assert.match(await page.getByRole('link',{name:'Open in OpenStreetMap',exact:true}).getAttribute('href'),link,id);
  }
  await page.goto(url+'/#listing/roving-repair');
  await page.getByRole('dialog',{name:'Listing preview'}).getByRole('heading',{name:'Roving Repair'}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Open in OpenStreetMap',exact:true}).count(),0);
  // The link is never followed here, so nothing outside the page was requested.
  assert.deepEqual(external,[]); assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V25: at 360 px every standalone control in the map, directory, listing and brief views is at least 44 x 44 px.
// The board view is not in ML-V25; its day buttons come from the Design System dashboard.
async function checkTouchTargets(browser,url) {
  const {ctx,page,errors}=await open(browser,url,360);
  const scan=async name=>{ await page.waitForTimeout(300); assert.deepEqual(await scanTouchTargets(page),[],name); };
  await page.goto(url+'/#directory');
  await page.locator('.row').first().waitFor();
  await page.locator('#card-common-loaf').getByRole('button',{name:/Save to shortlist/}).click();
  await page.locator('#shortlist summary').click();
  await scan('directory');
  await page.goto(url+'/#map');
  await mapReady(page);
  await page.waitForFunction(()=>document.querySelector('.feed')?.dataset.agenticSheetPosition==='half');
  await scan('map');
  await page.locator('#card-common-loaf').getByText('Locate on map').click();
  await selected(page).locator('a.row-title').waitFor();
  await scan('map with a selection');
  // The Design System rule has to beat MapLibre's own 29 px, which loads later.
  for (const name of ['Zoom in','Zoom out']) {
    const box=await page.getByRole('button',{name,exact:true}).boundingBox();
    assert.ok(box.width>=MIN && box.height>=MIN,name+' '+box.width+'x'+box.height);
  }
  await page.goto(url+'/#listing/common-loaf');
  await page.getByText('Show review QR').waitFor();
  await page.getByText('Show review QR').click();
  await scan('listing');
  await page.goto(url+'/#opening-pack');
  await scan('brief');
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V26: Escape on a selected business clears it like Close and returns focus to its pin, with and without WebGL.
async function checkEscape(browser,url,width,noWebgl) {
  const {ctx,page,errors}=await open(browser,url,width,{noWebgl});
  const hash='#map?area=Tiong+Bahru&listing=common-loaf';
  const pinFocused=()=>page.evaluate(()=>{
    const node=document.activeElement;
    return node?.getAttribute('aria-label')==='Select Common Loaf' || Boolean(node?.matches('.agentic-map-marker--group') && node.closest('.agentic-map-group'));
  });
  // Nothing is selected on the plain map: Escape does nothing.
  await page.goto(url+'/#map'); await mapReady(page);
  const fit=page.getByRole('button',{name:'Fit locations',exact:true});
  for (let wait=0;wait<50 && !await fit.isEnabled();wait++) await page.waitForTimeout(100);
  await fit.focus();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>location.hash),'#map');
  assert.equal(await selected(page).isVisible(),false);
  // A selection: Escape from inside the panel.
  await page.goto(url+'/'+hash); await mapReady(page);
  const selectedCard=page.locator('#card-common-loaf[data-selected]');
  await selectedCard.waitFor({state:width===360?'attached':'visible'});
  if (width===360) await selected(page).waitFor({state:'visible'});
  const profile=selected(page).locator('a.row-title');
  await profile.waitFor();
  await profile.focus();
  // IME composition: Escape belongs to the input method.
  await page.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,isComposing:true})));
  assert.equal(await selected(page).isVisible(),true);
  await page.keyboard.press('Escape');
  await selected(page).waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>location.hash),'#map');
  assert.equal(await page.locator('#card-common-loaf[data-selected]').count(),0);
  assert.equal(await pinFocused(),true);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V27: a skip link to the list is reached within three Tab presses and moves focus to the list heading.
async function checkSkipLinks(browser,url,width) {
  const {ctx,page,errors}=await open(browser,url,width);
  const sheet=page.locator('.feed');
  const second=async()=>{
    for (let press=1;press<=3;press++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(()=>document.activeElement?.textContent)==='Skip to the list') return press;
    }
    return 0;
  };
  for (const hash of ['#board','#directory']) {
    await page.goto(url+'/'+hash);
    await page.reload();
    await page.locator('.row').first().waitFor();
    assert.ok(await second(),'Skip link reached in three presses on '+hash);
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'results-title');
    assert.equal(await page.evaluate(()=>location.hash),hash);
  }
  // On the phone map the sheet may be collapsed: the skip link opens it before it moves focus.
  await page.goto(url+'/#map');
  await page.reload();
  await mapReady(page);
  if (width===360) {
    await page.waitForFunction(()=>document.querySelector('.feed')?.dataset.agenticSheetPosition);
    // A script click keeps the Tab start at the top of the page, as a visitor who collapsed the sheet earlier would not.
    await page.getByRole('button',{name:'List',exact:true}).evaluate(node=>node.click());
    assert.equal(await sheet.getAttribute('data-agentic-sheet-position'),'collapsed');
    assert.equal(await page.locator('#results-title').isVisible(),false);
  }
  await page.evaluate(()=>{ document.activeElement?.blur(); getSelection().collapse(document.body,0); window.scrollTo(0,0); });
  assert.ok(await second(),'Skip link reached in three presses on the map');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'results-title');
  assert.equal(await page.locator('#results-title').isVisible(),true);
  if (width===360) assert.notEqual(await sheet.getAttribute('data-agentic-sheet-position'),'collapsed');
  assert.match(await page.evaluate(()=>location.hash),/^#map/);
  // A direct listing keeps the directory available behind its panel.
  await page.goto(url+'/#listing/common-loaf');
  await page.getByRole('dialog',{name:'Listing preview'}).getByRole('heading',{name:'Common Loaf'}).waitFor();
  assert.equal(await page.getByText('Skip to the list',{exact:true}).count(),1);
  assert.equal(await page.getByText('Skip to the list',{exact:true}).evaluate(node=>node.hidden),false);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

export async function checkRound5(browser,url,width) {
  await checkHandoff(browser,url,width);
  if (width===360) await checkTouchTargets(browser,url);
  await checkEscape(browser,url,width,false);
  await checkEscape(browser,url,width,true);
  await checkSkipLinks(browser,url,width);
  console.log(width+'px maps hand-off, touch targets, selection Escape and skip links: passed');
}
