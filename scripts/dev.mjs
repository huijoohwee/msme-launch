import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {assertDevCheckout} from 'agentic-os/dev-release';
import {devConfigPath, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';

/** Serves the local edition as `npm run dev` does. Tests pass their own composed edition. */
export async function serveDev({local = null, inputs} = {}, port = 4179) {
  const {serve} = await import('./serve.mjs');
  if (!local) {
    const [{prepareOwners}, {localEdition}] = await Promise.all([import('./owners.mjs'), import('./edition.mjs')]);
    prepareOwners();
    local = await localEdition(inputs ? {inputs} : {});
  }
  return serve({local, port, dev: true});
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const stop = error => { console.error(error.message); process.exit(1); };
  let options;
  try { options = parseDevArgs(process.argv.slice(2)); } catch (error) { stop(error); }
  const root = fileURLToPath(new URL('..', import.meta.url));
  const checkout = assertDevCheckout(root);
  console.log('Dev checkout: ' + checkout.path + ' @ ' + checkout.revision + (checkout.dirty ? ' (modified)' : ''));
  const {url} = await serveDev({inputs: options.inputs}, Number(process.env.PORT ?? 4179)).catch(error => {
    if (error.code !== 'agentic-data-unavailable') throw error;
    stop(error);
  });
  if (options.configure) saveDevConfig(devConfigPath(root), options.inputs);
  console.log('Open venue map: ' + url + '/#map');
}
