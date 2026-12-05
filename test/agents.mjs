import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {board} from '../src/launches.mjs';
import {READ_ONLY_ANNOTATIONS} from '../src/routes.mjs';

execFileSync(process.execPath, [
  '--test',
  'test/daily-rebuild.test.mjs',
  'test/mcp-parity.test.mjs',
  'test/mcp-http.test.mjs',
], {cwd: root, stdio: 'inherit'});

prepareOwners();
const snapshot = await snapshotFor(true);

for (const requested of ['2026-07-28', '2025-11-25', '2024-11-05']) {
  const init = spawnSync(process.execPath, ['scripts/mcp.mjs', '--sample'], {
    cwd: root,
    encoding: 'utf8',
    input: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {protocolVersion: requested, capabilities: {}, clientInfo: {name: 'launch-check', version: '1.0'}},
    }) + '\n',
  });
  assert.equal(init.status, 0);
  const parsed = JSON.parse(init.stdout.trim());
  assert.equal(parsed.result.protocolVersion, requested);
  assert.equal(parsed.result.serverInfo.version, '0.2.0');
}

const client = new Client({name: 'launch-check', version: '1.0'});
try {
  await client.connect(new StdioClientTransport({command: process.execPath, args: ['scripts/mcp.mjs', '--sample'], cwd: root}));
  const {tools} = await client.listTools();
  assert.equal(tools.length, 3);
  for (const tool of tools) assert.deepEqual(tool.annotations, READ_ONLY_ANNOTATIONS);

  const response = await client.callTool({name: 'query_launch_directory', arguments: {route: '@today'}});
  assert.deepEqual(JSON.parse(response.content[0].text).native, board(snapshot.listings, snapshot.day));
  assert.deepEqual(response.structuredContent.native, board(snapshot.listings, snapshot.day));

  const phraseRes = await client.callTool({
    name: 'query_launch_directory',
    arguments: {route: '#directory', phrase: 'food & drink in tiong bahru'},
  });
  assert.deepEqual(phraseRes.structuredContent.native.map(r => r.id), ['common-loaf']);

  const listingRes = await client.callTool({name: 'get_launch_listing', arguments: {slug: 'common-loaf', radiusKm: 20}});
  assert.equal(listingRes.structuredContent.native.listing.id, 'common-loaf');
  assert.equal(listingRes.structuredContent.native.walks[0].toSlug, 'paper-harbour');

  const areasRes = await client.callTool({name: 'list_planning_areas', arguments: {region: 'EAST REGION'}});
  assert.equal(areasRes.structuredContent.native.ok, true);
  assert.ok(areasRes.structuredContent.native.areas.some(a => a.name === 'Bedok'));

  const {resources} = await client.listResources();
  assert.equal(resources.length, 2);
  const readInfo = await client.readResource({uri: 'msme://edition/info'});
  assert.equal(JSON.parse(readInfo.contents[0].text).edition, 'sample');

  const {prompts} = await client.listPrompts();
  assert.equal(prompts.length, 1);
  const prompt = await client.getPrompt({name: 'discover_openings', arguments: {area: 'Tiong Bahru'}});
  assert.equal(prompt.messages.length, 1);

  const refused = await client.callTool({name: 'query_launch_directory', arguments: {route: '/launch'}});
  assert.equal(JSON.parse(refused.content[0].text).native.reason, 'concierge-only');
  assert.equal(refused.isError, true);
  console.log('MCP stdio, HTTP, resources, prompts, parity, and manifest checks passed');
} finally {
  await client.close();
}
