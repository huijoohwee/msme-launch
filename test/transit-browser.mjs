import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serve} from '../scripts/serve.mjs';
import {serveDev} from '../scripts/dev.mjs';
import {ownerFile} from '../scripts/owners.mjs';
import {venueEdition} from './fixtures/venues.mjs';
import {checkWalkingReach} from './travel-browser.mjs';

async function showVenues(page) {
  const panel=page.locator('#detail-drawer');
  if (!await panel.isVisible()) await page.getByRole('button',{name:'Listings',exact:true}).click();
  else if (!await panel.locator('.feed').isVisible()) await panel.getByRole('tab',{name:'Listings'}).click();
  await panel.locator('.feed').waitFor({state:'visible'});
}
async function hideVenues(page) {
  const panel=page.locator('#detail-drawer');
  if (await panel.isVisible()) await panel.getByRole('button',{name:'Close',exact:true}).click();
}
async function showTravel(page) {
  if (!await page.locator('#travel-popup').isVisible()) await page.getByRole('button',{name:'Travel time',exact:true}).click();
  await page.locator('#travel-popup .reach-settings').waitFor({state:'visible'});
}
async function hideTravel(page) {
  if (await page.locator('#travel-popup').isVisible()) await page.getByRole('button',{name:'Travel time',exact:true}).click();
}

export function fixture({includeRemote=false,includeClose=false,includeBounds=false} = {}) {
  const dir=mkdtempSync(join(tmpdir(),'feed-'));
  const write=(name,text)=>{
    writeFileSync(join(dir,name),text);
    return createHash('sha256').update(text).digest('hex');
  };
  const tables={
    agency: 'agency_name,agency_timezone\nSample,Asia/Singapore',
    stops: 'stop_id,stop_name,stop_lon,stop_lat\n001,"North, Stop",103.82,1.30\n002,East Stop,103.86,1.30',
    routes: 'route_id,route_short_name,route_type\n10,East,3',
    trips: 'trip_id,route_id,service_id\nt,10,s',
    stop_times: 'trip_id,stop_id,stop_sequence,arrival_time,departure_time\nt,002,10,08:26:00,08:26:00\nt,001,1,08:02:00,08:02:00',
    calendar_dates: 'service_id,date,exception_type\ns,20200102,1',
  };
  const credit={source:'Local fixture',licence:'Test only',asOf:'2020-01-01',accessedOn:'2020-01-02'};
  const hashes=Object.fromEntries(Object.entries(tables).map(([key,text])=>[key,write(key+'.txt',text)]));
  write('feed.json',JSON.stringify({...credit,serviceDate:'20200102',tables:hashes}));
  const inputSha256=write('places.geojson',JSON.stringify({type:'FeatureCollection',
    features:['Studio','Museum',...(includeRemote?['Remote']:[]),...(includeClose?['Gallery','Library','Market','Hall']:[]),
      ...(includeBounds?['West','East']:[])].map((category,i)=>({type:'Feature',id:'place-'+i,
      properties:{name:category,category,summary:'Local place',internal:'private-column'},
      geometry:{type:'Point',coordinates:category==='Remote'||category==='West'?[103.70,1.34]:category==='East'?[103.95,1.34]:
        i>=2?[103.85998+(i-2)*0.000001,1.3]:[i?103.86:103.82,1.3]}}))}));
  write('source.json',JSON.stringify({...credit,profile:'directory',inputSha256}));
  return {dir,venues:[join(dir,'places.geojson'),join(dir,'source.json'),'--gtfs='+join(dir,'feed.json')],
    dispose:()=>rmSync(dir,{recursive:true,force:true})};
}

export async function checkDevAnnotations(browser, {withTransit = false} = {}) {
  const sample = fixture();
  const venues = withTransit ? sample.venues : sample.venues.slice(0,2);
  const context = await browser.newContext({viewport:{width:1197,height:953}});
  let host;
  async function stop() {
    if (!host) return;
    const {server} = host;
    host = null;
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
  try {
    host = await serve({local:await venueEdition(venues),port:0});
    const {assertAnnotationTargets} = await import(ownerFile('agentic-design-system','site/annotation-targets.js'));
    const {port} = host.server.address();
    const page = await context.newPage();
    const pin = page.getByRole('button',{name:'Select Studio',exact:true});
    const route = '/#map?area=Tanglin&listing=place-0';
    const response = await page.goto(host.url+route);
    assert.ok(response.headers()['content-security-policy']);
    const target = await pin.getAttribute('data-selection-target');
    assert.ok(target);
    const options = {requiredTargets:[target],scrollIntoView:true,checkOverlayStylesheet:true};
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await assert.rejects(pin.evaluate(assertAnnotationTargets,options), /overlay-stylesheet-blocked/u);
    const previousBuild = await (await fetch(host.url+'/health.json')).json();
    await stop();

    host = await serveDev({local:await venueEdition(venues)},port);
    const headers = (await fetch(host.url)).headers;
    assert.ok(headers.has('content-security-policy-report-only'));
    assert.equal(headers.has('content-security-policy'),false);
    const build = await (await fetch(host.url+'/health.json')).json();
    assert.notEqual(build.id,previousBuild.id,'Dev HTML needs a fresh offline cache');
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.waitForFunction(id => document.querySelector('script[type="module"]')?.src.includes('/assets/'+id+'/'),build.id);
    assert.equal((await pin.evaluate(assertAnnotationTargets,options)).ok,true);
    await page.getByRole('button',{name:'Search venues',exact:true}).click();
    assert.equal((await page.locator('#search').evaluate(assertAnnotationTargets,{
      requiredTargets:['venues.search'],checkOverlayStylesheet:true,
    })).ok,true);
    assert.equal(page.url(),host.url+route);
    console.log('Local Dev: cached map upgrades and accepts the shared annotation overlay');
  } finally {
    await context.close();
    await stop();
    sample.dispose();
  }
}

async function check(browser,url,width,rail) {
  const mobile=width<500, colorScheme=mobile?'dark':'light';
  const ctx=await browser.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,colorScheme,reducedMotion:'reduce'});
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  const failures=[];
  p.on('pageerror',e=>failures.push(e.message));
  p.on('request',r=>{if(new URL(r.url()).origin!==url) failures.push('nonlocal request');});
  const origin=rail?'EW1':'001', alternative=rail?'DT5':'002';
  const rows=p.locator('#results .row');
  const range=p.getByRole('slider',{name:'Time limit in minutes'});
  const select=p.getByLabel('Starting stop',{exact:true});
  const query=p.locator('#search');
  const activate=n=>mobile?n.tap():n.click();
  const response=await p.goto(url+'/#transit?from='+origin+'&minutes=30'+(rail?'':'&at=08%3A00'));
  const csp=response.headers()['content-security-policy'] ?? response.headers()['content-security-policy-report-only'];
  assert.match(csp,/connect-src 'self';/);
  await rows.first().waitFor();
  await p.locator('#map-panel .reach-origin').waitFor();
  await showTravel(p);
  assert.match(p.url(),/#map\?/);
  assert.equal(await p.locator('#map-panel').count(),1);
  assert.equal(await p.locator('#nav-transit, .reach-canvas, .reach-list').count(),0);
  assert.equal(await select.inputValue(),origin);
  assert.ok(await p.getByRole('checkbox',{name:'Show only reachable venues'}).isChecked());
  const before=await rows.count(); assert.ok(before>0);
  assert.match(await rows.first().locator('.reach-time').innerText(),/\d+ min.*direct walk/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await range.press('ArrowRight'); await range.press('ArrowRight');
  assert.match(p.url(),/minutes=60/);
  const after=await rows.count();
  if (rail) assert.ok(after>before);
  else {
    assert.equal(before,2);
    const time=p.getByLabel('Depart at',{exact:true});
    await time.fill('08:03'); await time.press('Tab');
    assert.equal(await rows.count(),1);
    await time.fill('08:00'); await time.press('Tab');
    assert.equal(await rows.count(),2);
  }
  const search=p.getByRole('searchbox',{name:'Find a starting stop'});
  await search.fill(alternative); await search.press('Enter');
  assert.equal(await select.inputValue(),alternative);
  await select.selectOption(origin);
  const map=p.locator('#map canvas.maplibregl-canvas');
  const bounds=await map.boundingBox();
  await hideTravel(p); await hideVenues(p);
  await map.click({position:{x:bounds.width-20,y:Math.min(120,bounds.height/3)},force:true});
  assert.notEqual(await select.inputValue(),origin,'map tap chooses a nearby stop');
  await showVenues(p);
  await showTravel(p);
  await select.selectOption(origin);
  if (!mobile) {
    await hideTravel(p); await hideVenues(p);
    const marker=await p.locator('#map .reach-origin').boundingBox();
    await p.mouse.move(marker.x+marker.width/2,marker.y+marker.height/2);
    await p.mouse.down();
    await p.mouse.move(bounds.x+bounds.width-20,bounds.y+Math.min(120,bounds.height/3),{steps:8});
    await p.mouse.up();
    assert.notEqual(await select.inputValue(),origin,'dragging the origin chooses a nearby stop');
    await showVenues(p);
    await showTravel(p);
  }
  await select.selectOption(origin);
  await activate(p.getByRole('button',{name:'Search venues',exact:true}));
  await query.fill(rail?'Central Hawker':'Stud');
  assert.ok(await rows.count()>0);
  const bookmark=p.url();
  await activate(rows.first().locator('.preview-button'));
  await rows.first().locator('#listing').waitFor({state:'visible'});
  await activate(rows.first().locator('.preview-button'));
  await rows.first().waitFor();
  assert.equal(await query.inputValue(),rail?'Central Hawker':'Stud');
  assert.equal(p.url(),bookmark);
  await hideTravel(p); await hideVenues(p); await showVenues(p);
  assert.equal(await select.inputValue(),origin);
  assert.equal(await query.inputValue(),rail?'Central Hawker':'Stud');
  await p.locator('#map-panel').waitFor();
  assert.equal(await select.inputValue(),origin);
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await ctx.setOffline(true);
  await p.reload(); await rows.first().waitFor(); await p.locator('#map-panel .reach-origin').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(failures,[]);
  console.log(JSON.stringify({width,colorScheme,rail,before,after,bookmark,offline:true,failures}));
  await ctx.close();
}

async function checkTravelFilter(browser,url) {
  const ctx=await browser.newContext({viewport:{width:1280,height:900}});
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  await p.goto(url+'/#directory');
  await p.locator('#results .row').first().waitFor();
  assert.equal(await p.locator('#results .row').count(),2);
  const panel=p.getByRole('dialog',{name:'Listings'});
  await panel.getByRole('tab',{name:'Info',exact:true}).click();
  await panel.locator('.reach-source').waitFor();
  await panel.getByRole('tab',{name:'Listings',exact:true}).click();
  await showTravel(p);
  await p.getByRole('checkbox',{name:'Show only reachable venues'}).check();
  await p.getByLabel('Starting stop',{exact:true}).selectOption('002');
  assert.equal(await p.locator('#results .row').count(),1);
  assert.match(p.url(),/#map\?.*from=002/);
  await hideTravel(p); await p.getByRole('button',{name:'Clear filters'}).click();
  assert.equal(await p.locator('#results .row').count(),2);
  await showTravel(p);
  assert.equal(await p.getByRole('checkbox',{name:'Show only reachable venues'}).isChecked(),false);
  await p.goto(url+'/#transit?from=unknown&minutes=999');
  await p.getByText(/Unknown transit link/).waitFor();
  assert.equal(await p.getByLabel('Starting stop',{exact:true}).inputValue(),'001');
  assert.match(p.url(),/#map\?/);
  await ctx.close();
}

async function checkReachSelection(browser,url,width,{grouped=false}={}) {
  const mobile=width<500, ctx=await browser.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,reducedMotion:'reduce'});
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  const errors=[]; p.on('pageerror',error=>errors.push(error.message));
  try {
    await p.goto(url+'/#map?from=001&minutes=30&at=08%3A00');
    const origin=p.getByLabel('Starting stop',{exact:true});
    const id=grouped?'place-5':'place-1';
    const pin=p.locator('.agentic-map-marker[data-id="'+id+'"]');
    await p.locator('#map-panel .reach-origin').waitFor();
    await hideVenues(p);
    const position=()=>pin.evaluate(node=>node.style.transform.match(/translate\(([-.\d]+)px,\s*([-.\d]+)px\)/).slice(1).map(Number));
    const target=grouped?p.locator('.agentic-map-group[data-member-ids*="place-1"] .agentic-map-marker--group'):pin;
    await target.focus(); await target.press('Shift');
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const before=await position();
    if (grouped) {
      const group=p.locator('.agentic-map-group[data-member-ids*="place-1"]');
      const toggle=group.locator('.agentic-map-marker--group');
      if (mobile) await toggle.tap(); else await toggle.press('Enter');
      assert.equal(await origin.inputValue(),'001','opening a group must not choose a transit stop');
      const panel=p.getByRole('dialog',{name:'Listings'});
      await panel.waitFor({state:'visible'});
      assert.equal(await group.locator('.agentic-map-group-list').count(),0);
      const choice=panel.locator('.row').filter({has:p.getByRole('heading',{name:'Hall',exact:true})}).getByRole('link',{name:'Locate on map'});
      await choice.waitFor({state:'visible'});
      if (mobile) await choice.tap(); else await choice.press('Enter');
    } else if (mobile) await pin.tap();
    else await pin.click();
    await p.locator('#selection[data-id="'+id+'"]').waitFor({state:'visible'});
    assert.equal(await origin.inputValue(),'001','choosing a venue must not choose a transit stop');
    assert.equal(new URLSearchParams(new URL(p.url()).hash.split('?')[1]).get('from'),'001');
    assert.equal(new URLSearchParams(new URL(p.url()).hash.split('?')[1]).get('listing'),id);
    const after=await position();
    assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])<1,JSON.stringify({before,after}));
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}

async function checkSelectedVenue(browser,url,width,{id='place-1',origin='002'}={}) {
  const mobile=width<500, ctx=await browser.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,reducedMotion:'reduce'});
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  const errors=[]; p.on('pageerror',error=>errors.push(error.message));
  await p.goto(url+'/#map?listing='+id);
  const selection=p.locator('#selection');
  await selection.waitFor({state:'visible'});
  await hideVenues(p);
  assert.equal(await selection.getAttribute('data-id'),id);
  const chrome=await selection.evaluate(node=>{
    const header=node.querySelector(':scope > .agentic-panel-header'), title=header?.querySelector('.agentic-panel-title');
    const close=header?.querySelector('[data-agentic-panel-control="close"]'), metadata=node.querySelector('.listing-meta');
    const bounds=header?.getBoundingClientRect(), titleBounds=title?.getBoundingClientRect(), closeBounds=close?.getBoundingClientRect();
    return {selected:node.dataset.agenticSelected,
      sharedCard:node.classList.contains('agentic-panel-card'), sharedOutline:node.classList.contains('agentic-selection-outline'),
      outline:getComputedStyle(node).outlineStyle, width:parseFloat(getComputedStyle(node).outlineWidth),
      sharedHeader:Boolean(close), headerContentFits:Boolean(bounds && titleBounds && closeBounds &&
        titleBounds.right <= closeBounds.left && titleBounds.bottom <= bounds.bottom && closeBounds.bottom <= bounds.bottom),
      metadataBelowHeader:Boolean(bounds && metadata && metadata.getBoundingClientRect().top >= bounds.bottom)};
  });
  assert.ok(chrome.width > 0);
  delete chrome.width;
  assert.deepEqual(chrome,{selected:'true',sharedCard:true,sharedOutline:true,outline:'solid',sharedHeader:true,
    headerContentFits:true,metadataBelowHeader:true});
  await selection.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await selection.getAttribute('data-agentic-selected'),null);
  assert.equal(await selection.evaluate(node=>node.classList.contains('agentic-selection-outline')),false);
  await p.waitForFunction(()=>getComputedStyle(document.querySelector('.agentic-map-selection-edge')).visibility==='hidden');
  if (mobile) await p.goto(url+'/#map?listing='+id);
  else await p.locator('.agentic-map-marker[data-id="'+id+'"]').click();
  await selection.waitFor({state:'visible'});
  await showVenues(p);
  await showTravel(p);
  await p.getByRole('checkbox',{name:'Show only reachable venues'}).check();
  assert.equal(await p.getByLabel('Starting stop',{exact:true}).inputValue(),origin);
  assert.equal(await selection.getAttribute('data-id'),id);
  assert.ok(await selection.isVisible());
  assert.equal(new URLSearchParams(new URL(p.url()).hash.split('?')[1]).get('from'),origin);
  assert.equal(new URLSearchParams(new URL(p.url()).hash.split('?')[1]).get('listing'),id);
  assert.equal(await p.locator('#card-'+id).count(),1);
  await hideTravel(p);
  await p.getByRole('dialog',{name:'Listings'}).getByRole('tab',{name:'Info',exact:true}).click();
  assert.equal(await p.locator('#travel-popup .reach-info, #travel-popup .reach-source').count(),0);
  assert.equal(await p.locator('#detail-drawer-info .reach-info, #detail-drawer-info .reach-source').count(),2);
  const section=p.locator('#detail-drawer-info .reach-info');
  const summary=section.locator(':scope > summary');
  assert.equal(await section.evaluate(node=>node.classList.contains('agentic-panel-section')),true);
  assert.equal(await summary.evaluate(node=>node.classList.contains('agentic-panel-disclosure-summary')),true);
  await summary.focus(); await p.keyboard.press('Enter');
  await p.getByText('Journeys start at the chosen stop; the walk to that stop is not included.').waitFor();
  const alignment=await p.locator('#detail-drawer-info').evaluate(node=>['ltr','rtl'].map(direction=>{
    node.dir=direction;
    const edge=(el,inside=false)=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el); return direction==='ltr'?r.left+(inside?parseFloat(s.paddingLeft):0):r.right-(inside?parseFloat(s.paddingRight):0);};
    const heading=node.querySelector('.reach-info summary .agentic-panel-section-toggle > span'), x=edge(heading);
    const blocks=[...node.querySelectorAll('.agentic-panel-tab-body > .agentic-panel-section-description, .reach-info .agentic-panel-section-description')];
    return {direction,deltas:blocks.map(block=>edge(block,true)-x)};
  }));
  assert.ok(alignment.every(sample=>sample.deltas.length>=7 && sample.deltas.every(delta=>Math.abs(delta)<1)),JSON.stringify(alignment));
  await p.locator('#detail-drawer-info').evaluate(node=>node.removeAttribute('dir'));
  await summary.focus(); await p.keyboard.press('Enter');
  assert.equal(await section.evaluate(node=>node.open),false);
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  const bookmark=p.url(); await ctx.setOffline(true); await p.reload();
  await p.getByLabel('Starting stop',{exact:true}).waitFor({state:'attached'});
  await showVenues(p);
  await showTravel(p);
  await p.getByLabel('Starting stop',{exact:true}).waitFor();
  assert.equal(await p.getByLabel('Starting stop',{exact:true}).inputValue(),origin);
  await p.locator('#selection[data-id="'+id+'"]').waitFor({state:'attached'});
  assert.equal(await selection.getAttribute('data-id'),id); assert.equal(p.url(),bookmark);
  assert.deepEqual(errors,[]); await ctx.close();
}

async function checkSelectedCamera(browser,url,{id='place-1',mapped=1,fallback=false,mobile=false,travel=true,slow=false}={}) {
  const ctx=await browser.newContext({viewport:{width:mobile?360:1280,height:mobile?844:900},hasTouch:mobile,reducedMotion:'reduce'});
  if (slow) await ctx.addInitScript(()=>{
    const frame=window.requestAnimationFrame;
    window.requestAnimationFrame=callback=>frame(time=>setTimeout(()=>callback(time),120));
  });
  if (fallback) await ctx.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args) {return /^webgl/i.test(kind)?null:get.call(this,kind,...args)};
  });
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  try {
    await p.goto(url+'/#map');
    await p.locator('#card-'+id).getByRole('link',{name:'Locate on map'}).click();
    await p.locator('#selection[data-id="'+id+'"]').waitFor({state:'visible'});
    await showVenues(p);
    if (travel) await showTravel(p);
    // Selection placement is scheduled in animation frames; measure only after the initial layout.
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const position=()=>p.locator(fallback?'[data-place-id="'+id+'"]':'.agentic-map-marker[data-id="'+id+'"]').evaluate(marker=>{
      const pin=marker.getBoundingClientRect(), map=document.getElementById('map').getBoundingClientRect();
      return {x:pin.x-map.x,y:pin.y-map.y,width:pin.width,height:pin.height};
    });
    const cardPosition=()=>p.locator('#selection').evaluate(card=>{
      const box=card.getBoundingClientRect(), map=document.getElementById('map').getBoundingClientRect();
      return {x:box.x-map.x,y:box.y-map.y};
    });
    const auto=p.locator('#map-options-popup [aria-label="Automatic map fitting"]');
    assert.equal(await auto.getAttribute('aria-checked'),'false');
    const before=await position(), initialStatus=await p.locator('#map-state').innerText();
    const openList=async()=>showVenues(p);
    const filter=async enabled=>{
      await openList();
      if (travel) { await showTravel(p); await p.getByRole('checkbox',{name:'Show only reachable venues'}).setChecked(enabled); }
      else await p.getByRole('button',{name:enabled?'Museum (1)':'All (2)',exact:true}).click();
    };
    const cardBefore=await cardPosition();
    await filter(true);
    await p.waitForFunction(count=>document.getElementById('map-state').textContent.startsWith(count+' mapped venue'),mapped);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const after=await position();
    assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<1,JSON.stringify({before,after}));
    assert.ok(Math.abs(after.width-before.width)<1 && Math.abs(after.height-before.height)<1,JSON.stringify({before,after}));
    const cardAfter=await cardPosition();
    if (!mobile) assert.ok(Math.hypot(cardAfter.x-cardBefore.x,cardAfter.y-cardBefore.y)<1,JSON.stringify({cardBefore,cardAfter}));
    await filter(false);
    await p.waitForFunction(status=>document.getElementById('map-state').textContent===status,initialStatus);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const restored=await position();
    assert.ok(Math.hypot(restored.x-before.x,restored.y-before.y)<1,JSON.stringify({before,restored}));
    await filter(true);
    await p.waitForFunction(count=>document.getElementById('map-state').textContent.startsWith(count+' mapped venue'),mapped);
    await hideTravel(p); await hideVenues(p);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const closed=await position();
    assert.ok(Math.hypot(closed.x-before.x,closed.y-before.y)<1,JSON.stringify({before,closed}));
    await p.locator('#browse-map').click();
    await p.getByRole('menuitem',{name:'Fit locations',exact:true}).click();
    assert.equal(await auto.getAttribute('aria-checked'),'false');
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const fitted=await position();
    if (!fallback || mapped>1 || !travel) assert.ok(Math.hypot(fitted.x-before.x,fitted.y-before.y)>1,JSON.stringify({before,fitted}));
    await auto.click(); assert.equal(await auto.getAttribute('aria-checked'),'true');
    await filter(false);
    await p.waitForFunction(status=>document.getElementById('map-state').textContent===status,initialStatus);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const automatic=await position();
    if (!fallback || mapped>1 || !travel) assert.ok(Math.hypot(automatic.x-fitted.x,automatic.y-fitted.y)>1,JSON.stringify({fitted,automatic}));
    await hideTravel(p); await hideVenues(p);
    await p.locator('#browse-map').click();
    await auto.click(); assert.equal(await auto.getAttribute('aria-checked'),'false');
    if (!mobile) {
      await p.setViewportSize({width:360,height:844});
      await p.waitForFunction(()=>document.getElementById('map').clientWidth<400);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await p.waitForTimeout(350);
      const pin=await position(), map=await p.locator('#map').boundingBox();
      assert.ok(pin.x>=0 && pin.y>=0 && pin.x+pin.width<=map.width && pin.y+pin.height<=map.height,JSON.stringify({pin,map}));
      assert.equal(await p.locator('#selection').getAttribute('data-id'),id);
    }
  } finally { await ctx.close(); }
}

export async function checkCameraRegression(browser,url) {
  const sample=url?null:fixture(); let host;
  try {
    if (sample) host=await serve({local:await venueEdition(sample.venues.slice(0,2)),port:0});
    for (const options of [{},{mobile:true},{fallback:true},{fallback:true,mobile:true},...(sample?[{slow:true}]:[])])
      await checkSelectedCamera(browser,url ?? host.url,{...options,travel:!sample});
  } finally {
    if (host) { host.server.closeAllConnections(); await new Promise(resolve=>host.server.close(resolve)); }
    sample?.dispose();
  }
}

export async function checkGroupClearance(browser) {
  const sample=fixture({includeClose:true,includeBounds:true}); let host;
  const ctx=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
  try {
    host=await serve({local:await venueEdition(sample.venues.slice(0,2)),port:0});
    const p=await ctx.newPage(); p.setDefaultTimeout(10000);
    await p.goto(host.url+'/#map');
    const pin=p.locator('.agentic-map-marker[data-id="place-0"]:not([hidden])');
    await pin.waitFor();
    await hideVenues(p);
    // A tall card models a venue with a roster, next to a cluster of other venues.
    await p.locator('#selection').evaluate(node=>{node.style.minHeight='276px';});
    await pin.focus(); await p.evaluate(()=>window.scrollTo(0,0));
    const before=await p.evaluate(()=>window.scrollY);
    await p.keyboard.press('Enter');
    await p.locator('#selection[data-id="place-0"]').waitFor({state:'visible'});
    const group=p.locator('.agentic-map-group[data-member-ids*="place-1"]');
    const clear=()=>p.waitForFunction(()=>{
      const card=document.getElementById('selection').getBoundingClientRect();
      const marker=document.querySelector('.agentic-map-group[data-member-ids*="place-1"] .agentic-map-marker--group')?.getBoundingClientRect();
      return marker && (card.right<=marker.left || card.left>=marker.right || card.bottom<=marker.top || card.top>=marker.bottom);
    });
    await clear();
    assert.equal(await p.evaluate(()=>window.scrollY),before,'Selecting a venue must keep the map in view');
    await showVenues(p);
    await p.getByRole('button',{name:'Studio (1)',exact:true}).click();
    await p.waitForFunction(()=>!document.querySelector('.agentic-map-group') && !document.getElementById('selection').style.inlineSize);
    await p.getByRole('button',{name:'All (8)',exact:true}).click();
    await clear();
    await hideVenues(p);
    await group.locator('.agentic-map-marker--group').click();
    const panel=p.getByRole('dialog',{name:'Listings'});
    await panel.waitFor({state:'visible'});
    await panel.getByRole('heading',{name:/\d+ locations here/}).waitFor();
    await p.getByRole('button',{name:'Studio (1)',exact:true}).click();
    await p.getByRole('dialog',{name:'Listings'}).waitFor({state:'visible'});
    await p.locator('.drawer-group').waitFor({state:'detached'});
    await p.getByRole('button',{name:'All (8)',exact:true}).click();
    await ctx.setOffline(true);
    await clear(); await hideVenues(p); await group.locator('.agentic-map-marker--group').click();
    await panel.locator('.row').filter({has:p.getByRole('heading',{name:'Hall',exact:true})}).getByRole('link',{name:'Locate on map'}).click();
    await p.locator('#selection[data-id="place-5"]').waitFor({state:'visible'});
    assert.equal(await p.evaluate(()=>window.scrollY),before);
  } finally {
    await ctx.close();
    if (host) { host.server.closeAllConnections(); await new Promise(resolve=>host.server.close(resolve)); }
    sample.dispose();
  }
}

async function checkUnavailableStop(browser) {
  const sample=fixture({includeRemote:true}); let host;
  const ctx=await browser.newContext({viewport:{width:1280,height:900}});
  try {
    host=await serve({local:await venueEdition(sample.venues),port:0});
    const p=await ctx.newPage(); p.setDefaultTimeout(10000);
    await p.goto(host.url+'/#map?listing=place-2');
    const selection=p.locator('#selection'); await selection.waitFor({state:'visible'});
    await showTravel(p);
    const enabled=p.getByRole('checkbox',{name:'Show only reachable venues'});
    await enabled.click();
    assert.equal(await enabled.isChecked(),false);
    await p.getByText(/No stop is available within 1.5 km of Remote/).waitFor();
    assert.equal(await selection.getAttribute('data-id'),'place-2');
    assert.match(p.url(),/listing=place-2/); assert.doesNotMatch(p.url(),/from=/);
    await hideTravel(p); await selection.getByRole('button',{name:'Close',exact:true}).click(); await showTravel(p);
    await enabled.check();
    assert.equal(await p.getByLabel('Starting stop',{exact:true}).inputValue(),'001');
  } finally { await ctx.close(); host?.server.close(); sample.dispose(); }
}

async function checkSvgFallback(browser,url) {
  const ctx=await browser.newContext({viewport:{width:1280,height:900}});
  await ctx.addInitScript(() => {
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args) {
      return /^webgl/i.test(kind) ? null : original.call(this,kind,...args);
    };
  });
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  await p.goto(url+'/#map?from=001&minutes=30&at=08%3A00');
  const stop=p.locator('#map [data-place-id="reach-stop:002"]');
  await stop.waitFor();
  assert.equal(await p.locator('#map-panel').count(),1);
  await stop.focus(); await p.keyboard.press('Enter');
  assert.equal(await p.getByLabel('Starting stop',{exact:true}).inputValue(),'002');
  assert.equal(await p.locator('#results .row').count(),1);
  await p.goto(url+'/#map?listing=place-1');
  await p.locator('#selection[data-id="place-1"]').waitFor({state:'visible'});
  await showTravel(p);
  await p.getByRole('checkbox',{name:'Show only reachable venues'}).check();
  assert.equal(await p.getByLabel('Starting stop',{exact:true}).inputValue(),'002');
  assert.equal(await p.locator('#selection').getAttribute('data-id'),'place-1');
  await ctx.close();
}

async function checkFirstOfflineMap(browser,url) {
  const ctx=await browser.newContext({viewport:{width:1280,height:900}});
  const p=await ctx.newPage(); p.setDefaultTimeout(10000);
  await p.goto(url+'/#directory?from=001&minutes=30&at=08%3A00');
  await p.locator('#results .row').first().waitFor();
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await p.locator('#map-panel .reach-origin').waitFor();
  assert.match(p.url(),/#map\?.*from=001/);
  await ctx.setOffline(true);
  await p.goto(url+'/#map?from=001&minutes=30&at=08%3A00');
  await p.locator('#map-panel .reach-origin').waitFor();
  assert.equal(await p.locator('#results .row').count(),2);
  await ctx.close();
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const url=process.argv[2], selectedId=process.argv[3], selectedOrigin=process.argv[4];
  if (url && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw Error('Local preview URL only');
  if (Boolean(selectedId)!==Boolean(selectedOrigin)) throw Error('Provide both a selected venue and its nearest stop');
  const sample=url?null:fixture();
  let host,browser;
  try {
    if (sample) host=await serve({local:await venueEdition(sample.venues),port:0});
    browser=await chromium.launch({channel:'chrome',headless:true});
    if (sample) await checkDevAnnotations(browser,{withTransit:true});
    for (const width of [360,1280]) await check(browser,url || host.url,width,!!url);
    if (sample) {
      await checkTravelFilter(browser,host.url);
      for (const width of [360,1280]) await checkWalkingReach(browser,host.url,width);
      const walkHost=await serve({local:await venueEdition(sample.venues.slice(0,2)),port:0});
      try { for (const width of [360,1280]) await checkWalkingReach(browser,walkHost.url,width,{rail:false}); }
      finally { walkHost.server.close(); }
      for (const width of [360,1280]) await checkSelectedVenue(browser,host.url,width);
      for (const width of [360,1280]) await checkReachSelection(browser,host.url,width);
      const close=fixture({includeClose:true}); let closeHost;
      try {
        closeHost=await serve({local:await venueEdition(close.venues),port:0});
        for (const width of [360,1280]) await checkReachSelection(browser,closeHost.url,width,{grouped:true});
      } finally { closeHost?.server.close(); close.dispose(); }
      await checkCameraRegression(browser,host.url);
      await checkUnavailableStop(browser); await checkSvgFallback(browser,host.url); await checkFirstOfflineMap(browser,host.url);
    } else if (selectedId) {
      for (const width of [360,1280]) await checkSelectedVenue(browser,url,width,{id:selectedId,origin:selectedOrigin});
      if (process.argv[5]) {
        await checkSelectedCamera(browser,url,{id:selectedId,mapped:Number(process.argv[5])});
        await checkSelectedCamera(browser,url,{id:selectedId,mapped:Number(process.argv[5]),mobile:true});
        await checkSelectedCamera(browser,url,{id:selectedId,mapped:Number(process.argv[5]),fallback:true});
        await checkSelectedCamera(browser,url,{id:selectedId,mapped:Number(process.argv[5]),fallback:true,mobile:true});
      }
    }
  } finally {
    await browser?.close();
    host?.server.close();
    sample?.dispose();
  }
}
