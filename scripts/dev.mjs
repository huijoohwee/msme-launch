import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {assertDevCheckout} from 'agentic-os/dev-release';
import {devConfigPath, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';

/** Serves the local edition as `npm run dev` does, with its chat, deal review and agent tools. Tests pass their own composed edition. */
export async function serveDev({local = null, inputs, saved = null, dossier = null} = {}, port = 4179) {
  const [{serve}, {localServices}] = await Promise.all([import('./serve.mjs'), import('./local-services.mjs')]);
  if (!local) {
    const [{prepareOwners}, {localEdition}] = await Promise.all([import('./owners.mjs'), import('./edition.mjs')]);
    prepareOwners();
    local = await localEdition(inputs ? {inputs} : {});
  }
  const services = localServices(local, {saved, dossier});
  return {...await serve({local, port, dev: true, services}), services};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const stop = error => { console.error(error.message); process.exit(1); };
  let options;
  try { options = parseDevArgs(process.argv.slice(2)); } catch (error) { stop(error); }
  const root = fileURLToPath(new URL('..', import.meta.url));
  const checkout = assertDevCheckout(root);
  console.log('Dev checkout: ' + checkout.path + ' @ ' + checkout.revision + (checkout.dirty ? ' (modified)' : ''));
  let saved = null;
  if (options.store) {
    const {openSavedChat, savedChatError} = await import('./place-chat.mjs');
    saved = await openSavedChat(options.store).catch(error => stop(Error(savedChatError(error))));
  }
  let dossier = null;
  if (options.dossier) {
    const {openDossier} = await import('./deal-review.mjs');
    dossier = await openDossier(options.dossier).catch(stop);
  }
  const {url, services} = await serveDev({inputs: options.inputs, saved, dossier}, Number(process.env.PORT ?? 4179)).catch(error => {
    if (error.code !== 'agentic-data-unavailable') throw error;
    stop(error);
  });
  if (options.configure) saveDevConfig(devConfigPath(root), options.inputs);
  // Let a chat turn in progress finish before the folder is released.
  if (saved) for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await services.close(); process.exit(0); });
  console.log('Agent tools: ' + url + '/mcp' + (saved ? ' · Chat records kept in ' + options.store : '') + (dossier ? ' · Deal saved in ' + options.dossier : ''));
  console.log('Open venue map: ' + url + '/#map');
}
