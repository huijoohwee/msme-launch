import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {prepareOwners} from './owners.mjs';
import {snapshotFor} from './snapshot.mjs';
import {bindDirectory} from './gateway.mjs';
import {MODERN_PROTOCOL_VERSION, createMsmeMcpDispatcher} from '../src/mcp-protocol.mjs';
import {normalizeEdition} from '../src/routes.mjs';
import {startMcpHttpServer} from './mcp-http.mjs';

export {MODERN_PROTOCOL_VERSION};

export function parseMcpArgs(argv = process.argv.slice(2), env = process.env) {
  let edition = normalizeEdition(env.MSME_EDITION, 'live');
  let http = false;
  let host = env.MSME_MCP_HOST || '127.0.0.1';
  let port = Number(env.PORT ?? 4180);
  let profile = env.MSME_MCP_PROFILE || 'all';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--sample') edition = 'sample';
    else if (arg === '--live') edition = 'live';
    else if (arg === '--edition') edition = normalizeEdition(argv[++i], '');
    else if (arg.startsWith('--edition=')) edition = normalizeEdition(arg.slice(10), '');
    else if (arg === '--http' || arg === '--transport=http') http = true;
    else if (arg === '--stdio' || arg === '--transport=stdio') http = false;
    else if (arg === '--transport') {
      const mode = argv[++i];
      if (mode === 'http') http = true;
      else if (mode === 'stdio') http = false;
      else throw new Error(`Unsupported transport: ${mode}`);
    } else if (arg === '--host') host = String(argv[++i] ?? '');
    else if (arg.startsWith('--host=')) host = arg.slice(7);
    else if (arg === '--port') port = Number(argv[++i]);
    else if (arg.startsWith('--port=')) port = Number(arg.slice(7));
    else if (arg === '--profile') profile = String(argv[++i] ?? '');
    else if (arg.startsWith('--profile=')) profile = arg.slice(10);
    else throw new Error(`Unknown MCP flag: ${arg}`);
  }
  return {edition, sample: edition === 'sample', http, host, port, profile};
}

export async function createMcpRuntime({sample, edition, profile = 'all'} = {}) {
  prepareOwners();
  const resolvedEdition = edition !== undefined ? normalizeEdition(edition, 'live') : (sample ? 'sample' : 'live');
  const snapshot = await snapshotFor(resolvedEdition === 'sample');
  const api = await bindDirectory(snapshot);
  const dispatcher = createMsmeMcpDispatcher(api, {profile});
  return {snapshot, api, dispatcher};
}

export async function runMcpCli(argv = process.argv.slice(2)) {
  const options = parseMcpArgs(argv);
  const {snapshot, dispatcher} = await createMcpRuntime(options);

  if (options.http) {
    const listener = await startMcpHttpServer({
      dispatcher,
      snapshot,
      profile: options.profile,
      host: options.host,
      port: options.port,
    });
    console.log(JSON.stringify({
      ok: true,
      name: dispatcher.serverInfo.name,
      version: dispatcher.serverInfo.version,
      transport: 'streamable-http',
      url: listener.url,
      endpoint: `${listener.url}/mcp`,
      healthz: `${listener.url}/healthz`,
      edition: snapshot.sample ? 'sample' : 'live',
      day: snapshot.day,
      profile: options.profile,
    }));
    const shutdown = () => { listener.close().finally(() => process.exit(0)); };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    return listener;
  }

  const transport = new StdioServerTransport();
  transport.onmessage = async message => {
    const reply = await dispatcher.handleMessage(message);
    if (reply !== null) await transport.send(reply);
  };
  await transport.start();
  return transport;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await runMcpCli();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
