import assert from 'node:assert/strict';
import {card, hashOf, mapReady, open, panel, selected, showList, showMap, visit} from './fixtures/page.mjs';
// Browse round 5 consumer checks: ML-V24 maps hand-off, ML-V25 touch targets, ML-V26 selection Escape, ML-V27 skip links.
const MIN=44;
const link=/^https:\/\/www\.openstreetmap\.org\/\?mlat=-?\d+\.\d{6}&mlon=-?\d+\.\d{6}#map=17\/-?\d+\.\d{6}\/-?\d+\.\d{6}$/;
const commonLoaf='https://www.openstreetmap.org/?mlat=1.284000&mlon=103.832000#map=17/1.284000/103.832000';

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
export async function checkHandoff(browser,url,width) {
  const {ctx,page,errors,external}=await open(browser,url,width);
  await page.goto(url+'/#map?area=Tiong+Bahru&listing=common-loaf');
  await page.waitForFunction(()=>document.querySelector('.agentic-map-marker[data-id=common-loaf]')?.getAttribute('aria-pressed')==='true',undefined,{timeout:20000});
  assert.equal(await selected(page).getByRole('link',{name:'Open in OpenStreetMap',exact:true}).count(),0);
  assert.equal(await page.getByRole('link',{name:'Open in OpenStreetMap'}).count(),0);
  // The profile link stays the first link, so selecting on the map still moves focus to it.
  assert.equal(await selected(page).locator('a').first().textContent(),'Common Loaf');
  await visit(page,url+'/#listing/common-loaf');
  const own=page.getByRole('link',{name:'Open in OpenStreetMap',exact:true});
  await own.waitFor();
  assert.equal(await own.count(),1);
  assert.equal(await own.getAttribute('href'),commonLoaf);
  assert.equal(await own.getAttribute('rel'),'noopener noreferrer');
  // The card offers its own on-map action, so the details inside it add only the outside link.
  assert.equal(await card(page,'common-loaf').getByText('Locate on map').isVisible(),true);
  assert.equal(await page.getByRole('button',{name:'Show on the map'}).count(),0);
  // Every listing with a point gets a link of the same shape, and a listing without one gets none.
  for (const id of ['moss-and-mortar','second-stitch','little-mill','paper-harbour']) {
    await page.goto(url+'/#listing/'+id);
    await page.locator('#listing[data-venue-id="'+id+'"]').waitFor({state:'visible'});
    assert.match(await page.getByRole('link',{name:'Open in OpenStreetMap',exact:true}).getAttribute('href'),link,id);
  }
  await page.goto(url+'/#listing/roving-repair');
  await page.locator('#listing[data-venue-id="roving-repair"]').waitFor({state:'visible'});
  assert.equal(await page.getByRole('link',{name:'Open in OpenStreetMap',exact:true}).count(),0);
  // The link is never followed here, so nothing outside the page was requested.
  assert.deepEqual(external,[]); assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V25: at 360 px every standalone control on the board, list, map, listing, Info and brief views is at least 44 x 44 px.
export async function checkTouchTargets(browser,url,width) {
  if (width!==360) return;
  const {ctx,page,errors}=await open(browser,url,360);
  const scan=async name=>{ await page.waitForTimeout(300); assert.deepEqual(await scanTouchTargets(page),[],name); };
  await visit(page,url+'/#board');
  await scan('board');
  await visit(page,url+'/#map');
  await mapReady(page);
  await card(page,'common-loaf').getByRole('button',{name:/Save to shortlist/}).click();
  await scan('list');
  await page.locator('#shortlist-toggle').click();
  await scan('shortlist');
  await panel(page).getByRole('tab',{name:'Info',exact:true}).click();
  await page.locator('#planning-areas > summary').click();
  await page.locator('#planning-areas-table').getByText('Bukit Merah').first().waitFor();
  await scan('info');
  await showMap(page);
  await scan('map');
  await showList(page);
  await card(page,'common-loaf').getByText('Locate on map').click();
  await selected(page).locator('a.row-title').waitFor();
  await scan('map with a selection');
  // The Design System rule has to beat MapLibre's own 29 px, which loads later.
  for (const name of ['Zoom in','Zoom out']) {
    const box=await page.getByRole('button',{name,exact:true}).boundingBox();
    assert.ok(box.width>=MIN && box.height>=MIN,name+' '+box.width+'x'+box.height);
  }
  await visit(page,url+'/#listing/common-loaf');
  await page.getByText('Show review QR').click();
  await scan('listing');
  await page.goto(url+'/#opening-pack');
  await page.locator('#brief-form').waitFor();
  await scan('brief');
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V26: Escape on a selected business clears it like Close and returns focus to its pin, with and without WebGL.
export async function checkEscape(browser,url,width,day,noWebgl=false) {
  const {ctx,page,errors}=await open(browser,url,width,{noWebgl});
  const hash='#map?area=Tiong+Bahru&listing=common-loaf';
  const pinFocused=()=>page.evaluate(()=>{
    const node=document.activeElement;
    return node?.getAttribute('aria-label')==='Select Common Loaf' || Boolean(node?.matches('.agentic-map-marker--group') && node.closest('.agentic-map-group'));
  });
  // Nothing is selected on the plain map: Escape does nothing.
  await visit(page,url+'/#map'); await mapReady(page); await showMap(page);
  await page.locator('#browse-map').focus();
  await page.keyboard.press('Escape');
  assert.equal(await hashOf(page),'#map');
  assert.equal(await selected(page).isVisible(),false);
  // A selection: Escape from inside the card on the map.
  await page.goto(url+'/'+hash); await mapReady(page);
  await selected(page).waitFor({state:'visible'});
  await page.locator('#card-common-loaf[data-selected]').waitFor({state:'attached'});
  const profile=selected(page).locator('a.row-title');
  await profile.waitFor();
  await profile.focus();
  // IME composition: Escape belongs to the input method.
  await page.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,isComposing:true})));
  assert.equal(await selected(page).isVisible(),true);
  await page.keyboard.press('Escape');
  await selected(page).waitFor({state:'hidden'});
  assert.equal(await hashOf(page),'#map');
  assert.equal(await page.locator('#card-common-loaf[data-selected]').count(),0);
  assert.equal(await pinFocused(),true);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V27: a skip link to the list is reached within three Tab presses and moves focus to the list heading.
export async function checkSkipLinks(browser,url,width) {
  const {ctx,page,errors}=await open(browser,url,width);
  const second=async()=>{
    for (let press=1;press<=3;press++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(()=>document.activeElement?.textContent)==='Skip to the list') return press;
    }
    return 0;
  };
  for (const [hash,open] of [['#board',true],['#map',true],['#map',false]]) {
    await visit(page,url+'/'+hash);
    await page.reload();
    await panel(page).waitFor({state:'visible'});
    // The skip link opens a closed panel before it moves focus.
    if (!open) { await showMap(page); await page.locator('.skip').first().focus(); }
    assert.ok(await second(),'Skip link reached in three presses on '+hash);
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='results-title');
    assert.equal(await page.locator('#results-title').isVisible(),true);
    assert.equal(await hashOf(page),hash);
  }
  // A direct listing keeps the list around its details.
  await page.goto(url+'/#listing/common-loaf');
  await page.locator('#listing').waitFor({state:'visible'});
  assert.equal(await page.getByText('Skip to the list',{exact:true}).count(),1);
  assert.equal(await page.getByText('Skip to the list',{exact:true}).evaluate(node=>node.hidden),false);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

export async function checkRound5(browser,url,width) {
  await checkHandoff(browser,url,width);
  await checkTouchTargets(browser,url,width);
  for (const noWebgl of [false,true]) await checkEscape(browser,url,width,null,noWebgl);
  await checkSkipLinks(browser,url,width);
  console.log(width+'px maps hand-off, touch targets, selection Escape and skip links: passed');
}
