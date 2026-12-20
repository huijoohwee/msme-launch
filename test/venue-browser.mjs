import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {serve} from '../scripts/serve.mjs';
import {importVenues} from '../scripts/import-venues.mjs';

export async function checkVenueReview(browser) {
  const dir=mkdtempSync(join(tmpdir(),'review-'));
  const file=join(dir,'local.geojson'), manifest=join(dir,'manifest.json');
  const data=JSON.stringify({type:'FeatureCollection',features:['Gallery','Studio'].map((category,i)=>({
    type:'Feature',id:'fixture-'+i, geometry:{type:'Point', coordinates:[103.82+i*.01,1.3]},
    properties:{category, name:'Sample '+category, summary:'Fictional address 01234'+i, status:'approved',
      consentRef:'should-never-ship', email:'hidden-contact'},
  }))});
  writeFileSync(file,data);
  writeFileSync(manifest,JSON.stringify({profile:'directory',source:'Synthetic source',licence:'Test only',
    asOf:'2020-01-01',accessedOn:'2020-01-02',inputSha256:createHash('sha256').update(data).digest('hex')}));
  let host;
  try {
    host=await serve({port:0,venues:[file,manifest]});
    for (const width of [360,1280]) {
      const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360});
      try {
        const page=await ctx.newPage(),errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{ if (request.url().startsWith('http') && !request.url().startsWith(host.url+'/')) errors.push(request.url()); });
        const response=await page.goto(host.url+'/');
        assert.ok(response);
        assert.match(response.headers()['content-security-policy'],/connect-src 'self';/);
        await page.getByRole('heading',{name:'Venue map',exact:true}).waitFor();
        assert.equal(new URL(page.url()).hash,'#map');
        await page.goto(host.url+'/#board');
        await page.locator('.row').first().waitFor();
        assert.equal(new URL(page.url()).hash,'#directory');
        assert.equal(await page.locator('#nav-board').isVisible(),false);
        assert.match(await page.locator('.venue-credit').innerText(),/Synthetic source.*Test only/);
        const ids=()=>page.locator('.row').evaluateAll(nodes=>nodes.map(n=>n.dataset.id).sort());
        assert.deepEqual(await ids(),['fixture-0','fixture-1']);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        await page.getByRole('button',{name:'Gallery (1)',exact:true}).click();
        assert.deepEqual(await ids(),['fixture-0']);
        assert.equal(await page.locator('#category').inputValue(),'Gallery');
        await page.getByRole('button',{name:'All (2)',exact:true}).click();
        await page.getByRole('searchbox').fill('012341');
        assert.deepEqual(await ids(),['fixture-1']);
        await page.locator('.row-title').first().click();
        await page.locator('#listing').waitFor();
        assert.doesNotMatch(await page.locator('#listing').innerText(),/Opened|Launched|undefined|Share/);
        await page.locator('#browse-map').click();
        await page.locator('#map-state').waitFor();
        await page.waitForFunction(()=>document.getElementById('map-state').textContent.includes('mapped'));
        assert.equal(await page.locator('#online-map').isVisible(),false);
        await page.evaluate(()=>navigator.serviceWorker.ready);
        await ctx.setOffline(true);
        await page.reload();
        await page.locator('#map-state').waitFor();
        await page.waitForFunction(()=>document.getElementById('map-state').textContent.includes('mapped'));
        await page.locator('#nav-directory').click();
        await page.getByRole('heading',{name:'Venue directory',exact:true}).waitFor();
        assert.equal(await page.getByRole('searchbox').inputValue(),'012341');
        assert.deepEqual(await ids(),['fixture-1']);
        await page.locator('#clear-filters').click();
        assert.deepEqual(await ids(),['fixture-0','fixture-1']);
        assert.deepEqual(errors,[]);
      } finally { await ctx.close(); }
    }
  } finally {
    if (host) {host.server.closeAllConnections(); await new Promise(resolve=>host.server.close(resolve));}
    rmSync(dir,{recursive:true,force:true});
  }
}

// Optional replay with the curator's local files. No real names or operator inputs in fixtures.
export async function checkUnitReview(browser, venues) {
  assert.ok(venues.length===2 && venues[1].startsWith('--stalls='), 'Expected centres.geojson --stalls=file.json');
  const {featureCollection:{features}}=await importVenues(...venues);
  const units=features.flatMap(f=>f.properties.units);
  const expected=units.map(u=>[u.id,u.parentId,u.unit,u.name]).sort();
  const unit=units[0], venue=features.find(f=>f.id===unit.parentId);
  const link='a.unit-link[href="#listing/'+unit.id+'"]';
  const host=await serve({port:0,venues});
  try {
    for (const width of [360,1280]) {
      const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360});
      try {
        const page=await ctx.newPage(), errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{
          if (request.url().startsWith('http') && !request.url().startsWith(host.url+'/')) errors.push(request.url());
        });
        const response=await page.goto(host.url+'/#directory');
        assert.match(response.headers()['content-security-policy'],/connect-src 'self';/);
        await page.locator('.row').first().waitFor();
        assert.equal(await page.locator('.row').count(),features.length);
        await page.locator('.row .unit-roster').evaluateAll(lists=>lists.forEach(d=>d.open=true));
        await page.waitForFunction(n=>document.querySelectorAll('.row .unit-link').length===n,expected.length);
        const actual=await page.locator('.row .unit-link').evaluateAll(links=>links.map(a=>[
          a.hash.slice('#listing/'.length),a.closest('.row').dataset.id,a.firstChild.textContent,a.lastChild.textContent,
        ]).sort());
        assert.deepEqual(actual,expected);
        const search=page.getByRole('searchbox');
        await search.fill(unit.unit);
        await page.locator('.row '+link).waitFor();
        await search.fill(unit.name);
        await page.locator('.row '+link).click();
        const parent=page.locator('#listing .unit-parent a');
        await parent.waitFor();
        assert.equal(await parent.getAttribute('href'),'#listing/'+venue.id);
        assert.equal(await parent.textContent(),venue.properties.name);
        assert.equal(await page.locator('#heading').textContent(),unit.name);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        await parent.click();
        await page.locator('#listing '+link).click();
        await page.getByRole('button',{name:'Show centre on map'}).click();
        await page.locator('#selection .unit-roster summary').click();
        assert.ok((await page.locator('#selection').boundingBox()).width>=265);
        await page.locator('#selection '+link).click();
        await parent.waitFor();
        await page.evaluate(()=>navigator.serviceWorker.ready);
        await ctx.setOffline(true);
        await page.reload();
        await parent.click();
        await page.locator('#listing '+link).waitFor();
        assert.equal(await page.locator('#listing .unit-link').count(),venue.properties.units.length);
        assert.deepEqual(errors,[]);
        console.log('Venue review passed at '+width+' px for '+features.length+' centres and '+expected.length+' links.');
      } finally { await ctx.close(); }
    }
  } finally { host.server.closeAllConnections(); await new Promise(resolve=>host.server.close(resolve)); }
}
