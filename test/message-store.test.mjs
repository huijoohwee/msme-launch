import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chmodSync, copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {loadChannel} from '../scripts/place-chat.mjs';
import {openMessageStore} from '../src/message-store.mjs';

const channel = await loadChannel();
const HOUR = 3600_000, DAY = 24 * HOUR, NOW = Date.UTC(2026, 11, 28, 2), SENDER = '15550100001';
const policy = {phoneNumberId: '1', senderKeySecret: 'throwaway-sender-secret', timeZone: 'UTC'};
const folder = t => { const path = mkdtempSync(join(tmpdir(), 'message-store-')); t.after(() => rmSync(path, {recursive: true, force: true})); return path; };
const plain = value => JSON.parse(JSON.stringify(value));
const payload = (...messages) => channel.projectWhatsAppWebhookPayload({object: 'whatsapp_business_account', entry: [{id: '2', changes: [{field: 'messages',
  value: {metadata: {phone_number_id: '1'}, messages: messages.map(([id, content, at = NOW, from = SENDER]) => ({id, from, timestamp: String(at / 1000), ...content}))}}]}]});
const text = body => ({type: 'text', text: {body}});
// Names what is found, so a failure never prints the file.
const found = (path, ...words) => words.filter(word => readdirSync(path).some(name => readFileSync(join(path, name)).includes(word)));

test('it gives the same answers as the gateway’s test store over 2,000 random calls', async t => {
  const memory = channel.createMemoryTurnStore(), path = join(folder(t), 'm.sqlite');
  let kept = openMessageStore(path), seed = 20261225;
  const pick = (...values) => { seed = (seed + 0x6d2b79f5) | 0; let n = Math.imul(seed ^ seed >>> 15, 1 | seed); n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n; return values[((n ^ n >>> 14) >>> 0) % values.length]; };
  const id = () => 't' + pick(...Array(40).keys()), sender = () => 's' + pick(1, 2, 3, 4), time = () => NOW + pick(...Array(60).keys()) * HOUR;
  const calls = {
    accept: () => { const key = id(), at = time(); return [key, pick('d1', 'd1', 'd2'), {address: {to: '1555010000' + pick(1, 2)}, windowClosesAt: at + DAY,
      turn: {turnId: key, messageId: 'w' + key, senderKey: sender(), at, acceptedAt: at, kind: 'text', state: 'received', reason: null, detail: null, turn: {text: '“kopi” 🙂\n' + key}, draft: null}}]; },
    turn: () => [id()], pending: () => [], conversation: () => [sender()],
    advance: () => [id(), pick('received', 'handled', 'reserved', 'sent'), {state: pick('handled', 'sent', 'withheld', 'unknown'), turn: null, reason: pick(null, 'paused')},
      pick(null, {state: pick('open', 'paused', 'stopped'), stateAt: time()}, {liveUntil: time()})],
    reserve: () => [id(), {month: pick('2026-12', '2027-01'), cap: pick(1, 2, 30), at: time()}],
    saveConversation: () => [sender(), {state: pick('open', 'paused'), stateAt: time()}],
    refuse: () => ['r' + id(), {code: 'group_message', at: time()}],
    purge: () => [{windowClosedBy: time(), acceptedBefore: time() - DAY}],
    closeSending: () => ['charged_status', time()],
  };
  const names = [...Array(5).fill('accept'), ...Array(6).fill('advance'), ...Array(3).fill('reserve'), 'turn', 'pending', 'conversation', 'saveConversation', 'refuse', 'purge'];
  assert.deepEqual(Object.keys(calls).sort(), [...channel.MESSAGE_TURN_STORE_METHODS].sort());
  const seen = new Set();
  for (let step = 0; step < 2000; step++) {
    const name = step === 1600 ? 'closeSending' : pick(...names), args = calls[name](), expected = await memory[name](...args), actual = await kept[name](...args);
    assert.deepEqual(plain(actual ?? null), plain(expected ?? null), step + ' ' + name);
    if (typeof expected === 'string') seen.add(expected);
    if (step % 250 === 0) { kept.close(); kept = openMessageStore(path); }
    if (step % 50 === 0 || step > 1990) assert.deepEqual(plain(kept.snapshot()), plain(memory.snapshot()), 'after step ' + step);
  }
  assert.deepEqual([...seen].sort(), ['cap_reached', 'conflict', 'new', 'replay', 'reserved', 'sending_closed', 'stale']);
  assert.equal(await kept.reopenSending(), true); assert.equal(kept.snapshot().closed, null);
  kept.close();
});

// A separate process that is killed with SIGKILL while it is inside the named step, as in a crash.
async function killedDuring(step, path) {
  const code = `
    import {loadChannel} from ${JSON.stringify(new URL('../scripts/place-chat.mjs', import.meta.url).href)};
    import {openMessageStore} from ${JSON.stringify(new URL('../src/message-store.mjs', import.meta.url).href)};
    const channel = await loadChannel(), hang = () => { process.stdout.write('ready'); return new Promise(done => setTimeout(done, 60_000)); };
    const messages = channel.createMessageChannel({store: openMessageStore(${JSON.stringify(path)}), clock: () => ${NOW}, policy: ${JSON.stringify(policy)},
      handler: ${step === 'handler' ? 'hang' : "async () => ({kind: 'text', text: 'reply'})"}, send: hang});
    await messages.receive(JSON.parse(${JSON.stringify(JSON.stringify(payload(['wamid.crash', text('kopi')])))}));
    await messages.drain();`;
  const child = spawn(process.execPath, ['--input-type=module', '--no-warnings', '-e', code], {cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: ['ignore', 'pipe', 'inherit']});
  const [chunk] = await Promise.race([once(child.stdout, 'data'), once(child, 'exit').then(() => ['exited early'])]);
  assert.equal(String(chunk), 'ready');
  assert.throws(() => openMessageStore(path), {code: 'message-store-in-use'}, 'a second process is refused while the first runs');
  const gone = once(child, 'exit'); child.kill('SIGKILL'); await gone;
}
function resume(path, sent) {
  const store = openMessageStore(path);
  return {store, messages: channel.createMessageChannel({store, clock: () => NOW, policy, handler: async turn => ({kind: 'text', text: 'reply to ' + turn.text}),
    send: async call => { sent.push(call.arguments.text); return {messages: [{id: 'wamid.out'}]}; }})};
}

test('a message accepted before a crash is answered once after the restart', async t => {
  const path = join(folder(t), 'm.sqlite'), sent = [];
  await killedDuring('handler', path);
  const {store, messages} = resume(path, sent);
  await messages.drain();
  assert.equal((await messages.receive(payload(['wamid.crash', text('kopi')]))).replayed, 1, 'the provider’s retry is recognised');
  await messages.drain();
  assert.deepEqual(sent, ['reply to kopi']); assert.equal(store.snapshot().turns[0].state, 'sent');
  store.close();
});

test('a reply cut off by a crash is marked unknown, still counted and never sent again', async t => {
  const path = join(folder(t), 'm.sqlite'), sent = [];
  await killedDuring('send', path);
  const {store, messages} = resume(path, sent);
  await messages.drain(); await messages.drain();
  const {turns: [turn], reservations} = store.snapshot();
  assert.deepEqual([turn.state, turn.reason, sent, reservations], ['unknown', 'interrupted', [], {'2026-12': 1}]);
  store.close();
});

test('message text, pins and numbers leave the file itself, not only the rows', async t => {
  const path = folder(t), store = openMessageStore(join(path, 'm.sqlite')); let now = NOW;
  const messages = channel.createMessageChannel({store, clock: () => now, policy, handler: async () => ({kind: 'text', text: 'zqzq-reply', control: 'stop'}), send: async () => ({messages: [{id: 'x'}]})});
  await messages.receive(payload(['wamid.a', text('zqzq-words '.repeat(300))], ['wamid.b', {type: 'location', location: {latitude: 1.234567, longitude: 103.8, name: 'zqzq-name'}}]));
  store.queue.set('q', {id: 'q', text: 'zqzq-question'});
  assert.deepEqual(found(path, 'zqzq-words', '1.234567', 'zqzq-question', SENDER), ['zqzq-words', '1.234567', 'zqzq-question', SENDER]);
  await messages.drain(); store.queue.delete('q');
  assert.deepEqual(found(path, 'zqzq', '1.234567', SENDER), [SENDER]);
  now += DAY; await messages.drain();
  assert.deepEqual(found(path, SENDER), []);
  assert.equal(store.snapshot().conversations[0].state, 'stopped', 'the stop outlives the number');
  store.close();
});

test('a failed write changes nothing, and a lost store asks the provider to retry', async t => {
  const store = openMessageStore(join(folder(t), 'm.sqlite')), {createHmac} = await import('node:crypto');
  const messages = channel.createMessageChannel({store, clock: () => NOW, policy, handler: async () => null, send: async () => null});
  await messages.receive(payload(['wamid.a', text('kopi')]));
  const before = store.snapshot(), [turn] = before.turns;
  await assert.rejects(store.advance(turn.turnId, 'received', {state: 'handled'}, {state: 'paused', stateAt: 1n}));
  assert.deepEqual(store.snapshot(), before);
  store.close();
  const body = JSON.stringify({object: 'whatsapp_business_account', entry: [{id: '2', changes: [{field: 'messages', value: {metadata: {phone_number_id: '1'}, messages: [{id: 'wamid.b', from: SENDER, timestamp: String(NOW / 1000), ...text('x')}]}}]}]});
  const answer = await channel.receiveWhatsAppWebhook({body, appSecret: 'throwaway', channel: messages, signature: 'sha256=' + createHmac('sha256', 'throwaway').update(body).digest('hex')});
  assert.equal(answer.status, 503);
});

test('it keeps the file private and refuses files it cannot trust, without changing them', t => {
  const path = folder(t), good = join(path, 'm.sqlite');
  assert.throws(() => openMessageStore('m.sqlite'), /absolute-path/);
  const store = openMessageStore(good);
  store.queue.set('a', {id: 'a'}).set('b', {id: 'b'}).set('a', {id: 'a', answeredAt: 1});
  assert.deepEqual([...store.queue.values()], [{id: 'a', answeredAt: 1}, {id: 'b'}]);
  assert.deepEqual([store.queue.size, store.queue.has('c'), store.queue.get('c'), store.queue.delete('c')], [2, false, undefined, false]);
  assert.throws(() => openMessageStore(good), {code: 'message-store-in-use'});
  store.close();
  for (const name of readdirSync(path)) chmodSync(join(path, name), 0o644);
  openMessageStore(good).close();
  if (process.platform !== 'win32') for (const name of readdirSync(path)) assert.equal(statSync(join(path, name)).mode & 0o777, 0o600, name);
  const refused = (name, code) => { const file = join(path, name), before = readFileSync(file); assert.throws(() => openMessageStore(file), {code}); assert.deepEqual(readFileSync(file), before); };
  writeFileSync(join(path, 'words.txt'), 'not a database '.repeat(100)); refused('words.txt', 'message-store-unsupported');
  const other = new DatabaseSync(join(path, 'other.sqlite')); other.exec('CREATE TABLE notes (id INTEGER)'); other.close(); refused('other.sqlite', 'message-store-unsupported');
  copyFileSync(good, join(path, 'newer.sqlite')); const newer = new DatabaseSync(join(path, 'newer.sqlite')); newer.exec('PRAGMA user_version = 2'); newer.close();
  refused('newer.sqlite', 'message-store-unsupported');
});
