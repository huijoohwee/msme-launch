import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {assertDevCheckout} from 'agentic-os/dev-release';

export function parseDevArgs(args, cwd = process.cwd()) {
  if (args.length === 1 && args[0] === '--sample') return {sample: true};
  const configure = args[0] === '--configure';
  const input = configure ? args.slice(1) : args;
  if (!input.length && !configure) return {};
  if (input.length < 2 || input.length > 3 || input[0].startsWith('--') ||
      !/^--(stalls|rail|gtfs)=.+/.test(input[1]) ||
      (input.length === 3 && (!input[1].startsWith('--stalls=') || !/^--(rail|gtfs)=.+/.test(input[2]))))
    throw Error('Use npm run dev -- --configure centres.geojson --stalls=acra.json --rail=exits.geojson, or --sample.');
  const venues = [resolve(cwd, input[0]), ...input.slice(1).map(arg => {
    const split = arg.indexOf('=');
    return arg.slice(0, split + 1) + resolve(cwd, arg.slice(split + 1));
  })];
  if (!venues.some(arg => /^--(rail|gtfs)=/.test(arg)))
    throw Error('A transit source is required for the dev preview.');
  return {venues, configure};
}

export function devConfigPath(root) {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    {cwd: root, encoding: 'utf8'}).trim();
  return join(dirname(common), '.cache', 'msme-dev.json');
}

export function loadDevConfig(path) {
  if (!existsSync(path)) throw Error('No local transit preview configured. Run npm run dev -- --configure centres.geojson --stalls=acra.json --rail=exits.geojson, or npm run dev -- --sample.');
  const config = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(config.venues) || !config.venues.every(v => typeof v === 'string'))
    throw Error('Invalid local dev configuration. Run npm run dev -- --configure with the reviewed inputs.');
  return parseDevArgs(config.venues);
}

export function saveDevConfig(path, venues) {
  mkdirSync(dirname(path), {recursive: true, mode: 0o700});
  const temp = path + '.' + process.pid;
  writeFileSync(temp, JSON.stringify({venues}, null, 2) + '\n', {mode: 0o600});
  renameSync(temp, path);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const checkout = assertDevCheckout(root);
  const path = devConfigPath(root);
  const requested = parseDevArgs(process.argv.slice(2));
  if (process.env.AGENTIC_OS_DEV_ROOT && requested.sample) throw Error('Managed Dev requires the configured transit edition.');
  console.log('Dev checkout: ' + checkout.path + ' @ ' + checkout.revision + (checkout.dirty ? ' (modified)' : ''));
  const options = requested.sample || requested.venues ? requested : loadDevConfig(path);
  const {serve} = await import('./serve.mjs');
  const {url} = await serve({sample: Boolean(options.sample), dev: Boolean(options.sample),
    venues: options.venues ?? null, port: Number(process.env.PORT ?? 4179)});
  if (options.configure) saveDevConfig(path, options.venues);
  if (options.venues) console.log('Open transit preview: ' + url + '/#transit');
}
