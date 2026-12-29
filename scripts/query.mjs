import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localEdition} from './edition.mjs';
import {bindDirectory} from './gateway.mjs';
import {prepareOwners} from './owners.mjs';
import {decorateEditionEnvelope} from '../src/agent-tools.mjs';
import {refuseRemoved} from '../src/removed-switches.mjs';

function parseCli(argv) {
  refuseRemoved(argv);
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      const key = eq > 0 ? arg.slice(2, eq) : arg.slice(2);
      const val = eq > 0 ? arg.slice(eq + 1) : argv[++i];
      flags[key] = val;
      continue;
    }
    positionals.push(arg);
  }
  return {flags, positionals};
}

/** `compose` returns the edition to read. The command always uses the local one. Tests pass their fixture. */
export async function runQuery(argv, {compose = localEdition} = {}) {
  const {flags, positionals} = parseCli(argv);
  prepareOwners();
  const snapshot = await compose();
  const api = await bindDirectory(snapshot);
  const [route, value] = positionals;
  if (!route && Object.keys(flags).length === 0) return api.discover();
  const chosenRoute = route || (flags.slug ? '#listing' : flags.region || flags.point ? '#planning-areas' : flags.day ? '@today' : '#directory');
  const input = {};
  if (chosenRoute === '@today' && (flags.day ?? value)) input.day = flags.day ?? value;
  if (chosenRoute === '#category' && (flags.category ?? value)) input.category = flags.category ?? value;
  if (chosenRoute === '#directory' && value && !flags.phrase && !flags.query) input.phrase = value;
  if (chosenRoute === '#listing') {
    if (flags.slug ?? value) input.slug = flags.slug ?? value;
    if (flags.radius !== undefined) input.radiusKm = Number(flags.radius);
  }
  if (chosenRoute === '#planning-areas') {
    if (flags.region) input.region = flags.region;
    if (flags.area) input.area = flags.area;
    if (flags.query ?? value) input.query = flags.query ?? value;
    if (flags.point) input.point = flags.point.split(',').map(Number);
    if (flags.limit !== undefined) input.nearestLimit = Number(flags.limit);
  }
  if (chosenRoute === '#journeys') {
    if (flags.slug ?? value) input.slug = flags.slug ?? value;
    if (flags.category) { input.categories = [flags.category]; delete flags.category; }
    if (flags.minutes !== undefined) input.maxMinutes = Number(flags.minutes);
    if (flags.stairs !== undefined) input.avoidStairs = flags.stairs === 'avoid';
    if (flags.basis) input.basis = flags.basis;
  }
  if (chosenRoute === '#places') {
    if (flags.point) input.point = flags.point.split(',').map(Number);
    if (flags.limit !== undefined) input.limit = Number(flags.limit);
    if (value && !flags.phrase) input.phrase = value;
  }
  if (chosenRoute === '#place' && (flags.id ?? value)) input.id = flags.id ?? value;
  if (chosenRoute === '#compare' && (flags.ids ?? value)) input.ids = (flags.ids ?? value).split(',');
  if (chosenRoute === '#coverage' && value && !flags.area) input.area = value;
  for (const key of ['area', 'category', 'since', 'query', 'phrase', 'sort']) {
    if (flags[key] !== undefined && input[key] === undefined) input[key] = flags[key];
  }
  const raw = await api.invoke(chosenRoute, input);
  return chosenRoute === '#planning-areas' ? raw : decorateEditionEnvelope(raw, snapshot);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const result = await runQuery(process.argv.slice(2));
    console.log(JSON.stringify(result, null, 2));
    if (result.ok === false || result.native?.ok === false) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
