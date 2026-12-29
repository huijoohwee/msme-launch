// The buyer's private dossier: its shape, its revisions, and the four reads the form and the MCP server share.
import {SCENARIOS, modelEconomics} from './deal-model.mjs';
import {CONDITIONS, ISSUERS, KINDS, assess} from './deal-evidence.mjs';

export const SCHEMA = 'msme-launch/deal@1', CALCULATOR = '1.1.0';
const OPTIONS = Object.freeze({resale: 'Resale value of the assets', replacement: 'Same equipment, bought and installed', standalone: 'Your own setup from scratch'});
const MAX_CENTS = 100_000_000_00;
/** A dossier keeps whole cents, so each accepted currency has two decimal places. Symbols come from Sheets' shared table. */
export const ACCEPTED_CURRENCIES = Object.freeze(['SGD', 'MYR']);

const refuse = (path, need) => { throw Object.assign(Error(path + ': ' + need), {code: 'invalid-deal', path}); };
const text = (max, empty = false) => (value, path) => typeof value === 'string' && value.length <= max && (empty || value.trim()) ? value : refuse(path, 'text of up to ' + max + ' characters');
const whole = (min, max) => (value, path) => Number.isSafeInteger(value) && value >= min && value <= max ? value : refuse(path, 'a whole number from ' + min + ' to ' + max);
const number = max => (value, path) => typeof value === 'number' && value >= 0 && value <= max && Number.isFinite(value) ? value : refuse(path, 'a number from 0 to ' + max);
const cents = whole(0, MAX_CENTS), rate = whole(0, 10_000);
const flag = (value, path) => typeof value === 'boolean' ? value : refuse(path, 'true or false');
const oneOf = names => (value, path) => names.includes(value) ? value : refuse(path, 'one of ' + names.join(', '));
const maybe = check => (value, path) => value === null ? null : check(value, path);
const slug = (value, path) => typeof value === 'string' && value.length <= 60 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : refuse(path, 'a lowercase name with hyphens');
const day = (value, path) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value) ? value : refuse(path, 'a date as YYYY-MM-DD');
const minute = (value, path) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : refuse(path, 'a local time as YYYY-MM-DDTHH:MM');
/** Every key must be known and present, so a misspelt input is refused and never ignored. */
const shape = fields => (value, path) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) refuse(path, 'a record');
  for (const key of Object.keys(value)) if (!Object.hasOwn(fields, key)) refuse(path + '.' + key, 'no such field');
  return Object.fromEntries(Object.entries(fields).map(([key, check]) => Object.hasOwn(value, key) ? [key, check(value[key], path + '.' + key)] : refuse(path + '.' + key, 'missing')));
};
/** Fields added after the first release. A file saved before them reads as if they were empty. */
const later = (names, check) => (value, path) => check(value !== null && typeof value === 'object' && !Array.isArray(value) ? {...value, ...Object.fromEntries(names.filter(name => !Object.hasOwn(value, name)).map(name => [name, null]))} : value, path);
const levels = check => shape(Object.fromEntries(SCENARIOS.map(name => [name, check])));
const list = (check, max, min = 0) => (value, path) => {
  if (!Array.isArray(value) || value.length > max || value.length < min) refuse(path, 'a list of ' + min + ' to ' + max);
  const rows = value.map((row, index) => check(row, path + '.' + (row?.id ?? index)));
  const ids = rows.map(row => row?.id ?? row?.channel).filter(Boolean);
  if (new Set(ids).size !== ids.length) refuse(path, 'each ID once');
  return rows;
};

const channel = later(['traffic'], shape({id: slug, name: text(80), kind: oneOf(['premises', 'online']), priceCents: cents, unitCostCents: cents, acquisitionCents: cents, feeBp: rate, returnsBp: rate,
  openDays: number(31), downtimeBp: rate, capacityPerDay: maybe(number(100_000)), unitsPerDay: maybe(levels(number(100_000))),
  traffic: maybe(shape({perDay: levels(number(1_000_000)), conversionBp: levels(rate)}))}));
const evidence = later(['buyers'], shape({id: slug, condition: oneOf(Object.keys(CONDITIONS).filter(key => key !== 'price')), kind: oneOf(Object.keys(KINDS)), issuer: oneOf(Object.keys(ISSUERS)),
  finding: oneOf(['supports', 'contradicts', 'unclear']), confirmed: flag, disputed: flag, date: day, window: maybe(shape({from: minute, to: minute})), count: maybe(number(1_000_000)), buyers: maybe(number(1_000_000)),
  relationship: text(200, true), reference: text(200, true), note: text(1000, true), access: oneOf(['share', 'private']), replaces: list(slug, 20)}));
const check = shape({schema: oneOf([SCHEMA]), id: slug, revision: whole(1, 1_000_000), name: text(120), currency: oneOf(ACCEPTED_CURRENCIES), sample: flag, structure: oneOf(['assets', 'shares']), usesPremises: flag,
  askingCents: cents, capCents: maybe(cents), targetMonths: whole(1, 120), termMonths: maybe(whole(0, 600)),
  channels: list(channel, 8, 1), fixed: list(shape({id: slug, name: text(80), monthlyCents: cents, steps: list(shape({month: whole(2, 120), monthlyCents: cents}), 10)}), 20),
  other: shape({setupCents: cents, workingCapitalCents: cents, exitCents: cents, capexCents: cents, taxCents: cents, debtCents: cents}),
  settled: maybe(shape({months: number(60), receivedCents: cents, countedTwiceCents: cents, channels: list(shape({channel: slug, cents}), 8, 1)})),
  options: list(shape({id: slug, kind: oneOf(Object.keys(OPTIONS)), cents, date: day, reference: text(200, true), includes: list(text(80), 12, 1)}), 9), evidence: list(evidence, 200)});

export function readDeal(value) {
  const deal = check(value, 'deal'), ids = new Set(deal.evidence.map(row => row.id)), channels = new Set(deal.channels.map(row => row.id));
  for (const row of deal.channels) {
    const path = 'deal.channels.' + row.id;
    if ((row.unitsPerDay === null) === (row.traffic === null)) refuse(path, 'either sales a day or footfall and conversion');
    for (const [name, {low, base, high}] of Object.entries(row.traffic ?? {unitsPerDay: row.unitsPerDay})) if (low > base || base > high) refuse(path + '.' + name, 'low, base and high in rising order');
    if (row.feeBp + row.returnsBp > 10_000) refuse('deal.channels.' + row.id, 'fees and returns of at most 100% together');
  }
  for (const row of deal.fixed) if (row.steps.some((step, index) => index && step.month <= row.steps[index - 1].month)) refuse('deal.fixed.' + row.id + '.steps', 'months in rising order');
  if (deal.settled) {
    if (deal.settled.months <= 0) refuse('deal.settled.months', 'more than 0');
    for (const row of deal.settled.channels) if (!channels.has(row.channel)) refuse('deal.settled.channels.' + row.channel, 'a channel of this deal');
  }
  for (const row of deal.evidence) {
    const path = 'deal.evidence.' + row.id;
    if (row.kind === 'observation' && !row.window) refuse(path + '.window', 'the time an observation started and ended');
    if (row.buyers !== null && (row.count === null || row.buyers > row.count)) refuse(path + '.buyers', 'a count of people that includes the buyers');
    if (row.window && row.window.to <= row.window.from) refuse(path + '.window', 'an end after the start');
    const target = row.replaces.find(id => id === row.id || !ids.has(id) || deal.evidence.find(other => other.id === id).condition !== row.condition);
    if (target) refuse(path + '.replaces', 'another record of the same condition');
  }
  const next = new Map(deal.evidence.map(row => [row.id, row.replaces]));
  const loops = (id, seen) => seen.has(id) || next.get(id).some(other => loops(other, new Set(seen).add(id)));
  if (deal.evidence.some(row => row.replaces.length && loops(row.id, new Set()))) refuse('deal.evidence', 'records that do not replace each other in a circle');
  return deal;
}

/** Set one input by its path, such as `fixed.rent.monthlyCents`. Records keep their own IDs, so order never matters. */
function setInput(deal, path, value) {
  const keys = path.split('.');
  if (['schema', 'id', 'revision', 'sample', 'evidence'].includes(keys[0]) || keys.at(-1) === 'id') refuse(path, 'an input that can be changed');
  let at = deal;
  for (const [index, key] of keys.entries()) {
    const holder = Array.isArray(at) ? at.findIndex(row => (row?.id ?? row?.channel) === key) : Object.hasOwn(at ?? {}, key) ? key : -1;
    if (holder === -1) refuse(path, 'an input of this deal');
    if (index === keys.length - 1) at[holder] = value; else at = at[holder];
  }
}

export function changeDeal(deal, {revision, changes = [], evidence: added = []} = {}) {
  if (revision !== deal.revision) throw Object.assign(Error('This deal is now at revision ' + deal.revision + '.'), {code: 'stale-revision'});
  if (!Array.isArray(changes) || !Array.isArray(added) || changes.length > 40 || added.length > 20 || !changes.length && !added.length) refuse('changes', 'at least one change');
  const next = structuredClone(deal);
  for (const change of changes) {
    if (typeof change?.input !== 'string' || !Object.hasOwn(change, 'value')) refuse('changes', 'an input and a value');
    setInput(next, change.input, structuredClone(change.value));
  }
  next.evidence.push(...added); next.revision += 1;
  return readDeal(next);
}

const facts = deal => { const model = modelEconomics(deal), review = assess(deal); return {resultCents: model.scenarios.base.resultCents, cashCents: model.scenarios.base.cashCents, payback: model.scenarios.base.payback,
  breakEven: model.breakEven, ifInputsHoldCents: model.ifInputsHold.base.cents, supportedCeilingCents: review.ceiling.cents, decision: review.decision, conditions: Object.fromEntries(review.conditions.map(row => [row.id, row.status]))}; };
/** The same figures before and after a change, and the conditions it moved. */
export function reprice(before, after) {
  const was = facts(before), now = facts(after), names = [...new Set([...Object.keys(was.conditions), ...Object.keys(now.conditions)])];
  return {from: before.revision, to: after.revision, before: was, after: now,
    moved: names.filter(id => was.conditions[id] !== now.conditions[id]).map(id => ({id, name: CONDITIONS[id].name, from: was.conditions[id] ?? 'not applicable', to: now.conditions[id] ?? 'not applicable'}))};
}

/** Private records keep their role in the result, and lose their words. */
const shared = row => row.access === 'share' ? row : {id: row.id, condition: row.condition, kind: row.kind, issuer: row.issuer, finding: row.finding, confirmed: row.confirmed, disputed: row.disputed,
  date: row.date, replaces: row.replaces, access: 'private', withheld: ['window', 'count', 'buyers', 'relationship', 'reference', 'note'].filter(key => row[key] !== null && row[key] !== '').sort()};
const scope = row => row.kind === 'observation' ? 'Covers only the time it was observed.' : row.kind === 'statement' ? 'Shows what was said and not that it is so.' : row.confirmed ? 'Confirmed with the party that issued it.' : 'Not confirmed with the party that issued it.';

export function reviewEvidence(deal, {condition, everything = false} = {}) {
  const review = assess(deal), replaced = new Map(deal.evidence.flatMap(row => row.replaces.map(id => [id, row.id])));
  const rows = deal.evidence.filter(row => !condition || row.condition === condition).map(row => everything ? row : shared(row)).map(row => ({...row, conversionBp: row.count && row.buyers !== null && row.buyers !== undefined ? Math.round(row.buyers / row.count * 10_000) : null, issuedBy: ISSUERS[row.issuer], limits: scope(row), replacedBy: replaced.get(row.id) ?? null}));
  return {conditions: review.conditions.filter(row => !condition || row.id === condition), evidence: rows, reconciliation: review.reconciliation,
    conflicts: review.conditions.filter(row => row.reason === 'conflicting' && (!condition || row.id === condition)).map(row => ({condition: row.id, evidence: row.evidence})),
    next: review.conditions.filter(row => row.next && (!condition || row.id === condition)).map(({id, name, next}) => ({id, name, next}))};
}

export function compareOptions(deal) {
  const scopeAll = [...new Set(deal.options.flatMap(row => row.includes))].sort(), model = modelEconomics(deal);
  return {askingCents: deal.askingCents, needsMonthlyCents: model.forTarget.monthlyCents, targetMonths: deal.targetMonths,
    options: deal.options.map(row => ({...row, name: OPTIONS[row.kind], differenceCents: row.cents - deal.askingCents, leavesOut: scopeAll.filter(item => !row.includes.includes(item))})),
    missing: Object.keys(OPTIONS).filter(kind => !deal.options.some(row => row.kind === kind)).map(kind => ({kind, name: OPTIONS[kind]})),
    basis: ['Each figure stands alone. Asset value is never added to a ceiling based on earnings.', 'Compare two options only where neither leaves out something the other includes.']};
}

const revision = {type: 'integer', minimum: 1, description: 'The revision you expect. A different one is refused.'};
const tool = (name, title, description, properties = {}) => Object.freeze({name, title, description, annotations: {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false},
  inputSchema: {type: 'object', additionalProperties: false, properties: {revision, ...properties}}});
const proposal = {type: 'array', maxItems: 40, items: {type: 'object', additionalProperties: false, required: ['input', 'value'], properties: {input: {type: 'string', maxLength: 120}, value: {}}},
  description: 'Draft inputs to try, such as {"input":"fixed.rent.monthlyCents","value":100000}. Nothing is saved. Only the buyer can accept a change, in the form.'};
export const dealTools = Object.freeze([
  tool('model_business_economics', 'Model the Deal', 'Recompute low, base and high results, break-even, cash payback and the largest exposures from the buyer’s inputs, including sales estimated from footfall and conversion. With changes, show the same figures before and after as a draft. Money is in cents and rates in basis points.', {changes: proposal}),
  tool('review_business_evidence', 'Review the Evidence', 'List each condition with its evidence, who issued it, what it can establish, conflicts and the next check. Private notes and references are withheld.', {condition: {type: 'string', enum: Object.keys(CONDITIONS)}}),
  tool('compare_acquisition_options', 'Compare Buying With the Alternatives', 'Set the asking price beside dated quotes for resale, replacement and a standalone setup, with what each leaves out.'),
  tool('assess_business_deal', 'Assess the Deal', 'Apply the buyer’s conditions and return go, hold or no-go, the three most important unresolved items, and a price ceiling only when the evidence supports one.', {changes: proposal}),
]);

const reads = {
  model_business_economics: (deal, before) => ({economics: modelEconomics(deal), ...(before ? {repriced: reprice(before, deal)} : {})}),
  review_business_evidence: (deal, before, args) => reviewEvidence(deal, {condition: args.condition}),
  compare_acquisition_options: deal => compareOptions(deal),
  assess_business_deal: (deal, before) => ({...assess(deal), ...(before ? {repriced: reprice(before, deal)} : {}), note: 'These labels apply the buyer’s own conditions. They are not legal, financial or investment advice.'}),
};

export function readTool(deal, name, args = {}) {
  if (!Object.hasOwn(reads, name)) return {ok: false, reason: 'unknown-tool'};
  const about = {dealId: deal.id, name: deal.name, revision: deal.revision, calculator: CALCULATOR, currency: deal.currency, fictionalSample: deal.sample};
  if (args.revision !== undefined && args.revision !== deal.revision) return {ok: false, reason: 'stale-revision', ...about};
  if (args.condition !== undefined && !Object.hasOwn(CONDITIONS, args.condition)) return {ok: false, reason: 'unknown-condition', ...about};
  try {
    const draft = args.changes?.length ? changeDeal(deal, {revision: deal.revision, changes: args.changes}) : null;
    return {ok: true, ...about, draft: Boolean(draft), ...reads[name](draft ?? deal, draft ? deal : null, args)};
  } catch (error) { if (!error.code) throw error; return {ok: false, reason: error.code, detail: error.message, ...about}; }
}

const money = (value, symbol) => value === null ? 'withheld' : (value < 0 ? '−' : '') + symbol + (Math.abs(value) / 100).toLocaleString('en-SG', {minimumFractionDigits: value % 100 ? 2 : 0, maximumFractionDigits: 2});
export const percent = value => value / 100 + '%';
export function paybackText({month, steadyMonths, reason}) {
  return month !== null ? (steadyMonths ?? month) + ' months' : {'no-price': 'Enter a price', 'no-payback': 'No payback', 'term-ends-first': 'Not before the term ends', 'over-ten-years': 'Over ten years'}[reason];
}
const plain = value => String(value).replace(/[\r\n]+/g, ' ').replace(/([\\|*_`[\]<>#])/g, '\\$1');

/** What leaves the device when the buyer shares: the result, its sources and the open conditions. Private words are counted and left out. */
export function brief(deal, today, currencies) {
  const model = modelEconomics(deal), review = assess(deal), cash = value => money(value, currencies[deal.currency].symbol), kept = deal.evidence.filter(row => row.access === 'private').length;
  const named = id => review.conditions.find(row => row.id === id);
  return ['# ' + plain(deal.name) + ' · decision brief', '', ...(deal.sample ? ['**Fictional example.**', ''] : []),
    '**' + {go: 'Go', hold: 'Hold', 'no-go': 'No-go'}[review.decision] + '** under the buyer’s own conditions. Revision ' + deal.revision + ', ' + today + ', calculator ' + CALCULATOR + '.', '',
    '| Scenario | Monthly sales | Fixed costs | Result | Payback |', '|---|---:|---:|---:|---|',
    ...SCENARIOS.map(name => { const row = model.scenarios[name]; return '| ' + name[0].toUpperCase() + name.slice(1) + ' | ' + cash(row.salesCents) + ' | ' + cash(row.fixedCents) + ' | ' + cash(row.resultCents) + ' | ' + paybackText(row.payback) + ' |'; }), '',
    ...model.traffic.map(row => '- ' + plain(deal.channels.find(item => item.id === row.channel).name) + ': base sales are estimated from ' + row.perDay.base.toLocaleString('en-SG') + ' people a day and ' + percent(row.conversionBp.base) + ' buying, giving ' + row.unitsPerDay.base + ' sales a day.' + (row.limitedBy.includes('base') ? ' Capacity limits this.' : '') + ' This is an estimate.'), ...(model.traffic.length ? [''] : []),
    'Asking price: ' + cash(deal.askingCents) + '. Supported ceiling: ' + (review.ceiling.cents === null ? 'withheld until these are settled: ' + review.ceiling.withheldBy.map(id => named(id).name).join(', ') : cash(review.ceiling.cents) + ' over ' + review.ceiling.months + ' months') + '.', '',
    ...(review.unresolved.length ? ['## Resolve first', '', ...review.unresolved.map((id, index) => (index + 1) + '. **' + named(id).name + '.** ' + named(id).why + ' ' + named(id).next), ''] : []),
    '## Conditions before closing', '', '| Condition | Status | Evidence |', '|---|---|---|', ...review.conditions.map(row => '| ' + row.name + ' | ' + row.status + ' | ' + (row.evidence.join(', ') || '—') + ' |'), '',
    '## Evidence', '', ...(deal.evidence.length ? deal.evidence.map(row => '- `' + row.id + '` · ' + KINDS[row.kind] + ' · ' + ISSUERS[row.issuer] + ' · ' + row.date + ' · ' + row.finding + (row.access === 'share' && row.count !== null ? ' · counted ' + row.count + (row.buyers === null ? '' : ', of whom ' + row.buyers + ' bought') + (row.window ? ' from ' + row.window.from.replace('T', ' ') + ' to ' + row.window.to.replace('T', ' ') : '') : '') + (row.access === 'share' && row.relationship ? ' · relationship: ' + plain(row.relationship) : '') +
      (row.access === 'share' && row.note ? ' · ' + plain(row.note) : row.access === 'private' ? ' · details kept private' : '')) : ['None recorded.']), '',
    (kept ? kept + (kept === 1 ? ' record keeps' : ' records keep') + ' private details. ' : '') + 'Figures come from the buyer’s inputs. This is not a valuation, or legal, financial or investment advice.', ''].join('\n');
}
