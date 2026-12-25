// The saved local preview: which private files this computer adds. The dev command, chat and agent tools read the same setting.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';

export function parseDevArgs(args, cwd = process.cwd()) {
  if (args.includes('--sample')) throw Error('--sample was removed. There is one edition, and fictional businesses load only in automated tests. Run npm run dev.');
  const configure = args[0] === '--configure';
  const given = configure ? args.slice(1) : args;
  const streets = given.filter(arg => arg.startsWith('--streets='));
  if (streets.length > 1 || streets[0] === '--streets=') throw Error('Use one --streets=compiled-network.json.');
  const extra = streets.map(arg => '--streets=' + resolve(cwd, arg.slice(10)));
  const input = given.filter(arg => !arg.startsWith('--streets='));
  if (input.length === 1 && input[0] === '--shared') return {venues: ['--shared', ...extra], configure};
  if (!given.length && !configure) return {};
  const [centre, ...options] = input;
  const transit = options.at(-1);
  if (!centre || centre.startsWith('--') || options.length > 2 || !/^--(rail|gtfs)=.+$/.test(transit ?? '') ||
      (options.length === 2 && options[0].startsWith('--') && !/^--stalls=.+$/.test(options[0])))
    throw Error('A transit source is required. Run npm run dev -- --configure centres.geojson [manifest.json | --stalls=acra.json] --rail=exits.geojson, or use --gtfs=feed.json.');
  const venues = [centre, ...options].map(arg => {
    if (!arg.startsWith('--')) return resolve(cwd, arg);
    const split = arg.indexOf('=');
    return arg.slice(0, split + 1) + resolve(cwd, arg.slice(split + 1));
  });
  return {venues: [...venues, ...extra], configure};
}

export function devConfigPath(root) {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    {cwd: root, encoding: 'utf8'}).trim();
  return join(dirname(common), '.cache', 'msme-dev.json');
}

export function loadDevConfig(path) {
  if (!existsSync(path)) return {venues: ['--shared'], configure: false};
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
