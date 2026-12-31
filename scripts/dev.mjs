import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {assertDevCheckout} from 'agentic-os/dev-release';
import {devConfigPath, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';

/** Serves the local edition as `npm run dev` does, with its chat, deal review, prospects and agent tools. Tests pass their own composed edition. */
export async function serveDev({local = null, inputs, saved = null, dossier = null, chatNote = null, prospects = null} = {}, port = 4179) {
  const [{serve}, {localServices}] = await Promise.all([import('./serve.mjs'), import('./local-services.mjs')]);
  if (!local) {
    const [{prepareOwners}, {localEdition}] = await Promise.all([import('./owners.mjs'), import('./edition.mjs')]);
    prepareOwners();
    local = await localEdition(inputs ? {inputs} : {});
  }
  const services = localServices(local, {saved, dossier, chatNote, prospects});
  return {...await serve({local, port, dev: true, services}), services};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const stop = error => { console.error(error.message); process.exit(1); };
  let options;
  try { options = parseDevArgs(process.argv.slice(2)); } catch (error) { stop(error); }
  const root = fileURLToPath(new URL('..', import.meta.url));
  const checkout = assertDevCheckout(root);
  console.log('Dev checkout: ' + checkout.path + ' @ ' + checkout.revision + (checkout.dirty ? ' (modified)' : ''));
  const {openRecords} = await import('./private-records.mjs');
  const {saved, dossier, chatNote, prospects, lines} = await openRecords(options, {checkout: root}).catch(stop);
  const port = Number(process.env.PORT ?? 4179);
  const {url, services} = await serveDev({inputs: options.inputs, saved, dossier, chatNote, prospects}, port).catch(error => {
    if (error.code !== 'agentic-data-unavailable') throw error;
    stop(error);
  });
  if (options.configure) saveDevConfig(devConfigPath(root), options.inputs);
  // Let a chat turn in progress finish before the folder is released.
  if (saved) for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await services.close(); process.exit(0); });
  for (const line of ['Agent tools: ' + url + '/mcp', ...lines]) console.log(line);
  console.log('Open venue map: ' + url + '/#map');
  // Only the usual port cleans up. A preview started before this version leaves no note, and it would hold that port.
  if (port === 4179) {
    const {DEV_CACHE, removeOldPreviews} = await import('./serve.mjs');
    const removed = await removeOldPreviews(DEV_CACHE).catch(error => console.error('Old previews were not removed: ' + error.message));
    if (removed) console.log('Removed ' + removed + ' old preview' + (removed === 1 ? '' : 's'));
  }
}
