// The buyer's private deal review over one dossier file: the panel's Deal tab in npm run dev, and an optional MCP server. Nothing leaves the computer.
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {brief, changeDeal, compareOptions, dealTools, readDeal, readTool, reprice, reviewEvidence} from '../src/deal-review.mjs';
import {CONDITIONS, ISSUERS, KINDS, assess} from '../src/deal-evidence.mjs';
import {modelEconomics} from '../src/deal-model.mjs';
import {currencyTable, databaseModule, root} from './owners.mjs';

const KEEP = 20, MAX_BODY = 262_144;
const today = () => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Singapore'});
const fail = (code, message) => { throw Object.assign(Error(message), {code}); };
export const sampleDeal = () => readDeal(JSON.parse(readFileSync(join(root, 'data', 'sample-deal.json'), 'utf8')));
export function blankDeal() {
  const deal = sampleDeal(), units = {low: 0, base: 0, high: 0};
  return readDeal({...deal, id: 'deal-' + randomUUID().slice(0, 8), revision: 1, name: 'New deal', sample: false, askingCents: 0, evidence: [],
    channels: [{...deal.channels[0], id: 'main', name: 'Main channel', priceCents: 0, unitCostCents: 0, feeBp: 0, unitsPerDay: units}], fixed: [{id: 'rent', name: 'Rent', monthlyCents: 0, steps: []}]});
}

// The shared file reports what went wrong. The buyer reads it in the words of a dossier.
const DOSSIER_ERRORS = {
  'revision-file-path': () => ['dossier-path', 'Give the dossier an absolute path ending in .json.'],
  'revision-file-folder': () => ['dossier-path', 'The folder for the dossier does not exist.'],
  'revision-file-inside': () => ['dossier-path', 'Keep the dossier outside this repository, so it cannot be committed.'],
  'revision-file-damaged': () => ['dossier-damaged', 'The dossier file could not be read. It has not been changed.'],
  'revision-file-foreign': () => ['dossier-damaged', 'This is not a deal dossier. It has not been changed.'],
  'revision-file-busy': error => ['dossier-busy', 'Another window is saving this dossier. If none is open, delete ' + error.lock + '.'],
  'stale-revision': error => ['stale-revision', 'This deal is now at revision ' + error.revision + '.'],
};
const inWords = run => async (...args) => {
  try { return await run(...args); }
  catch (error) { if (Object.hasOwn(DOSSIER_ERRORS, error.code)) fail(...DOSSIER_ERRORS[error.code](error)); throw error; }
};

/** One file holds the current revision and up to twenty earlier ones. Without a path the review stays in memory. create: false leaves the file out until the first save. */
export async function openDossier(filename = null, {start = blankDeal, create = true} = {}) {
  const {createRevisionMemory, openRevisionFile} = await databaseModule('revision-file');
  const kept = filename === null ? createRevisionMemory({start, keep: KEEP})
    : await inWords(openRevisionFile)(filename, {start, parse: readDeal, keep: KEEP, create, outside: [root]});
  return {saved: kept.saved, read: inWords(kept.read), write: inWords(kept.write)};
}

/** Stands in for a dossier that could not be opened, so the tab gives the reason and never an empty deal. */
export const closedDossier = error => { const refuse = async () => { throw error; }; return {saved: true, read: refuse, write: refuse}; };

function view({current: deal, earlier}, saved, currencies) {
  return {deal, saved, symbol: currencies[deal.currency].symbol, economics: modelEconomics(deal), assessment: assess(deal), options: compareOptions(deal), evidence: reviewEvidence(deal, {everything: true}).evidence, brief: brief(deal, today(), currencies),
    last: earlier.length ? reprice(earlier.at(-1), deal) : null, labels: {issuers: ISSUERS, kinds: KINDS, conditions: Object.fromEntries(Object.entries(CONDITIONS).map(([id, row]) => [id, row.name]))}};
}

/** The form behind the panel's Deal tab, under /deal/. It accepts only the page's own origin and JSON bodies, and makes no request of its own. */
export function dealRoutes(own) {
  // The example is a separate review in memory. Opening it never touches the deal, and closing it brings the deal back.
  let example = null;
  const shown = async () => { const from = example ?? own; return {...view(await from.read(), from.saved, await currencyTable()), example: Boolean(example)}; };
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
