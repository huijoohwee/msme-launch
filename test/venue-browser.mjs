import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {serve} from '../scripts/serve.mjs';
import {importVenues} from '../scripts/import-venues.mjs';
import {ownerFile} from '../scripts/owners.mjs';
import {venueEdition} from './fixtures/venues.mjs';
import {showList} from './fixtures/page.mjs';

export async function checkVenueReview(browser) {
  const dir=mkdtempSync(join(tmpdir(),'review-'));
  const file=join(dir,'local.geojson'), manifest=join(dir,'manifest.json');
  const data=JSON.stringify({type:'FeatureCollection',features:['Gallery','Studio'].map((category,i)=>({
    type:'Feature',id:'fixture-'+i, geometry:{type:'Point', coordinates:i ? [103.90,1.33] : [103.82,1.30]},
    properties:{category, name:'Sample '+category, summary:'Fictional address 01234'+i, status:'approved',
      consentRef:'should-never-ship', email:'hidden-contact'},
  }))});
  writeFileSync(file,data);
  writeFileSync(manifest,JSON.stringify({profile:'directory',source:'Synthetic source',licence:'Test only',
    asOf:'2020-01-01',accessedOn:'2020-01-02',inputSha256:createHash('sha256').update(data).digest('hex')}));
  let host;
  try {
    host=await serve({port:0,local:await venueEdition([file,manifest])});
    for (const width of [360,1280]) {
      const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360});
      try {
        const page=await ctx.newPage(),errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{ if (request.url().startsWith('http') && !request.url().startsWith(host.url+'/')) errors.push(request.url()); });
        const response=await page.goto(host.url+'/');
        assert.ok(response);
        assert.match(response.headers()['content-security-policy'],/connect-src 'self';/);
        await page.locator('#map-state').waitFor();
        assert.equal(new URL(page.url()).hash,'#map');
        const venuesPanel=page.getByRole('dialog',{name:'Listings'});
        await venuesPanel.waitFor({state:'visible'});
        assert.equal(await page.locator('#nav-directory, footer').count(),0);
        // Local places have no launch date, so the board says it is empty and the list stays one click away.
        await page.getByRole('link',{name:'Board',exact:true}).click();
        await page.locator('#results').getByText('The first approved launch will appear here.').waitFor();
        await page.locator('#all-listings').click();
        await page.waitForFunction(()=>location.hash==='#map' && document.querySelectorAll('#results .row').length===2);
        assert.equal(await page.locator('.malaysia-explorer').count(),0);
        await page.goto(host.url+'/#directory?q=Studio');
        await page.waitForFunction(()=>location.hash==='#map?q=Studio');
        await venuesPanel.waitFor({state:'visible'});
        assert.equal(await page.locator('#search').inputValue(),'Studio');
        assert.deepEqual(await page.locator('#results .row').evaluateAll(rows=>rows.map(row=>row.dataset.id)),['fixture-1']);
        await page.getByRole('button',{name:'Clear filters'}).click(); await page.keyboard.press('Escape');
        assert.deepEqual(await venuesPanel.getByRole('tab').allTextContents(),['Listings','Shortlist','Info']);
        for (const tab of ['Listings','Shortlist','Info']) assert.equal(await venuesPanel.getByRole('tab',{name:tab,exact:true}).locator('svg').count(),1);
        assert.equal(await page.locator('.app-bar nav').evaluate(node=>node.firstElementChild?.id),'site-home');
        assert.equal(await page.locator('#site-home.agentic-toolbar-item svg').count(),1);
        const centered=await page.locator('.app-bar nav').boundingBox(); assert.ok(Math.abs(centered.x+centered.width/2-width/2)<2,'Toolbar is centered');
        assert.equal(await page.locator('#detail-drawer .feed').count(),1);
        assert.equal(await page.locator('#workspace .feed').count(),0);
        assert.equal(await page.locator('#workspace .area-panel, #workspace #shortlist').count(),0);
        assert.equal(await venuesPanel.locator('#area, #category, #search').count(),0);
        assert.equal(await page.locator('#detail-drawer .transit-filter').count(),0);
        assert.equal(await page.locator('#detail-drawer-info #planning-areas, [data-panel-tab="info"] #planning-areas').count(),1);
        const areaButton=page.getByRole('button',{name:/^Area(?:\:|$)/});
        const categoryButton=page.getByRole('button',{name:/^Category(?:\:|$)/});
        await areaButton.click();
        const geographyMenu=page.getByRole('menu',{name:'Area',exact:true});
        const country=geographyMenu.getByRole('menuitem',{name:'Malaysia',exact:true});
        const state=geographyMenu.getByRole('menuitem',{name:'Sabah',exact:true});
        await country.click();
        assert.equal(await country.getAttribute('aria-expanded'),'true');
        await state.press('ArrowRight');
        assert.equal(await state.getAttribute('aria-expanded'),'true');
        const badgePresentation=option=>option.locator('.agentic-menu-section-description').evaluate(node=>{
          const s=getComputedStyle(node); return [s.borderTopWidth,s.borderRadius,s.fontSize,s.paddingInlineStart,node.getBoundingClientRect().height];
        });
        const malaysiaBadge=await badgePresentation(state);
        assert.notEqual(malaysiaBadge[0],'0px');
        const sandakan=geographyMenu.getByRole('menuitem',{name:'Sandakan',exact:true});
        await sandakan.press('ArrowLeft');
        assert.equal(await state.getAttribute('aria-expanded'),'false');
        assert.equal(await sandakan.isVisible(),false);
        await state.press('Enter');
        await geographyMenu.getByRole('menuitem',{name:'Sandakan',exact:true}).click();
        await page.getByRole('img',{name:'Sandakan · Sabah'}).waitFor();
        await areaButton.click();
        await page.getByRole('menu',{name:'Area',exact:true}).getByRole('menuitemcheckbox',{name:'All areas',exact:true}).click();
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.malaysia-focus-marker').count(),0);
        // On a phone the list closes so the chosen region shows on the map.
        assert.equal(await venuesPanel.isVisible(),width!==360);
        await showList(page);
        const travelButton=page.getByRole('button',{name:'Travel time',exact:true});
        const searchButton=page.getByRole('button',{name:'Search venues',exact:true}), search=page.locator('#search');
        if (width===360) assert.ok((await page.locator('nav[data-venue-navigation]').boundingBox()).height<=110,'Toolbar fits within two touch rows');
        assert.equal(await areaButton.evaluate(node=>node.closest('label').previousElementSibling?.id),'browse-map');
        assert.equal(await categoryButton.evaluate(node=>node.closest('label').previousElementSibling?.querySelector('select')?.id),'area');
        assert.equal(await travelButton.evaluate(node=>node.previousElementSibling?.querySelector('select')?.id),'category');
        assert.equal(await searchButton.evaluate(node=>node.previousElementSibling?.id),'travel-toggle');
        assert.equal(await searchButton.evaluate(node=>node.nextElementSibling?.id),'venues-toggle');
        assert.equal(await page.locator('#toolbar-filters, #detail-drawer #search').count(),0);
        assert.equal(await search.count(),1);
        for (const control of [areaButton,categoryButton]) {
          assert.equal(await control.locator('svg').count()>=1,true);
          assert.match(await control.innerText(),/Area|Category/);
        }
        await travelButton.click();
        assert.equal(await page.getByRole('region',{name:'Travel time controls'}).locator('.reach-settings').count(),1);
        await page.keyboard.press('Escape');
        await areaButton.focus(); await page.keyboard.press('ArrowDown');
        let menu=page.getByRole('menu',{name:'Area',exact:true});
        const nestedMenuSpacing=await menu.evaluate(node=>({
          root:getComputedStyle(node).rowGap,
          items:getComputedStyle(node.querySelector('.agentic-menu-items')).rowGap
        }));
        assert.equal(nestedMenuSpacing.items,nestedMenuSpacing.root);
        assert.notEqual(nestedMenuSpacing.items,'normal');
        const areaOptions=page.locator('#area option:not([data-no-venues])');
        const area=await areaOptions.nth(1).textContent(), secondArea=await areaOptions.nth(2).textContent();
        const emptyArea=await page.locator('#area option[data-no-venues]').first().textContent();
        assert.equal(await menu.getByRole('menuitemcheckbox',{name:emptyArea,exact:true}).count(),0);
        assert.ok(await menu.getByRole('menuitemcheckbox',{name:area,exact:true}).getAttribute('aria-description'));
        assert.deepEqual(await badgePresentation(menu.getByRole('menuitemcheckbox',{name:area,exact:true})),malaysiaBadge,'Malaysia and Singapore reuse the same badge presentation');
        await menu.getByRole('menuitemcheckbox',{name:'Show all planning areas',exact:true}).click();
        assert.match(await menu.getByRole('menuitemcheckbox',{name:emptyArea,exact:true}).getAttribute('aria-description'),/no venues/);
        const aligned=await menu.evaluate((node,names)=>names.map(name=>{const row=[...node.querySelectorAll('[role=menuitemcheckbox]')].find(x=>x.getAttribute('aria-label')===name); return {tag:row.querySelector('.agentic-menu-section-description').getBoundingClientRect().right, mark:row.querySelector('.agentic-menu-mark').getBoundingClientRect().left};}),[area,emptyArea]);
        assert.ok(Math.abs(aligned[0].tag-aligned[1].tag)<1 && Math.abs(aligned[0].mark-aligned[1].mark)<1,'Tags and selection ticks align');
        await menu.getByRole('menuitemcheckbox',{name:'All areas',exact:true}).click();
        await menu.getByRole('menuitemcheckbox',{name:emptyArea,exact:true}).click();
        assert.equal(await page.locator('#results .row').count(),0);
        const emptyBookmark=page.url(); await areaButton.click(); await page.reload(); await areaButton.waitFor();
        assert.equal(page.url(),emptyBookmark); assert.equal(await page.locator('#area').inputValue(),emptyArea);
        await areaButton.click(); menu=page.getByRole('menu',{name:'Area',exact:true});
        assert.equal(await menu.getByRole('menuitemcheckbox',{name:emptyArea,exact:true}).getAttribute('aria-checked'),'true');
        await menu.getByRole('menuitemcheckbox',{name:'All areas',exact:true}).click(); await areaButton.click();
        await areaButton.focus(); await page.keyboard.press('ArrowDown'); menu=page.getByRole('menu',{name:'Area',exact:true});
        const areaTop=(await menu.boundingBox()).y;
        await menu.getByRole('menuitemcheckbox',{name:area,exact:true}).waitFor({state:'visible'});
        await menu.getByRole('menuitemcheckbox',{name:area,exact:true}).focus(); await page.keyboard.press('Enter');
        assert.equal(await page.locator('#area').inputValue(),area);
        assert.equal(await areaButton.getAttribute('data-active'),'');
        assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('area'),area);
        await menu.getByRole('menuitemcheckbox',{name:secondArea,exact:true}).click();
        assert.equal(await menu.getByRole('menuitemcheckbox',{name:area,exact:true}).getAttribute('aria-checked'),'true');
        assert.equal(await menu.getByRole('menuitemcheckbox',{name:secondArea,exact:true}).getAttribute('aria-checked'),'true');
        assert.deepEqual(JSON.parse(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('areas')),[area,secondArea]);
        await menu.getByRole('menuitemcheckbox',{name:secondArea,exact:true}).click();
        assert.equal(await menu.getByRole('menuitemcheckbox',{name:secondArea,exact:true}).getAttribute('aria-checked'),'false');
        await menu.getByRole('menuitemcheckbox',{name:secondArea,exact:true}).click();
        await page.locator('#browse-map').click();
        assert.deepEqual(await page.locator('#area').evaluate(node=>[...node.selectedOptions].map(option=>option.value)),[area,secondArea]);
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Listings',exact:true}).click(); await venuesPanel.waitFor({state:'hidden'});
        await page.getByRole('button',{name:'Listings',exact:true}).click(); await venuesPanel.waitFor({state:'visible'});
        assert.deepEqual(await page.locator('#area').evaluate(node=>[...node.selectedOptions].map(option=>option.value)),[area,secondArea]);
        await areaButton.click(); menu=page.getByRole('menu',{name:'Area',exact:true});
        await menu.getByRole('menuitemcheckbox',{name:'All areas',exact:true}).click();
        await categoryButton.click(); menu=page.getByRole('menu',{name:'Category',exact:true});
        assert.ok(Math.abs((await menu.boundingBox()).y-areaTop)<1,'Filter menus align below the toolbar');
        await menu.getByRole('menuitemcheckbox',{name:'Gallery',exact:true}).click();
        await menu.getByRole('menuitemcheckbox',{name:'Studio',exact:true}).click();
        assert.deepEqual(await page.locator('#category').evaluate(node=>[...node.selectedOptions].map(option=>option.value)),['Gallery','Studio']);
        assert.deepEqual(JSON.parse(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('categories')),['Gallery','Studio']);
        await categoryButton.click();
        const multiBookmark=page.url(); await page.reload();
        await page.getByRole('button',{name:'Remove category filter Studio'}).waitFor();
        assert.equal(page.url(),multiBookmark);
        assert.deepEqual(await page.locator('#category').evaluate(node=>[...node.selectedOptions].map(option=>option.value)),['Gallery','Studio']);
        await page.getByRole('button',{name:'Remove category filter Studio'}).click();
        assert.equal(await page.locator('#category').inputValue(),'Gallery');
        await page.getByRole('button',{name:'Clear filters'}).click();
        assert.equal(await areaButton.getAttribute('data-active'),null);
        await areaButton.click(); await page.keyboard.press('Escape');
        assert.equal(await areaButton.evaluate(node=>document.activeElement===node),true);
        await venuesPanel.getByRole('tab',{name:'Info',exact:true}).click();
        const spacing=await page.locator('.venue-credit').evaluate(node=>{const body=getComputedStyle(node), header=getComputedStyle(node.parentElement.querySelector('header')), content=getComputedStyle(node.querySelector('.agentic-panel-tab-body')), px=name=>{const token=body.getPropertyValue(name).trim(); return parseFloat(token)*(token.endsWith('rem')?parseFloat(getComputedStyle(document.documentElement).fontSize):1)}; return {left:body.paddingLeft,right:body.paddingRight,headerLeft:header.paddingLeft,headerRight:header.paddingRight,gap:parseFloat(content.gap),token:px('--agentic-menu-gap'),contentLeft:parseFloat(content.paddingLeft),contentRight:parseFloat(content.paddingRight),inset:px('--agentic-control-padding-block'),font:content.font,panelFont:body.font};});
        assert.deepEqual([spacing.left,spacing.right],[spacing.headerLeft,spacing.headerRight]);
        assert.equal(spacing.gap,spacing.token);
        assert.deepEqual([spacing.contentLeft,spacing.contentRight],[spacing.inset,spacing.inset]);
        assert.equal(spacing.font,spacing.panelFont);
        assert.match(await page.locator('.venue-credit').innerText(),/Synthetic source.*Test only/);
        assert.match(await page.locator('.venue-credit').innerText(),/Singapore\s*\/\s*Local edition\s*·\s*Edition date 2020-01-01/);
        assert.equal(await page.locator('.venue-credit a[href="./NOTICE.txt"]').count(),1);
        assert.match(await page.locator('.venue-credit').innerText(),/Natural Earth.*URA Master Plan 2019.*Singapore Open Data Licence/s);
        assert.equal(await page.locator('.venue-credit a[href="https://data.gov.sg/open-data-licence"]').count(),1);
        await venuesPanel.getByRole('tab',{name:'Listings',exact:true}).click();
        const ids=()=>page.locator('.row').evaluateAll(nodes=>nodes.map(n=>n.dataset.id).sort());
        assert.deepEqual(await ids(),['fixture-0','fixture-1']);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        await page.locator('#card-fixture-0 .save-button').click();
        await page.getByRole('button',{name:'Studio (1)',exact:true}).click();
        const shortlist=page.getByRole('button',{name:'Shortlist',exact:true});
        assert.equal(await shortlist.evaluate(node=>node.nextElementSibling?.id),'theme');
        await shortlist.click(); const shortlistPanel=page.getByRole('tabpanel',{name:'Shortlist'});
        assert.equal(await page.getByRole('tab',{name:'Shortlist',exact:true}).getAttribute('aria-selected'),'true');
        assert.equal(await page.locator('#shortlist-popup').count(),0);
        assert.equal(await shortlistPanel.locator('li').count(),1);
        await page.getByRole('button',{name:'Listings',exact:true}).click();
        assert.equal(await page.getByRole('tab',{name:'Listings',exact:true}).getAttribute('aria-selected'),'true');
        await page.getByRole('tab',{name:'Shortlist',exact:true}).click();
        assert.equal(await shortlistPanel.isVisible(),true);
        await shortlistPanel.getByRole('link',{name:'Sample Gallery'}).click();
        await page.locator('#listing').getByRole('heading',{name:'Sample Gallery'}).waitFor({state:'visible'});
        await shortlistPanel.waitFor({state:'hidden'}); await shortlist.click();
        await shortlistPanel.getByRole('button',{name:/Remove from shortlist/}).click();
        assert.equal(await shortlistPanel.locator('li').count(),0);
        assert.equal(await shortlistPanel.isVisible(),true);
        await page.getByRole('button',{name:'Listings',exact:true}).click();
        await page.getByRole('button',{name:'All (2)',exact:true}).click();
        await page.getByRole('button',{name:'Gallery (1)',exact:true}).click();
        assert.deepEqual(await ids(),['fixture-0']);
        assert.equal(await page.locator('#category').inputValue(),'Gallery');
        await page.getByRole('button',{name:'All (2)',exact:true}).click();
        await searchButton.click();
        const {assertAnnotationTargets}=await import(ownerFile('agentic-design-system','site/annotation-targets.js'));
        assert.equal((await search.evaluate(assertAnnotationTargets,{requiredTargets:['venues.search']})).ok,true);
        const popupBox=await page.locator('#venue-search-popup').boundingBox(), inputBox=await search.boundingBox(), hintBox=await page.locator('#search-hint').boundingBox();
        assert.ok(popupBox.height <= inputBox.height + (hintBox?.height ?? 0) + 24,JSON.stringify({popupBox,inputBox,hintBox}));
        await areaButton.click();
        assert.equal(await search.getAttribute('data-selection-target'),null);
        await page.keyboard.press('Escape');
        await searchButton.click();
        await search.fill('012341');
        await search.press('Escape');
        assert.equal(await search.getAttribute('data-selection-target'),null);
        assert.equal(await searchButton.evaluate(node=>node===document.activeElement),true);
        assert.deepEqual(await ids(),['fixture-1']);
        const browseUrl=page.url();
        const card=page.locator('#card-fixture-1');
        const preview=card.getByRole('button',{name:'Preview details: Sample Studio'});
        await preview.click();
        await card.locator('#listing').waitFor({state:'visible'});
        assert.equal(page.url(),browseUrl);
        assert.equal(await page.locator('#listing').count(),1);
        assert.equal(await page.locator('#detail-drawer #listing').count(),1);
        assert.doesNotMatch(await page.locator('#listing').innerText(),/Opened|Launched|undefined|Share/);
        await page.locator('#listing').evaluate(node=>{ window.listingOwner=node; });
        assert.equal(await search.inputValue(),'012341');
        assert.equal(await preview.getAttribute('aria-expanded'),'true');
        await preview.click();
        assert.equal(await page.locator('#listing').isVisible(),false);
        await preview.click();
        assert.equal(await page.locator('#listing').evaluate(node=>node===window.listingOwner),true);
        await card.getByRole('link',{name:'Locate on map'}).click();
        await page.locator('#selection[data-id="fixture-1"]').waitFor({state:'visible'});
        assert.equal(await venuesPanel.isVisible(),false);
        await page.getByRole('button',{name:'Listings',exact:true}).click();
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Listings',exact:true}).click();
        await page.locator('#card-fixture-1 .preview-button').click();
        assert.equal(await page.locator('#listing').evaluate(node=>node===window.listingOwner),true);
        await page.keyboard.press('Escape');
        await page.goto(host.url+'/#listing/fixture-1');
        await page.getByRole('dialog',{name:'Listings'}).locator('#listing').waitFor({state:'visible'});
        assert.equal(new URL(page.url()).hash,'#listing/fixture-1');
        assert.equal(await page.locator('#workspace').getAttribute('hidden'),null);
        await page.keyboard.press('Escape');
        await page.waitForFunction(()=>/^#map(?:\?|$)/.test(location.hash));
        assert.equal(await page.evaluate(()=>Boolean(document.activeElement?.closest('[hidden]'))),false);
        await page.goto(host.url+'/#listing/unknown');
        await page.getByRole('dialog',{name:'Listings'}).getByRole('heading',{name:'Listing unavailable'}).waitFor();
        await page.keyboard.press('Escape');
        await page.locator('#browse-map').click();
        await page.locator('#map-state').waitFor();
        await page.waitForFunction(()=>document.getElementById('map-state').textContent.includes('mapped'));
        assert.equal(await page.locator('#map-panel [data-agentic-map-toggle], #map-panel .agentic-map-actions button').count(),0);
        assert.equal(await page.locator('#map-panel .agentic-map-attribution').count(),0);
        if (!await page.locator('#map-options-popup').isVisible()) await page.locator('#browse-map').click();
        assert.equal(await page.getByRole('menu',{name:'Map options'}).locator('button').count(),7);
        assert.equal(await page.getByRole('menu',{name:'Map options'}).getByText('Modern views load tiles',{exact:false}).count(),0);
        assert.equal(await page.getByRole('menu',{name:'Map options'}).locator('button svg:not(.agentic-menu-mark)').count(),7);
        const mapOptions=page.getByRole('menu',{name:'Map options'});
        for (const name of ['Limit to map area','Category badges']) {
          assert.equal(await mapOptions.getByRole('menuitemcheckbox',{name,exact:true}).getAttribute('aria-checked'),'false');
        }
        assert.equal((await page.locator('#shortlist-toggle').textContent()).trim(),'Shortlist');
        assert.equal(await page.locator('#shortlist-toggle svg').count(),1);
        assert.equal(await page.locator('#saved-filter').count(),0);
        const offlineMap=page.getByRole('menuitemradio',{name:'Offline directory'});
        assert.equal(await offlineMap.getAttribute('aria-checked'),'true');
        for (const name of ['2D Modern','3D Modern']) {
          const option=page.getByRole('menuitemradio',{name,exact:true});
          assert.equal(await option.getAttribute('aria-checked'),'false');
          assert.equal(await option.isEnabled(),await page.locator('#map canvas.maplibregl-canvas').count()>0);
        }
        const toolbarBox=await page.locator('.app-bar nav').boundingBox();
        const menuEdge=await page.locator('#map-options-popup').evaluate(node=>{
          const gap=getComputedStyle(node).getPropertyValue('--agentic-menu-edge-gap').trim();
          return parseFloat(gap)*(gap.endsWith('rem')?parseFloat(getComputedStyle(document.documentElement).fontSize):1);
        });
        assert.ok(Math.abs((await page.locator('#map-options-popup').boundingBox()).y-toolbarBox.y-toolbarBox.height-menuEdge)<=1,'Menu aligns below the toolbar with the shared gap');
        const menuSpacing=await page.locator('#map-options-popup').evaluate(menu=>{
          const style=getComputedStyle(menu), token=name=>{const probe=document.createElement('span');
            probe.style.width='var('+name+')'; menu.append(probe); const width=probe.getBoundingClientRect().width; probe.remove(); return width;};
          const rows=[...menu.querySelectorAll('button')].map(row=>row.getBoundingClientRect());
          return {gap:parseFloat(style.rowGap), padding:parseFloat(style.paddingTop), bottom:parseFloat(style.paddingBottom),
            sharedGap:token('--agentic-menu-gap'), sharedPadding:token('--agentic-control-padding-block'),
            rowGaps:rows.slice(1).map((row,i)=>row.top-rows[i].bottom)};
        });
        assert.equal(menuSpacing.gap,menuSpacing.sharedGap);
        assert.equal(menuSpacing.padding,menuSpacing.sharedPadding); assert.equal(menuSpacing.bottom,menuSpacing.sharedPadding);
        assert.ok(menuSpacing.rowGaps.every(gap=>Math.abs(gap-menuSpacing.sharedGap)<=1),'Every map option uses the shared menu gap');
        const autoFit=page.getByRole('menuitemcheckbox',{name:'Automatic map fitting'});
        assert.equal(await autoFit.getAttribute('aria-checked'),'false');
        assert.equal(await autoFit.evaluate(node=>{const style=getComputedStyle(node);return style.borderTopWidth==='0px' || style.borderTopColor==='rgba(0, 0, 0, 0)';}),true);
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Listings',exact:true}).click();
        await page.getByRole('tab',{name:'Info',exact:true}).click();
        await page.locator('#detail-drawer-info').getByText('Modern views load tiles',{exact:false}).waitFor({state:'visible'});
        const geoInfo=page.locator('#detail-drawer-info #info-map-credit');
        assert.match(await geoInfo.innerText(),/Adm 0 country.*Adm 1 states and territories.*Adm 2 districts.*Adm 3 DUN constituencies/s);
        assert.match(await geoInfo.innerText(),/electoral and can cross districts/);
        assert.match(await geoInfo.getByRole('link',{name:'DOSM sources and Open Data License'}).getAttribute('href'),
          /86fcf02919d040f64efb741d40272cd161174d4d\/docs\/malaysia-administrative\.md$/);
        await geoInfo.getByRole('link',{name:'URA Master Plan 2019'}).waitFor({state:'visible'});
        await page.getByRole('tab',{name:'Listings',exact:true}).click();
        await searchButton.click(); await search.fill('012341');
        await page.evaluate(()=>navigator.serviceWorker.ready);
        await ctx.setOffline(true);
        await page.reload();
        await page.locator('#map-state').waitFor();
        await page.waitForFunction(()=>document.getElementById('map-state').textContent.includes('mapped'));
        await page.getByRole('dialog',{name:'Listings'}).waitFor({state:'visible'});
        assert.match(new URL(page.url()).hash,/^#map/);
        assert.equal(await search.inputValue(),'012341');
        assert.deepEqual(await ids(),['fixture-1']);
        await categoryButton.click(); menu=page.getByRole('menu',{name:'Category',exact:true});
        await menu.getByRole('menuitemcheckbox',{name:'Studio',exact:true}).click();
        await categoryButton.click();
        assert.equal(await page.locator('#category').inputValue(),'Studio');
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
  const host=await serve({port:0,local:await venueEdition(venues)});
  try {
    for (const width of [360,1280]) {
      const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===360});
      try {
        const page=await ctx.newPage(), errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{
          if (request.url().startsWith('http') && !request.url().startsWith(host.url+'/')) errors.push(request.url());
        });
        const response=await page.goto(host.url+'/#map');
        assert.match(response.headers()['content-security-policy'],/connect-src 'self';/);
        await page.locator('.row').first().waitFor();
        assert.equal(await page.locator('.row').count(),features.length);
        assert.equal(await page.locator('.row .unit-roster').count(),0);
        await page.locator('#card-'+venue.id).getByRole('button',{name:'Preview details: '+venue.properties.name}).click();
        const panel=page.getByRole('dialog',{name:'Listings'});
        await panel.locator(link).waitFor();
        const actual=await panel.locator('.unit-link').evaluateAll((links,parentId)=>links.map(a=>[
          a.hash.slice('#listing/'.length),parentId,a.firstChild.textContent,a.lastChild.textContent,
        ]).sort(),venue.id);
        assert.deepEqual(actual,expected.filter(item=>item[1]===venue.id));
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Listings',exact:true}).click();
        await page.getByRole('button',{name:'Search venues',exact:true}).click();
        const search=page.locator('#search');
        await search.fill(unit.unit);
        await page.locator('#card-'+venue.id).waitFor();
        await search.fill(unit.name);
        await page.locator('#card-'+venue.id).getByRole('button',{name:'Preview details: '+venue.properties.name}).click();
        await panel.locator(link).click();
        const parent=page.locator('#listing .unit-parent a');
        await parent.waitFor();
        assert.equal(await page.locator('#card-'+venue.id+' .preview-button').getAttribute('aria-expanded'),'true');
        assert.equal(await parent.getAttribute('href'),'#listing/'+venue.id);
        assert.equal(await parent.textContent(),venue.properties.name);
        assert.equal(await panel.locator('#drawer-title').textContent(),unit.name);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        await parent.click();
        await page.locator('#listing '+link).click();
        await page.getByRole('button',{name:'Show centre on map'}).click();
        await page.locator('#selection').waitFor({state:'visible'});
        assert.equal(await page.locator('#selection .unit-roster').count(),0);
        assert.ok((await page.locator('#selection').boundingBox()).width>0);
        await page.locator('#selection').getByRole('button',{name:'Preview details: '+venue.properties.name}).click();
        await panel.locator(link).click();
        await parent.waitFor();
        await page.evaluate(()=>navigator.serviceWorker.ready);
        await ctx.setOffline(true);
        await page.goto(host.url+'/#listing/'+unit.id);
        await parent.click();
        await page.locator('#listing '+link).waitFor();
        assert.equal(await page.locator('#listing .unit-link').count(),venue.properties.units.length);
        assert.deepEqual(errors,[]);
        console.log('Venue review passed at '+width+' px for '+features.length+' centres and '+expected.length+' links.');
      } finally { await ctx.close(); }
    }
    const compact=await browser.newContext({viewport:{width:700,height:180},hasTouch:true,reducedMotion:'reduce'});
    try {
      const page=await compact.newPage(); await page.goto(host.url+'/#map');
      await page.getByRole('button',{name:/^Area(?:\:|$)/}).click();
      const area=await page.getByRole('menu',{name:'Area',exact:true}).boundingBox();
      await page.getByRole('button',{name:/^Category(?:\:|$)/}).click();
      const category=await page.getByRole('menu',{name:'Category',exact:true}).boundingBox();
      assert.ok(Math.abs(area.y-category.y)<1,JSON.stringify({area,category}));
    } finally { await compact.close(); }
  } finally { host.server.closeAllConnections(); await new Promise(resolve=>host.server.close(resolve)); }
}
