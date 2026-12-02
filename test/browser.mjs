import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
const executable=process.env.CHROME_PATH;
const {server,url}=await serve({port:0,sample:true});
let browser;
try {
  browser=await chromium.launch({...executable?{executablePath:executable}:{channel:'chrome'},headless:true,
    args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const snapshot=await snapshotFor(true);
  const api=await bindDirectory(snapshot);
  const agentRows=(await api.invoke('@today')).native;
  assert.equal((await api.invoke('/launch')).native.reason,'concierge-only');
  for(const width of [360,1280]) {
    const ctx=await browser.newContext({viewport:{width,height:850}});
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
    await page.locator('#day').fill('2026-12-01');
    assert.equal((await ids()).length,3);
    await page.locator('#day').fill(snapshot.day);
    await page.getByRole('link',{name:'Browse the map'}).click();
    await page.locator('.map-pin').first().waitFor({timeout:20000});
    await page.selectOption('#area','Queenstown'); await page.selectOption('#category','Services');
    const expected=(await api.invoke('#category',{category:'Services'})).native.filter(r=>r.area==='Queenstown');
    assert.deepEqual((await ids()).sort(),expected.map(r=>r.id).sort());
    const markers=page.locator('.map-pin');
    assert.deepEqual(await markers.evaluateAll(nodes=>nodes.map(n=>n.dataset.id)),['second-stitch']);
    await page.locator('#card-second-stitch').getByText('Locate on map').click();
    assert.equal(await markers.getAttribute('aria-pressed'),'true');
    await markers.click();
    assert.equal(await page.locator('#card-second-stitch a').evaluate(n=>n===document.activeElement),true);
    await page.selectOption('#category','Retail');
    assert.equal(await markers.count(),0); assert.equal((await ids()).length,0);
    await page.selectOption('#area',''); await page.selectOption('#category','');
    await page.locator('.map-pin').first().waitFor();
    await page.waitForFunction(()=>document.querySelector('.maplibregl-canvas')?.width>0);
    if ((await page.locator('#map-state').innerText()).includes('unavailable')) throw Error(await page.locator('#map-state').innerText());
    await page.screenshot({path:'.cache/checks/map-'+width+'.png',fullPage:true});
    await ctx.setOffline(true);
    await page.goto(url+'/#listing/common-loaf');
    await page.reload(); await page.waitForFunction(()=>document.querySelector('h1').textContent==='Common Loaf');
    assert.match(await page.locator('#connection').innerText(),/Offline/);
    await page.locator('#nav-board').click(); await page.locator('.row').first().waitFor();
    assert.deepEqual(await ids(),agentRows.map(r=>r.id));
    await page.getByRole('button',{name:/Vote for Common Loaf/}).click();
    assert.match(await page.locator('#card-common-loaf [role=status]').innerText(),/intake-unavailable/);
    await page.locator('#card-common-loaf .row-title').click();
    await page.getByRole('combobox',{name:'Alternative search radius'}).selectOption('20');
    assert.equal(await page.locator('#listing li a').textContent(),'Little Mill');
    assert.deepEqual(errors,[]); assert.deepEqual(external,[]);
    console.log(width+'px board-day, route-parity, list-map-sync, offline permalink and board: passed');
    await ctx.close();
  }
} finally { await browser?.close(); server.closeAllConnections(); await new Promise(done=>server.close(done)); }
