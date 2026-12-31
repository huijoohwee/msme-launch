// The rehearsal stopped and started on the same folder. The demo's own behaviour is covered in place-chat.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fixtureEdition} from './fixtures/edition.mjs';
import {createRehearsal, loadChannel, openSavedChat, shown} from '../scripts/place-chat.mjs';
import {serveChat} from './fixtures/routes-server.mjs';

const channel = await loadChannel(), DAY = 24 * 3600_000, text = value => ({kind: 'text', text: value});
function place(t) { const folder = mkdtempSync(join(tmpdir(), 'place-restart-')); t.after(() => rmSync(folder, {recursive: true, force: true})); return folder; }
const start = async (folder, options) => createRehearsal({channel, edition: await fixtureEdition(), mapBase: 'http://127.0.0.1:1', saved: await openSavedChat(folder), ...options});
const queued = chat => [...chat.queue.values()];

test('a handoff and its questions survive a restart, and the curator can still answer once', async t => {
  const folder = place(t), chat = await start(folder);
  await chat.send(text('ask a person'));
  const first = await chat.send(text('Is it open on Sunday?')), second = await chat.send(text('And Monday?'));
  assert.equal((await chat.answer(first.turnId, 'Yes.')).state, 'sent');
  await chat.close();
  const again = await start(folder);
  assert.deepEqual(again.restored, {turns: 4, questions: 2});
  assert.equal((await again.send(text('kopi'))).reason, 'paused');
  assert.equal((await again.answer(first.turnId, 'Twice')).reason, 'already-answered');
  assert.equal((await again.answer(second.turnId, 'No.')).state, 'sent');
  assert.equal(again.outgoing.length, 1);
  await again.resume();
  assert.equal((await again.send(text('kopi'))).replies.length, 1);
  await again.close();
});

test('a stop, the reply count and the time already skipped survive a restart', async t => {
  // The cap counts replies in one calendar month, so the clock starts mid-month and half a day later is still in it.
  const options = {monthlyCap: 2, now: Date.UTC(2026, 0, 15)}, folder = place(t), chat = await start(folder, options);
  await chat.send(text('kopi')); chat.advance(DAY / 2); await chat.send(text('stop'));
  const time = chat.time(); await chat.close();
  const again = await start(folder, options);
  assert.ok(again.time() >= time - 1000);
  assert.equal((await again.send(text('kopi'))).reason, 'stopped');
  const back = await again.send(text('start'));
  assert.deepEqual([back.replies.length, back.reason], [0, 'cap_reached']);
  await again.close();
});

test('a stop during a handoff survives a restart', async t => {
  const folder = place(t), chat = await start(folder);
  await chat.send(text('ask a person')); const {turnId} = await chat.send(text('Open?')); await chat.send(text('stop')); await chat.close();
  const again = await start(folder), {server, url} = await serveChat(again);
  t.after(async () => { server.close(); server.closeAllConnections(); await again.close(); });
  const state = await (await fetch(url + '/chat/state')).json();
  assert.deepEqual([state.canResume, state.queue.map(item => [item.left, item.canAnswer])], [false, [['Chat stopped', false], ['Chat stopped', false]]]);
  assert.equal((await again.answer(turnId, 'Yes')).reason, 'stopped'); assert.equal(again.outgoing.length, 0);
});

test('the privacy notice is not repeated after a restart, and an unsaved note is gone while a saved one stays', async t => {
  const folder = place(t), chat = await start(folder);
  const tap = (result, title) => { const {id} = shown(result.replies[0]).choices.find(item => item.title === title); return {kind: 'choice', id, title}; };
  await chat.send(tap(await chat.send(text('note: gate shut')), 'Save note'));
  const unsaved = await chat.send(text('note: queue at 8 am'));
  await chat.close();
  const again = await start(folder), late = await again.send(tap(unsaved, 'Save note'));
  assert.match(shown(late.replies[0]).text, /nothing was saved/); assert.doesNotMatch(shown(late.replies[0]).text, /pass through WhatsApp/);
  assert.deepEqual(queued(again).map(item => item.kind), ['field-note']);
  await again.close();
});

test('questions go after eight days even if the chat was off, and field notes wait for review', async t => {
  const folder = place(t), chat = await start(folder);
  await chat.send(text('ask a person')); await chat.send(text('zqzq-question'));
  chat.queue.set('note-1', {id: 'note-1', kind: 'field-note', text: 'gate shut', at: chat.time()});
  chat.advance(8 * DAY - 60_000); await chat.upkeep(); assert.equal(chat.queue.size, 3);
  chat.advance(2 * 60_000); await chat.close();
  const again = await start(folder);
  assert.deepEqual(queued(again).map(item => item.id), ['note-1']); assert.equal(again.store.snapshot().turns.length, 0);
  await again.close();
  assert.equal(readFileSync(join(folder, 'messages.sqlite')).includes('zqzq'), false);
});

test('an answer cut off by a crash shows as tried, not as waiting', async t => {
  const folder = place(t), chat = await start(folder);
  await chat.send(text('ask a person')); const {turnId} = await chat.send(text('Open?'));
  const {turns} = chat.store.snapshot(), asked = turns.find(turn => turn.turnId === turnId), id = turnId + '_answer';
  const draft = {tool: 'messages/send_text', arguments: {text: 'Yes'}, control: null}, conversation = await chat.store.conversation(asked.senderKey);
  await chat.store.accept(id, 'd', {turn: {...asked, turnId: id, messageId: null, kind: 'answer', state: 'handled', draft}, address: conversation.address, windowClosesAt: conversation.windowClosesAt});
  await chat.store.reserve(id, {month: '2026-12', cap: 900, at: chat.time()});
  await chat.close();
  const again = await start(folder), {server, url} = await serveChat(again);
  t.after(async () => { server.close(); server.closeAllConnections(); await again.close(); });
  const state = await (await fetch(url + '/chat/state')).json();
  assert.equal(state.queue.find(item => item.id === turnId).answered, 'Tried, not confirmed'); assert.match(state.status, /^Restored 3 message records and 1 open question\./);
  assert.equal(again.outgoing.length, 0);
});

test('the folder and key are private, and saved chats refuse to open without their key', async t => {
  const folder = join(place(t), 'new'), chat = await start(folder); await chat.send(text('stop')); await chat.close();
  if (process.platform !== 'win32') { assert.equal(statSync(folder).mode & 0o777, 0o700); assert.equal(statSync(join(folder, 'rehearsal.json')).mode & 0o777, 0o600); }
  const {senderKeySecret} = JSON.parse(readFileSync(join(folder, 'rehearsal.json')));
  assert.equal(readFileSync(join(folder, 'messages.sqlite'), 'latin1').includes(senderKeySecret), false);
  rmSync(join(folder, 'rehearsal.json'));
  for (let i = 0; i < 2; i++) await assert.rejects(openSavedChat(folder), /rehearsal\.json is missing/);
  await assert.rejects(openSavedChat('relative'), /absolute folder/);
});
