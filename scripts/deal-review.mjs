// The buyer's private deal review over one dossier file: the panel's Deal tab in npm run dev, and an optional MCP server. Nothing leaves the computer.
import {randomUUID} from 'node:crypto';
import {existsSync, readFileSync, realpathSync} from 'node:fs';
import {open, readFile, rename, rm} from 'node:fs/promises';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {brief, changeDeal, compareOptions, dealTools, readDeal, readTool, reprice, reviewEvidence} from '../src/deal-review.mjs';
import {CONDITIONS, ISSUERS, KINDS, assess} from '../src/deal-evidence.mjs';
import {modelEconomics} from '../src/deal-model.mjs';
import {root} from './owners.mjs';

const KEEP = 20, MAX_BODY = 262_144;
const today = () => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Singapore'});
const fail = (code, message) => { throw Object.assign(Error(message), {code}); };
export const sampleDeal = () => readDeal(JSON.parse(readFileSync(join(root, 'data', 'sample-deal.json'), 'utf8')));
export function blankDeal() {
  const deal = sampleDeal(), units = {low: 0, base: 0, high: 0};
  return readDeal({...deal, id: 'deal-' + randomUUID().slice(0, 8), revision: 1, name: 'New deal', sample: false, askingCents: 0, evidence: [],
    channels: [{...deal.channels[0], id: 'main', name: 'Main channel', priceCents: 0, unitCostCents: 0, feeBp: 0, unitsPerDay: units}], fixed: [{id: 'rent', name: 'Rent', monthlyCents: 0, steps: []}]});
}

function dossierPath(filename) {
  if (typeof filename !== 'string' || !isAbsolute(filename) || !filename.endsWith('.json')) fail('dossier-path', 'Give the dossier an absolute path ending in .json.');
  const folder = dirname(filename);
  if (!existsSync(folder)) fail('dossier-path', 'The folder for the dossier does not exist.');
  const full = join(realpathSync(folder), filename.slice(folder.length).replace(/^[/\\]+/, '')), inside = relative(realpathSync(root), full);
  if (!inside.startsWith('..') && !isAbsolute(inside)) fail('dossier-path', 'Keep the dossier outside this repository, so it cannot be committed.');
  return full;
}
async function writePrivate(filename, value, flags = 'wx') {
  const file = await open(filename, flags, 0o600);
  try { await file.writeFile(JSON.stringify(value, null, 1) + '\n'); await file.sync(); } finally { await file.close(); }
}

/** One file holds the current revision and up to twenty earlier ones. Without a path the review stays in memory. create: false leaves the file out until the first save. */
export async function openDossier(filename = null, {start = blankDeal, create = true} = {}) {
  if (filename === null) {
    let kept = {current: start(), earlier: []};
    return {saved: false, read: async () => kept, write: async (deal, before) => { kept = {current: deal, earlier: [...kept.earlier, before].slice(-KEEP)}; return kept; }};
  }
  const path = dossierPath(filename);
  let unwritten = !create && !existsSync(path) ? {current: start(), earlier: []} : null;
  const read = async () => {
    if (unwritten && !existsSync(path)) return unwritten;
    let value;
    try { value = JSON.parse(await readFile(path, 'utf8')); } catch (error) { if (error.code === 'ENOENT') throw error; fail('dossier-damaged', 'The dossier file could not be read. It has not been changed.'); }
    if (!value || !Array.isArray(value.earlier) || Object.keys(value).sort().join() !== 'current,earlier') fail('dossier-damaged', 'This is not a deal dossier. It has not been changed.');
    return {current: readDeal(value.current), earlier: value.earlier.map(readDeal)};
  };
  if (create && !existsSync(path)) await writePrivate(path, {current: start(), earlier: []});
  await read();
  return {saved: true, read, async write(deal, before) {
    // The lock file makes the check and the replacement one step for every process that uses this dossier.
    const lock = path + '.lock', next = path + '.' + randomUUID() + '.tmp';
    const held = await open(lock, 'wx', 0o600).catch(error => error.code === 'EEXIST' ? fail('dossier-busy', 'Another window is saving this dossier. If none is open, delete ' + lock + '.') : Promise.reject(error));
    try {
      const now = await read();
      if (now.current.revision !== before.revision) fail('stale-revision', 'This deal is now at revision ' + now.current.revision + '.');
      const value = {current: deal, earlier: [...now.earlier, before].slice(-KEEP)};
      await writePrivate(next, value); await rename(next, path); unwritten = null;
      return value;
    } finally { await held.close(); await rm(next, {force: true}); await rm(lock, {force: true}); }
  }};
}

/** Stands in for a dossier that could not be opened, so the tab gives the reason and never an empty deal. */
export const closedDossier = error => { const refuse = async () => { throw error; }; return {saved: true, read: refuse, write: refuse}; };

function view({current: deal, earlier}, saved) {
  return {deal, saved, economics: modelEconomics(deal), assessment: assess(deal), options: compareOptions(deal), evidence: reviewEvidence(deal, {everything: true}).evidence, brief: brief(deal, today()),
    last: earlier.length ? reprice(earlier.at(-1), deal) : null, labels: {issuers: ISSUERS, kinds: KINDS, conditions: Object.fromEntries(Object.entries(CONDITIONS).map(([id, row]) => [id, row.name]))}};
}

/** The form behind the panel's Deal tab, under /deal/. It accepts only the page's own origin and JSON bodies, and makes no request of its own. */
export function dealRoutes(own) {
  // The example is a separate review in memory. Opening it never touches the deal, and closing it brings the deal back.
  let example = null;
  const shown = async () => { const from = example ?? own; return {...view(await from.read(), from.saved), example: Boolean(example)}; };
  // A window left on the other review must not save into this one.
  const current = async body => {
    if (Boolean(body.example) !== Boolean(example)) fail('stale-revision', example ? 'The example is open in another window.' : 'The example has been closed.');
    return (await (example ?? own).read()).current;
  };
  const actions = {
    '/deal/save': async body => { const deal = await current(body); await (example ?? own).write(changeDeal(deal, body), deal); return shown(); },
    '/deal/try': async body => { const deal = await current(body); return {repriced: reprice(deal, changeDeal(deal, body))}; },
    '/deal/example': async ({open}) => { if (!open) example = null; else example ??= await openDossier(null, {start: sampleDeal}); return shown(); },
  };
  let work = Promise.resolve();
  return async (req, res) => {
    const origin = 'http://127.0.0.1:' + req.socket.localPort;
    const answer = (code, value) => res.writeHead(code, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}).end(JSON.stringify(value));
    if (req.headers.host !== origin.slice(7) || (req.headers.origin && req.headers.origin !== origin)) return res.writeHead(403).end();
    try {
      if (req.method === 'GET' && req.url === '/deal/state') return answer(200, await shown());
      if (req.method !== 'POST' || !Object.hasOwn(actions, req.url)) return res.writeHead(404).end();
      if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return answer(415, {error: 'Send JSON.'});
      const parts = []; let size = 0;
      for await (const part of req) { size += part.length; if (size > MAX_BODY) return answer(413, {error: 'That is too long.'}); parts.push(part); }
      const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
      const run = work.then(() => actions[req.url](body)); work = run.catch(() => {});
      return answer(200, await run);
    } catch (error) { return answer(error.code === 'stale-revision' ? 409 : 400, {error: error.message, code: error.code ?? null}); }
  };
}

/** The same reads for an MCP host. The file is read again on every call, so a saved change is seen at once. */
export async function dealDispatcher(dossier) {
  const {createMsmeMcpDispatcher} = await import('../src/mcp-protocol.mjs');
  return createMsmeMcpDispatcher({callTool: async (name, args) => readTool((await dossier.read()).current, name, args), readResource: () => null, getPrompt: () => null},
    {tools: dealTools, resources: [], prompts: [], name: 'msme-launch-deal', instructions: 'Read-only view of one private acquisition dossier on this computer. Private notes are withheld. Only the buyer can change the dossier, in the local form.'});
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const flag = name => process.argv.find(arg => arg.startsWith('--' + name + '='))?.slice(name.length + 3);
  try {
    const known = /^--(?:sample|mcp|dossier=.+)$/, odd = process.argv.slice(2).find(arg => !known.test(arg));
    if (odd) fail('usage', 'Unknown option: ' + odd);
    const sample = process.argv.includes('--sample'), file = flag('dossier') ?? null;
    if (sample && file) fail('usage', 'Use --sample or --dossier, not both.');
    if (!process.argv.includes('--mcp')) fail('usage', 'Deal review is now the Deal tab of the local site. Run npm run dev, then open Listings and choose Deal. To let an MCP host read it, add --mcp here.');
    if (!sample && !file) fail('usage', 'Name a dossier with --dossier=/private/deal.json, or use --sample.');
    const dossier = await openDossier(file, {start: sample ? sampleDeal : blankDeal});
    const {StdioServerTransport} = await import('@modelcontextprotocol/sdk/server/stdio.js');
    const dispatcher = await dealDispatcher(dossier), transport = new StdioServerTransport();
    transport.onmessage = async message => { const reply = await dispatcher.handleMessage(message); if (reply !== null) await transport.send(reply); };
    await transport.start();
  } catch (error) { console.error(error.message); process.exit(1); }
}
