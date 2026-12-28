// The saved local preview: which private files this computer adds. The dev command, chat and agent tools read the same setting.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {VENUE_FILE_REMOVED, refuseRemoved} from './removed-switches.mjs';

/** inputs is null when the command names nothing, so the saved setting applies. */
export function parseDevArgs(args, cwd = process.cwd()) {
  refuseRemoved(args);
  const stores = args.filter(arg => /^--store(?:=|$)/.test(arg));
  if (stores.length > 1 || stores.some(arg => arg.length <= 8)) throw Error('Use one --store=/absolute/private/folder to keep the chat records.');
  const dossiers = args.filter(arg => /^--dossier(?:=|$)/.test(arg));
  if (dossiers.length > 1 || dossiers.some(arg => arg.length <= 10)) throw Error('Use one --dossier=/absolute/private/deal.json to open your own deal.');
  // Only this run uses these private files. --configure does not remember them.
  const own = {...(stores.length ? {store: stores[0].slice(8)} : {}), ...(dossiers.length ? {dossier: dossiers[0].slice(10)} : {})};
  if (args.includes('--unsaved')) {
    if (stores.length || dossiers.length) throw Error('Use --unsaved alone, or name the files to keep.');
    own.unsaved = true;
  }
  const named = args.filter(arg => arg !== '--unsaved' && !stores.includes(arg) && !dossiers.includes(arg));
  const configure = named[0] === '--configure', given = configure ? named.slice(1) : named;
  const streets = given.filter(arg => arg.startsWith('--streets='));
  if (streets.length > 1 || streets[0] === '--streets=') throw Error('Use one --streets=compiled-network.json.');
  const file = given.find(arg => !arg.startsWith('--'));
  if (file) throw Error(file + ' was not opened. ' + VENUE_FILE_REMOVED);
  const unknown = given.find(arg => arg !== '--shared' && !arg.startsWith('--streets='));
  if (unknown) throw Error('Unknown option ' + unknown + '. Use --streets=compiled-network.json, --store=/absolute/private/folder, --dossier=/absolute/private/deal.json, --unsaved, or no option.');
  if (!given.length && !configure) return {inputs: null, configure, ...own};
  return {inputs: streets.length ? {streets: resolve(cwd, streets[0].slice(10))} : {}, configure, ...own};
}

export function devConfigPath(root) {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    {cwd: root, encoding: 'utf8'}).trim();
  return join(dirname(common), '.cache', 'msme-dev.json');
}

/** The file keeps its first format, so a setting saved by an earlier version still loads. */
export function loadDevConfig(path) {
  if (!existsSync(path)) return {};
  const {venues} = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(venues) || !venues.every(value => typeof value === 'string'))
    throw Error('Invalid local dev configuration. Run npm run dev -- --configure --shared to start again.');
  if (venues[0] !== '--shared') throw Error('The saved local preview names its own venue file. ' + VENUE_FILE_REMOVED.replace('then run npm run dev', 'then run npm run dev -- --configure --shared'));
  return parseDevArgs(venues).inputs;
}

export function saveDevConfig(path, {streets} = {}) {
  mkdirSync(dirname(path), {recursive: true, mode: 0o700});
  const temp = path + '.' + process.pid;
  writeFileSync(temp, JSON.stringify({venues: ['--shared', ...(streets ? ['--streets=' + streets] : [])]}, null, 2) + '\n', {mode: 0o600});
  renameSync(temp, path);
}
