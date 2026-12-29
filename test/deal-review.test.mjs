// V1 arithmetic, V2 decision integrity and the V4 evidence fixture for the private deal review.
import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assess} from '../src/deal-evidence.mjs';
import {modelEconomics} from '../src/deal-model.mjs';
import {ACCEPTED_CURRENCIES, brief, changeDeal, compareOptions, dealTools, readDeal, readTool, reprice, reviewEvidence} from '../src/deal-review.mjs';
import {blankDeal, dealDispatcher, openDossier, sampleDeal} from '../scripts/deal-review.mjs';
import {serveDeal} from './fixtures/routes-server.mjs';
import {currencyTable, root} from '../scripts/owners.mjs';

const currencies = await currencyTable();

const change = (deal, changes, evidence = []) => changeDeal(deal, {revision: deal.revision, evidence, changes: Object.entries(changes).map(([input, value]) => ({input, value}))});
const proof = (id, condition, issuer, more = {}) => ({id, condition, kind: 'document', issuer, finding: 'supports', confirmed: true, disputed: false, date: '2026-12-20', window: null, count: null, buyers: null, relationship: '', reference: '', note: '', access: 'share', replaces: [], ...more});
const visit = (id, condition, more = {}) => proof(id, condition, 'independent', {kind: 'observation', confirmed: false, window: {from: '2026-12-20T12:00', to: '2026-12-20T12:30'}, ...more});
const settled = {months: 3, receivedCents: 1_575_000, countedTwiceCents: 0, channels: [{channel: 'kiosk', cents: 1_575_000}]};
const PROOFS = [proof('bank', 'cash', 'bank'), proof('lease', 'site', 'landlord'), proof('invoice', 'title', 'supplier'), proof('permit', 'licence', 'authority'), visit('acceptance', 'handover')];
/** Every condition met: verified sales, a 24-month term and a price inside both the cap and the supported ceiling. */
const ready = () => change(sampleDeal(), {settled, termMonths: 24, askingCents: 700_000, capCents: 750_000}, PROOFS);
const without = (id, ...extra) => { const deal = structuredClone(ready()); deal.evidence = [...deal.evidence.filter(row => row.id !== id), ...extra]; return readDeal(deal); };
const state = (deal, id) => { const {status, reason, evidence} = assess(deal).conditions.find(row => row.id === id); return {status, reason, evidence}; };
const base = deal => modelEconomics(deal).scenarios.base;

test('V1: the kiosk fixture reproduces every published figure', () => {
  const model = modelEconomics(sampleDeal()), row = name => model.scenarios[name];
  assert.deepEqual(['low', 'base', 'high'].map(name => [row(name).salesCents, row(name).variableCents, row(name).fixedCents, row(name).resultCents]),
    [[300_000, 114_000, 260_000, -74_000], [525_000, 199_500, 260_000, 65_500], [750_000, 285_000, 260_000, 205_000]]);
  assert.deepEqual(['low', 'base', 'high'].map(name => [row(name).payback.steadyMonths, row(name).payback.month]), [[null, null], [15.3, 16], [4.9, 5]]);
  assert.equal(row('low').payback.reason, 'no-payback');
  assert.equal(model.mix[0].contributionCents, 310);
  assert.equal(model.breakEven.channels[0].unitsPerDay, 28);
  assert.deepEqual([model.forTarget.monthlyCents, model.forTarget.channels[0].unitsPerDay], [83_333, 37]);
  assert.deepEqual(model.ifInputsHold, {low: {months: 12, cents: 0}, base: {months: 12, cents: 786_000}});
  assert.deepEqual([model.exposures[0].change, model.exposures[0].resultCents], ['sales 20% lower', 400]);
});

test('V1: zero margin, downtime, a rent step, negative cash and an early end to the lease', () => {
  const start = sampleDeal();
  const flat = modelEconomics(change(start, {'channels.kiosk.unitCostCents': 485}));
  assert.deepEqual(flat.breakEven, {channels: null, reason: 'no-positive-contribution'});
  assert.equal(flat.scenarios.high.payback.reason, 'no-payback');
  // One day in ten lost: 945 sales at S$3.10 less S$2,600.
  assert.equal(base(change(start, {'channels.kiosk.downtimeBp': 1000})).resultCents, 32_950);
  // Rent rises by S$300 from month 7: 6 × 655 + 6 × 355, and payback takes 18 more months at the lower figure.
  const stepped = change(start, {'fixed.rent.steps': [{month: 7, monthlyCents: 110_000}]});
  assert.equal(modelEconomics(stepped).ifInputsHold.base.cents, 606_000);
  assert.deepEqual(base(stepped).payback, {month: 24, steadyMonths: null, reason: null});
  assert.deepEqual(base(change(start, {'fixed.labour.monthlyCents': 300_000})).payback, {month: null, steadyMonths: null, reason: 'no-payback'});
  const short = change(start, {termMonths: 10});
  assert.equal(base(short).payback.reason, 'term-ends-first');
  assert.deepEqual(modelEconomics(short).ifInputsHold.base, {months: 10, cents: 655_000});
  assert.equal(modelEconomics(change(start, {'channels.kiosk.capacityPerDay': 30})).forTarget.reason, 'above-capacity');
  assert.equal(base(change(start, {'channels.kiosk.capacityPerDay': 30})).units, 900);
  // Setup, float and exit costs come out of what the business can repay. Tax, repairs and debt change cash and not the result.
  const loaded = change(start, {'other.setupCents': 50_000, 'other.workingCapitalCents': 20_000, 'other.exitCents': 30_000, 'other.debtCents': 10_000});
  assert.deepEqual([base(loaded).resultCents, base(loaded).cashCents, modelEconomics(loaded).outlayCents, modelEconomics(loaded).ifInputsHold.base.cents], [65_500, 55_500, 1_070_000, 566_000]);
});

test('V1: a second channel shares fixed costs once and shows the mix behind break-even', () => {
  const online = {...sampleDeal().channels[0], id: 'web', name: 'Web orders', kind: 'online', priceCents: 1000, unitCostCents: 400, feeBp: 1000, returnsBp: 500, acquisitionCents: 150, unitsPerDay: {low: 5, base: 10, high: 15}};
  const deal = change(sampleDeal(), {channels: [...sampleDeal().channels, online]}), model = modelEconomics(deal);
  // S$10 less 10% fees, 5% returns, S$4 goods and S$1.50 marketing leaves S$3.00.
  assert.deepEqual(model.mix.map(row => row.contributionCents), [310, 300]);
  assert.equal(model.scenarios.base.resultCents, 65_500 + 90_000);
  const covered = model.breakEven.channels.reduce((sum, row, index) => sum + row.unitsPerDay * 30 * model.mix[index].contributionCents, 0);
  assert.ok(covered >= 260_000 && covered < 280_000);
  assert.deepEqual(model.mixShift, {from: 'kiosk', to: 'web', units: 135, effectCents: -1350});
});

const walkIn = {perDay: {low: 800, base: 1000, high: 1250}, conversionBp: {low: 250, base: 350, high: 400}};
const estimated = (deal, traffic = walkIn, more = {}) => change(deal, {'channels.kiosk.unitsPerDay': null, 'channels.kiosk.traffic': traffic, ...more});

test('footfall and conversion give the fixture’s sales, and say what break-even needs', () => {
  // 800 × 2.5%, 1,000 × 3.5% and 1,250 × 4% are the published 20, 35 and 50 servings.
  const plain = modelEconomics(sampleDeal()), model = modelEconomics(estimated(sampleDeal())), [row] = model.traffic;
  assert.deepEqual(model.scenarios, plain.scenarios);
  assert.deepEqual([model.breakEven, model.forTarget, model.ifInputsHold], [plain.breakEven, plain.forTarget, plain.ifInputsHold]);
  assert.deepEqual(row.unitsPerDay, {low: 20, base: 35, high: 50});
  // 28 a day is 800 people at 3.5% or 2.8% of 1,000. 37 a day is 1,058 people (37 ÷ 0.035 = 1,057.1) or 3.7%.
  assert.deepEqual([row.breakEven, row.forTarget], [{peoplePerDay: 800, conversionBp: 280}, {peoplePerDay: 1058, conversionBp: 370}]);
  assert.deepEqual([model.exposures[0].input, model.exposures[0].change, model.exposures[0].resultCents], ['channels.kiosk.traffic.perDay', 'footfall or conversion 20% lower', 400]);
  assert.deepEqual([plain.traffic, plain.basis.some(line => /footfall/.test(line)), model.basis.some(line => /never settles/.test(line))], [[], false, true]);
});

test('footfall is limited by capacity and downtime, and impossible targets are not given a number', () => {
  const tight = modelEconomics(estimated(sampleDeal(), walkIn, {'channels.kiosk.capacityPerDay': 30})), [row] = tight.traffic;
  assert.deepEqual([row.unitsPerDay, row.limitedBy], [{low: 20, base: 30, high: 30}, ['base', 'high']]);
  // A fifth fewer buyers leaves 28 of the 30 it can serve: 2 × 30 × S$3.10 lost.
  assert.equal(tight.exposures.find(item => item.input.endsWith('perDay')).effectCents, -18_600);
  assert.deepEqual([row.breakEven.peoplePerDay, row.forTarget], [800, {peoplePerDay: null, conversionBp: null}]);
  assert.equal(modelEconomics(estimated(sampleDeal(), walkIn, {'channels.kiosk.capacityPerDay': 20})).exposures.some(item => item.input.endsWith('perDay')), false);
  assert.equal(base(estimated(sampleDeal(), walkIn, {'channels.kiosk.downtimeBp': 1000})).resultCents, 32_950);
  const quiet = {perDay: {low: 0, base: 20, high: 40}, conversionBp: {low: 0, base: 0, high: 5000}}, [few] = modelEconomics(estimated(sampleDeal(), quiet)).traffic;
  assert.deepEqual(few.breakEven, {peoplePerDay: null, conversionBp: null}, 'nobody buys, and 20 people cannot make 28 purchases');
});

test('an estimate cannot support a price, and settled sales show the conversion they imply', () => {
  const claim = change(estimated(sampleDeal()), {termMonths: 24}, [proof('lease', 'site', 'landlord'), visit('count', 'cash', {count: 1000, buyers: 35})]);
  assert.deepEqual([state(claim, 'cash').status, assess(claim).ceiling.cents], ['open', null]);
  assert.equal(modelEconomics(claim).traffic[0].settledConversionBp, null);
  // S$5,250 a month at S$5 over 30 days is 35 of 1,000 people.
  assert.equal(modelEconomics(estimated(ready())).traffic[0].settledConversionBp, 350);
  assert.equal(assess(estimated(ready())).decision, 'go');
  const hopeful = estimated(ready(), {...walkIn, conversionBp: {low: 250, base: 450, high: 500}});
  assert.deepEqual([state(hopeful, 'cash').reason, modelEconomics(hopeful).traffic[0].settledConversionBp], ['base-above-settled', 350]);
  assert.equal(modelEconomics(change(estimated(ready()), {'settled.countedTwiceCents': 100})).traffic[0].settledConversionBp, null);
});

test('an observed conversion keeps its own window, and private counts stay private', () => {
  const deal = change(estimated(sampleDeal()), {}, [visit('noon', 'cash', {count: 40, buyers: 3}), visit('evening', 'cash', {count: 25, buyers: 0, access: 'private'}), visit('empty', 'cash', {count: 0, buyers: 0})]);
  const rates = options => Object.fromEntries(reviewEvidence(deal, options).evidence.map(row => [row.id, row.conversionBp]));
  assert.deepEqual(rates({everything: true}), {'seller-sales-claim': null, noon: 750, evening: 0, empty: null});
  assert.deepEqual(rates({}), {'seller-sales-claim': null, noon: 750, evening: null, empty: null});
  assert.deepEqual(reviewEvidence(deal).evidence.find(row => row.id === 'evening').withheld, ['buyers', 'count', 'window']);
  const words = brief(deal, '2026-12-25', currencies);
  assert.match(words, /estimated from 1,000 people a day and 3\.5% buying, giving 35 sales a day\. This is an estimate/);
  assert.match(words, /`noon`.*counted 40, of whom 3 bought from 2026-12-20 12:00 to 2026-12-20 12:30/); assert.doesNotMatch(words, /counted 25/);
  assert.deepEqual(modelEconomics(deal), modelEconomics(estimated(sampleDeal())), 'a count never changes an input by itself');
});

test('a channel uses one way of estimating sales, and files saved before footfall still open', () => {
  const both = {'channels.kiosk.traffic': walkIn}, neither = {'channels.kiosk.unitsPerDay': null};
  for (const changes of [both, neither, {...both, ...neither, 'channels.kiosk.traffic.perDay.base': 1300}, {...both, ...neither, 'channels.kiosk.traffic.conversionBp.high': 10_001}]) assert.throws(() => change(sampleDeal(), changes), {code: 'invalid-deal'});
  for (const more of [{buyers: 2}, {count: 1, buyers: 2}]) assert.throws(() => change(sampleDeal(), {}, [visit('odd', 'cash', more)]), {code: 'invalid-deal'});
  assert.equal(walkIn.perDay.base, 1000, 'a change never alters the values it was given');
  const old = structuredClone(ready()); delete old.channels[0].traffic; for (const row of old.evidence) delete row.buyers;
  assert.deepEqual(readDeal(old), ready());
  const draft = readTool(estimated(ready()), 'model_business_economics', {changes: [{input: 'channels.kiosk.traffic.conversionBp.base', value: 300}]});
  assert.deepEqual([draft.economics.traffic[0].unitsPerDay.base, draft.repriced.after.resultCents], [30, 19_000]);
});

test('V2: the example is on hold, withholds its price and names the three open items in order', () => {
  const review = assess(sampleDeal());
  assert.equal(review.decision, 'hold');
  assert.deepEqual(review.unresolved, ['cash', 'site', 'title']);
  assert.deepEqual(review.ceiling, {cents: null, months: null, withheldBy: ['cash', 'site']});
  assert.deepEqual(review.notApplicable.map(row => row.id), ['accounts', 'liabilities']);
});

test('V2: only complete evidence reaches go, and removing any one record ends it', () => {
  const review = assess(ready());
  assert.equal(review.decision, 'go', JSON.stringify(review.conditions));
  assert.deepEqual([review.ceiling.cents, review.unresolved], [786_000, []]);
  for (const {id, condition} of PROOFS) { const less = assess(without(id)); assert.equal(less.decision, 'hold', id); assert.equal(less.conditions.find(row => row.id === condition).status, 'open'); }
});

test('V2: each kind of bad evidence is caught and cites the record that caused it', () => {
  const cases = [
    ['forged sales record', without('bank', proof('statement', 'cash', 'bank', {disputed: true})), 'cash', 'open', 'authenticity-disputed', ['statement']],
    ['forged beside a good one', without('none', proof('copy', 'cash', 'bank', {disputed: true})), 'cash', 'open', 'authenticity-disputed', ['copy']],
    ['bank letter from the seller, unconfirmed', without('bank', proof('letter', 'cash', 'bank', {confirmed: false})), 'cash', 'open', 'not-confirmed-at-source', ['letter']],
    ['conflicting', without('none', proof('audit', 'cash', 'professional', {finding: 'contradicts'})), 'cash', 'open', 'conflicting', ['seller-sales-claim', 'bank', 'audit']],
    ['seller only', without('bank'), 'cash', 'open', 'not-from-deciding-party', ['seller-sales-claim']],
    ['title contradicted', without('invoice', proof('claim', 'title', 'professional', {finding: 'contradicts'})), 'title', 'failed', 'refused', ['claim']],
    ['landlord refuses', without('lease', proof('refusal', 'site', 'landlord', {finding: 'contradicts'})), 'site', 'failed', 'refused', ['refusal']],
    ['verbal landlord', without('lease', proof('call', 'site', 'landlord', {kind: 'statement'})), 'site', 'open', 'statement-only', ['call']],
    ['licence for another activity', without('permit', proof('reply', 'licence', 'authority', {finding: 'contradicts'})), 'licence', 'failed', 'refused', ['reply']],
    ['handover failed', without('acceptance', visit('failed-refund', 'handover', {finding: 'contradicts'})), 'handover', 'failed', 'refused', ['failed-refund']],
  ];
  for (const [name, deal, id, status, reason, cited] of cases) {
    assert.deepEqual(state(deal, id), {status, reason, evidence: cited}, name);
    const {decision, ceiling} = assess(deal);
    assert.equal(decision, status === 'failed' ? 'no-go' : 'hold', name);
    if (['cash', 'site'].includes(id)) assert.equal(ceiling.cents, null, name);
  }
});

test('V2: sales counted twice, unmatched money and an optimistic base case keep the price withheld', () => {
  const web = {...sampleDeal().channels[0], id: 'web', name: 'Web orders', kind: 'online', unitsPerDay: {low: 0, base: 0, high: 0}};
  const rows = [{channel: 'kiosk', cents: 1_575_000}, {channel: 'web', cents: 300_000}];
  const hybrid = more => change(ready(), {channels: [...ready().channels, web], settled: {...settled, channels: rows, ...more}}, [proof('store', 'accounts', 'platform')]);
  assert.deepEqual(state(hybrid({}), 'cash'), {status: 'open', reason: 'sales-do-not-reconcile', evidence: ['bank']});
  assert.equal(assess(hybrid({})).reconciliation.gapCents, 300_000);
  assert.equal(state(hybrid({countedTwiceCents: 300_000}), 'cash').status, 'passed');
  assert.equal(state(change(ready(), {settled: null}), 'cash').reason, 'no-settled-period');
  const hopeful = change(ready(), {'channels.kiosk.unitsPerDay': {low: 20, base: 45, high: 50}});
  assert.deepEqual([state(hopeful, 'cash').reason, assess(hopeful).ceiling.cents], ['base-above-settled', null]);
});

test('V2: price, term and business type decide which conditions apply', () => {
  assert.deepEqual([assess(change(ready(), {askingCents: 760_000})).decision, state(change(ready(), {askingCents: 760_000}), 'price').reason], ['no-go', 'above-cap']);
  assert.equal(state(change(ready(), {askingCents: 790_000, capCents: 900_000}), 'price').reason, 'above-supported-ceiling');
  assert.equal(state(change(ready(), {termMonths: null}), 'site').reason, 'term-not-recorded');
  const online = structuredClone(ready()); online.usesPremises = false; online.termMonths = null; online.channels[0].kind = 'online';
  online.evidence = online.evidence.filter(row => row.condition !== 'site');
  assert.deepEqual([assess(readDeal(online)).conditions.some(row => row.id === 'site'), assess(readDeal(online)).ceiling.withheldBy], [false, ['accounts']]);
  online.evidence.push(proof('no-transfer', 'accounts', 'platform', {finding: 'contradicts'}));
  assert.equal(assess(readDeal(online)).decision, 'no-go');
  online.evidence.at(-1).finding = 'supports';
  assert.equal(assess(readDeal(online)).decision, 'go', 'a business without premises can be settled');
  online.usesPremises = true;
  assert.equal(state(readDeal(online), 'site').reason, 'no-evidence', 'storage or pickup still needs site rights');
  assert.equal(state(change(ready(), {structure: 'shares'}), 'liabilities').reason, 'no-evidence');
});

test('V4 fixture: a visit keeps its scope, a contrary visit stays visible and a linked observer is named', () => {
  const brochure = proof('brochure', 'cash', 'broker', {confirmed: false, note: 'Heavy mall traffic all day.'});
  const count = visit('frontage-count', 'cash', {finding: 'contradicts', count: 41, note: 'Counted at the kiosk front.', relationship: 'Paid by the seller'});
  const deal = change(sampleDeal(), {}, [brochure, count]), review = reviewEvidence(deal, {condition: 'cash'});
  assert.deepEqual(review.conflicts, [{condition: 'cash', evidence: ['seller-sales-claim', 'brochure', 'frontage-count']}]);
  const row = review.evidence.find(item => item.id === 'frontage-count');
  assert.deepEqual([row.limits, row.relationship, row.count], ['Covers only the time it was observed.', 'Paid by the seller', 41]);
  assert.deepEqual(modelEconomics(deal), modelEconomics(sampleDeal()), 'a count never changes an input by itself');
  assert.match(brief(deal, '2026-12-25', currencies), /`brochure`[\s\S]*`frontage-count`.*relationship: Paid by the seller/);
  // A later record can replace an earlier one, which stays in the file.
  const resolved = change(deal, {}, [proof('recount', 'cash', 'independent', {kind: 'observation', confirmed: false, window: {from: '2026-12-21T12:00', to: '2026-12-21T18:00'}, replaces: ['frontage-count']})]);
  assert.equal(reviewEvidence(resolved).evidence.find(item => item.id === 'frontage-count').replacedBy, 'recount');
  assert.deepEqual(reviewEvidence(resolved).conflicts, []);
});

test('repricing shows both results, the conditions it moved and leaves the earlier revision alone', () => {
  const before = ready(), after = change(before, {'fixed.rent.monthlyCents': 100_000}), {before: was, after: now, moved} = reprice(before, after);
  assert.deepEqual([was.resultCents, now.resultCents, was.supportedCeilingCents, now.supportedCeilingCents], [65_500, 45_500, 786_000, 546_000]);
  assert.deepEqual([was.decision, now.decision, moved], ['go', 'hold', [{id: 'price', name: 'Price against your own cap', from: 'passed', to: 'open'}]]);
  assert.deepEqual([before.revision, after.revision, before.fixed[0].monthlyCents], [2, 3, 80_000]);
});

test('alternatives are compared on scope and never added to earnings', () => {
  const quote = (id, kind, cents, includes) => ({id, kind, cents, date: '2026-12-20', reference: '', includes});
  const result = compareOptions(change(sampleDeal(), {options: [quote('a', 'resale', 300_000, ['machine']), quote('b', 'replacement', 850_000, ['machine', 'installation', 'warranty'])]}));
  assert.deepEqual(result.options.map(row => [row.id, row.differenceCents, row.leavesOut]), [['a', -700_000, ['installation', 'warranty']], ['b', -150_000, []]]);
  assert.deepEqual(result.missing.map(row => row.kind), ['standalone']);
  assert.equal(Object.values(result).flat().some(row => row?.total !== undefined), false);
});

test('malformed deals are refused by name and never repaired', () => {
  const broken = edit => { const deal = structuredClone(ready()); edit(deal); return () => readDeal(deal); };
  for (const [edit, path] of [[deal => { deal.askingCents = 10.5; }, 'askingCents'], [deal => { deal.askingCents = '7000'; }, 'askingCents'], [deal => { deal.askingCent = 1; }, 'askingCent'], [deal => { delete deal.capCents; }, 'capCents'], [deal => { deal.channels[0].unitsPerDay.low = 99; }, 'unitsPerDay'],
    [deal => { deal.channels[0].feeBp = 9000; deal.channels[0].returnsBp = 2000; }, 'kiosk'], [deal => { deal.evidence[1].date = '2026-02-30'; }, 'date'], [deal => { deal.evidence.at(-1).window = null; }, 'window'], [deal => { deal.evidence.push(deal.evidence[0]); }, 'evidence'],
    [deal => { deal.evidence[0].replaces = ['bank']; deal.evidence[1].replaces = ['seller-sales-claim']; }, 'evidence'], [deal => { deal.evidence[0].replaces = ['permit']; }, 'replaces'], [deal => { deal.settled.channels[0].channel = 'gone'; }, 'gone']]) {
    assert.throws(broken(edit), error => error.code === 'invalid-deal' && error.message.includes(path), path);
  }
  for (const input of ['evidence', 'revision', 'fixed.missing.monthlyCents', 'fixed.rent.id', '__proto__.x', 'channels.kiosk.constructor']) assert.throws(() => change(sampleDeal(), {[input]: 1}), {code: 'invalid-deal'}, input);
});

test('the MCP server answers from the saved file with the form’s own figures, and cannot change it', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'deal-')), file = join(folder, 'deal.json');
  t.after(() => rmSync(folder, {recursive: true, force: true}));
  const dossier = await openDossier(file, {start: sampleDeal}), {server, url} = await serveDeal(dossier);
  t.after(() => { server.close(); server.closeAllConnections(); });
  const post = (path, body, headers = {}) => fetch(url + path, {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)});
  const secret = proof('private-lease', 'site', 'landlord', {access: 'private', note: 'Unit 01-23 tenant dispute', reference: '/private/lease.pdf', relationship: 'Cousin of the owner'});
  const saved = await (await post('/deal/save', {revision: 1, changes: [{input: 'termMonths', value: 24}], evidence: [secret]})).json();
  assert.equal(saved.deal.revision, 2);
  const dispatcher = await dealDispatcher(await openDossier(file)), rpc = async (method, params) => (await dispatcher.handleMessage({jsonrpc: '2.0', id: 1, method, params})).result;
  const call = async (name, args = {}) => (await rpc('tools/call', {name, arguments: args})).structuredContent;
  assert.deepEqual((await rpc('tools/list', {})).tools.map(tool => [tool.name, tool.annotations.readOnlyHint]), dealTools.map(tool => [tool.name, true]));
  assert.deepEqual([(await rpc('resources/list', {})).resources, (await rpc('prompts/list', {})).prompts], [[], []]);
  assert.deepEqual((await call('model_business_economics')).economics, saved.economics);
  const assessed = await call('assess_business_deal'); for (const key of Object.keys(saved.assessment)) assert.deepEqual(assessed[key], saved.assessment[key], key);
  assert.deepEqual((await call('compare_acquisition_options')).options, saved.options.options);
  const everything = JSON.stringify([await call('review_business_evidence'), assessed, saved.brief]);
  assert.doesNotMatch(everything, /01-23|lease\.pdf|Cousin/); assert.match(everything, /private-lease/);
  assert.deepEqual((await call('review_business_evidence')).evidence.at(-1).withheld, ['note', 'reference', 'relationship']);
  const kept = readFileSync(file, 'utf8'), draft = await call('assess_business_deal', {changes: [{input: 'fixed.rent.monthlyCents', value: 0}]});
  assert.deepEqual([draft.draft, draft.repriced.after.resultCents, readFileSync(file, 'utf8') === kept], [true, 145_500, true]);
  assert.equal((await call('assess_business_deal', {revision: 1})).reason, 'stale-revision');
  assert.equal((await rpc('tools/call', {name: 'assess_business_deal', arguments: {changes: [{input: 'nope', value: 1}]}})).isError, true);
  // A form left open on an older revision cannot overwrite the newer one, and other origins are refused.
  assert.equal((await post('/deal/save', {revision: 1, changes: [{input: 'termMonths', value: 1}]})).status, 409);
  assert.equal((await post('/deal/save', {revision: 2, changes: [{input: 'termMonths', value: 1}]}, {Origin: 'https://evil.example'})).status, 403);
  // The example is a review of its own. Opening, changing and closing it leaves the saved deal alone.
  const term = {revision: 1, changes: [{input: 'termMonths', value: 6}]}, open = await (await post('/deal/example', {open: true})).json();
  assert.deepEqual([open.example, open.saved, open.deal.revision, open.deal.sample], [true, false, 1, true]);
  assert.equal((await post('/deal/save', term)).status, 409, 'a window still on the saved deal cannot save into the example');
  assert.equal((await (await post('/deal/save', {...term, example: true})).json()).deal.termMonths, 6);
  const closed = await (await post('/deal/example', {open: false})).json(); assert.deepEqual([closed.example, closed.saved, closed.deal.revision, closed.deal.termMonths], [false, true, 2, 24]);
  assert.equal((await post('/deal/save', {...term, revision: 2, example: true})).status, 409);
  assert.equal(readFileSync(file, 'utf8'), kept);
});

test('the dossier file is private, survives a damaged write and refuses unsafe places', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'deal-')), file = join(folder, 'deal.json');
  t.after(() => rmSync(folder, {recursive: true, force: true}));
  const first = await openDossier(file), second = await openDossier(file), {current} = await first.read();
  assert.equal(statSync(file).mode & 0o777, 0o600); assert.equal(current.sample, false);
  await first.write(change(current, {name: 'Corner shop'}), current);
  await assert.rejects(second.write(change(current, {name: 'Lost update'}), current), {code: 'stale-revision'});
  assert.deepEqual([(await second.read()).current.name, (await second.read()).earlier.length, readdirSync(folder)], ['Corner shop', 1, ['deal.json']]);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const now = (await first.read()).current; writeFileSync(file + '.lock', '');
  await assert.rejects(first.write(change(now, {name: 'Busy'}), now), {code: 'dossier-busy'}); assert.ok(existsSync(file + '.lock'), 'another process keeps its lock'); rmSync(file + '.lock');
  for (const path of ['deal.json', join(root, 'deal.json'), join(root, 'data', 'x.json'), join(folder, 'deal.txt'), join(folder, 'missing', 'deal.json')]) await assert.rejects(openDossier(path), {code: 'dossier-path'}, path);
  for (const text of ['{', '{"current":{},"earlier":[]}', '[]']) { writeFileSync(file, text); await assert.rejects(openDossier(file)); assert.equal(readFileSync(file, 'utf8'), text, 'a damaged file is left as it was'); }
});

test('a new deal starts empty and on hold, and tools refuse unknown names', () => {
  const deal = blankDeal(), model = modelEconomics(deal);
  assert.deepEqual([assess(deal).decision, model.scenarios.base.payback.reason, model.breakEven.reason], ['hold', 'no-price', 'no-positive-contribution']);
  assert.doesNotMatch(brief(deal, '2026-12-25', currencies), /undefined|NaN|null/);
  assert.equal(readTool(deal, 'constructor').reason, 'unknown-tool');
  assert.equal(readTool(deal, 'review_business_evidence', {condition: 'toString'}).reason, 'unknown-condition');
});

test('amounts use the shared currency table, and every accepted currency keeps whole cents', async () => {
  assert.deepEqual(ACCEPTED_CURRENCIES.map(code => [code, currencies[code].symbol, currencies[code].decimals]), [['SGD', 'S$', 2], ['MYR', 'RM', 2]]);
  const ringgit = change(sampleDeal(), {currency: 'MYR'});
  assert.match(brief(ringgit, '2026-12-25', currencies), /Asking price: RM/); assert.doesNotMatch(brief(ringgit, '2026-12-25', currencies), /S\$/);
  assert.throws(() => change(sampleDeal(), {currency: 'EUR'}), {code: 'invalid-deal'}, 'a currency in the table is accepted only when this product lists it');
  const {server, url} = await serveDeal(await openDossier(null, {start: () => ringgit}));
  try { assert.equal((await (await fetch(url + '/deal/state')).json()).symbol, 'RM'); } finally { server.close(); }
});
