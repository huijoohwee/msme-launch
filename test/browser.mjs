import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {checkEditionUpdate, checkLegacyMigration, checkPublicUpgrade} from './edition-update.mjs';
import {checkMapArea,checkSavedWalks} from './map-area.mjs';
import {checkLayout} from './layout-browser.mjs';
import {checkSelectedPin,checkWalkthrough} from './walkthrough.mjs';
import {checkRound4} from './round4.mjs';
import {checkRound5} from './round5.mjs';
import {checkRound6} from './round6.mjs';
import {checkRound7} from './round7.mjs';
import {checkVenueReview, checkUnitReview} from './venue-browser.mjs';
import {checkCategoryChips} from './category-chips.mjs';
import {checkCameraRegression,checkDevAnnotations,checkGroupClearance} from './transit-browser.mjs';
import {checkReachInteraction} from './reach-interaction.mjs';
import {checkOfflinePreview} from './travel-browser.mjs';
import './page-checks.mjs'; // These finish before the suite below starts.
const executable=process.env.CHROME_PATH;
const {server,url}=await serve({port:0,edition:await fixtureEdition()});
let browser;
try {
  browser=await chromium.launch({...executable?{executablePath:executable}:{channel:'chrome'},headless:true,
    args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const snapshot=await fixtureEdition();
  await checkSelectedPin(browser,url);
  await checkSavedWalks(snapshot.listings);
  await checkVenueReview(browser);
  await checkDevAnnotations(browser);
  await checkCameraRegression(browser);
  await checkGroupClearance(browser);
  await checkReachInteraction();
  if (process.argv.length > 2) await checkUnitReview(browser, process.argv.slice(2));
  await checkEditionUpdate(browser);
  if (process.env.MSME_PREVIOUS_EDITION) await checkPublicUpgrade(browser,process.env.MSME_PREVIOUS_EDITION,'.cache/fixture/'+snapshot.digest);
  if (process.env.MSME_LEGACY_EDITION) await checkLegacyMigration(browser,process.env.MSME_LEGACY_EDITION,'.cache/fixture/'+snapshot.digest);
  assert.equal((await (await bindDirectory(snapshot)).invoke('/launch')).native.reason,'concierge-only');
  for(const width of [360,1280]) {
    await checkLayout(browser,url,width);
    await checkWalkthrough(browser,url,width);
    await checkOfflinePreview(browser,url,width);
    await checkMapArea(browser,url,width);
    await checkCategoryChips(browser,url,width);
    await checkRound4(browser,url,width,snapshot.day);
    await checkRound5(browser,url,width);
    await checkRound6(browser,url,width);
    await checkRound7(browser,url,width);
  }
} finally { await browser?.close(); server.closeAllConnections(); await new Promise(done=>server.close(done)); }
