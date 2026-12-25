import assert from 'node:assert/strict';
import data from './fixtures/sample-walks.json' with {type:'json'};
import {ownerImport} from '../scripts/owners.mjs';
import {editionWalks} from '../web/walks.mjs';

export async function checkSavedWalks(listings) {
  const {decodePolyline6ToLngLatPairs}=await ownerImport('agentic-geo','src/routes.mjs');
  const {sphericalDistanceMeters}=await ownerImport('agentic-geo','src/core.mjs');
  const project=(records,rows)=>editionWalks(records,rows,decodePolyline6ToLngLatPairs,sphericalDistanceMeters);
  const tracks=project(data.walks,listings);
  assert.equal(tracks.length,6);
  for (const [index,track] of tracks.entries()) {
    assert.deepEqual([track.coordinates[0],track.coordinates.at(-1)],data.walks[index].waypoints);
    assert.ok(track.coordinates.length>2);
    assert.ok(track.meters>sphericalDistanceMeters(...data.walks[index].waypoints,6371008.8));
  }
  const first=data.walks[0];
  const remaining=tracks.filter(walk=>walk.fromId!==first.fromId && walk.toId!==first.fromId);
  const withdrawn=listings.filter(row=>row.id!==first.fromId);
  assert.deepEqual(project(data.walks,withdrawn),remaining);
  assert.deepEqual(project(data.walks,[...withdrawn,{id:first.fromId,coords:[0,0]}]),remaining);
  assert.throws(()=>project([{...first,polyline6:'?'}],listings));
}

// Read painted marker centers independently of the application's viewport predicate.
async function screenMatches(page) {
  await page.waitForFunction(()=>{
    const viewport=document.getElementById('map').getBoundingClientRect();
    const within=box=>{const x=box.x+box.width/2,y=box.y+box.height/2; return x>=viewport.left && x<=viewport.right && y>=viewport.top && y<=viewport.bottom;};
    const pins=[...document.querySelectorAll('.agentic-map-marker[data-id]')].filter(pin=>!pin.hidden && within(pin.getBoundingClientRect())).map(pin=>pin.dataset.id);
    const groupedIds=[...document.querySelectorAll('.agentic-map-group')].filter(group=>within(group.getBoundingClientRect()))
      .flatMap(group=>group.dataset.memberIds.split(' '));
    const inside=[...new Set([...pins,...groupedIds])].sort();
    const cards=[...document.querySelectorAll('#results article')].map(card=>card.dataset.id).sort();
    return JSON.stringify(cards)===JSON.stringify(inside);
  },undefined,{timeout:6000});
}

async function pan(page,mobile,whileHeld) {
  const canvas=page.locator('#map canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box=await canvas.boundingBox();
  // On a phone the floating selection card and the list sheet cover the lower map, so drag from the top edge.
  const start={x:box.x+box.width*.2,y:box.y+box.height*(mobile?.05:.45)};
  const dx=box.width*.65;
  if (!mobile) {
    await page.mouse.move(start.x,start.y); await page.mouse.down();
    try {
      await page.mouse.move(start.x+dx,start.y,{steps:8});
      await whileHeld?.();
    } finally { await page.mouse.up(); }
    return;
  }
  const client=await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
  try {
    for (let i=1;i<=8;i++) await client.send('Input.dispatchTouchEvent',{
      type:'touchMove',touchPoints:[{x:start.x+dx*i/8,y:start.y}],
    });
    await whileHeld?.();
  } finally {
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await client.detach();
  }
}

export async function checkMapArea(browser,url,width) {
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360});
  try {
    await ctx.addInitScript(()=>{
      const post=Worker.prototype.postMessage;
      Worker.prototype.postMessage=function(message,...args) {
        if (message?.data?.data?.type==='LineString') window.testWalkingGeometry=message.data.data.coordinates;
        return post.call(this,message,...args);
      };
    });
    const page=await ctx.newPage(), errors=[],outside=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',r=>{if (/^https?:/.test(r.url()) && !r.url().startsWith(url+'/')) outside.push(r.url());});
    await page.goto(url+'/#map');
    const control=page.locator('#map-area-filter');
    const toggleControl=async()=>{
      if (!await control.isVisible()) await page.locator('#browse-map').click();
      await control.click(); await page.keyboard.press('Escape');
    };
    await page.waitForFunction(()=>document.getElementById('map-area-filter')?.hidden===false);
    await page.evaluate(async()=>{await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller)
      await new Promise(done=>navigator.serviceWorker.addEventListener('controllerchange',done,{once:true}));});
    // Common Loaf and Paper Harbour share a group at the fitted zoom; zoom in until the pin is separate.
    for (let zoom=0; zoom<4 && !await page.getByRole('button',{name:'Select Common Loaf',exact:true}).isVisible(); zoom++)
      await page.getByRole('button',{name:'Zoom in',exact:true}).click();
    await page.getByRole('button',{name:'Select Common Loaf',exact:true}).press('Enter');
    const walk=page.getByRole('button',{name:'Walk to Paper Harbour · 815 m'});
    await walk.click();
    const {decodePolyline6ToLngLatPairs}=await ownerImport('agentic-geo','src/routes.mjs');
    const track=data.walks.find(walk=>walk.fromId==='common-loaf' && walk.toId==='paper-harbour');
    const expected=decodePolyline6ToLngLatPairs(track.polyline6,{strict:true});
    const {sphericalDistanceMeters}=await ownerImport('agentic-geo','src/core.mjs');
    const directMeters=Math.round(sphericalDistanceMeters(track.fromPoint,track.toPoint,6371008.8));
    await page.getByText('The business pins are '+directMeters+' m apart in a straight line.',{exact:false}).waitFor();
    await page.waitForFunction(()=>window.testWalkingGeometry?.length>2);
    assert.deepEqual(await page.evaluate(()=>window.testWalkingGeometry),expected);
    assert.deepEqual([expected[0],expected.at(-1)],track.waypoints);
    assert.equal(await walk.getAttribute('aria-pressed'),'true');
    await page.getByText('Saved walking path between the mapped street access points.').waitFor();
    await toggleControl();
    await screenMatches(page);
    const cards=page.locator('#results article');
    assert.deepEqual((await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.id))).sort(),['common-loaf','paper-harbour']);
    assert.equal(await page.locator('.agentic-map-marker[data-id]').count(),5);
    await ctx.setOffline(true); await page.reload();
    await page.waitForFunction(()=>document.getElementById('map-area-filter')?.getAttribute('aria-checked')==='true');
    await screenMatches(page);
    assert.equal(await cards.count(),2);
    assert.equal(await walk.getAttribute('aria-pressed'),'true');
    await page.waitForFunction(()=>window.testWalkingGeometry?.length>2);
    assert.deepEqual(await page.evaluate(()=>window.testWalkingGeometry),expected);
    const pinSpacing=()=>Math.abs(document.querySelector('.agentic-map-marker[data-id="common-loaf"]').getBoundingClientRect().x-
      document.querySelector('.agentic-map-marker[data-id="paper-harbour"]').getBoundingClientRect().x);
    for (let step=0;step<7 && await cards.count()===2;step++) {
      // Pins sit on whole pixels, so half of an odd spacing can round up.
      const before=await page.evaluate(pinSpacing);
      assert.ok(before>3,'The pins are far enough apart to show a zoom: '+before);
      await page.getByRole('button',{name:'Zoom out',exact:true}).click();
      await page.waitForFunction(before=>Math.abs(document.querySelector('.agentic-map-marker[data-id="common-loaf"]').getBoundingClientRect().x-
        document.querySelector('.agentic-map-marker[data-id="paper-harbour"]').getBoundingClientRect().x)<=before/2+1.5,before);
      await screenMatches(page);
    }
    await page.waitForFunction(()=>document.querySelectorAll('#results article').length>2);
    await screenMatches(page);
    await walk.click(); await walk.click();
    await page.waitForFunction(()=>document.querySelectorAll('#results article').length===2);
    for(let attempt=0;attempt<3 && await cards.count();attempt++) {
      await pan(page,width===360,attempt===0?async()=>{
        // Require the list to change before the finger or mouse button is released.
        await page.waitForFunction(()=>document.querySelectorAll('#results article').length<2,undefined,{timeout:5000});
        await screenMatches(page);
      }:undefined);
      await screenMatches(page);
    }
    if (width===360) {
      const list=page.getByRole('button',{name:'List',exact:true});
      if (await page.locator('.feed').getAttribute('data-agentic-sheet-position')!=='collapsed') await list.click();
      await page.waitForFunction(()=>document.querySelector('.feed')?.dataset.agenticSheetPosition==='collapsed');
    }
    const emptyAreaStatus=page.locator('#map-state').filter({hasText:/^0 of \d+ mapped businesses in view\./});
    await emptyAreaStatus.waitFor({state:'visible',timeout:6000});
    assert.equal(await cards.count(),0);
    assert.equal(await walk.getAttribute('aria-pressed'),'true');
    await page.reload();
    await emptyAreaStatus.waitFor({state:'visible'});
    assert.equal(await walk.getAttribute('aria-pressed'),'true');
    await page.waitForFunction(()=>window.testWalkingGeometry?.length>2);
    assert.deepEqual(await page.evaluate(()=>window.testWalkingGeometry),expected);
    const fitWalk=page.getByRole('button',{name:'Fit walk',exact:true});
    await fitWalk.click();
    await screenMatches(page);
    assert.equal(await cards.count(),2);
    await pan(page,width===360);
    await page.waitForFunction(()=>!document.getElementById('card-common-loaf'));
    assert.equal(await walk.getAttribute('aria-pressed'),'true');
    await page.getByRole('button',{name:'Show in list'}).click();
    await page.waitForFunction(()=>document.activeElement?.closest('#card-common-loaf'));
    await page.getByRole('button',{name:'Fit locations'}).click();
    await screenMatches(page);
    assert.equal(await cards.count(),5);
    await toggleControl();
    assert.equal(await cards.count(),6);
    if (width===360) {
      const list=page.getByRole('button',{name:'List',exact:true});
      if (await list.getAttribute('aria-expanded')==='false') await list.click();
      await page.getByRole('searchbox').waitFor({state:'visible'});
    }
    await page.getByRole('searchbox').fill('Roving');
    assert.equal(await page.getByRole('region',{name:'Selected business'}).isVisible(),false);
    await toggleControl();
    assert.equal(await cards.count(),0);
    await toggleControl();
    await page.locator('#card-roving-repair').waitFor();
    assert.deepEqual(errors,[]); assert.deepEqual(outside,[]);
    console.log(width+'px live drag, zoom, saved route offscreen and offline reload, fit walk, list focus and list-only recovery: passed');
  } finally { await ctx.close(); }
}
