// The private deal review in the panel. The server keeps the dossier and works out every figure. This page shows them.
const make = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter(child => child !== null && child !== undefined)); return node; };
const STOPPED = 'Deal review is not running. Start npm run dev, then try again.';
const MARKUP = `
  <header><h2 id="deal-name">Deal review</h2><p class="soft" id="deal-about"></p>
    <div class="deal-row"><button type="button" id="deal-example" hidden>Open the fictional example</button></div></header>
  <section aria-labelledby="deal-h-decision"><h2 id="deal-h-decision">Where this deal stands</h2><div id="deal-decision"></div></section>
  <section aria-labelledby="deal-h-numbers"><h2 id="deal-h-numbers">What the numbers say</h2><div id="deal-numbers"></div></section>
  <section aria-labelledby="deal-h-last" id="deal-last" hidden><h2 id="deal-h-last" tabindex="-1"></h2><div id="deal-last-body"></div></section>
  <section aria-labelledby="deal-h-inputs"><h2 id="deal-h-inputs">Your inputs</h2><form id="deal-inputs"></form></section>
  <section aria-labelledby="deal-h-conditions"><h2 id="deal-h-conditions">Conditions and evidence</h2><div id="deal-conditions"></div></section>
  <section aria-labelledby="deal-h-record"><h2 id="deal-h-record">Add a record</h2><form id="deal-record"></form></section>
  <section aria-labelledby="deal-h-options"><h2 id="deal-h-options">Buying against the alternatives</h2><div id="deal-options"></div></section>
  <section aria-labelledby="deal-h-brief"><h2 id="deal-h-brief">Decision brief</h2><p class="soft">This is everything the file contains. Private notes and references are left out.</p><details><summary>Preview the brief</summary><pre id="deal-brief" tabindex="0"></pre></details><div class="deal-row"><button type="button" id="deal-download">Download brief</button></div></section>
  <p id="deal-status" role="status"></p>`;

export function mountDealPanel(page) {
  page.innerHTML = MARKUP;
  page.dataset.waiting = '';
  const $ = id => page.querySelector('#deal-' + id);
  const VERDICT = {go: 'Go', hold: 'Hold', 'no-go': 'No-go'}, WORD = {passed: 'Settled', open: 'Open', failed: 'Failed', 'not applicable': 'Not applicable'}, FINDING = {supports: 'Supports', contradicts: 'Contradicts', unclear: 'Unclear'};
  let state, busy = false;
  const money = value => value === null ? 'Withheld' : (value < 0 ? '−' : '') + {SGD: 'S$', MYR: 'RM'}[state.deal.currency] + (Math.abs(value) / 100).toLocaleString('en-SG', {minimumFractionDigits: value % 100 ? 2 : 0, maximumFractionDigits: 2});
  const payback = ({month, steadyMonths, reason}) => month !== null ? (steadyMonths ?? month) + ' months' : {'no-price': 'Enter a price', 'no-payback': 'No payback', 'term-ends-first': 'Not before the term ends', 'over-ten-years': 'Over ten years'}[reason];
  const channelName = id => state.deal.channels.find(row => row.id === id)?.name ?? id;
  const percent = value => value / 100 + '%', people = value => value.toLocaleString('en-SG') + ' people a day';
  const perDay = target => target.channels ? target.channels.map(row => row.unitsPerDay + ' a day' + (target.channels.length > 1 ? ' · ' + channelName(row.channel) : '')).join(', ') + (target.reason ? ' (above capacity)' : '') : 'Not possible at this margin';
  const fact = (name, value) => make('div', {}, make('dt', {textContent: name}), make('dd', {textContent: value}));
  const fill = (node, ...children) => node.replaceChildren(...children.filter(child => child !== null));
  const table = (heads, rows, numeric = []) => make('div', {className: 'wide'}, make('table', {}, make('thead', {}, make('tr', {}, ...heads.map((head, i) => make('th', {scope: 'col', textContent: head, className: numeric.includes(i) ? 'num' : ''})))),
    make('tbody', {}, ...rows.map(cells => make('tr', {}, ...cells.map((cell, i) => make(i ? 'td' : 'th', {...(i ? {} : {scope: 'row'}), className: numeric.includes(i) ? 'num' : ''}, cell)))))));
  let clear;
  function say(message, bad = false) { clearTimeout(clear); $('status').textContent = message; $('status').classList.toggle('bad', bad); if (!bad) clear = setTimeout(() => { $('status').textContent = ''; }, 8000); }

  async function post(path, body) {
    if (busy) return null; busy = true;
    try {
      const response = await fetch('/deal/' + path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), data = await response.json();
      if (!response.ok) throw Error(data.code === 'stale-revision' ? data.error + ' Reload the page to see it, then make your change again.' : data.error);
      return data;
    } catch (error) { say('Not saved. ' + (error instanceof TypeError ? STOPPED : error.message), true); return null; } finally { busy = false; }
  }

  // ---- Input form. It mirrors the dossier, so what is shown is what is saved.
  const field = (name, value, props = {}) => make('label', {className: props.full ? 'full' : ''}, name, make('input', {type: 'number', min: '0', step: 'any', inputMode: 'decimal', required: true, ...props.input, value: value ?? ''})); // The type comes first: a number field drops text.
  const words = (name, value, props = {}) => field(name, value, {...props, input: {type: 'text', inputMode: 'text', maxLength: 80, ...props.input}});
  const choice = (name, options, value, className = '') => make('label', {className}, name, make('select', {}, ...Object.entries(options).map(([id, text]) => make('option', {value: id, textContent: text, selected: id === value}))));
  const tick = (name, checked) => { const box = make('input', {type: 'checkbox', checked}); return make('label', {className: 'tick'}, box, name); };
  const control = label => label.querySelector('input,select,textarea');
  const amount = label => { const {value} = control(label); return value === '' ? null : Math.round(Number(value) * 100); };
  const count = label => { const {value} = control(label); return value === '' ? null : Number(value); };
  const typed = label => control(label).value.trim();
  const dollars = value => value === null ? '' : value / 100;
  const freeId = (stem, taken) => { let n = 1; while (taken.includes(stem + '-' + n)) n += 1; return stem + '-' + n; };
  const optional = {input: {required: false}}, LEVELS = ['low', 'base', 'high'], each = pick => Object.fromEntries(LEVELS.map(name => [name, pick(name)]));
  const group = (name, ...children) => make('fieldset', {}, make('legend', {textContent: name}), make('div', {className: 'fields'}, ...children));
  let collect;

  function inputForm(deal) {
    const general = {name: words('Name of this deal', deal.name, {full: true}), structure: choice('You are buying', {assets: 'The assets', shares: 'The company'}, deal.structure), currency: choice('Currency', {SGD: 'Singapore dollars', MYR: 'Malaysian ringgit'}, deal.currency),
      askingCents: field('Asking price', dollars(deal.askingCents)), capCents: field('Your cap', dollars(deal.capCents), optional), targetMonths: field('Repay within, months', deal.targetMonths, {input: {min: '1', step: '1'}}),
      termMonths: field('Secured term left, months', deal.termMonths, {input: {required: false, step: '1'}}), usesPremises: tick('Uses premises, storage or pickup', deal.usesPremises)};
    const channels = [], fixed = [], quotes = [], holder = make('div'), costs = make('div'), offers = make('div');
    const removable = (rows, row, minimum) => make('button', {type: 'button', textContent: 'Remove', onclick: () => { if (rows.length <= minimum) return say('Keep at least one.', true); rows.splice(rows.indexOf(row), 1); row.node.remove(); }});
    function addChannel(channel) {
      const row = {source: channel, name: words('Channel', channel.name), kind: choice('Where it sells', {premises: 'At premises', online: 'Online'}, channel.kind), price: field('Price per sale', dollars(channel.priceCents)), unit: field('Cost per sale', dollars(channel.unitCostCents)),
        acquisition: field('Marketing per sale', dollars(channel.acquisitionCents)), fee: field('Fees, %', channel.feeBp / 100, {input: {max: '100'}}), returns: field('Returned, %', channel.returnsBp / 100, {input: {max: '100'}}), days: field('Open days a month', channel.openDays, {input: {max: '31'}}),
        down: field('Downtime, %', channel.downtimeBp / 100, {input: {max: '100'}}), cap: field('Daily limit, if any', channel.capacityPerDay, optional), basis: choice('How you estimate sales', {direct: 'Sales a day', traffic: 'Footfall and conversion'}, channel.traffic ? 'traffic' : 'direct', 'full'),
        ...Object.fromEntries(LEVELS.map(name => [name, field('Sales a day, ' + name, channel.unitsPerDay?.[name])])), ...Object.fromEntries(LEVELS.map(name => ['people-' + name, field('People a day, ' + name, channel.traffic?.perDay[name])])),
        ...Object.fromEntries(LEVELS.map(name => ['rate-' + name, field('Of those, buy %, ' + name, channel.traffic ? channel.traffic.conversionBp[name] / 100 : '', {input: {max: '100'}})])), hint: make('p', {className: 'soft full'})};
      const {source, ...labels} = row; channels.push(row); const three = prefix => make('div', {className: 'three full'}, ...LEVELS.map(name => row[prefix + name])), direct = three(''), people = three('people-'), rates = three('rate-');
      row.node = group('Sales channel', ...Object.values(labels).filter(label => !label.parentNode && label !== row.hint), direct, people, rates, row.hint, removable(channels, row, 1)); holder.append(row.node);
      const show = () => {
        const counted = typed(row.basis) === 'traffic', online = typed(row.kind) === 'online', passing = LEVELS.map(name => count(row['people-' + name])), share = LEVELS.map(name => count(row['rate-' + name])), limit = count(row.cap);
        for (const name of LEVELS) for (const [label, on] of [[row[name], !counted], [row['people-' + name], counted], [row['rate-' + name], counted]]) { label.hidden = !on; control(label).disabled = !on; }
        direct.hidden = counted; for (const block of [people, rates, row.hint]) block.hidden = !counted;
        row.hint.textContent = (online ? 'Count visits to this shop or page.' : 'Count only people who pass this exact front while it is open and could buy.') + (passing.includes(null) || share.includes(null) ? ' Low, base and high should each be an ordinary day.'
          : ' That is about ' + passing.map((number, i) => { const units = number * share[i] / 100; return Math.round((limit === null ? units : Math.min(units, limit)) * 100) / 100; }).join(', ') + ' sales a day.');
      };
      for (const label of [row.basis, row.kind]) control(label).addEventListener('change', show); row.node.addEventListener('input', show); show();
    }
    function addCost(cost) { const [step] = cost.steps, row = {source: cost, name: words('Cost', cost.name), monthly: field('A month', dollars(cost.monthlyCents)), later: field('Later, a month', step ? dollars(step.monthlyCents) : '', optional), from: field('Starting in month', step?.month, {input: {required: false, min: '2', max: '120', step: '1'}})};
      const pair = () => { for (const [one, other] of [[row.later, row.from], [row.from, row.later]]) control(one).required = control(other).value !== ''; }; for (const label of [row.later, row.from]) control(label).oninput = pair; fixed.push(row); row.node = make('div', {className: 'fields', style: 'margin-top:8px', role: 'group', ariaLabel: cost.name || 'New cost'}, row.name, row.monthly, row.later, row.from, removable(fixed, row, 0)); costs.append(row.node); }
    function addQuote(quote) {
      const row = {source: quote, kind: choice('Alternative', {resale: 'Resale value of the assets', replacement: 'Same equipment, installed', standalone: 'Your own setup'}, quote.kind), amount: field('Quote', dollars(quote.cents)), date: field('Quote date', quote.date, {input: {type: 'date'}}),
        includes: words('What it includes, separated by commas', quote.includes.join(', '), {full: true, input: {maxLength: 900}}), reference: words('Where the quote is kept', quote.reference, {full: true, input: {required: false, maxLength: 200}})};
      const {source, ...labels} = row; quotes.push(row); row.node = group('Quote', ...Object.values(labels), removable(quotes, row, 0)); offers.append(row.node);
    }
    deal.channels.forEach(addChannel); deal.fixed.forEach(addCost); deal.options.forEach(addQuote);
    const other = {setupCents: field('Setup', dollars(deal.other.setupCents)), workingCapitalCents: field('Stock, deposit and float', dollars(deal.other.workingCapitalCents)), exitCents: field('Cost to leave', dollars(deal.other.exitCents)),
      capexCents: field('Repairs a month', dollars(deal.other.capexCents)), taxCents: field('Tax a month', dollars(deal.other.taxCents)), debtCents: field('Loan a month', dollars(deal.other.debtCents))};
    const settled = {on: tick('I have settled sales for a full period', Boolean(deal.settled)), months: field('Months covered', deal.settled?.months ?? 1), received: field('Money received', dollars(deal.settled?.receivedCents ?? 0)), twice: field('Sales counted twice', dollars(deal.settled?.countedTwiceCents ?? 0))};
    const claimed = deal.channels.map(channel => [channel.id, field('Recorded sales · ' + channel.name, dollars(deal.settled?.channels.find(row => row.channel === channel.id)?.cents ?? 0))]);
    const period = make('div', {className: 'fields', hidden: !deal.settled}, settled.months, settled.received, settled.twice, ...claimed.map(([, label]) => label));
    const gate = () => { period.hidden = !control(settled.on).checked; for (const input of period.querySelectorAll('input')) input.disabled = period.hidden; };
    control(settled.on).onchange = gate; gate();
    collect = () => {
      const ids = channels.map(row => row.source.id);
      return {name: typed(general.name), structure: typed(general.structure), currency: typed(general.currency), askingCents: amount(general.askingCents), capCents: amount(general.capCents), targetMonths: count(general.targetMonths), termMonths: count(general.termMonths), usesPremises: control(general.usesPremises).checked,
        channels: channels.map(row => ({...row.source, name: typed(row.name), kind: typed(row.kind), priceCents: amount(row.price), unitCostCents: amount(row.unit), acquisitionCents: amount(row.acquisition), feeBp: amount(row.fee), returnsBp: amount(row.returns), openDays: count(row.days), downtimeBp: amount(row.down),
          capacityPerDay: count(row.cap),
          ...(typed(row.basis) === 'traffic' ? {unitsPerDay: null, traffic: {perDay: each(name => count(row['people-' + name])), conversionBp: each(name => amount(row['rate-' + name]))}} : {unitsPerDay: each(name => count(row[name])), traffic: null})})),
        fixed: fixed.map(row => ({...row.source, name: typed(row.name), monthlyCents: amount(row.monthly), steps: count(row.from) === null ? [] : [{month: count(row.from), monthlyCents: amount(row.later)}, ...row.source.steps.slice(1)]})), other: Object.fromEntries(Object.entries(other).map(([key, label]) => [key, amount(label)])),
        settled: control(settled.on).checked ? {months: count(settled.months), receivedCents: amount(settled.received), countedTwiceCents: amount(settled.twice), channels: claimed.filter(([id]) => ids.includes(id)).map(([channel, label]) => ({channel, cents: amount(label)}))} : null,
        options: quotes.map(row => ({...row.source, kind: typed(row.kind), cents: amount(row.amount), date: typed(row.date), reference: typed(row.reference), includes: [...new Set(typed(row.includes).split(',').map(item => item.trim()).filter(Boolean))]}))};
    };
    const units = {low: 0, base: 0, high: 0}, now = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Singapore'});
    const add = (text, run) => make('button', {type: 'button', textContent: text, onclick: run});
    $('inputs').replaceChildren(make('div', {className: 'fields'}, ...Object.values(general)), holder,
      make('div', {className: 'deal-row'}, add('Add a sales channel', () => addChannel({id: freeId('channel', channels.map(row => row.source.id)), name: '', kind: 'online', priceCents: 0, unitCostCents: 0, acquisitionCents: 0, feeBp: 0, returnsBp: 0, openDays: 30, downtimeBp: 0, capacityPerDay: null, unitsPerDay: units, traffic: null}))),
      make('fieldset', {}, make('legend', {textContent: 'Fixed costs a month'}), costs, make('div', {className: 'deal-row'}, add('Add a fixed cost', () => addCost({id: freeId('cost', fixed.map(row => row.source.id)), name: '', monthlyCents: 0, steps: []})))),
      group('Other money', ...Object.values(other)), make('fieldset', {}, make('legend', {textContent: 'Money actually received'}), settled.on, period),
      make('fieldset', {}, make('legend', {textContent: 'Quotes for the alternatives'}), offers, make('div', {className: 'deal-row'}, add('Add a quote', () => addQuote({id: freeId('quote', quotes.map(row => row.source.id)), kind: 'replacement', cents: 0, date: now, reference: '', includes: []})))),
      make('div', {className: 'deal-row'}, make('button', {className: 'main', textContent: 'Save as a new revision'}), make('button', {type: 'button', id: 'deal-try', textContent: 'Try without saving', onclick: attempt})), make('div', {id: 'deal-draft', role: 'status'}));
  }
  function changes() {
    const next = collect();
    return Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(state.deal[key])).map(([input, value]) => ({input, value}));
  }
  async function attempt() {
    if (!$('inputs').reportValidity()) return;
    const list = changes(); if (!list.length) return say('Nothing has changed yet.');
    const data = await post('try', {example: state.example, revision: state.deal.revision, changes: list});
    if (data) { $('draft').replaceChildren(make('h3', {textContent: 'Draft, not saved'}), difference(data.repriced)); say('Draft worked out. Nothing is saved.'); }
  }
  $('inputs').onsubmit = async event => {
    event.preventDefault();
    const list = changes(); if (!list.length) return say('Nothing has changed yet.');
    const data = await post('save', {example: state.example, revision: state.deal.revision, changes: list});
    if (data) { render(data, 'inputs'); say('Saved as revision ' + data.deal.revision + '.'); $('h-last').focus(); }
  };
  function difference({before, after, moved}) {
    const steps = value => value.channels ? value.channels.map(row => row.unitsPerDay).join(' + ') + ' a day' : 'Not possible';
    return make('div', {}, table(['', 'Before', 'After'], [['Base result a month', money(before.resultCents), money(after.resultCents)], ['Break-even', steps(before.breakEven), steps(after.breakEven)], ['Payback', payback(before.payback), payback(after.payback)],
      ['Ceiling if inputs hold', money(before.ifInputsHoldCents), money(after.ifInputsHoldCents)], ['Supported ceiling', money(before.supportedCeilingCents), money(after.supportedCeilingCents)], ['Decision', VERDICT[before.decision], VERDICT[after.decision]]], [1, 2]),
      make('p', {className: 'soft', textContent: moved.length ? 'Conditions moved: ' + moved.map(row => row.name + ', ' + WORD[row.from].toLowerCase() + ' to ' + WORD[row.to].toLowerCase()).join('; ') + '.' : 'No condition moved.'}));
  }

  // ---- Evidence form.
  let writing = false;
  $('record').oninput = () => { writing = true; };
  function recordForm(condition = 'cash') {
    writing = false;
    const {labels, deal} = state, {price, ...conditions} = labels.conditions, applies = Object.fromEntries(Object.entries(conditions).filter(([id]) => state.assessment.conditions.some(row => row.id === id)));
    const form = {condition: choice('Condition', applies, condition), kind: choice('What kind', labels.kinds, 'statement'), issuer: choice('Who it comes from', labels.issuers, 'seller'), finding: choice('What it says', {supports: 'Supports the claim', contradicts: 'Contradicts it', unclear: 'Unclear'}, 'supports'),
      date: field('Date', new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Singapore'}), {input: {type: 'date'}}), from: field('Observed from', '', {input: {type: 'datetime-local'}}), to: field('Observed to', '', {input: {type: 'datetime-local'}}), count: field('People counted, if any', '', optional), buyers: field('Of those, how many bought', '', optional),
      confirmed: tick('Confirmed directly with whoever issued it', false), disputed: tick('Its authenticity is in doubt', false), relationship: words('Their link to the deal, including any payment', '', {full: true, input: {required: false, maxLength: 200}}),
      note: make('label', {className: 'full'}, 'What was seen or said', make('textarea', {rows: 3, maxLength: 1000})), reference: words('Where the record is kept', '', {full: true, input: {required: false, maxLength: 200}}), replaces: make('div', {className: 'full'}), share: tick('Include these details in the brief and for assistants', false)};
    const update = () => {
      const seen = typed(form.kind) === 'observation', paper = typed(form.kind) === 'document';
      for (const label of [form.from, form.to, form.count, form.buyers]) { label.hidden = !seen; control(label).disabled = !seen; }
      form.confirmed.hidden = !paper; if (!paper) control(form.confirmed).checked = false;
      const others = deal.evidence.filter(row => row.condition === typed(form.condition) && !state.evidence.find(item => item.id === row.id).replacedBy);
      form.replaces.replaceChildren(...(others.length ? [make('span', {className: 'soft', textContent: 'This settles or corrects:'}), ...others.map(row => { const label = tick(row.id + ' · ' + labels.issuers[row.issuer], false); label.dataset.id = row.id; return label; })] : []));
    };
    control(form.condition).onchange = update; control(form.kind).onchange = update; update();
    $('record').replaceChildren(make('div', {className: 'fields'}, ...Object.values(form)), make('div', {className: 'deal-row'}, make('button', {className: 'main', textContent: 'Add record'})));
    $('record').onsubmit = async event => {
      event.preventDefault();
      const seen = typed(form.kind) === 'observation', {deal} = state, id = freeId(typed(form.condition), deal.evidence.map(row => row.id));
      const data = await post('save', {example: state.example, revision: deal.revision, evidence: [{id, condition: typed(form.condition), kind: typed(form.kind), issuer: typed(form.issuer), finding: typed(form.finding), confirmed: control(form.confirmed).checked, disputed: control(form.disputed).checked, date: typed(form.date),
        window: seen ? {from: typed(form.from), to: typed(form.to)} : null, count: seen ? count(form.count) : null, buyers: seen ? count(form.buyers) : null, relationship: typed(form.relationship), reference: typed(form.reference), note: typed(form.note), access: control(form.share).checked ? 'share' : 'private',
        replaces: [...form.replaces.querySelectorAll('label')].filter(label => control(label).checked).map(label => label.dataset.id)}]});
      if (data) { const at = typed(form.condition); render(data, 'record'); say('Added ' + id + '. Saved as revision ' + data.deal.revision + '.'); const shown = $('conditions').querySelector('[data-id="' + at + '"]'); shown.open = true; shown.querySelector('summary').focus(); }
    };
  }
  function record(row) {
    const when = row.window ? row.window.from.replace('T', ' ') + ' to ' + row.window.to.replace('T', ' ') : row.date;
    return make('div', {className: 'record' + (row.replacedBy ? ' old' : '')}, make('p', {}, make('b', {textContent: FINDING[row.finding]}), ' · ' + state.labels.kinds[row.kind] + ' · ' + row.issuedBy + ' · ' + when + (row.count === null ? '' : ' · ' + row.count.toLocaleString('en-SG') + ' counted' + (row.buyers === null ? '' : ', ' + row.buyers + ' bought') + (row.conversionBp === null ? '' : ' (' + percent(row.conversionBp) + ')'))),
      row.note ? make('p', {textContent: row.note}) : null, make('p', {className: 'soft', textContent: [row.limits, row.relationship && 'Link to the deal: ' + row.relationship + '.', row.disputed && 'Authenticity in doubt.', row.replacedBy && 'Replaced by ' + row.replacedBy + '.', row.reference && 'Kept at ' + row.reference + '.', row.access === 'private' ? 'Details kept private.' : 'Details can be shared.', row.id].filter(Boolean).join(' ')}));
  }

  /** Saving one form leaves unsaved words in the other alone. */
  function render(next, from = null) {
    const open = new Set([...$('conditions').querySelectorAll('details[open]')].map(node => node.dataset.id));
    state = next; delete page.dataset.waiting; const {deal, economics: model, assessment: review} = state, item = id => review.conditions.find(row => row.id === id);
    $('example').hidden = false; $('example').textContent = state.example ? 'Close the example' : 'Open the fictional example';
    $('name').textContent = deal.name;
    $('about').textContent = (deal.sample ? 'Fictional example. ' : '') + 'Revision ' + deal.revision + '. ' + (state.example ? 'Your own deal is untouched. Changes here are lost when you close the example.' : state.saved ? 'Saved on this computer.' : 'Not saved to a file. It is lost when npm run dev stops.') + ' Nothing is sent anywhere.';
    fill($('decision'), make('p', {className: 'verdict ' + review.decision, textContent: VERDICT[review.decision]}), make('p', {className: 'soft', textContent: 'By your own conditions. You decide whether to proceed.'}),
      make('dl', {}, fact('Asking price', money(deal.askingCents)), fact('Supported ceiling', money(review.ceiling.cents)), fact('Your cap', deal.capCents === null ? 'Not set' : money(deal.capCents))),
      review.ceiling.cents === null ? make('p', {className: 'soft', textContent: 'The ceiling is withheld until these are settled: ' + review.ceiling.withheldBy.map(id => item(id).name).join(', ') + '.'}) : null,
      ...(review.unresolved.length ? [make('h3', {textContent: 'Resolve first'}), make('ol', {}, ...review.unresolved.map(id => make('li', {}, make('b', {textContent: item(id).name + '. '}), item(id).why + ' ' + item(id).next)))] : []));
    $('last').hidden = !state.last; if (state.last) { $('h-last').textContent = 'What revision ' + state.last.to + ' changed'; $('last-body').replaceChildren(difference(state.last)); }
    $('conditions').replaceChildren(...review.conditions.map(row => { const rows = state.evidence.filter(entry => entry.condition === row.id);
      const node = make('details', {open: open.has(row.id)}, make('summary', {}, make('b', {textContent: row.name}), ' · ', make('span', {className: row.status, textContent: WORD[row.status]}), rows.length ? ' · ' + rows.length + (rows.length === 1 ? ' record' : ' records') : ''),
        row.why ? make('p', {textContent: row.why}) : null, row.next ? make('p', {className: 'soft', textContent: 'Next: ' + row.next}) : null, ...rows.map(record),
        row.id === 'price' ? null : make('div', {className: 'deal-row', style: 'margin-bottom:12px'}, make('button', {type: 'button', textContent: 'Add a record', onclick: () => { recordForm(row.id); $('h-record').scrollIntoView(); control($('record')).focus({preventScroll: true}); }})));
      node.dataset.id = row.id; return node; }), ...review.notApplicable.map(row => make('p', {className: 'soft', textContent: row.name + ' does not apply. ' + row.why})));
    const {low, base, high} = model.scenarios, all = [low, base, high], top = model.exposures[0], settled = review.reconciliation;
    fill($('numbers'), table(['A month', 'Low', 'Base', 'High'], [['Sales', ...all.map(row => money(row.salesCents))], ['Costs per sale', ...all.map(row => money(row.variableCents))], ['Fixed costs', ...all.map(row => money(row.fixedCents))], ['Result', ...all.map(row => money(row.resultCents))],
        ...(all.some(row => row.cashCents !== row.resultCents) ? [['Cash after repairs, tax and loan', ...all.map(row => money(row.cashCents))]] : []), ['Payback', ...all.map(row => payback(row.payback))]], [1, 2, 3]),
      make('dl', {}, fact('Break-even', perDay(model.breakEven)), fact('Repay in ' + model.targetMonths + ' months', perDay(model.forTarget)), fact('Ceiling if inputs hold', money(model.ifInputsHold.base.cents))),
      top ? make('p', {textContent: 'Biggest exposure: ' + top.change + (deal.channels.length > 1 && top.input.startsWith('channels.') ? ' in ' + channelName(top.input.split('.')[1]) : '') + ' takes the base result to ' + money(top.resultCents) + '.'}) : null,
      ...model.traffic.flatMap(row => { const name = model.traffic.length > 1 ? channelName(row.channel) + ': ' : '', {breakEven: even, forTarget: aim} = row;
        const need = (goal, {peoplePerDay, conversionBp}) => peoplePerDay === null && conversionBp === null ? null : goal + ' needs ' + [peoplePerDay === null ? null : people(peoplePerDay) + ' at ' + percent(row.conversionBp.base), conversionBp === null ? null : percent(conversionBp) + ' buying at ' + people(row.perDay.base)].filter(Boolean).join(', or ') + '.';
        return [make('p', {textContent: name + 'The base case assumes ' + people(row.perDay.base) + ' and ' + percent(row.conversionBp.base) + ' buying, or ' + row.unitsPerDay.base + ' sales a day.' + (row.limitedBy.length ? ' Capacity limits the ' + row.limitedBy.join(' and ') + ' case.' : '')}),
          make('p', {textContent: [need('Break-even', even), need('Repaying in ' + model.targetMonths + ' months', aim)].filter(Boolean).join(' ') || 'No footfall or conversion reaches break-even with the other inputs as they are.'}),
          row.settledConversionBp === null ? null : make('p', {textContent: 'Settled sales match ' + percent(row.settledConversionBp) + ' buying at your base footfall.'})]; }).filter(Boolean),
      model.traffic.length ? make('p', {className: 'soft', textContent: 'These sales are an estimate.' + (item('cash').status === 'passed' ? '' : ' The price ceiling still needs settled sales.')}) : null,
      model.mixShift ? make('p', {textContent: 'Break-even assumes the base sales mix. Moving a tenth of sales from ' + channelName(model.mixShift.from) + ' to ' + channelName(model.mixShift.to) + ' changes the month by ' + money(model.mixShift.effectCents) + '.'}) : null,
      settled.status === 'missing' ? null : make('p', {textContent: 'Received ' + money(settled.receivedCents) + ' over ' + settled.months + ' months against ' + money(settled.claimedCents) + ' of recorded sales. ' + (settled.reason ? item('cash').why : 'They match within 1%.')}),
      make('details', {}, make('summary', {textContent: 'How this is worked out'}), ...model.basis.map(line => make('p', {className: 'soft', textContent: line}))));
    const {options, missing} = state.options;
    $('options').replaceChildren(make('p', {}, 'Asking price ' + money(deal.askingCents) + '. Repaying it in ' + deal.targetMonths + ' months takes ' + money(state.options.needsMonthlyCents) + ' of cash a month.'),
      ...(options.length ? [table(['Alternative', 'Quote', 'Against asking', 'Leaves out'], options.map(row => [row.name + ' · ' + row.date, money(row.cents), money(row.differenceCents), row.leavesOut.join(', ') || 'Nothing listed']), [1, 2])] : []),
      ...(missing.length ? [make('p', {className: 'soft', textContent: 'No quote yet for: ' + missing.map(row => row.name.toLowerCase()).join('; ') + '.'})] : []));
    $('brief').textContent = state.brief; if (from !== 'record') inputForm(deal); if (from !== 'inputs' || !writing) recordForm();
  }
  $('download').onclick = () => {
    const url = URL.createObjectURL(new Blob([state.brief], {type: 'text/markdown'})), link = make('a', {href: url, download: state.deal.id + '-r' + state.deal.revision + '-brief.md'});
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); say('Brief downloaded. You choose who receives it.');
  };
  $('example').onclick = async () => {
    if (writing || changes().length) return say('Save or undo what you have typed first.', true);
    const data = await post('example', {open: !state.example});
    if (data) { render(data); say(data.example ? 'This is a fictional kiosk. Change anything you like.' : 'This is your own deal.'); }
  };
  async function refresh() {
    let data;
    try {
      const response = await fetch('/deal/state', {cache: 'no-store'}); data = await response.json();
      if (!response.ok) throw Error(data.error);
    } catch (error) { return say(error instanceof TypeError ? STOPPED : error.message, true); }
    // Another window may have saved. Inputs not saved here are never replaced.
    if (!state || (data.example !== state.example || data.deal.revision !== state.deal.revision) && !writing && !changes().length) render(data);
  }
  return {refresh};
}
