// Which conditions apply to a deal, what can settle each one, and what the evidence so far establishes.
import {cashCeiling, monthlySales} from './deal-model.mjs';

export const ISSUERS = Object.freeze({seller: 'Seller', broker: 'Agent or broker', buyer: 'Buyer', independent: 'Independent observer', landlord: 'Landlord', bank: 'Bank',
  processor: 'Payment processor', platform: 'Platform or registrar', authority: 'Government agency', supplier: 'Supplier', professional: 'Professional adviser', customer: 'Customer'});
export const KINDS = Object.freeze({statement: 'Statement', observation: 'Observation', document: 'Document'});

// In the order a buyer should resolve them: the first ones can end the deal before the rest matter.
export const CONDITIONS = Object.freeze({
  cash: {name: 'Sales and margin evidence', settledBy: ['bank', 'processor', 'professional'], kinds: ['document'],
    next: 'Ask for bank deposits or processor settlements for a full ordinary period and match them to the sales records.', applies: () => true},
  site: {name: 'Site tenure and assignment', settledBy: ['landlord'], kinds: ['document'],
    next: 'Ask the landlord directly for written consent to the transfer, or for new terms, and the remaining term.', applies: deal => deal.usesPremises || deal.channels.some(channel => channel.kind === 'premises')},
  accounts: {name: 'Account and platform transfer', settledBy: ['platform'], kinds: ['document'],
    next: 'Ask each platform or registrar in writing whether the account, domain and customer data can move to the buyer.', applies: deal => deal.channels.some(channel => channel.kind === 'online')},
  title: {name: 'Title and condition of the assets', settledBy: ['professional', 'authority', 'supplier'], kinds: ['document'],
    next: 'Match serial numbers to invoices, and check for financing or claims.', applies: () => true},
  liabilities: {name: 'Company debts and history', settledBy: ['professional'], kinds: ['document'],
    next: 'Have an adviser review the company’s debts, tax and litigation, because a share purchase takes them on.', applies: deal => deal.structure === 'shares'},
  licence: {name: 'Licences and permits', settledBy: ['authority'], kinds: ['document'],
    next: 'Ask the agency which approvals this activity needs from the first day, and whether they transfer.', applies: () => true},
  handover: {name: 'Handover and working equipment', settledBy: ['buyer', 'independent', 'professional', 'supplier'], kinds: ['observation', 'document'],
    next: 'Run an acceptance test: a sale, a refund, a settlement and a restock.', applies: () => true},
  price: {name: 'Price against your own cap', settledBy: [], kinds: [], next: 'Write down the most you would pay and why.', applies: () => true},
});
const SKIPPED = {site: 'No premises are used by this business.', accounts: 'No online channel is included.', liabilities: 'This is a purchase of assets and not of the company.'};

export const REASONS = Object.freeze({
  'refused': 'The party who decides this has refused it.', 'above-cap': 'The asking price is above your cap.',
  'authenticity-disputed': 'A record’s authenticity is in question.', 'conflicting': 'The evidence conflicts. Resolve it before relying on either side.',
  'no-evidence': 'Nothing has been recorded.', 'not-from-deciding-party': 'Only people who cannot confirm this have spoken.', 'statement-only': 'There is a verbal assurance and nothing in writing.',
  'not-confirmed-at-source': 'The document has not been confirmed with the party that issued it.', 'observation-cannot-settle': 'A visit cannot settle this. It needs a written record.',
  'no-settled-period': 'No settled sales period has been entered.', 'sales-do-not-reconcile': 'Channel sales do not match the money received.',
  'base-above-settled': 'The base case assumes more sales than the settled period shows.', 'term-not-recorded': 'The secured term is not recorded.',
  'no-cap': 'You have not set a cap.', 'ceiling-withheld': 'There is no supported ceiling to compare with yet.', 'above-supported-ceiling': 'The asking price is above what the verified cash supports.',
});

/** Money received against sales claimed. Sales counted in two channels are taken out once. One percent covers rounding and timing. */
export function reconcile(deal) {
  const period = deal.settled;
  if (!period) return {status: 'missing', reason: 'no-settled-period'};
  const claimed = period.channels.reduce((sum, row) => sum + row.cents, 0) - period.countedTwiceCents;
  const gapCents = claimed - period.receivedCents, monthly = period.receivedCents / period.months;
  const base = deal.channels.reduce((sum, channel) => sum + monthlySales(channel, 'base'), 0);
  const status = Math.abs(gapCents) > period.receivedCents / 100 ? 'mismatch' : base > monthly * 1.01 ? 'base-above' : 'matched';
  return {status, reason: {mismatch: 'sales-do-not-reconcile', 'base-above': 'base-above-settled', matched: null}[status], claimedCents: claimed,
    receivedCents: period.receivedCents, gapCents, monthlyCents: Math.round(monthly), baseCents: Math.round(base), months: period.months};
}

const result = (status, reason, rows = []) => ({status, reason, evidence: rows.map(row => row.id)});

function judge(key, rule, deal) {
  const rows = deal.evidence.filter(row => row.condition === key), replaced = new Set(deal.evidence.flatMap(row => row.replaces));
  const live = rows.filter(row => !replaced.has(row.id));
  const decides = row => rule.settledBy.includes(row.issuer) && rule.kinds.includes(row.kind) && (row.kind !== 'document' || row.confirmed);
  const yes = live.filter(row => row.finding === 'supports'), no = live.filter(row => row.finding === 'contradicts');
  const settled = yes.filter(decides), refused = no.filter(decides), disputed = live.filter(row => row.disputed);
  if (disputed.length) return result('open', 'authenticity-disputed', disputed);
  if (refused.length && !settled.length) return result('failed', 'refused', refused);
  if (yes.length && no.length) return result('open', 'conflicting', [...yes, ...no]);
  if (settled.length) {
    if (key === 'cash') { const {reason} = reconcile(deal); if (reason) return result('open', reason, settled); }
    if (key === 'site' && deal.termMonths === null) return result('open', 'term-not-recorded', settled);
    return result('passed', null, settled);
  }
  const heard = live.filter(row => row.finding !== 'unclear');
  if (!heard.length) return result('open', 'no-evidence', live);
  const able = heard.filter(row => rule.settledBy.includes(row.issuer));
  if (!able.length) return result('open', 'not-from-deciding-party', heard);
  if (able.some(row => row.kind === 'document')) return result('open', 'not-confirmed-at-source', able);
  return result('open', able.some(row => row.kind === 'statement') ? 'statement-only' : 'observation-cannot-settle', able);
}

/** The ceiling needs both the cash and the right to keep trading. Until then it is withheld, with the reasons. */
function supportedCeiling(deal, states) {
  const blockers = ['cash', 'site', 'accounts'].filter(key => states[key] && states[key].status !== 'passed');
  return blockers.length ? {cents: null, months: null, withheldBy: blockers} : {...cashCeiling(deal, 'base'), withheldBy: []};
}

export function assess(deal) {
  const keys = Object.keys(CONDITIONS), applying = keys.filter(key => CONDITIONS[key].applies(deal));
  const states = Object.fromEntries(applying.filter(key => key !== 'price').map(key => [key, judge(key, CONDITIONS[key], deal)]));
  const ceiling = supportedCeiling(deal, states);
  states.price = deal.capCents === null ? result('open', 'no-cap') : deal.askingCents > deal.capCents ? result('failed', 'above-cap')
    : ceiling.cents === null ? result('open', 'ceiling-withheld') : deal.askingCents > ceiling.cents ? result('open', 'above-supported-ceiling') : result('passed', null);
  const conditions = applying.map(key => ({id: key, name: CONDITIONS[key].name, ...states[key], why: states[key].reason ? REASONS[states[key].reason] : null,
    next: states[key].status === 'passed' ? null : CONDITIONS[key].next}));
  const open = [...conditions.filter(row => row.status === 'failed'), ...conditions.filter(row => row.status === 'open')];
  return {decision: conditions.some(row => row.status === 'failed') ? 'no-go' : open.length ? 'hold' : 'go', conditions, unresolved: open.slice(0, 3).map(row => row.id), ceiling,
    notApplicable: keys.filter(key => !applying.includes(key)).map(id => ({id, name: CONDITIONS[id].name, why: SKIPPED[id]})), reconciliation: reconcile(deal)};
}
