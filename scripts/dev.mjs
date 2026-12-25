import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {assertDevCheckout} from 'agentic-os/dev-release';
import {devConfigPath, loadDevConfig, parseDevArgs, saveDevConfig} from '../src/dev-config.mjs';

export async function serveDev({venues = null} = {}, port = 4179) {
  const {serve} = await import('./serve.mjs');
  return serve({venues, port, dev: true});
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  let requested;
  try { requested = parseDevArgs(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exit(1); }
  const root = fileURLToPath(new URL('..', import.meta.url));
  const checkout = assertDevCheckout(root);
  const path = devConfigPath(root);
  console.log('Dev checkout: ' + checkout.path + ' @ ' + checkout.revision + (checkout.dirty ? ' (modified)' : ''));
  const options = requested.venues ? requested : loadDevConfig(path);
  const {url} = await serveDev(options, Number(process.env.PORT ?? 4179)).catch(error => {
    if (error.code !== 'agentic-data-unavailable') throw error;
    console.error(error.message); process.exit(1);
  });
  if (options.configure) saveDevConfig(path, options.venues);
  if (options.venues) console.log('Open venue map: ' + url + '/#map');
}
