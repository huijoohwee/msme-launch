import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';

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

// Use an actual built v0.1 edition when validating the one-time migration.
export async function checkLegacyMigration(browser, predecessor, successor) {
  const {resolve,sep,extname}=await import('node:path');
  const before=resolve(predecessor), after=resolve(successor);
  let root=before;
  const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json'};
  const server=createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if (!file.startsWith(root+sep)) return res.writeHead(404).end();
    try { const bytes=await readFile(file); res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain','Cache-Control':'no-store'}).end(bytes); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const ctx=await browser.newContext();
  try {
    const page=await ctx.newPage();
    const url='http://127.0.0.1:'+server.address().port;
    await page.goto(url+'/#listing/common-loaf');
    await page.waitForFunction(()=>navigator.serviceWorker.controller && /votes/.test(document.querySelector('#listing').textContent));
    await page.reload();
    await page.waitForFunction(()=>/votes/.test(document.querySelector('#listing').textContent));
    root=after;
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
  } finally { await ctx.close(); server.closeAllConnections(); await new Promise(done=>server.close(done)); }
}
