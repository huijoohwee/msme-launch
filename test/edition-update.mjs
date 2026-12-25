import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {ids, open, panel, saved, visit} from './fixtures/page.mjs';

export async function checkEditionUpdate(browser) {
  const source=await readFile(new URL('../web/sw.js',import.meta.url),'utf8');
  let version='first';
  const html=id=>`<!doctype html><title>${id}</title><h1>${id}</h1><script src="/register.js"></script>`;
  const currentWorker=()=>source.replaceAll('BUILD_ID',JSON.stringify(version)).replace('CORE',
    JSON.stringify([`assets/${version}/index.html`,`assets/${version}/board.js`]));
  const server=createServer((req,res)=>{
    const send=(type,body)=>res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(body);
    if (req.url==='/') return send('text/html',html(version));
    if (req.url==='/sw.js') return send('text/javascript',currentWorker());
    if (req.url==='/register.js') return send('text/javascript',"navigator.serviceWorker.register('/sw.js')");
    const id=req.url.split('/')[2];
    if (req.url===`/assets/${id}/index.html`) return send('text/html',html(id));
    if (req.url===`/assets/${id}/board.js` && id!=='incomplete') return send('text/javascript',`// ${id}`);
    res.writeHead(404).end();
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  const context=await browser.newContext();
  try {
    const first=await context.newPage();
    await first.goto(url+'/#directory');
    await first.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    const second=await context.newPage();
    await second.goto(url+'/#map');
    assert.equal(await second.locator('h1').textContent(),'first');

    version='incomplete';
    await first.evaluate(async()=>{
      const registration=await navigator.serviceWorker.ready;
      const failed=new Promise(resolve=>{
        registration.addEventListener('updatefound',()=>{
          const worker=registration.installing;
          worker.addEventListener('statechange',()=>{ if (worker.state==='redundant') resolve(); });
        },{once:true});
      });
      await registration.update();
      await failed;
    });
    await first.reload();
    assert.equal(await first.locator('h1').textContent(),'first');

    version='second';
    await first.evaluate(async()=>{
      const registration=await navigator.serviceWorker.ready;
      const activated=new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
      await registration.update();
      await activated;
    });
    await first.reload();
    assert.equal(await first.locator('h1').textContent(),'second');
    assert.equal(new URL(first.url()).hash,'#directory');
    assert.equal(await second.locator('h1').textContent(),'first');
    await context.setOffline(true);
    assert.equal(await second.evaluate(()=>fetch('/assets/first/board.js').then(response=>response.text())),'// first');
    await first.reload();
    assert.equal(await first.locator('h1').textContent(),'second');
    console.log('Offline update: new edition activates with another tab open and incomplete editions preserve the saved snapshot');
  } finally {
    await context.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}

// Serves a built edition from disk. The deployed folder can change while the page stays open.
async function deploy(folder) {
  const {resolve,sep,extname}=await import('node:path');
  let root=resolve(folder);
  const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json'};
  const server=createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if (!file.startsWith(root+sep)) return res.writeHead(404).end();
    try { const bytes=await readFile(file); res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain','Cache-Control':'no-store'}).end(bytes); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  return {url:'http://127.0.0.1:'+server.address().port, replace(next) { root=resolve(next); },
    async close() { server.closeAllConnections(); await new Promise(done=>server.close(done)); }};
}

// V7: a browser that holds the previous public edition and a shortlist moves to this one, online and then offline.
export async function checkPublicUpgrade(browser, predecessor, successor) {
  for (const width of [360,1280]) {
    const site=await deploy(predecessor), {ctx,page,errors}=await open(browser,site.url,width);
    try {
      await page.goto(site.url+'/#directory?area=Tiong+Bahru');
      await page.locator('#card-common-loaf').getByRole('button',{name:'Save to shortlist: Common Loaf',exact:true}).click();
      await saved(page);
      const old=await page.evaluate(()=>document.querySelector('script[type="module"]').src);
      const moved=page.evaluate(()=>new Promise(done=>navigator.serviceWorker.addEventListener('controllerchange',done,{once:true}))).catch(()=>{});
      site.replace(successor);
      await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(found=>found.update())).catch(()=>{});
      await moved;
      await page.waitForFunction(old=>{const script=document.querySelector('script[type="module"]'); return script && script.src!==old;},old);
      for (const online of [true,false]) {
        await ctx.setOffline(!online);
        // The open page and every kind of kept link work with the saved place.
        await visit(page,site.url+'/#directory?area=Tiong+Bahru'); await page.reload();
        await page.waitForFunction(()=>location.hash==='#map?area=Tiong+Bahru');
        await panel(page).waitFor({state:'visible'});
        assert.deepEqual(await ids(page),['common-loaf','paper-harbour']);
        assert.equal(await page.locator('#results').getByRole('button',{name:'Remove from shortlist: Common Loaf',exact:true}).getAttribute('aria-pressed'),'true');
        await page.locator('#shortlist-toggle').click();
        assert.deepEqual(await page.locator('#shortlist li a').allInnerTexts(),['Common Loaf']);
        await page.goto('about:blank');
        await visit(page,site.url+'/#board/2026-12-01');
        assert.deepEqual(await ids(page),['little-mill','paper-harbour','roving-repair']);
        await visit(page,site.url+'/#listing/common-loaf');
        await page.locator('#card-common-loaf #listing').waitFor({state:'visible'});
        await page.goto(site.url+'/#map?area=Queenstown&listing=second-stitch');
        await page.locator('#selection[data-id="second-stitch"]').waitFor({state:'visible'});
        await page.goto(site.url+'/#opening-pack');
        await page.locator('#brief-form').waitFor({state:'visible'});
      }
      assert.deepEqual(errors,[]);
    } finally { await ctx.close(); await site.close(); }
  }
  console.log('Previous public edition → this one, online and offline, with a saved shortlist and old links: passed');
}

// Use an actual built v0.1 edition when validating the one-time migration.
export async function checkLegacyMigration(browser, predecessor, successor) {
  const site=await deploy(predecessor), {url}=site;
  const ctx=await browser.newContext();
  try {
    const page=await ctx.newPage();
    await page.goto(url+'/#listing/common-loaf');
    await page.waitForFunction(()=>navigator.serviceWorker.controller && /votes/.test(document.querySelector('#listing').textContent));
    await page.reload();
    await page.waitForFunction(()=>/votes/.test(document.querySelector('#listing').textContent));
    site.replace(successor);
    await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
    await page.getByText('Show review QR').waitFor();
    await ctx.setOffline(true);
    await page.reload();
    assert.equal(new URL(page.url()).hash,'#listing/common-loaf');
    assert.equal(await page.locator('#listing #drawer-title').textContent(),'Common Loaf');
    assert.doesNotMatch(await page.locator('#listing').innerText(),/votes|ranking/i);
    await page.goto(url+'/#board/2026-12-01');
    await page.waitForFunction(()=>document.querySelector('.row-title')?.textContent==='Little Mill');
    console.log('Actual v0.1 → v0.2 offline upgrade, archive order and permanent slug: passed');
  } finally { await ctx.close(); await site.close(); }
}
