// The place agent: one chat message in, one reply draft out. Fixed wording and place reads only, no model.
// The message channel owns delivery, the reply window, limits, and staying silent after a handoff or stop.
import {plainCategory} from './map-places.mjs';
import {phraseFilters} from './phrase.mjs';
import {verificationLabel} from './record-status.mjs';

const TITLE = 24, DESCRIPTION = 72, FOOTER = 60, NAMED = 10;
const BODY = Object.freeze({buttons: 1024, 'location-request': 1024, list: 4096, text: 4096});
const DAY_MS = 24 * 3600_000;
const CHOICE = /^([a-z]+):([a-z0-9-]*):([0-9a-f]{12})$/;
const NOTICE = 'Messages here pass through WhatsApp. Please don’t send documents, identity details or seller files.';
const HOURS = 'Opening hours are not in the directory, so check before you go.';
const RESTART = 'Send “start” to turn them back on.';
const STOP = /^(?:please )?(?:stop|unsubscribe|opt out)(?: (?:it|now|all|please|messages?|messaging me|sending messages?|texting me))?$/;
const START = /^(?:start|hi|hello|hey|menu|help)(?: there)?$/;
const PERSON = /^(?:a )?(?:real )?(?:person|human|curator)$|\b(?:ask|talk to|speak to|speak with|chat with|contact|need|want|get)(?: me)? (?:a |an |the )?(?:real )?(?:person|human|curator)\b|\b(?:ask|talk to|speak to|speak with|chat with) (?:someone|somebody)\b/;
const NOTE = /^(?:field note\b|note(?=\s*[:,-]|\s*$))[\s:,-]*([\s\S]*)$/i;
const NEAR = /\b(?:near|around|close to|beside)(?: to)? (?:me|here|my location|where i am|this(?: shop| place| one)?)\b|\bnear\s?by\b|\bnearest\b|\bclosest\b|\bwhere am i\b/g;
const OPEN_NOW = /\b(?:open|opening|hours|closed|closing)\b/;
const FILLERS = new Set(('a an and any are around at best can do find for from get give good hours i in is list looking me my near now of on ' +
  'open opening place places please recommend show some that the there to want what whats what’s where which with you').split(' '));
// Everyday words for the published categories. They apply only after an exact word search finds nothing.
const WORDS = Object.freeze({
  'hawker centre': 'breakfast coffee dinner drink drinks eat eating food hawker kopi lunch makan market meal stall stalls',
  'food & drink': 'bakery bread breakfast cafe cafes café coffee dinner drink drinks eat eating food kopi lunch makan meal restaurant restaurants tea',
  retail: 'books buy gift gifts market plants retail shop shopping shops store stores',
  services: 'alterations fix fixing repair repairs service services tailor tailoring',
});

const fold = value => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('en-SG');
const clean = value => fold(value).replace(/[?!.,;:"“”()]+/g, ' ').replace(/[‘’]/g, '’').replace(/\s+/g, ' ').trim();
const clip = (value, max) => value.length <= max ? value : value.slice(0, max - 1).trimEnd() + '…';
const distance = meters => meters < 1000 ? meters + ' m' : (meters / 1000).toFixed(1) + ' km';
const minutes = seconds => Math.max(1, Math.ceil(seconds / 60)) + ' min';
const joined = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

/**
 * read(tool, args): returns the tool's own result, as MCP callers get it.
 * digest: 12 hex characters identifying the place edition. queue.add(item): the curator queue, keyed by item.id.
 * labels: {categories, areas, states, places: [{id, name}]} from the same edition. states are Malaysian states people can type.
 * places is only used to match field notes.
 * notes: {draft(item) → id, save(id, senderKey) → item | null, remove(id, senderKey) → boolean}. A draft is not saved until its
 * sender confirms it. Without this port the agent does not offer field notes.
 */
export function createPlaceAgent({read, digest, day, sample = false, labels, mapUrl, queue, notes = null}) {
  if (typeof read !== 'function' || !/^[0-9a-f]{12}$/.test(digest ?? '') || typeof queue?.add !== 'function' || typeof mapUrl !== 'function') {
    throw new TypeError('place-agent-configuration');
  }
  const categories = [...labels.categories], areas = [...labels.areas], states = [...labels.states ?? []];
  const dated = value => new Date(value + 'T00:00:00Z').toLocaleDateString('en-SG', {timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'});
  const seen = at => new Date(at).toLocaleString('en-SG', {timeZone: 'Asia/Singapore', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});
  /** Every reply says how far its places were checked and the date of their source. records: [{verification, date}] in the reply. */
  function status(records = []) {
    if (sample) return verificationLabel('fictional-sample') + ' · ' + dated(day);
    const kinds = [...new Map(records.map(record => [record.verification, record])).values()];
    if (!kinds.length) return 'Edition ' + dated(day);
    return kinds.length > 1 ? 'Several sources, trading not checked · ' + dated(day) : verificationLabel(kinds[0].verification) + ' · ' + dated(kinds[0].date ?? day);
  }
  const statusOf = found => found.places.length ? found.places : found.basis.map(({verification, sourceDate}) => ({verification, date: sourceDate}));
  const kindName = ({kind, category}) => kind === 'map-place' ? plainCategory(category) : category;
  const id = (action, value = '') => action + ':' + value + ':' + digest;
  const button = (title, action, value) => ({id: id(action, value), title});
  const choice = (action, name, index) => ({id: id(action, String(index)), title: clip(name, TITLE),
    ...(name.length > TITLE ? {description: clip(name, DESCRIPTION)} : {})});
  const person = placeId => button('Ask a person', 'person', placeId);
  const NEAR_ME = button('Share location', 'near'), BROWSE = button('Browse an area', 'areas');

  const buttons = (text, choices, records) => ({kind: 'buttons', text, buttons: choices, footer: clip(status(records), FOOTER)});
  const list = (text, label, rows, records) => ({kind: 'list', text, button: label, rows, footer: clip(status(records), FOOTER)});
  const plain = (text, extra, records) => ({kind: 'text', text: text + '\n\n' + status(records), ...extra});
  const placeRow = place => ({id: id('open', place.id), title: clip(place.name, TITLE),
    description: clip([place.distance && distance(place.distance.meters), place.stalls ? place.stalls[0].name + ' ' + place.stalls[0].unit : kindName(place), place.area].filter(Boolean).join(' · '), DESCRIPTION)});

  function welcome(lead = '') {
    if (!categories.length) return buttons(lead + 'The directory has no approved places yet.', [person()]);
    const example = categories[0] + ' in ' + areas[0];
    return buttons(lead + 'Find a place near you or in an area. Share a location, browse, or type something like “' + example + '”.' +
      (notes ? ' To report something you saw, type “note:” and what you saw.' : ''),
      [NEAR_ME, BROWSE, person()]);
  }
  const more = (names, kind) => names.length > NAMED ? ' These are the first ' + NAMED + '. You can type any other ' + kind + '.' : '';
  const areaList = (lead = '') => areas.length
    ? list(lead + 'Which area?' + more(areas, 'area'), 'See areas', areas.slice(0, NAMED).map((name, index) => choice('area', name, index))) : welcome(lead);
  const clarify = lead => categories.length
    ? list(lead + 'What kind of place do you want?' + more(categories, 'kind'), 'See categories', categories.slice(0, NAMED).map((name, index) =>
        choice('category', name, index))) : welcome(lead);
  // The chat keeps no conversation, so a kind named before the pin cannot filter the answer. Say what the list will hold instead.
  const askLocation = named => ({kind: 'location-request',
    text: 'Share your location and I’ll list the nearest places' + (named ? ' of every kind, each marked with its category' : '') + '. It is used once for this answer and then deleted.\n\n' + status()});
  const failed = () => buttons('I can’t answer that right now.', [BROWSE, person()]);

  /** Places in name order, with the search that produced them in words. */
  async function places(args, lead = '') {
    const found = await read('search_pois', args);
    if (!found?.ok) return failed();
    if (!found.places.length) return null;
    const {category, area, query} = found.filters;
    const what = [category ? plainCategory(category) : 'Places', area && 'in ' + area, query && 'matching “' + clip(query, 80) + '”'].filter(Boolean).join(' ');
    const cut = found.truncated ? ' Showing the first ' + found.places.length + '.' : '';
    return list(lead + what + ', listed by name.' + cut, 'See places', found.places.map(placeRow), statusOf(found));
  }

  async function near({latitude, longitude}) {
    const found = await read('search_pois', {point: [longitude, latitude]});
    if (!found?.ok) return failed();
    if (found.coverage === 'outside') {
      return buttons('That location is outside the area this directory covers.', [BROWSE, person()]);
    }
    if (!found.places.length) return buttons('No listed place has a location near there yet.', [BROWSE, person()]);
    const here = found.containingArea ? 'You are in ' + found.containingArea.name + '. ' : '';
    const top = found.places.slice(0, 3).map(place => place.name + ' ' + distance(place.distance.meters)).join('\n');
    const unlocated = found.unlocated ? '\n\n' + found.unlocated + (found.unlocated === 1 ? ' place has' : ' places have') + ' no location and ' +
      (found.unlocated === 1 ? 'is' : 'are') + ' not included.' : '';
    return list(here + 'Nearest ' + (sample ? 'sample ' : '') + 'places in a straight line:\n' + top + unlocated, 'See places', found.places.map(placeRow), statusOf(found));
  }

  async function details(placeId, lead = '') {
    const found = await read('get_poi', {id: placeId});
    if (!found?.ok) return null;
    const field = name => found.fields[name]?.value;
    // The source comes before the longer founder text, so a length cut never removes it.
    const records = [{verification: found.verification, date: found.fields.name.date}], at = field('centreId') ?? placeId;
    const facts = [field('name') + '\n' + [kindName({kind: found.kind, category: field('category')}), field('unit'), field('area')].filter(Boolean).join(' · '),
      'Source: ' + found.fields.name.source + ', recorded ' + found.fields.name.date + '. ' + found.note,
      !field('location') && 'No location is recorded, so it has no walking times.', field('summary'),
      field('openingOffer') && 'Offer: ' + field('openingOffer')];
    return buttons(lead + facts.filter(Boolean).join('\n\n'), field('location')
      ? [...(found.kind === 'map-place' ? [] : [button('Walk from here', 'walk', at)]), button('Show on map', 'map', at), person(placeId)]
      : [button('Open listing', 'map', placeId), person(placeId)], records);
  }

  async function walks(placeId) {
    const from = await read('get_poi', {id: placeId});
    if (!from?.ok) return null;
    const found = await read('list_listing_journeys', {slug: placeId});
    const choices = [button(from.fields.location ? 'Show on map' : 'Open listing', 'map', placeId), person(placeId)];
    const reason = {'listing-has-no-location': ' has no recorded location', 'no-street-network': ' is in an area without a street map'}[found?.reason] ??
      (found?.coverage === 'listing-off-network' ? ' is more than 100 m from any mapped street' : null);
    const origin = {verification: from.verification, date: from.fields.name.date};
    if (reason) return buttons(from.fields.name.value + reason + ', so there are no walking times.', choices, [origin]);
    if (!found?.ok) return failed();
    const names = new Map();
    const named = async ids => joined(await Promise.all(ids.slice(0, NAMED).map(async other => {
      if (!names.has(other)) names.set(other, (await read('get_poi', {id: other}))?.fields?.name?.value ?? other);
      return names.get(other);
    }))) + (ids.length > NAMED ? ' and ' + (ids.length - NAMED) + ' more' : '');
    const streets = found.basis === 'street-network';
    const reasons = [['noLocation', 'no location'], ['offNetwork', 'off the mapped streets'], ['unreachable', 'no connected route'],
      ['beyondLimit', 'more than ' + found.maxMinutes + ' min away']];
    const skipped = [];
    for (const [key, reason] of reasons) if (found.omitted[key].length) skipped.push(await named(found.omitted[key]) + ' (' + reason + ')');
    const lines = found.journeys.slice(0, NAMED).map(item => item.name + ', ' + distance(item.meters) + ', about ' + minutes(item.seconds));
    const text = ['Walking from ' + from.fields.name.value + (streets ? ', along mapped streets:' : ', straight-line estimates:'),
      lines.length ? lines.join('\n') : 'No listed place within ' + found.maxMinutes + ' min.',
      skipped.length && 'Not timed: ' + skipped.join('; ') + '.',
      (streets ? 'Street data ' + found.network.sourceDate + '. ' : '') + '80 m a minute, without waiting. Entrances and access are not checked.',
    ].filter(Boolean).join('\n\n');
    if (!found.journeys.length) return buttons(text, choices, [origin]);
    const reached = (await Promise.all(found.journeys.slice(0, NAMED).map(item => read('get_poi', {id: item.id})))).filter(item => item?.ok);
    return list(text, 'See places', found.journeys.slice(0, NAMED).map(item => ({id: id('open', item.id), title: clip(item.name, TITLE),
      description: clip(distance(item.meters) + ' · about ' + minutes(item.seconds) + ' · ' + item.category, DESCRIPTION)})),
      [origin, ...reached.map(item => ({verification: item.verification, date: item.fields.name.date}))]);
  }

  async function handoff(turn, placeId = null) {
    await queue.add({id: turn.turnId, kind: 'question', senderKey: turn.senderKey, at: turn.at, replyBy: turn.at + DAY_MS,
      placeId, text: turn.kind === 'text' ? clip(turn.text, 1000) : null});
    return plain('A curator will reply here. Automatic answers are paused. ' + RESTART, {control: 'handoff'});
  }
  /** W6: show the note back first. Only the sender's tap saves it, and it reaches the curator as an unverified lead. */
  async function note(turn, words) {
    const text = words.trim();
    if (!text) return plain('Type “note” and then what you saw, for example “note: Common Loaf had a queue at 8 am”.');
    if (text.length > 600) return plain('That note is too long. Please keep it under 600 characters. Nothing was saved.');
    const said = ' ' + clean(text) + ' ';
    const about = (labels.places ?? []).filter(place => said.includes(' ' + clean(place.name) + ' '));
    const place = about.length === 1 ? about[0] : null;
    const draft = await notes.draft({turnId: turn.turnId, senderKey: turn.senderKey, at: turn.at, placeId: place?.id ?? null, text});
    return buttons('Draft field note\n\n“' + text + '”\n\nPlace: ' + (place?.name ?? 'not matched') + '\nSent: ' + seen(turn.at) +
      '\n\nSave it for a curator to review? Leave out names and personal details.', [button('Save note', 'save', draft), button('Discard', 'drop', draft)]);
  }
  async function settle(turn, action, draft) {
    if (action === 'save') {
      const saved = await notes.save(draft, turn.senderKey);
      return saved ? buttons('Saved for curator review as an unverified lead. It does not change any place record.', [button('Undo', 'undo', draft), BROWSE])
        : plain('That draft is no longer available, so nothing was saved.');
    }
    return plain(await notes.remove(draft, turn.senderKey) ? (action === 'undo' ? 'Removed from curator review.' : 'Discarded. Nothing was saved.')
      : 'That note is no longer available.');
  }
  const gone = async () => await places({}, 'That place is no longer listed. ') ?? welcome('That place is no longer listed. ');

  async function choose(turn, lead) {
    const match = CHOICE.exec(turn.choice?.id ?? '');
    if (!match) return welcome(lead + 'I don’t recognise that choice. ');
    const [, action, value, seen] = match;
    if (action === 'person') return handoff(turn, value || null);
    if (notes && ['save', 'drop', 'undo'].includes(action)) return settle(turn, action, value);
    if (action === 'near') return askLocation();
    if (action === 'areas') return areaList(lead);
    if (seen !== digest) {
      // The list came from an earlier edition. Say so and offer the current one before showing any fact.
      const current = ['open', 'walk', 'map'].includes(action) ? await read('get_poi', {id: value}) : null;
      if (current && !current.ok) return gone();
      const changed = 'The directory has changed since that list. Please choose again. ';
      return (current ? await places({area: current.fields.area.value}, changed) : null) ?? areaList(changed);
    }
    if (action === 'open') return await details(value, lead) ?? gone();
    if (action === 'walk') return await walks(value) ?? gone();
    if (action === 'map') {
      const found = await read('get_poi', {id: value});
      if (!found?.ok) return gone();
      const located = Boolean(found.fields.location);
      return plain(found.fields.name.value + (located ? ' on the map:\n' : ', no location recorded:\n') + mapUrl({id: value, kind: found.kind, area: found.fields.area.value, located}),
        {}, [{verification: found.verification, date: found.fields.name.date}]);
    }
    const index = /^\d+$/.test(value) ? Number(value) : -1;
    if (action === 'area' && areas[index]) return await places({area: areas[index]}, lead) ?? areaList(lead);
    if (action === 'category' && categories[index]) return await places({category: categories[index]}, lead) ?? clarify(lead);
    return welcome(lead + 'I don’t recognise that choice. ');
  }

  const wantsStop = turn => turn.kind === 'text' && STOP.test(clean(turn.text));
  const stopped = () => plain('Stopped. You won’t get more automatic answers. ' + RESTART, {control: 'stop'});

  async function understand(turn, lead) {
    const text = clean(turn.text);
    if (wantsStop(turn)) return stopped();
    const written = notes && NOTE.exec(turn.text.trim());
    if (written) return note(turn, written[1]);
    if (PERSON.test(text)) return handoff(turn);
    if (!text || START.test(text)) return welcome(lead);
    // Demo trigger: ask for the Lark PMFdb overview through the agentic-gateway lark-doc connector.
    if (/\b(?:lark|feishu|pmf|knowledge|overview)\b/.test(text)) {
      const found = await read('query_lark_overview', {});
      if (!found?.ok) return plain('I could not reach the Lark overview right now (' + (found?.reason ?? 'unavailable') + ').', {}, []);
      return plain('Lark PMFdb overview\n\nDocument: ' + found.documentId + '\nCharacters: ' + found.chars + '\nLines: ' + found.lines + '\n\n' + found.head, {}, []);
    }
    const nearby = NEAR.test(text); NEAR.lastIndex = 0;
    const parsed = phraseFilters(text.replace(NEAR, ' '), {categories, areas: [...areas, ...states]});
    const words = parsed.query.split(' ').filter(word => word && !FILLERS.has(word));
    if (nearby && !parsed.area) return askLocation(Boolean(parsed.category || words.length));
    if (OPEN_NOW.test(text)) lead += HOURS + ' ';
    const base = {...(parsed.category ? {category: parsed.category} : {}), ...(parsed.area ? {area: parsed.area} : {})};
    if (!words.length) return Object.keys(base).length ? await places(base, lead) ?? clarify(lead + 'Nothing is listed for that yet. ') : clarify(lead);
    // Map categories are singular, so “restaurants in Johor” has to find “restaurant”.
    const spoken = words.map(word => states.includes(parsed.area) && word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word).join(' ');
    const exact = await places({...base, phrase: spoken}, lead);
    if (exact) return exact;
    const category = parsed.category || categories.find(name => (WORDS[fold(name)] ?? '').split(' ').some(word => words.includes(word)));
    if (category && !parsed.category) {
      const wider = await places({...base, category}, lead + 'No place matches those exact words, so here is the wider category. ');
      if (wider) return wider;
    }
    return clarify(lead + 'I found no match for that. ');
  }

  return Object.freeze({
    /** A message sent while a person has the chat. “Stop” still ends it; anything else is for the curator, so the answer is null. */
    held: turn => wantsStop(turn) ? stopped() : null,
    async handle(turn) {
      const lead = turn.first ? NOTICE + '\n\n' : '';
      const draft = await (turn.kind === 'text' ? understand(turn, lead)
        : turn.kind === 'choice' ? choose(turn, lead)
          : turn.kind === 'location' ? near(turn.location)
            : buttons(lead + 'I can read text, taps and a shared location. I can’t open other message types.', [NEAR_ME, BROWSE, person()]));
      const text = turn.first && draft.control !== 'stop' && !draft.text.startsWith(NOTICE) ? lead + draft.text : draft.text;
      return {...draft, text: clip(text, BODY[draft.kind])};
    },
  });
}
