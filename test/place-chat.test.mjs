import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import net from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fixtureEdition} from './fixtures/edition.mjs';
import {DEMO_PIN, createRehearsal, loadChannel, openSavedChat, playDemo, shown} from '../scripts/place-chat.mjs';
import {serveChat} from './fixtures/routes-server.mjs';
import {prepareOwners} from '../scripts/owners.mjs';

prepareOwners();
const channel = await loadChannel();
const folders = [], chats = [];
test.after(async () => { for (const chat of chats) await chat.close(); for (const folder of folders) rmSync(folder, {recursive: true, force: true}); });
const text = value => ({kind: 'text', text: value});
const tap = (result, title) => { const reply = shown(result.replies[0]), {id} = reply.choices.find(item => item.title === title);
  return {kind: 'choice', id, title, list: reply.kind === 'list'}; };
const queued = chat => [...chat.queue.values()];

// Every behaviour holds with records in memory and with records in the durable store.
for (const kept of ['memory', 'file']) {
const check = (name, run) => test(name + ' · ' + kept, run);
const start = async options => {
  if (kept === 'file') folders.push(mkdtempSync(join(tmpdir(), 'place-chat-')));
  const chat = await createRehearsal({channel, edition: await fixtureEdition(), mapBase: 'http://127.0.0.1:1', saved: kept === 'file' ? await openSavedChat(folders.at(-1)) : null, ...options});
  chats.push(chat); return chat;
};

check('the scripted demo matches the place reads and opens no connection', async () => {
  const connect = net.Socket.prototype.connect, fetched = globalThis.fetch, attempts = [];
  net.Socket.prototype.connect = function (...args) { attempts.push(args); throw Error('network call'); };
  globalThis.fetch = async url => { attempts.push(url); throw Error('network call'); };
  try { assert.deepEqual(await playDemo(await start()), {replies: 5, queued: 1}); }
  finally { net.Socket.prototype.connect = connect; globalThis.fetch = fetched; }
  assert.deepEqual(attempts, []);
});

check('a repeated message gets one reply and a forged one gets none', async () => {
  const chat = await start(), first = await chat.send(text('kopi'));
  assert.equal(first.accepted, 1); assert.equal(first.replies.length, 1);
  for (let i = 0; i < 3; i++) { const again = await chat.repeat(); assert.equal(again.replayed, 1); assert.deepEqual(again.replies, []); }
  const forged = await chat.forge(text('kopi'));
  assert.equal(forged.refused, 'signature');
  assert.equal(chat.outgoing.length, 1); assert.equal(chat.store.snapshot().turns.length, 1);
});

check('the privacy notice comes with the first reply only', async () => {
  const chat = await start();
  assert.match(shown((await chat.send(text('kopi'))).replies[0]).text, /^Messages here pass through WhatsApp/);
  assert.doesNotMatch(shown((await chat.send(text('kopi'))).replies[0]).text, /pass through WhatsApp/);
});

check('a shared pin is gone from every record once it is answered', async () => {
  const chat = await start();
  assert.equal((await chat.send({kind: 'location', ...DEMO_PIN})).replies.length, 1);
  assert.equal((await chat.send({kind: 'location', latitude: 48.8, longitude: 2.3})).replies.length, 1);
  assert.doesNotMatch(JSON.stringify([chat.store.snapshot(), queued(chat), chat.outgoing]), /1\.285|103\.83|48\.8/);
});

check('ask a person pauses the chat, keeps follow-ups for the curator and allows one answer each', async () => {
  const chat = await start(), place = await chat.send(text('Common Loaf'));
  const asked = await chat.send(tap(await chat.send(tap(place, 'Common Loaf')), 'Ask a person'));
  assert.match(shown(asked.replies[0]).text, /A curator will reply here/);
  const follow = await chat.send(text('Is it open on Sunday?'));
  assert.deepEqual([follow.replies.length, follow.reason], [0, 'paused']);
  assert.deepEqual(queued(chat).map(item => [item.kind, item.placeId, item.text]), [['question', 'common-loaf', null], ['follow-up', null, 'Is it open on Sunday?']]);
  const before = chat.outgoing.length;
  assert.equal((await chat.answer(follow.turnId, 'Yes, from 8 am.')).state, 'sent');
  assert.equal((await chat.answer(follow.turnId, 'Again')).reason, 'already-answered');
  assert.equal(chat.outgoing.length, before + 1);
  assert.equal((await chat.send({kind: 'location', ...DEMO_PIN})).reason, 'paused');
  assert.equal((await chat.send({kind: 'choice', id: 'near::x', title: 'Share location'})).reason, 'paused');
  assert.deepEqual(queued(chat).slice(2).map(item => item.text), ['Shared a location (not kept)', 'Tapped “Share location”']);
  assert.doesNotMatch(JSON.stringify([chat.store.snapshot(), queued(chat)]), /1\.285|103\.83/);
  assert.equal((await chat.send(text('start'))).replies.length, 1);
  assert.equal((await chat.send(text('kopi'))).replies.length, 1);
});

check('the curator can return the chat, and cannot answer after the window', async () => {
  const chat = await start();
  const asked = await chat.send(text('ask a person'));
  await chat.resume();
  assert.equal((await chat.send(text('kopi'))).replies.length, 1);
  const again = await chat.send(text('ask a person'));
  chat.advance(25 * 3600_000);
  const before = chat.outgoing.length;
  for (const {turnId} of [asked, again]) assert.notEqual((await chat.answer(turnId, 'Too late')).state, 'sent');
  assert.equal(chat.outgoing.length, before);
});

check('stop confirms once, then stays silent and queues nothing', async () => {
  const chat = await start();
  assert.match(shown((await chat.send(text('stop'))).replies[0]).text, /^Stopped/);
  const after = await chat.send(text('kopi'));
  assert.deepEqual([after.replies.length, after.reason], [0, 'stopped']);
  assert.deepEqual(queued(chat), []);
});

check('stop during a handoff confirms once, ends the chat and leaves nothing for the curator to send', async () => {
  const chat = await start();
  await chat.send(text('ask a person')); const asked = await chat.send(text('Is it open on Sunday?')), before = queued(chat).length;
  const stop = await chat.send(text('Please stop.'));
  assert.deepEqual([stop.replies.length, stop.state], [1, 'sent']); assert.match(shown(stop.replies[0]).text, /^Stopped/);
  assert.equal(queued(chat).length, before, 'the stop itself is not a question');
  assert.equal((await chat.repeat()).replies.length, 0);
  const sent = chat.outgoing.length;
  assert.equal((await chat.answer(asked.turnId, 'Yes')).reason, 'stopped');
  assert.equal((await chat.resume()).resumed, false);
  assert.deepEqual([(await chat.send(text('kopi'))).reason, queued(chat).length, chat.outgoing.length], ['stopped', before, sent]);
  assert.equal((await chat.send(text('start'))).replies.length, 1); assert.equal((await chat.send(text('kopi'))).replies.length, 1);
});

check('stop during a handoff counts even when its confirmation cannot be sent', async () => {
  const chat = await start({monthlyCap: 1});
  await chat.send(text('ask a person')); const stop = await chat.send(text('stop'));
  assert.deepEqual([stop.replies.length, stop.reason, (await chat.conversation()).state], [0, 'cap_reached', 'stopped']);
});

check('words that only mention stopping still reach the curator', async () => {
  const chat = await start(); await chat.send(text('ask a person'));
  assert.equal((await chat.send(text('Is the bus stop nearby?'))).reason, 'paused');
  assert.equal(queued(chat).at(-1).text, 'Is the bus stop nearby?');
});

check('a closed window or a used-up allowance sends nothing and keeps the question', async () => {
  const late = await start(), missed = await late.late(text('kopi'));
  assert.deepEqual([missed.replies.length, missed.reason], [0, 'window_closed']);
  assert.deepEqual(queued(late).map(item => item.reason), ['window_closed']);
  const capped = await start({monthlyCap: 1});
  assert.equal((await capped.send(text('kopi'))).replies.length, 1);
  const over = await capped.send(text('shops'));
  assert.deepEqual([over.replies.length, over.reason], [0, 'cap_reached']);
  assert.deepEqual(queued(capped).map(item => [item.reason, item.text]), [['cap_reached', 'shops']]);
});

check('a field note is kept only after a tap, for its sender, within the window', async () => {
  const chat = await start(), draft = await chat.send(text('note: Common Loaf had a queue at 8 am'));
  assert.deepEqual(queued(chat), []);
  const saved = await chat.send(tap(draft, 'Save note'));
  assert.deepEqual(queued(chat).map(item => [item.kind, item.status, item.placeId]), [['field-note', 'unverified-lead', 'common-loaf']]);
  await chat.send(tap(saved, 'Undo')); assert.deepEqual(queued(chat), []);
  const old = await chat.send(text('note: gate shut')); chat.advance(25 * 3600_000);
  assert.match(shown((await chat.send(tap(old, 'Save note'))).replies[0]).text, /nothing was saved/);
  assert.deepEqual([queued(chat), chat.drafts.size], [[], 0]);
});

check('the chat serves this computer only and refuses unusable input', async () => {
  const {server, url} = await serveChat(await start());
  const post = (path, body, headers = {}) => fetch(url + path, {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body});
  try {
    assert.match((await (await fetch(url + '/chat/state')).json()).edition, /^Fictional places$/);
    assert.equal((await post('/chat/send', '{"kind":"text","text":"kopi"}', {Origin: 'http://127.0.0.1:1'})).status, 403);
    assert.equal((await post('/chat/send', 'a=b', {'Content-Type': 'application/x-www-form-urlencoded'})).status, 415);
    for (const body of ['{}', 'nope', '{"kind":"text","text":" "}', '{"kind":"location","latitude":"x"}']) assert.equal((await post('/chat/send', body)).status, 400, body);
    assert.equal((await post('/chat/send', JSON.stringify({kind: 'text', text: 'x'.repeat(20_000)}))).status, 413);
    assert.equal((await fetch(url + '/chat/constructor', {method: 'POST'})).status, 404);
    const state = await (await post('/chat/send', '{"kind":"text","text":"kopi"}')).json();
    assert.deepEqual([state.chat.length, state.turns.length, state.outgoing.length], [2, 1, 1]);
  } finally { server.close(); server.closeAllConnections(); }
});
}
