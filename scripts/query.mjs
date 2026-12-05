import {prepareOwners} from './owners.mjs';
import {snapshotFor} from './snapshot.mjs';
import {bindDirectory} from './gateway.mjs';

function parseCli(argv) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--sample') { flags.sample = true; continue; }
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

prepareOwners();
const {flags, positionals} = parseCli(process.argv.slice(2));
const api = await bindDirectory(await snapshotFor(Boolean(flags.sample)));
const [route, value] = positionals;

let result;
if (!route && !Object.keys(flags).some(k => k !== 'sample')) {
  result = api.discover();
} else {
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
  for (const key of ['area', 'category', 'since', 'query', 'phrase', 'sort']) {
    if (flags[key] !== undefined && input[key] === undefined) input[key] = flags[key];
  }
  result = await api.invoke(chosenRoute, input);
}

console.log(JSON.stringify(result, null, 2));
if (result.ok === false || result.native?.ok === false) process.exitCode = 1;
