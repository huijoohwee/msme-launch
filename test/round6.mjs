import assert from 'node:assert/strict';
import {checkBoundaryHighlights} from './boundary-highlights.mjs';
import {card, mapOption, panel, selected, showMap, visit} from './fixtures/page.mjs';
// Browse round 6 consumer checks: ML-V24 (a) the offline default, (b) the opt-in online map, with the tile host routed here.
// The real tile host is never contacted: every request to it is answered by this file.
const HOST='https://tiles.openfreemap.org';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
// Vector tiles are fetched by the map's worker, so one tile layer shows that the worker obeys the same policy.
const style={version:8,sources:{o:{type:'vector',tiles:[HOST+'/planet/{z}/{x}/{y}.pbf'],maxzoom:14}},sprite:HOST+'/sprites/test/ofm',glyphs:HOST+'/fonts/{fontstack}/{range}.pbf',
  layers:[{id:'background',type:'background',paint:{'background-color':'#dfe8dc'}},{id:'water',type:'fill',source:'o','source-layer':'water',paint:{'fill-color':'#9cc'}}]};
const cors={'access-control-allow-origin':'*'};
// The Map menu holds the three views. Its open state does not matter here: the marks follow the map.
const option=(page,id)=>page.locator('#map-options-popup [data-geo-view="'+id+'"]');
const names={'offline-directory':'Offline directory','2d-modern':'2D Modern','3d-modern':'3D Modern'};
const choose=(page,id)=>mapOption(page,names[id]);
const checked=page=>page.locator('#map-options-popup [data-geo-view][aria-checked=true]').getAttribute('data-geo-view');
const until=async(check,what,ms=20000)=>{
  const end=Date.now()+ms;
  while (Date.now()<end) { if (await check()) return; await new Promise(done=>setTimeout(done,100)); }
  throw Error('Timed out waiting for '+what);
};
const noWebglScript=()=>{
  const native=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args) { return /webgl/i.test(type) ? null : native.call(this,type,...args); };
};
// mode "serve" answers like the host does, "block" refuses every request.
async function open(browser,url,width,{noWebgl=false,mode='serve'}={}) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light',serviceWorkers:'block'});
  await ctx.addInitScript(()=>{ window.cspViolations=[]; document.addEventListener('securitypolicyviolation',event=>window.cspViolations.push(event.violatedDirective+' '+event.blockedURI)); });
  if (noWebgl) await ctx.addInitScript(noWebglScript);
  const seen=[];
  await ctx.route(HOST+'/**',route=>{
    const request=route.request(), path=new URL(request.url()).pathname;
    seen.push({url:request.url(),referer:request.headers().referer});
    if (mode==='block') return route.abort('blockedbyclient');
    if (path==='/styles/liberty') return route.fulfill({json:style,headers:cors});
    if (path.endsWith('.png')) return route.fulfill({body:png,contentType:'image/png',headers:cors});
    if (path.endsWith('.json')) return route.fulfill({json:{},headers:cors});
    return route.fulfill({status:200,body:'',contentType:'application/x-protobuf',headers:cors});
  });
  const page=await ctx.newPage(), errors=[], external=[], consoleCsp=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{ if (/Content Security Policy/i.test(message.text())) consoleCsp.push(message.text()); });
  page.on('request',req=>{ if (/^https?:/.test(req.url()) && !req.url().startsWith(url+'/')) external.push(req.url()); });
  return {ctx,page,errors,external,seen,consoleCsp};
}
const mapReady=page=>page.locator('.agentic-map-group, .agentic-map-marker[data-id]:not([hidden]), svg.agentic-geo-svg [aria-label^="Select"]').first().waitFor({timeout:20000});
const pin=(page,id)=>page.locator('.agentic-map-marker[data-id='+id+']');
const view=page=>page.locator('#map').getAttribute('data-view');
// The selected pin keeps its viewport anchor when the credit line resizes the map.
const offset=async(page,id)=>{
  const [pinBox,mapBox]=await Promise.all([pin(page,id).boundingBox(),page.locator('#map').boundingBox()]);
  return {x:pinBox.x+pinBox.width/2-mapBox.x,y:pinBox.y+pinBox.height/2-mapBox.y};
};
// Open one business with a saved walking path, as a visitor would from the list.
async function selectStitch(page,url) {
  await visit(page,url+'/#map');
  await mapReady(page);
  await card(page,'second-stitch').getByText('Locate on map').click();
  await pin(page,'second-stitch').and(page.locator('[aria-pressed=true]')).waitFor();
}

// ML-V24 (a): the card's on-map action uses the selection link, also from a direct listing. No other host, no WebGL needed.
async function checkDefault(browser,url,width,noWebgl) {
  const {ctx,page,errors,external,seen}=await open(browser,url,width,{noWebgl});
  await visit(page,url+'/#listing/common-loaf');
  await card(page,'common-loaf').locator('#listing').waitFor({state:'visible'});
  await card(page,'common-loaf').getByText('Locate on map').click();
  await panel(page).waitFor({state:'hidden'});
  await selected(page).waitFor();
  assert.ok((await selected(page).textContent()).includes('Common Loaf'));
  await page.waitForFunction(()=>location.hash==='#map?area=Tiong+Bahru&listing=common-loaf');
  assert.equal(await page.locator('#area').inputValue(),'Tiong Bahru');
  assert.equal(await page.locator('[aria-label="Select Common Loaf"][aria-pressed=true]').count(),1);
  // Without WebGL the online views say why they are off.
  await until(async()=>await option(page,'2d-modern').count()===1,'the map views');
  assert.equal(await option(page,'2d-modern').isDisabled(),noWebgl);
  if (noWebgl) assert.match(await option(page,'2d-modern').textContent(),/Needs WebGL in this browser/);
  assert.deepEqual(external,[]); assert.deepEqual(seen,[]); assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V24 (a) offline: the saved shell and the offline directory show the business with no connection.
async function checkDefaultOffline(browser,url,width) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360,colorScheme:'light'});
  const page=await ctx.newPage(), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url+'/#map'); await mapReady(page);
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload(); await mapReady(page);
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await page.goto(url+'/#listing/common-loaf');
  await card(page,'common-loaf').getByText('Locate on map').click();
  await pin(page,'common-loaf').and(page.locator('[aria-pressed=true]')).waitFor();
  assert.ok((await selected(page).textContent()).includes('Common Loaf'));
  assert.equal(await view(page),'offline-directory');
  assert.equal(await option(page,'2d-modern').isDisabled(),true);
  assert.match(await option(page,'2d-modern').textContent(),/Needs a connection/);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V24 (b): the online map is opt-in, one host, same view, and a failure returns to the offline map.
async function checkOnline(browser,url,width) {
  const {ctx,page,errors,external,seen,consoleCsp}=await open(browser,url,width);
  const response=await page.goto(url+'/#map');
  // The policy names one tile host and no wildcard.
  const csp=response.headers()['content-security-policy'];
  assert.deepEqual(/connect-src ([^;]+)/.exec(csp)[1].split(' '),["'self'",HOST]);
  assert.deepEqual(csp.match(/https?:\/\/[^\s;]+/g),[HOST]);
  assert.equal(csp.includes('*'),false);
  await mapReady(page);
  await selectStitch(page,url);
  assert.ok((await selected(page).getByRole('button',{name:/Walk to/}).count())>0,'walking-path actions on the offline map');
  // The choice names its host before the tap, and the Info tab says what that host learns. No result counts (ML-A5).
  assert.equal(await checked(page),'offline-directory');
  await page.locator('#browse-map').click();
  for (const id of ['2d-modern','3d-modern']) {
    assert.equal(await option(page,id).isEnabled(),true);
    assert.match(await option(page,id).innerText(),/Loads from tiles\.openfreemap\.org/);
    assert.equal(await option(page,id).getAttribute('aria-describedby'),'online-map-note');
  }
  await page.keyboard.press('Escape');
  const note=await page.locator('#online-map-note').textContent();
  assert.ok(note.includes('tiles.openfreemap.org') && note.includes('about 1 to 2 MB') && note.includes('sees your IP address'),note);
  for (const name of ['OpenFreeMap','OpenMapTiles','OpenStreetMap contributors']) assert.ok(note.includes(name),note);
  assert.equal(/\d+\s+(businesses|results|listings)/i.test(note),false);
  // Until the tap: nothing was sent to the host, even after moving the map.
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  await page.waitForTimeout(500);
  assert.deepEqual(seen,[]); assert.deepEqual(external,[]);
  assert.equal(await view(page),'offline-directory');
  const before=await offset(page,'second-stitch');
  const hash=await page.evaluate(()=>location.hash), area=await page.locator('#area').inputValue();
  await choose(page,'2d-modern');
  await until(()=>seen.length>0,'the tile host to be asked');
  await page.waitForTimeout(500);
  assert.equal(await view(page),'2d-modern');
  assert.equal(await checked(page),'2d-modern');
  // Only that host after the tap, and it learns the page origin and nothing more.
  assert.ok(external.length>0 && external.every(item=>item.startsWith(HOST+'/')),external.join(' '));
  assert.ok(seen.every(item=>item.referer===url+'/'),JSON.stringify(seen));
  // The sprite is part of the style: it arrives with no img-src for the host, so none is added.
  assert.ok(seen.some(item=>item.url.endsWith('.png')),'sprite requested');
  await until(()=>seen.some(item=>item.url.endsWith('.pbf')),'a vector tile request from the worker');
  assert.deepEqual(await page.evaluate(()=>window.cspViolations),[]); assert.deepEqual(consoleCsp,[]);
  // Same businesses, area, selection and camera.
  const after=await offset(page,'second-stitch');
  assert.ok(Math.abs(after.x-before.x)<3 && Math.abs(after.y-before.y)<3,JSON.stringify([before,after]));
  assert.equal(await page.evaluate(()=>location.hash),hash);
  assert.equal(await page.locator('#area').inputValue(),area);
  assert.equal(await pin(page,'second-stitch').getAttribute('aria-pressed'),'true');
  assert.ok((await selected(page).textContent()).includes('Second Stitch'));
  // The first anchor in the panel stays the profile link, and walking paths work on every map.
  assert.equal(await selected(page).locator('a').first().textContent(),'Second Stitch');
  assert.ok(await selected(page).getByRole('button',{name:/Walk to/}).count()>0);
  // The choice is in no link and is not stored.
  assert.equal(/online|openfree/i.test(hash),false);
  assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage])),'[{},{}]');
  // The globe uses Geo's modern style and returns to the same flat camera.
  const previousRequests=seen.length;
  await choose(page,'3d-modern');
  await until(async()=>await view(page)==='3d-modern','the modern globe');
  await until(()=>seen.slice(previousRequests).some(item=>item.url.endsWith('/styles/liberty')),'the globe style');
  assert.equal(await checked(page),'3d-modern');
  // Zoom out and drag across the globe. Tile buffers and parent tiles can extend
  // one tile beyond the regional bounds, but global overview tiles must stay unloaded.
  const canvas=await page.locator('#map canvas.maplibregl-canvas').boundingBox();
  assert.ok(canvas);
  await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height/2);
  await page.mouse.wheel(0,20000);
  await page.waitForTimeout(1200);
  await page.mouse.down();
  await page.mouse.move(canvas.x+8,canvas.y+8,{steps:12});
  await page.mouse.up();
  await page.waitForTimeout(800);
  const tiles=seen.slice(previousRequests).flatMap(({url})=>{
    const match=/\/planet\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(url);
    return match ? [match.slice(1).map(Number)] : [];
  });
  assert.ok(tiles.length,'regional tiles requested');
  for (const [z,x,y] of tiles) {
    const n=2**z, tileX=lng=>(lng+180)/360*n;
    const tileY=lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n;
    assert.ok(z>=4 && x>=Math.floor(tileX(99.64))-1 && x<=Math.floor(tileX(119.28))+1
      && y>=Math.floor(tileY(7.36))-1 && y<=Math.floor(tileY(0.85))+1,
    'tile outside regional extent and buffer: '+[z,x,y]);
  }
  // Returning to the offline map preserves the selected business.
  await choose(page,'offline-directory');
  await until(async()=>await view(page)==='offline-directory','the offline map');
  assert.equal(await checked(page),'offline-directory');
  assert.equal(await pin(page,'second-stitch').getAttribute('aria-pressed'),'true');
  assert.ok((await selected(page).getByRole('button',{name:/Walk to/}).count())>0);
  // A new visit starts offline again.
  const fresh=await ctx.newPage();
  await fresh.goto(url+'/#map'); await mapReady(fresh);
  assert.equal(await view(fresh),'offline-directory');
  assert.equal(await checked(fresh),'offline-directory');
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// Counts map pixels close to one colour, so a layer that exists but is not drawn fails.
const pixels=async(page,rgb)=>{
  const shot=(await page.locator('#map').screenshot()).toString('base64');
  return page.evaluate(async({shot,rgb})=>{
    const image=new Image(); image.src='data:image/png;base64,'+shot; await image.decode();
    const canvas=document.createElement('canvas'); canvas.width=image.width; canvas.height=image.height;
    const draw=canvas.getContext('2d'); draw.drawImage(image,0,0);
    const {data}=draw.getImageData(0,0,canvas.width,canvas.height); let count=0;
    for (let i=0;i<data.length;i+=4) if (rgb.every((value,at)=>Math.abs(data[i+at]-value)<12)) count++;
    return count;
  },{shot,rgb});
};
const ROUTE=[29,78,216], STREETS=[117,180,166];
// Smoothed text and pin edges can match a colour by chance, a few pixels at a time.
const STRAY=10;

// A street journey and the reachable streets stay drawn on both modern maps and back on the offline one.
// A browser that cannot save the site for offline use is still online, so the modern maps stay on offer.
export async function checkModernRoutes(browser,url,width) {
  const {ctx,page,errors,external}=await open(browser,url,width);
  await page.addInitScript(()=>{ navigator.serviceWorker.register=()=>new Promise((done,fail)=>setTimeout(()=>fail(new Error('blocked')),800)); });
  await page.goto(url+'/#map?listing=common-loaf');
  await page.getByText('Offline saving is unavailable in this browser.').waitFor();
  const card=selected(page), row=card.locator('.agentic-map-routes button'), callout=page.locator('.agentic-map-route-callout');
  await card.locator('.journeys > summary').click();
  await row.click();
  const label=await callout.innerText();
  assert.match(label,/min walk · \d+ m/);
  if (width!==360) await showMap(page);
  assert.equal(await option(page,'2d-modern').isEnabled(),true,'Offline saving does not decide whether the browser is online');
  for (const id of ['2d-modern','3d-modern']) {
    await choose(page,id);
    assert.equal(await view(page),id);
    await until(async()=>await pixels(page,ROUTE)>40,'the route on '+id);
    assert.equal(await callout.innerText(),label);
    assert.equal(await row.getAttribute('aria-pressed'),'true');
    if (id==='2d-modern') {
      assert.ok(await pixels(page,STREETS)<STRAY,'No reachable streets before they are chosen');
      await card.getByLabel('Show reachable streets').selectOption('5');
    }
    await until(async()=>await pixels(page,STREETS)>40,'the reachable streets on '+id);
  }
  // The route can be cleared and chosen again without leaving the modern map.
  await row.click();
  await until(async()=>await pixels(page,ROUTE)<STRAY,'the route to clear');
  await row.click();
  await until(async()=>await pixels(page,ROUTE)>40,'the route to return');
  await choose(page,'offline-directory');
  assert.equal(await callout.innerText(),label);
  assert.equal(await row.getAttribute('aria-pressed'),'true');
  assert.ok(external.every(item=>item.startsWith(HOST+'/')),external.join(' '));
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V24 (b): a blocked or failing host returns to the offline map with a message, and the map is not marked as broken.
async function checkBlocked(browser,url,width) {
  const {ctx,page,errors}=await open(browser,url,width,{mode:'block'});
  await selectStitch(page,url);
  await choose(page,'2d-modern');
  await page.locator('#map-state').getByText('The online map could not load. Showing the offline map.').waitFor({timeout:20000});
  assert.equal(await view(page),'offline-directory');
  assert.equal(await checked(page),'offline-directory');
  assert.equal(await pin(page,'second-stitch').getAttribute('aria-pressed'),'true');
  assert.ok((await selected(page).getByRole('button',{name:/Walk to/}).count())>0);
  assert.equal(await page.locator('#map-state').textContent().then(text=>/unavailable/i.test(text)),false);
  await page.locator('#browse-map').click();
  assert.equal(await page.locator('#map-area-filter').isVisible(),true); await page.keyboard.press('Escape');
  assert.ok(await page.locator('#results .row').count()>0);
  assert.deepEqual(errors,[]);
  await ctx.close();
}

// ML-V24 (b): offline, the online views are off with a reason and ask for nothing. checkDefault covers no WebGL.
async function checkUnavailable(browser,url,width) {
  const {ctx,page,errors,seen}=await open(browser,url,width);
  await page.goto(url+'/#map'); await mapReady(page);
  await until(async()=>await option(page,'2d-modern').isEnabled(),'the online views');
  // Markers can appear before the local map layers finish loading on slower runners.
  await page.locator('#map .directory-area-targets path').first().waitFor({state:'attached'});
  await page.waitForLoadState('networkidle');
  await ctx.setOffline(true);
  await until(async()=>await option(page,'2d-modern').isDisabled(),'the online views to be off');
  assert.match(await option(page,'3d-modern').textContent(),/Needs a connection/);
  await ctx.setOffline(false);
  await until(async()=>await option(page,'2d-modern').isEnabled(),'the online views to return');
  assert.deepEqual(seen,[]); assert.deepEqual(errors,[]);
  await ctx.close();
}

async function openMalaysiaMenu(page) {
  await page.getByRole('button',{name:/^Area(?:\:|$)/}).click();
  const menu=page.getByRole('menu',{name:'Area',exact:true});
  const country=menu.getByRole('menuitem',{name:'Malaysia',exact:true});
  if (await country.getAttribute('aria-expanded') !== 'true') await country.click();
  return menu;
}

async function checkMalaysiaExplorer(browser,url,width,noWebgl) {
  const {ctx,page,errors,seen}=await open(browser,url,width,{noWebgl});
  await visit(page,url+'/#map'); await mapReady(page); await showMap(page);
  assert.equal(await page.locator('.malaysia-explorer').count(),0);
  const menu=await openMalaysiaMenu(page);
  await menu.getByRole('menuitem',{name:'All Malaysia',exact:true}).click();
  const labels=noWebgl ? page.locator('.agentic-geo-svg [data-place-id^="malaysia-area:"]')
    : page.locator('.malaysia-area-label');
  const visibleLabels=noWebgl ? page.locator('.agentic-geo-svg [data-place-id^="malaysia-area:"]:visible')
    : page.locator('.malaysia-area-label:visible');
  await until(async()=>await labels.count() >= 16,'Malaysia state labels');
  await until(async()=>await visibleLabels.count() > 0,'visible Malaysia labels');
  if (width === 1280) await page.evaluate(()=>{
    const map=document.querySelector('#map').getBoundingClientRect();
    const root=document.createElement('div'), panel=document.createElement('aside');
    root.dataset.agenticFloatingPanelPlacement='viewport-overlay';
    root.id='test-map-overlay'; panel.className='agentic-base-floating-panel';
    Object.assign(panel.style,{position:'fixed',left:(map.left+map.width*.45)+'px',
      top:map.top+'px',width:(map.width*.55)+'px',height:map.height+'px',pointerEvents:'none'});
    root.append(panel); document.body.append(root);
  });
  if (noWebgl) {
    await until(async()=>await page.locator('.agentic-geo-svg .agentic-geo-line[stroke-width="0.8"][stroke-opacity="0.65"]').count() > 0,'Malaysia state boundaries');
    assert.ok(await page.locator('.agentic-geo-svg .agentic-geo-area[stroke-width="1"][stroke-opacity="1"]').count() > 0,'Shared coast stroke');
    assert.ok(await page.locator('.agentic-geo-svg .agentic-geo-line[stroke-width="0.8"][stroke-opacity="0.65"]').count() > 0,'Shared area stroke');
  }
  const stateMenu=await openMalaysiaMenu(page);
  await stateMenu.getByRole('menuitem',{name:'Sabah',exact:true}).click();
  await stateMenu.getByRole('menuitem',{name:'All Sabah',exact:true}).click();
  await until(async()=>await labels.count() >= 27,'Malaysia district labels');
  await until(async()=>await visibleLabels.count() > 0,'visible district labels');
  const districtMenu=await openMalaysiaMenu(page);
  const state=districtMenu.getByRole('menuitem',{name:'Sabah',exact:true});
  if (await state.getAttribute('aria-expanded') !== 'true') await state.click();
  await districtMenu.getByRole('menuitem',{name:'Sandakan',exact:true}).click();
  if (noWebgl) {
    await page.locator('[data-place-id="malaysia-focus"][aria-label="Sandakan · Sabah"]').waitFor();
    await until(async()=>await page.locator('.agentic-geo-svg .agentic-geo-line[stroke-width="0.8"][stroke-opacity="0.65"]').count() > 1,'Sabah district boundaries');
    assert.ok(await page.locator('.agentic-geo-svg .agentic-geo-line[stroke-width="0.8"][stroke-opacity="0.65"]').count() > 1,'Districts share the area stroke');
  } else {
    await page.getByRole('img',{name:'Sandakan · Sabah'}).waitFor();
  }
  if (width === 1280) {
    await until(async()=>await page.evaluate(()=>{
      const marker=document.querySelector('[aria-label="Sandakan · Sabah"]');
      const panel=document.querySelector('#test-map-overlay > aside');
      return marker && marker.getBoundingClientRect().right < panel.getBoundingClientRect().left;
    }),'district to fit beside the floating panel');
    await page.locator('#test-map-overlay').evaluate(node=>node.remove());
  }
  await page.getByRole('button',{name:/^Area(?:\:|$)/}).click();
  await page.getByRole('menu',{name:'Area',exact:true}).getByRole('menuitemcheckbox',{name:'All areas',exact:true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.malaysia-focus-marker, [data-place-id="malaysia-focus"]').count(),0);
  assert.deepEqual(seen,[],'exploration makes no tile requests');
  assert.deepEqual(errors,[]);
  await ctx.close();
}

async function checkRegionOverview(browser, url, width, noWebgl) {
  const {ctx,page,errors,seen}=await open(browser,url,width,{noWebgl});
  try {
    await visit(page,url+'/#map'); await mapReady(page); await showMap(page);
    const area = page.getByRole('button',{name:/^Area(?:\:|$)/});
    await area.click();
    const hierarchy = page.getByRole('menu',{name:'Area',exact:true});
    await hierarchy.getByRole('menuitem',{name:'Malaysia',exact:true}).click();
    const country = hierarchy.getByRole('group',{name:'Malaysia',exact:true});
    await country.getByRole('menuitem',{name:'All Malaysia',exact:true}).waitFor();
    const order = await country.locator(':scope > li > button').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
    assert.deepEqual(order,['All Malaysia','West Malaysia','East Malaysia']);
    const west = country.getByRole('group',{name:'West Malaysia',exact:true});
    const east = country.getByRole('group',{name:'East Malaysia',exact:true});
    assert.equal(await west.getByRole('menuitem',{name:'Johor',exact:true}).isVisible(),true);
    assert.equal(await east.getByRole('menuitem',{name:'Sabah',exact:true}).isVisible(),true);
    assert.equal(await west.getByRole('menuitem',{name:'Sabah',exact:true}).count(),0);
    assert.equal(await east.getByRole('menuitem',{name:'Labuan',exact:true}).isVisible(),true);
    await country.getByRole('menuitem',{name:'West Malaysia',exact:true}).click();
    assert.equal(await west.getByRole('menuitem',{name:'Johor',exact:true}).isVisible(),false);
    await country.getByRole('menuitem',{name:'West Malaysia',exact:true}).click();
    await page.keyboard.press('Escape');
    let previousPath;
    for (const [name, state] of [['West Malaysia','Selangor'], ['East Malaysia','Sabah'], ['Singapore (Default)',null]]) {
      const area=page.getByRole('button',{name:/^Area(?:\:|$)/});
      await area.click();
      const menu=page.getByRole('menu',{name:'Area',exact:true});
      if (name !== 'Singapore (Default)') {
        const country=menu.getByRole('menuitem',{name:'Malaysia',exact:true});
        if (await country.getAttribute('aria-expanded') !== 'true') await country.click();
      }
      const choice=menu.getByRole('menuitem',{name:name === 'Singapore (Default)' ? name : 'All '+name,exact:true});
      await choice.click();
      if (noWebgl) {
        const svg=page.locator('#map svg.agentic-geo-svg');
        if (state) await svg.locator('[data-place-id="malaysia-area:'+state+'"]').waitFor();
        else await svg.locator('[data-place-id^="malaysia-area:"]').first().waitFor({state:'detached'});
        const path=await svg.locator('path.agentic-geo-area').first().getAttribute('d');
        if (previousPath) assert.notEqual(path,previousPath,'The regional camera changes the SVG projection');
        previousPath=path;
      } else {
        if (state) await page.locator('.malaysia-area-label[aria-label="'+state+'"]:visible').waitFor();
        else await page.locator('.directory-area-label:visible').first().waitFor();
        if (state) {
          const centered=await page.locator('#map').evaluate(node=>{
            const map=node.getBoundingClientRect();
            const labels=[...node.querySelectorAll('.malaysia-area-label')].filter(x=>getComputedStyle(x).visibility!=='hidden').map(x=>x.getBoundingClientRect()).filter(r=>r.width&&r.height);
            const mid=(Math.min(...labels.map(r=>r.left))+Math.max(...labels.map(r=>r.right)))/2;
            return Math.abs(mid-(map.left+map.width/2)) < map.width*.35;
          });
          assert.ok(centered,'Regional labels are centered in the map');
        }
      }
      await area.click();
      assert.equal(await menu.getByRole('menuitem',{name:name === 'Singapore (Default)' ? name : 'All '+name,exact:true}).getAttribute('aria-current'),'true');
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(seen,[]); assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}

export async function checkMalaysiaOffline(browser, url) {
  const ctx=await browser.newContext({serviceWorkers:'allow',viewport:{width:360,height:850},hasTouch:true});
  try {
    const page=await ctx.newPage();
    await page.goto(url + '/');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await ctx.setOffline(true);
    await page.goto(url + '/#map');
    const menu=await openMalaysiaMenu(page);
    await menu.getByRole('menuitem',{name:'Sabah',exact:true}).click();
    await menu.getByRole('menuitem',{name:'Sandakan',exact:true}).click();
    await page.getByRole('img',{name:'Sandakan · Sabah'}).waitFor();
    const dunMenu=await openMalaysiaMenu(page);
    const sabah=dunMenu.getByRole('menuitem',{name:'Sabah',exact:true});
    if (await sabah.getAttribute('aria-expanded') !== 'true') await sabah.click();
    const dun=dunMenu.getByRole('menuitem',{name:'DUN constituencies',exact:true});
    if (await dun.getAttribute('aria-expanded') !== 'true') await dun.click();
    await dunMenu.getByRole('menuitem',{name:'N.01 Banggi',exact:true}).click();
    await page.getByRole('img',{name:'N.01 Banggi · Sabah'}).waitFor();
    await page.waitForFunction(()=>document.querySelector('#map')?.dataset.boundaryHighlight === 'Malaysia|3|Sabah|N.01 Banggi');
    await page.getByRole('button',{name:/^Area(?:\:|$)/}).click();
    await page.getByRole('menu',{name:'Area',exact:true}).getByRole('menuitemcheckbox',{name:'All areas',exact:true}).click();
    await page.keyboard.press('Escape');
  } finally { await ctx.close(); }
}

export async function checkRound6(browser,url,width) {
  if (width === 360) await checkMalaysiaOffline(browser,url);
  await checkRegions(browser,url,width);
  await checkOnlineMap(browser,url,width);
  console.log(width+'px show on the map, opt-in online map, blocked host and unavailable states: passed');
}
export async function checkRegions(browser,url,width) {
  for (const noWebgl of [false,true]) { await checkRegionOverview(browser,url,width,noWebgl); await checkMalaysiaExplorer(browser,url,width,noWebgl); }
  if (width === 1280) for (const noWebgl of [false,true]) {
    const {ctx,page,errors}=await open(browser,url,width,{noWebgl});
    try { await checkBoundaryHighlights(page,url,noWebgl); assert.deepEqual(errors,[]); }
    finally { await ctx.close(); }
  }
}
export async function checkOnlineMap(browser,url,width) {
  await checkDefault(browser,url,width,false);
  await checkDefault(browser,url,width,true);
  await checkDefaultOffline(browser,url,width);
  await checkOnline(browser,url,width);
  await checkModernRoutes(browser,url,width);
  await checkBlocked(browser,url,width);
  await checkUnavailable(browser,url,width);
}
