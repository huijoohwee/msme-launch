// Deal arithmetic. Pure functions over the buyer's own inputs: money is in whole cents and rates are in basis points.
export const SCENARIOS = Object.freeze(['low', 'base', 'high']);
const HORIZON = 120;
const FULL = 10_000;
const round = value => { const cents = Math.round(value); return cents === 0 ? 0 : cents; };
// Division can leave 28.000000000001 where the answer is 28. Ignore differences far below one unit.
const up = value => Math.ceil(value - 1e-9);
const total = (rows, pick) => rows.reduce((sum, row) => sum + pick(row), 0);

/** Cents kept from one sale. Fees are charged on the full price; a returned sale loses its revenue but not its costs. */
export function contribution(channel) {
  return channel.priceCents * (FULL - channel.returnsBp - channel.feeBp) / FULL - channel.unitCostCents - channel.acquisitionCents;
}
const openDays = channel => channel.openDays * (FULL - channel.downtimeBp) / FULL;
const daily = (channel, scenario) => channel.capacityPerDay === null ? channel.unitsPerDay[scenario]
  : Math.min(channel.unitsPerDay[scenario], channel.capacityPerDay);
const monthlyUnits = (channel, scenario) => daily(channel, scenario) * openDays(channel);
export const monthlySales = (channel, scenario) => monthlyUnits(channel, scenario) * channel.priceCents * (FULL - channel.returnsBp) / FULL;

const fixedAt = (deal, month) => total(deal.fixed, row => row.steps.reduce((now, step) => month >= step.month ? step.monthlyCents : now, row.monthlyCents));
const cashOut = deal => deal.other.capexCents + deal.other.taxCents + deal.other.debtCents;
/** Everything paid before trading. A deposit is cash out here even when it is recoverable later. */
export const outlay = deal => deal.askingCents + deal.other.setupCents + deal.other.workingCapitalCents;

function month(deal, scenario, number = 1) {
  const margin = total(deal.channels, channel => monthlyUnits(channel, scenario) * contribution(channel));
  return margin - fixedAt(deal, number) - cashOut(deal);
}

/** `month` is the first whole month that repays everything paid. `steadyMonths` is the plain division, given only when every month is alike. */
function payback(deal, scenario) {
  if (outlay(deal) === 0) return {month: null, steadyMonths: null, reason: 'no-price'};
  const target = outlay(deal), steady = deal.fixed.every(row => row.steps.length === 0), first = month(deal, scenario);
  let paid = 0;
  for (let number = 1; number <= HORIZON; number += 1) {
    if (deal.termMonths !== null && number > deal.termMonths) return {month: null, steadyMonths: null, reason: 'term-ends-first'};
    paid += month(deal, scenario, number);
    if (paid >= target - 1e-6) return {month: number, steadyMonths: steady && first > 0 ? Math.round(target / first * 10) / 10 : null, reason: null};
    if (steady && first <= 0) break;
  }
  return {month: null, steadyMonths: null, reason: steady && first > 0 ? 'over-ten-years' : 'no-payback'};
}

function scenario(deal, name) {
  const units = total(deal.channels, channel => monthlyUnits(channel, name));
  const sales = total(deal.channels, channel => monthlySales(channel, name));
  const margin = total(deal.channels, channel => monthlyUnits(channel, name) * contribution(channel));
  const fixed = fixedAt(deal, 1);
  return {units: Math.round(units * 100) / 100, salesCents: round(sales), variableCents: round(sales - margin), fixedCents: round(fixed),
    resultCents: round(margin - fixed), cashCents: round(margin - fixed - cashOut(deal)), marginBp: sales > 0 ? Math.round((margin - fixed) / sales * FULL) : null,
    payback: payback(deal, name)};
}

/** Units per open day, per channel, that produce `needed` cents a month while the base case keeps its mix. */
function unitsFor(deal, needed) {
  const base = total(deal.channels, channel => monthlyUnits(channel, 'base') * contribution(channel));
  if (deal.channels.length === 1) {
    const [channel] = deal.channels, each = contribution(channel), days = openDays(channel);
    if (each <= 0 || days <= 0) return null;
    return [{channel: channel.id, unitsPerDay: up(needed / (days * each))}];
  }
  if (base <= 0) return null;
  return deal.channels.map(channel => ({channel: channel.id, unitsPerDay: up(daily(channel, 'base') * needed / base)}));
}
function withCapacity(deal, rows) {
  if (!rows) return {channels: null, reason: 'no-positive-contribution'};
  const over = rows.filter(row => { const cap = deal.channels.find(channel => channel.id === row.channel).capacityPerDay; return cap !== null && row.unitsPerDay > cap; });
  return {channels: rows, reason: over.length ? 'above-capacity' : null};
}

/** What the business could repay by the buyer's target, or by the end of the confirmed term if that comes first. */
export function cashCeiling(deal, name) {
  const months = Math.min(deal.targetMonths, deal.termMonths ?? deal.targetMonths);
  let cash = 0;
  for (let number = 1; number <= months; number += 1) cash += month(deal, name, number);
  return {months, cents: Math.max(0, round(cash - deal.other.setupCents - deal.other.workingCapitalCents - deal.other.exitCents))};
}

const FIFTH = 0.2;
/** Change one input by a fifth in the unfavourable direction and rank what it does to the base month. */
function exposures(deal) {
  const rows = [
    ...deal.channels.flatMap(channel => {
      const units = monthlyUnits(channel, 'base');
      return [{input: 'channels.' + channel.id + '.unitsPerDay', change: 'sales 20% lower', effect: -units * FIFTH * contribution(channel)},
        {input: 'channels.' + channel.id + '.unitCostCents', change: 'unit cost 20% higher', effect: -units * FIFTH * channel.unitCostCents}];
    }),
    ...deal.fixed.map(row => ({input: 'fixed.' + row.id + '.monthlyCents', change: row.name + ' 20% higher', effect: -row.monthlyCents * FIFTH})),
  ];
  const base = month(deal, 'base');
  return rows.filter(row => row.effect < 0).sort((a, b) => a.effect - b.effect || (a.input < b.input ? -1 : 1))
    .map(({effect, ...row}) => ({...row, effectCents: round(effect), resultCents: round(base + effect)}));
}

/** Move a tenth of all units from the best-earning channel to the worst, because one break-even figure hides the mix behind it. */
function mixShift(deal) {
  if (deal.channels.length < 2) return null;
  const ranked = [...deal.channels].sort((a, b) => contribution(b) - contribution(a)), best = ranked[0], worst = ranked.at(-1);
  const moved = Math.min(total(deal.channels, channel => monthlyUnits(channel, 'base')) / 10, monthlyUnits(best, 'base'));
  return {from: best.id, to: worst.id, units: Math.round(moved * 100) / 100, effectCents: round(moved * (contribution(worst) - contribution(best)))};
}

export function modelEconomics(deal) {
  const fixed = fixedAt(deal, 1) + cashOut(deal);
  const mix = deal.channels.map(channel => ({channel: channel.id, unitsPerDay: daily(channel, 'base'), contributionCents: Math.round(contribution(channel) * 100) / 100,
    salesCents: round(monthlySales(channel, 'base'))}));
  return {
    currency: deal.currency, outlayCents: outlay(deal), termMonths: deal.termMonths, targetMonths: deal.targetMonths,
    scenarios: Object.fromEntries(SCENARIOS.map(name => [name, scenario(deal, name)])),
    breakEven: withCapacity(deal, unitsFor(deal, fixed)),
    forTarget: {monthlyCents: round(outlay(deal) / deal.targetMonths), ...withCapacity(deal, unitsFor(deal, fixed + outlay(deal) / deal.targetMonths))},
    ifInputsHold: {low: cashCeiling(deal, 'low'), base: cashCeiling(deal, 'base')},
    mix, mixShift: mixShift(deal), exposures: exposures(deal),
    basis: ['One month has the stated open days, less downtime.', 'Payment and platform fees apply to the full price of every sale.',
      'A returned sale loses its revenue and keeps its costs.', 'Paid before trading: asking price, setup and working capital.',
      'Results before capital spending, tax and debt are shown separately from cash after them.',
      'Figures come from the buyer’s inputs. They are not a valuation or a forecast.'],
  };
}
