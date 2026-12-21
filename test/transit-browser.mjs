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

export function fixture() {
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
    features:['Studio','Museum'].map((category,i)=>({type:'Feature',id:'place-'+i,
      properties:{name:category,category,summary:'Local place',internal:'private-column'},
      geometry:{type:'Point',coordinates:[i?103.86:103.82,1.3]}}))}));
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
    host = await serve({venues,port:0});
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

    host = await serveDev({venues},port);
    const headers = (await fetch(host.url)).headers;
    assert.ok(headers.has('content-security-policy-report-only'));
    assert.equal(headers.has('content-security-policy'),false);
    const build = await (await fetch(host.url+'/health.json')).json();
    assert.notEqual(build.id,previousBuild.id,'Dev HTML needs a fresh offline cache');
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.waitForFunction(id => document.querySelector('script[type="module"]')?.src.includes('/assets/'+id+'/'),build.id);
    assert.equal((await pin.evaluate(assertAnnotationTargets,options)).ok,true);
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
  const p=await ctx.newPage();
  p.setDefaultTimeout(6500);
  const failures=[];
  p.on('pageerror',e=>failures.push(e.message));
  p.on('request',r=>{if(new URL(r.url()).origin!==url) failures.push('nonlocal request');});
  const origin=rail?'EW1':'001', alternative=rail?'DT5':'002';
  const q=p.getByRole('searchbox',{name:'Search reachable venues'});
  const rows=p.locator('.reach-list article');
  const range=p.getByRole('slider',{name:'Time limit in minutes'});
  const select=p.getByLabel('Starting stop',{exact:true});
  const activate=n=>mobile?n.tap():n.click();
  const response=await p.goto(url+'/#transit?from='+origin+'&minutes=30'+(rail?'':'&at=08%3A00'));
  assert.match(response.headers()['content-security-policy'],/connect-src 'self';/);
  await rows.first().waitFor();
  assert.equal(await select.inputValue(),origin);
  const before=await rows.count();
  assert.ok(before>0);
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
  await search.fill(alternative); await search.press('Escape');
  await search.fill(alternative); await search.press('Enter');
  assert.equal(await select.inputValue(),alternative);
  await activate(p.getByRole('button',{name:'Zoom in'}));
  assert.equal(await p.locator('.reach-canvas svg.zoomed').count(),1);
  await activate(p.getByRole('button',{name:'Fit network'}));
  const svg=p.locator('.reach-canvas svg');
  await svg.scrollIntoViewIfNeeded();
  const from=await p.locator('.reach-origin').boundingBox();
  const to=await p.locator('[data-stop="'+origin+'"]').boundingBox();
  if (mobile) await p.touchscreen.tap(to.x+to.width/2,to.y+to.height/2);
  else {
    await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await p.mouse.down(); await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:6}); await p.mouse.up();
  }
  assert.equal(await select.inputValue(),origin);
  if (rail) {
    await select.selectOption('TE18');
    await q.fill('porridge');
    const unit=p.locator('.reach-list .unit-link').first();
    await activate(unit);
    const access=p.locator('.unit-parent .transit-link');
    await access.waitFor();
    assert.match(await access.innerText(),/ m direct .* min on foot/);
    const href=await access.getAttribute('href');
    await activate(p.locator('.unit-parent .row-title'));
    await p.locator('#listing .transit-link').waitFor();
    assert.equal(await p.locator('#listing .transit-link').getAttribute('href'),href);
  } else await activate(rows.first().locator('.row-title'));
  await p.locator('#listing .transit-link').waitFor();
  await activate(p.getByRole('link',{name:/Back to transit/}));
  await rows.first().waitFor();
  if (rail) assert.equal(await q.inputValue(),'porridge');
  await q.fill('impossible-zzzz'); assert.equal(await rows.count(),0); await q.fill('');
  const bookmark=p.url();
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await ctx.setOffline(true);
  await p.reload(); await rows.first().waitFor(); assert.equal(p.url(),bookmark);
  await p.goto(url+'/#transit?from=unknown&minutes=999');
  await p.getByText(/Unknown transit link/).waitFor();
  assert.equal(await select.inputValue(),origin);
  await activate(p.locator('#nav-directory')); await p.locator('#workspace').waitFor();
  await activate(p.locator('#nav-transit')); await rows.first().waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(failures,[]);
  console.log(JSON.stringify({width,colorScheme,rail,before,after,bookmark,offline:true,failures,capturedAt:new Date().toISOString()}));
  await ctx.close();
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const url=process.argv[2];
  if (url && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw Error('Local preview URL only');
  const sample=url?null:fixture();
  let host,browser;
  try {
    if (sample) host=await serve({venues:sample.venues,port:0});
    browser=await chromium.launch({channel:'chrome',headless:true});
    if (sample) await checkDevAnnotations(browser,{withTransit:true});
    for (const width of [360,1280]) await check(browser,url || host.url,width,!!url);
  } finally {
    await browser?.close();
    host?.server.close();
    sample?.dispose();
  }
}
