// One-command local rehearsal of the place chat (V6) on the one edition. Throwaway secret, no provider call.
//   npm run place-chat              open the chat beside its turns, outgoing requests and curator queue
//   npm run place-chat -- --script  play the demo on fictional places and check it against the place reads
//   npm run place-chat -- --store=/absolute/private/folder   keep the records there, so a restart carries on
import {stopIfRemoved} from '../src/removed-switches.mjs';
import {createHmac, randomBytes} from 'node:crypto';
import {chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {isAbsolute, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {shortDigest} from '../src/edition-name.mjs';
import {createPlaceAgent} from '../src/place-agent.mjs';
import {createSelectionLinks} from '../web/selection-link.mjs';
import {bindDirectory} from './gateway.mjs';
import {extractAsset, ownerImport, prepareOwners, root} from './owners.mjs';
import {localEdition} from './edition.mjs';

const SENDER = '6500000001', NUMBER = '100000000000001', ACCOUNT = '200000000000002', PERSON_MS = 24 * 3600_000, QUESTION_MS = 8 * PERSON_MS;
// What the curator sees of a message that got no automatic reply. A shared pin is named but its coordinates are not kept.
const heldText = turn => turn.kind === 'text' ? turn.text : turn.kind === 'choice' ? 'Tapped “' + turn.choice.title + '”'
  : turn.kind === 'location' ? 'Shared a location (not kept)' : 'Sent a message type the chat cannot open';
let prepared = false;
// The canonical local preview. The chat starts no second site.
const MAP = 'http://127.0.0.1:4179';
export const DEMO_PIN = Object.freeze({latitude: 1.285, longitude: 103.83});

/** Uses the pinned gateway release. MSME_GATEWAY_DIR names a gateway checkout to rehearse before its release. */
export async function loadChannel(gateway = process.env.MSME_GATEWAY_DIR) {
  const paths = ['whatsapp-interactive', 'whatsapp-webhook', 'whatsapp-cloud', 'message-channel-store', 'message-channel'].map(name => 'connectors/' + name + '.mjs');
  // Only the chat needs these files, so other commands never depend on them.
  if (!gateway) for (const path of paths) extractAsset('agentic-gateway', path);
  return Object.assign({}, ...await Promise.all(paths.map(path => gateway ? import(pathToFileURL(join(resolve(gateway), path))) : ownerImport('agentic-gateway', path))));
}

/** Opens the durable records in a private folder. The sender key sits in its own file, apart from the hashes it makes. */
export async function openSavedChat(folder) {
  if (typeof folder !== 'string' || !isAbsolute(folder)) throw new TypeError('Give --store an absolute folder, such as --store=/private/place-chat');
  mkdirSync(folder, {recursive: true, mode: 0o700});
  const {openMessageStore} = await import('../src/message-store.mjs');
  const store = openMessageStore(join(folder, 'messages.sqlite')), path = join(folder, 'rehearsal.json');
  const save = value => { writeFileSync(path + '.tmp', JSON.stringify(value), {mode: 0o600, flush: true}); renameSync(path + '.tmp', path); return value; };
  try {
    // Without its key, stored stops and handoffs would no longer match their senders, so a missing key is an error.
    if (!existsSync(path) && store.snapshot().conversations.length) throw Error('rehearsal.json is missing, so the saved chats cannot be matched to their senders');
    const settings = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : save({senderKeySecret: randomBytes(32).toString('hex'), offset: 0});
    chmodSync(path, 0o600);
    return {store, senderKeySecret: settings.senderKeySecret, offset: settings.offset, keepOffset: offset => { save({...settings, offset}); }};
  } catch (error) { store.close(); throw error; }
}

/** edition: a composed edition. saved: the result of openSavedChat. Without it, every record lasts until the process ends. */
export async function createRehearsal({channel, edition, mapBase = '', now = Date.now(), monthlyCap = 900, saved = null}) {
  if (!prepared) { prepareOwners(); prepared = true; }
  const api = await bindDirectory(edition);
  const {createRecordLinkCodec} = await ownerImport('agentic-base', 'src/record-links.mjs');
  const links = createSelectionLinks(createRecordLinkCodec);
  const labels = {...await api.labels(), places: edition.listings.map(({id, name}) => ({id, name}))};
  const secret = randomBytes(32).toString('hex');
  const store = saved?.store ?? channel.createMemoryTurnStore(), queue = store.queue ?? new Map();
  const drafts = new Map(), outgoing = [], held = [], clock = {offset: saved?.offset ?? 0, base: now, started: Date.now()};
  const time = () => clock.base + clock.offset + (Date.now() - clock.started);
  const advance = ms => { clock.offset += ms; saved?.keepOffset(clock.offset); };
  // Fresh on every start, so a message or note never takes the ID of one that was saved earlier.
  const run = randomBytes(4).toString('hex');
  let count = 0, sent = 0, noted = 0;
  // Unconfirmed drafts stay in memory only, belong to one sender, and expire with the reply window.
  const own = (from, id, sender) => { const item = from.get(id); return item && item.senderKey === sender ? item : null; };
  const notes = {
    draft: async item => { const id = 'note-' + run + '-' + ++noted; drafts.set(id, item); return id; },
    save: async (id, sender) => {
      const item = own(drafts, id, sender);
      if (!item || time() - item.at > PERSON_MS) { drafts.delete(id); return null; }
      drafts.delete(id);
      queue.set(id, {id, kind: 'field-note', status: 'unverified-lead', ...item});
      return queue.get(id);
    },
    remove: async (id, sender) => [drafts, queue].some(from => own(from, id, sender) && from.delete(id)),
  };

  const agent = createPlaceAgent({day: edition.day, sample: edition.sample, labels,
    digest: shortDigest(edition.digest),
    read: async (tool, args) => (await api.callTool(tool, args)).native,
    // The map loads a Malaysian place by its ID, so its link carries no area.
    mapUrl: ({id, kind, area, located}) => mapBase + '/' + (located ? links.href({listing: id, ...(kind === 'map-place' ? {} : {area})}) : '#listing/' + encodeURIComponent(id)),
    queue: {add: async item => { if (!queue.has(item.id)) queue.set(item.id, item); }}, notes});
  const messages = channel.createMessageChannel({store, handler: agent.handle, clock: time,
    policy: {phoneNumberId: NUMBER, senderKeySecret: saved?.senderKeySecret ?? randomBytes(32).toString('hex'), timeZone: 'Asia/Singapore', monthlyCap},
    // The fixture stands in for the provider. It records the exact request and never opens a connection.
    send: async ({tool, arguments: args, turnId}) => {
      const {method, body} = channel.buildWhatsAppCloudRequest(tool, args, {phoneNumberId: NUMBER});
      outgoing.push({turnId, method, body: typeof body === 'string' ? JSON.parse(body) : body});
      return {messages: [{id: 'wamid.rehearsal-out-' + run + '-' + ++sent}]};
    },
    // While a person has the chat the channel skips the agent, so “stop” is recognised here. The channel records it and confirms once.
    onHeld: async ({turn, reason}) => {
      const stop = reason === 'paused' ? agent.held(turn) : null;
      if (stop) return stop;
      held.push({turnId: turn.turnId, reason});
      if (!queue.has(turn.turnId)) queue.set(turn.turnId, {id: turn.turnId, kind: 'follow-up', reason, senderKey: turn.senderKey, at: turn.at,
        replyBy: turn.at + PERSON_MS, placeId: null, text: heldText(turn)});
      return null;
    }});

  const content = message => message.kind === 'text' ? {type: 'text', text: {body: message.text}}
    : message.kind === 'location' ? {type: 'location', location: {latitude: message.latitude, longitude: message.longitude}}
      : message.kind === 'choice' ? {type: 'interactive', interactive: message.list
        ? {type: 'list_reply', list_reply: {id: message.id, title: message.title}} : {type: 'button_reply', button_reply: {id: message.id, title: message.title}}}
        : {type: 'image', image: {id: '300000000000003', mime_type: 'image/jpeg'}};
  function compose(message) {
    const id = 'wamid.rehearsal-in-' + run + '-' + ++count;
    const body = JSON.stringify({object: 'whatsapp_business_account', entry: [{id: ACCOUNT, changes: [{field: 'messages', value: {
      messaging_product: 'whatsapp', metadata: {display_phone_number: '6500000000', phone_number_id: NUMBER},
      contacts: [{profile: {name: 'Rehearsal visitor'}, wa_id: SENDER}],
      messages: [{from: SENDER, id, timestamp: String(Math.floor(time() / 1000)), ...content(message)}]}}]}]});
    return {id, body, signature: 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')};
  }
  /** Finish stored turns, then delete questions once they are as old as the channel lets any record get. Field notes stay for review. */
  async function upkeep() {
    await messages.drain();
    for (const item of [...queue.values()]) if (item.kind !== 'field-note' && time() - item.at > QUESTION_MS) queue.delete(item.id);
  }
  /** Deliver exact signed bytes, as the provider does. Repeating them is how a retry is rehearsed. */
  async function deliver(signed, message) {
    const before = outgoing.length;
    const verified = await channel.readWhatsAppWebhook({body: signed.body, signature: signed.signature, appSecret: secret});
    if (!verified.ok) return {messageId: signed.id, message, accepted: 0, replayed: 0, replies: [], refused: 'signature'};
    const receipt = await messages.receive(verified.payload);
    await upkeep();
    const turn = store.snapshot().turns.find(item => item.messageId === signed.id);
    return {messageId: signed.id, message, ...receipt, turnId: turn?.turnId, state: turn?.state, reason: turn?.reason, replies: outgoing.slice(before)};
  }
  // The channel's own record says what happened to an answer, even one cut off by a crash.
  function noteAnswer(id) {
    const item = queue.get(id), found = store.snapshot().turns.find(turn => turn.kind === 'answer' && turn.turnId === id + '_answer');
    if (item && !item.answeredAt && (found?.state === 'sent' || found?.state === 'unknown')) queue.set(id, {...item, answeredAt: found.settledAt, unconfirmed: found.state === 'unknown'});
  }
  let last = null;
  await upkeep();
  for (const {id} of [...queue.values()]) noteAnswer(id);
  const restored = {turns: store.snapshot().turns.length, questions: [...queue.values()].filter(item => !item.answeredAt && item.kind !== 'field-note').length};
  return Object.freeze({api, edition, labels, outgoing, held, queue, drafts, store, messages, time, restored,
    async send(message) { last = [compose(message), message]; return deliver(...last); },
    repeat: async () => last ? deliver(...last) : null,
    /** The provider delivers a message only after its reply window has closed. */
    async late(message) { last = [compose(message), message]; advance(PERSON_MS + 3600_000); return deliver(...last); },
    forge: async message => deliver({...compose(message), signature: 'sha256=' + '0'.repeat(64)}, message),
    advance, upkeep,
    conversation: async () => { const [item] = store.snapshot().conversations; return item ? messages.conversation(item.senderKey) : null; },
    async resume() { const [item] = store.snapshot().conversations; return item ? messages.resumeConversation(item.senderKey) : null; },
    async answer(id, text) {
      const item = queue.get(id);
      if (!item || item.answeredAt) return {ok: false, reason: item ? 'already-answered' : 'question-not-found'};
      const result = await messages.answer(id, {kind: 'text', text});
      noteAnswer(id);
      return result;
    },
    /** Let the turn in progress finish, then release the file. */
    async close() { await messages.idle(); store.close?.(); },
  });
}

// The recorded request is what the person would see, so the screen is drawn from it and not from the draft.
export function shown({body}) {
  const {type, text, interactive} = body;
  if (type === 'text') return {kind: 'text', text: text.body};
  const rows = interactive.action?.sections?.flatMap(section => section.rows) ?? interactive.action?.buttons?.map(button => button.reply) ?? [];
  return {kind: interactive.type === 'list' ? 'list' : interactive.type === 'button' ? 'buttons' : 'location-request',
    text: interactive.body.text, footer: interactive.footer?.text, choices: rows};
}
const WITHHELD = Object.freeze({paused: 'A person is handling this chat.', stopped: 'Automatic answers are off.',
  window_closed: 'The 24-hour reply window has closed.', cap_reached: 'The monthly allowance is used up.'});
const REFUSED = Object.freeze({'message-store-in-use': 'another process is using that folder. Stop it first.',
  'message-store-unsupported': 'messages.sqlite was made by another program or a newer version. It was not changed.',
  'message-store-damaged': 'messages.sqlite is damaged. Restore a backup of the folder, or choose a new one.'});
const said = message => message.kind === 'location' ? 'Location ' + message.latitude + ', ' + message.longitude : message.kind === 'choice' ? message.title : message.text;

const filled = (value, max) => typeof value === 'string' && value.trim() !== '' && value.length <= max;
const sendable = message => message?.kind === 'text' ? filled(message.text, 4096)
  : message?.kind === 'choice' ? filled(message.id, 256) && filled(message.title, 24)
    : message?.kind === 'location' && Math.abs(message.latitude) <= 90 && Math.abs(message.longitude) <= 180;

/** The three-minute demo, checked against the same reads MCP callers use. Throws on the first difference. */
export async function playDemo(chat, print = () => {}) {
  const expect = (condition, what) => { if (!condition) throw Error('Demo check failed: ' + what); print('  ✓ ' + what); };
  const step = async (title, message) => {
    print('\n' + title + '\n> ' + said(message));
    const result = await chat.send(message);
    const [reply] = result.replies.map(shown);
    expect(result.replies.length === 1, 'one reply');
    print(reply.text.split('\n').map(line => '  ' + line).join('\n'));
    return reply;
  };
  const read = async (name, args) => (await chat.api.callTool(name, args)).native;
  const tap = (reply, title) => { const found = reply.choices.find(item => item.title === title); if (!found) throw Error('No choice: ' + title);
    return {kind: 'choice', id: found.id, title: found.title, list: reply.kind === 'list'}; };
  const idOf = item => item.id.split(':')[1];

  const hook = await step('Hook', {kind: 'text', text: 'What’s near me?'});
  expect(hook.kind === 'location-request' && /pass through WhatsApp/.test(hook.text), 'asks for a location and shows the privacy notice');
  const pin = await step('Probe', {kind: 'location', ...DEMO_PIN});
  const nearest = await read('search_pois', {point: [DEMO_PIN.longitude, DEMO_PIN.latitude]});
  expect(JSON.stringify(pin.choices.map(idOf)) === JSON.stringify(nearest.places.map(place => place.id)), 'same places and order as search_pois');
  expect(nearest.places.slice(0, 3).every(place => pin.text.includes(place.name)) && pin.text.includes(nearest.containingArea.name), 'names the area and the nearest places');
  const place = await step('Reveal', tap(pin, nearest.places[0].name));
  const facts = await read('get_poi', {id: nearest.places[0].id});
  expect(['name', 'category', 'area', 'openingOffer'].every(field => place.text.includes(facts.fields[field].value)), 'same facts as get_poi');
  const walkTurn = tap(place, 'Walk from here');
  const walk = await step('Act', walkTurn);
  const journeys = await read('list_listing_journeys', {slug: nearest.places[0].id});
  expect(journeys.journeys.every(item => walk.text.includes(item.name + ', ' + item.meters + ' m')) && journeys.basis === 'street-network', 'same walking distances as list_listing_journeys');
  expect(Object.values(journeys.omitted).flat().every(id => walk.text.includes(chat.edition.listings.find(row => row.id === id).name)), 'names every place it could not time');
  print('\nTrust\n> the same signed message again');
  const again = await chat.repeat();
  expect(again.replayed === 1 && again.replies.length === 0, 'no second reply');
  const person = await step('Close', tap(place, 'Ask a person'));
  expect(/curator will reply/.test(person.text) && chat.queue.size === 1, 'the question is in the curator queue');
  expect(!/103\.83|1\.285/.test(JSON.stringify([chat.store.snapshot(), [...chat.queue.values()], chat.outgoing])), 'the shared pin is gone');
  return {replies: chat.outgoing.length, queued: chat.queue.size};
}

async function view(chat, log, status) {
  const conversation = await chat.conversation(), snapshot = chat.store.snapshot(), now = chat.time();
  // Each new message from the person reopens the window, so the channel's own time wins over the time the question arrived.
  const closes = item => conversation?.windowClosesAt ?? item.replyBy;
  const left = item => { if (conversation?.state === 'stopped') return 'Chat stopped';
    const minutes = Math.floor((closes(item) - now) / 60_000); return minutes <= 0 ? 'Window closed' : Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min'; };
  const name = id => chat.edition.listings.find(row => row.id === id)?.name ?? id;
  return {status, chat: log, canRepeat: log.length > 0, canResume: conversation?.state === 'paused',
    queue: [...chat.queue.values()].map(item => ({id: item.id, text: item.kind === 'field-note' ? 'Field note, unverified: ' + item.text : item.text, place: name(item.placeId),
      left: item.kind === 'field-note' ? '—' : left(item), answered: item.answeredAt ? item.unconfirmed ? 'Tried, not confirmed' : 'Answered' : null,
      canAnswer: item.kind !== 'field-note' && !item.answeredAt && closes(item) > now && conversation?.state === 'paused'})),
    turns: snapshot.turns.map((turn, index) => ({id: String(index + 1), kind: turn.kind, result: turn.reason ? turn.state + ' · ' + turn.reason : turn.state})),
    outgoing: chat.outgoing.map(request => ({summary: shown(request).kind + ' · ' + shown(request).text.split('\n')[0].slice(0, 60), body: request.body}))};
}

/** Loopback page. It accepts only its own origin and JSON bodies under 16 KB. */
export async function servePlaceChat(chat, {port = 4190} = {}) {
  const {day, digest, sample} = chat.edition;
  const page = readFileSync(join(root, 'scripts', 'place-chat.html'), 'utf8')
    .replace('EDITION_LABEL', sample ? 'Fictional places' : 'Local edition ' + day + ' · ' + shortDigest(digest));
  const log = [];
  const record = (result, person = true) => {
    if (person) log.push({from: 'person', text: said(result.message)});
    for (const reply of result.replies) log.push({from: 'agent', ...shown(reply)});
    if (!result.replies.length) log.push({from: 'note', text: result.replayed ? 'Repeated message recognised. No second reply.' : 'No reply sent. ' + (WITHHELD[result.reason] ?? result.reason ?? '')});
  };
  const actions = {
    '/send': async message => {
      if (!sendable(message)) throw Error('that message has no usable content.');
      record(await chat.send(message)); return 'Last message at ' + clockText() + '.';
    },
    '/repeat': async () => { const result = await chat.repeat(); if (result) record(result, false); return 'The same signed message was delivered twice.'; },
    '/later': async () => { chat.advance(25 * 3600_000); return 'The clock is now ' + clockText() + '.'; },
    '/resume': async () => { await chat.resume(); return 'Automatic answers are back on.'; },
    '/answer': async ({id, text}) => {
      if (!filled(text, 4096)) throw Error('that answer is empty or too long.');
      const before = chat.outgoing.length, result = await chat.answer(id, text);
      for (const reply of chat.outgoing.slice(before)) log.push({from: 'agent', ...shown(reply), footer: 'Answered by a curator'});
      return chat.outgoing.length > before ? 'Your answer was sent.' : 'Not sent: ' + result.reason;
    },
  };
  const clockText = () => new Date(chat.time()).toLocaleString('en-SG', {timeZone: 'Asia/Singapore', dateStyle: 'medium', timeStyle: 'short'});
  const {turns, questions} = chat.restored;
  let status = turns || questions ? 'Restored ' + turns + ' message record' + (turns === 1 ? '' : 's') + ' and ' + questions + ' open question' + (questions === 1 ? '' : 's') + '. Message text is not kept, so the chat starts empty.' : 'Send a message to start.', work = Promise.resolve();
  const server = createServer(async (req, res) => {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const answer = (code, value) => res.writeHead(code, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}).end(JSON.stringify(value));
    if (req.headers.host !== origin.slice(7) || (req.headers.origin && req.headers.origin !== origin)) return res.writeHead(403).end();
    if (req.method === 'GET' && req.url === '/') {
      return res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}).end(page);
    }
    if (req.method === 'GET' && req.url === '/state') return answer(200, await view(chat, log, status));
    if (req.method !== 'POST' || !Object.hasOwn(actions, req.url)) return res.writeHead(404).end();
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return answer(415, {error: 'Send JSON.'});
    try {
      let body = '';
      for await (const part of req) { body += part; if (body.length > 16_384) return answer(413, {error: 'That message is too long.'}); }
      const input = JSON.parse(body || '{}');
      const run = work.then(() => actions[req.url](input));
      work = run.catch(() => {});
      status = await run;
      return answer(200, await view(chat, log, status));
    } catch (error) { return answer(400, {error: 'That did not work: ' + error.message}); }
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', done); });
  return {server, url: 'http://127.0.0.1:' + server.address().port};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  stopIfRemoved();
  const flag = name => process.argv.find(arg => arg.startsWith('--' + name + '='))?.slice(name.length + 3);
  prepareOwners();
  const channel = await loadChannel();
  if (process.argv.includes('--script')) {
    const {fixtureEdition} = await import('../test/fixtures/edition.mjs');
    const result = await playDemo(await createRehearsal({channel, edition: await fixtureEdition(), mapBase: MAP}), console.log);
    console.log('\n' + result.replies + ' replies recorded, 0 sent to WhatsApp or any other service.');
  } else {
    const kept = process.argv.some(arg => arg === '--store' || arg.startsWith('--store='));
    const saved = kept ? await openSavedChat(flag('store')).catch(error => { console.error('Could not open the saved chat: ' + (REFUSED[error.code] ?? error.message)); process.exit(1); }) : null;
    const edition = await localEdition().catch(error => { console.error(error.message); process.exit(1); });
    const chat = await createRehearsal({channel, edition, mapBase: MAP, saved});
    const {url} = await servePlaceChat(chat, {port: Number(flag('port') ?? process.env.PORT ?? 4190)});
    console.log(url + ' · Place chat rehearsal · edition ' + edition.day + ' ' + shortDigest(edition.digest) + ' · nothing is sent · map links open ' + MAP + (saved ? ' · records kept in ' + flag('store') : ''));
    setInterval(() => chat.upkeep().catch(error => console.error('Upkeep failed: ' + error.message)), 60_000).unref();
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await chat.close(); process.exit(0); });
  }
}
