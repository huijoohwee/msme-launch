// V7 on the real edition: the same twelve questions through chat, MCP, the command line and the browser tools.
// The hosted checks cannot read Agentic Data. There this prints “not checked”, which is not a pass.
import assert from 'node:assert/strict';
import {execFile, spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {mcpTools} from '../src/agent-tools.mjs';
import {hostOf, localEdition} from '../scripts/edition.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {createRehearsal, loadChannel, shown} from '../scripts/place-chat.mjs';

prepareOwners();
export const CENTRE = 'nea-149644', STALL = 'stall-149644-02-72', MAP_PLACE = 'osm-node-10946617822';
export const PINS = Object.freeze({singapore: [103.83, 1.285], malaysia: [101.7117, 3.1579], outside: [2.3, 48.8]});
/** They reach every kind of record on this computer, both countries, a pin outside coverage, an empty area and an unknown ID. */
export const QUESTIONS = Object.freeze([
  ['search_pois', {point: PINS.singapore, limit: 5}], ['search_pois', {point: PINS.malaysia, limit: 5}], ['search_pois', {phrase: 'restaurant in Johor', limit: 5}],
  ['search_pois', {phrase: 'ah kee'}], ['search_pois', {point: PINS.outside}], ['get_poi', {id: CENTRE}], ['get_poi', {id: STALL}], ['get_poi', {id: MAP_PLACE}],
  ['compare_pois', {ids: [CENTRE, MAP_PLACE, STALL]}], ['inspect_coverage', {area: 'Johor'}],
  ['inspect_coverage', {area: 'Tuas'}], ['get_poi', {id: 'not-listed'}],
]);

export async function openLocal() {
  try { return await localEdition(); }
  catch (error) { if (error.code !== 'agentic-data-unavailable') throw error; console.log('Local edition: not checked. ' + error.message); return null; }
}

async function checkParity(edition, api) {
  const client = new Client({name: 'edition-check', version: '1.0'});
  await client.connect(new StdioClientTransport({command: process.execPath, args: ['scripts/mcp.mjs'], cwd: root}));
  const run = promisify(execFile), flags = {search_pois: '#places', get_poi: '#place', compare_pois: '#compare', inspect_coverage: '#coverage'};
  const command = async (tool, args) => {
    const options = Object.entries(args).map(([key, value]) => '--' + key + '=' + value);
    // A place that is not found still prints its answer, and only the exit code differs.
    const {stdout} = await run(process.execPath, ['scripts/query.mjs', flags[tool], ...options], {cwd: root, maxBuffer: 8e6}).catch(error => error);
    return JSON.parse(stdout);
  };
  try {
    const expected = await Promise.all(QUESTIONS.map(([tool, args]) => api.callTool(tool, args)));
    for (const [index, [tool, args]] of QUESTIONS.entries()) {
      const label = tool + ' ' + JSON.stringify(args);
      assert.deepEqual((await client.callTool({name: tool, arguments: args})).structuredContent, JSON.parse(JSON.stringify(expected[index])), 'MCP: ' + label);
    }
    // Each command starts its own process, so a few run together.
    for (let i = 0; i < QUESTIONS.length; i += 5) await Promise.all(QUESTIONS.slice(i, i + 5).map(async ([tool, args], offset) =>
      assert.deepEqual(await command(tool, args), JSON.parse(JSON.stringify(expected[i + offset])), 'Command line: ' + tool + ' ' + JSON.stringify(args))));
    assert.deepEqual(new Set(expected.map(answer => answer.edition.digest)), new Set([edition.digest]), 'One digest');
    await assert.rejects(client.callTool({name: 'search_pois', arguments: {edition: 'sample'}}), /There is one edition/);
    return expected.map(answer => answer.native);
  } finally { await client.close(); }
}

function checkFacts([near, malaysia, johor, stalls, outside, centre, stall, place, compared, coverage, empty, unknown]) {
  for (const answer of [near, malaysia, johor, stalls]) {
    assert.ok(answer.places.length > 0);
    for (const row of answer.places) assert.ok(row.kind && row.source && row.date && row.licence && row.verification, 'Every place states what it is: ' + row.id);
  }
  assert.ok(near.places.every(row => row.verification === 'listed-by-nea') && near.regionsRead.join() === 'Singapore');
  assert.ok([malaysia, johor].every(answer => answer.places.every(row => row.verification === 'unverified') && !answer.regionsRead.includes('Singapore')));
  assert.ok(johor.places.every(row => row.area === 'Johor'));
  assert.ok(stalls.places.some(row => row.stalls?.some(item => item.id === STALL && item.verification === 'registered-address')));
  assert.match(stalls.hint, /Malaysian map places were not searched/);
  assert.deepEqual([outside.coverage, outside.places], ['outside', []]);
  assert.deepEqual([centre, stall, place].map(answer => answer.verification), ['listed-by-nea', 'registered-address', 'unverified']);
  assert.match(stall.note, /does not show that the stall trades/); assert.match(place.credit, /OpenStreetMap/);
  assert.deepEqual(compared.records.map(row => row.kind), ['hawker-centre', 'map-place', 'stall-registration']);
  assert.deepEqual([empty.admitted, empty.gaps[0], unknown.reason], [0, 'no-places', 'place-not-found']);
  assert.ok(coverage.admitted > 0 && coverage.gaps.includes('volunteer-coverage-varies'));
}

async function checkChat(edition, answers) {
  const chat = await createRehearsal({channel: await loadChannel(), edition, mapBase: 'http://127.0.0.1:4179'});
  const ask = async message => shown((await chat.send(message)).replies[0]), ids = reply => reply.choices.map(item => item.id.split(':')[1]);
  const digests = reply => reply.choices.map(item => item.id.split(':')[2]);
  const [near, malaysia] = answers;
  for (const [pin, expected, status] of [[PINS.singapore, near, /^Listed by NEA, trading not checked · 16 Dec 2026$/], [PINS.malaysia, malaysia, /^OpenStreetMap, unverified · 1 Dec 2026$/]]) {
    const reply = await ask({kind: 'location', longitude: pin[0], latitude: pin[1]});
    assert.deepEqual(ids(reply).slice(0, 5), expected.places.map(row => row.id)); assert.match(reply.footer, status);
    assert.ok(digests(reply).every(value => value === edition.digest.slice(0, 12)), 'Chat choices carry the edition digest');
  }
  const johor = await ask({kind: 'text', text: 'restaurants in Johor'});
  assert.deepEqual(ids(johor).slice(0, 5), answers[2].places.map(row => row.id)); assert.match(johor.footer, /unverified/);
  const stall = await ask({kind: 'text', text: 'ah kee'});
  assert.equal(stall.choices[0].description.split(' · ')[0], 'AH KEE BEEF NOODLE #02-72');
  const digest = edition.digest.slice(0, 12), tap = (action, id) => ask({kind: 'choice', id: [action, id, digest].join(':'), title: 'x', list: false});
  const place = await tap('open', MAP_PLACE);
  assert.match(place.text, /Restoran Basilic\nrestaurant · Johor/); assert.ok(!place.choices.some(item => item.title === 'Walk from here'));
  assert.ok((await tap('map', MAP_PLACE)).text.includes('http://127.0.0.1:4179/#map?listing=' + MAP_PLACE));
  assert.match((await tap('open', CENTRE)).text, /Source: NEA Hawker Centres Directory, recorded 2026-12-16\. Listed by the National Environment Agency/);
  const outside = await ask({kind: 'location', longitude: PINS.outside[0], latitude: PINS.outside[1]});
  assert.match(outside.text, /outside the area this directory covers/);
  assert.doesNotMatch(JSON.stringify(chat.outgoing), /[Ff]ictional|Common Loaf/, 'No fictional record in the real chat');
  await chat.close();
}

/** The real command, as a person starts it. An import loop once left it waiting forever while every other check passed. */
async function checkDev(edition) {
  // A private root of its own, so the check never opens this computer's real records.
  const kept = mkdtempSync(join(tmpdir(), 'msme-private-'));
  const child = spawn(process.execPath, ['scripts/dev.mjs'], {cwd: root, env: {...process.env, PORT: '0', MSME_PRIVATE_ROOT: kept}, stdio: ['ignore', 'pipe', 'inherit']});
  try {
    const url = await new Promise((done, fail) => {
      let text = '';
      child.once('exit', code => fail(Error('npm run dev stopped with code ' + code)));
      child.stdout.on('data', part => { text += part; const found = /(http:\/\/127\.0\.0\.1:\d+) · Local edition/.exec(text);
        if (found) { assert.ok(text.includes(edition.digest), 'Dev serves the same digest'); done(found[1]); } });
    });
    assert.equal((await fetch(url + '/')).status, 200);
    // The chat and the agent tools answer on the same port, for the same edition.
    const chat = await (await fetch(url + '/chat/state')).json();
    assert.ok(chat.edition.endsWith(edition.digest.slice(0, 12)), 'Chat reads the same digest');
    const call = {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'get_poi', arguments: {id: CENTRE}}})};
    assert.equal((await (await fetch(url + '/mcp', call)).json()).result.structuredContent.edition.digest, edition.digest);
    // The private deal has its own routes. The agent tools on this port do not offer it.
    assert.equal((await (await fetch(url + '/deal/state')).json()).saved, true);
    assert.equal(chat.kept, true, 'Plain npm run dev keeps the chat records');
    const offered = await (await fetch(url + '/mcp', {...call, body: JSON.stringify({jsonrpc: '2.0', id: 2, method: 'tools/list', params: {}})})).json();
    assert.deepEqual(offered.result.tools.map(tool => tool.name), mcpTools().map(tool => tool.name), 'Dev offers the registered agent tools');
    assert.ok(!JSON.stringify(offered).includes('deal'), 'No agent tool reads the deal');
    assert.equal((await fetch(url + '/', {method: 'POST'})).status, 405, 'The site itself stays read-only');
    assert.equal((await fetch(url + '/chat/send', {...call, headers: {...call.headers, Origin: 'http://127.0.0.1:1'}})).status, 403);
  } finally { child.removeAllListeners('exit'); child.kill('SIGTERM'); if (child.exitCode === null) await once(child, 'exit'); rmSync(kept, {recursive: true, force: true}); }
}

if (process.argv[1]?.endsWith('edition-local.mjs')) {
  const edition = await openLocal();
  if (edition) {
    const [answers] = await Promise.all([checkParity(edition, await bindDirectory(edition)), checkDev(edition)]);
    checkFacts(answers);
    await checkChat(edition, answers);
    const {submitted} = hostOf(edition);
    console.log('Local edition ' + edition.day + ' ' + edition.digest.slice(0, 12) + ': ' + QUESTIONS.length + ' questions agree across chat, MCP and the command line, and npm run dev serves the same digest. ' + submitted + ' submitted launches, no fictional record.');
  }
}
