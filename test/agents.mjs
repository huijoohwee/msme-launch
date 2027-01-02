import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {board} from '../src/launches.mjs';
import {READ_ONLY_ANNOTATIONS} from '../src/agent-tools.mjs';

prepareOwners();
const snapshot = await fixtureEdition();

for (const requested of ['2026-07-28', '2025-11-25', '2024-11-05']) {
  const init = spawnSync(process.execPath, ['test/fixtures/mcp.mjs'], {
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
  assert.equal(parsed.result.serverInfo.version, '0.3.0');
}

const defaultClient = new Client({name: 'launch-check-default', version: '1.0'});
try {
  await defaultClient.connect(new StdioClientTransport({command: process.execPath, args: ['test/fixtures/mcp.mjs'], cwd: root}));
  const {tools} = await defaultClient.listTools();
  assert.equal(tools.length, 9);
  for (const tool of tools) assert.deepEqual(tool.annotations, READ_ONLY_ANNOTATIONS);

  const edition = {day: snapshot.day, digest: snapshot.digest};
  const today = await defaultClient.callTool({name: 'query_launch_directory', arguments: {route: '@today'}});
  assert.deepEqual([today.structuredContent.edition, today.structuredContent.fictionalSample], [edition, true]);
  assert.deepEqual(today.structuredContent.native, board(snapshot.listings, snapshot.day));

  const phraseRes = await defaultClient.callTool({name: 'query_launch_directory', arguments: {phrase: 'food & drink in tiong bahru'}});
  assert.deepEqual(phraseRes.structuredContent.native.map(r => r.id), ['common-loaf']);

  const listingRes = await defaultClient.callTool({name: 'get_launch_listing', arguments: {slug: 'common-loaf', radiusKm: 20}});
  assert.equal(listingRes.structuredContent.native.listing.id, 'common-loaf');
  assert.equal(listingRes.structuredContent.native.walks[0].toSlug, 'paper-harbour');

  await assert.rejects(defaultClient.callTool({name: 'query_launch_directory', arguments: {edition: 'sample'}}), /There is one edition/);

  const pointRes = await defaultClient.callTool({
    name: 'list_planning_areas',
    arguments: {point: [103.832, 1.284]},
  });
  assert.equal(pointRes.structuredContent.native.ok, true);
  assert.equal(pointRes.structuredContent.native.containingArea.id, 'sg-planning-area:bukit-merah');
  assert.equal(pointRes.structuredContent.native.containingArea.name, 'Bukit Merah');
  assert.equal(pointRes.structuredContent.native.containingArea.region, 'Central Region');

  const {resources} = await defaultClient.listResources();
  assert.equal(resources.length, 2);
  const readInfo = JSON.parse((await defaultClient.readResource({uri: 'msme://edition/info'})).contents[0].text);
  assert.deepEqual(readInfo.edition, edition);

  const {prompts} = await defaultClient.listPrompts();
  assert.equal(prompts.length, 1);
  const prompt = await defaultClient.getPrompt({name: 'discover_openings', arguments: {area: 'Tiong Bahru'}});
  assert.equal(prompt.messages.length, 1);

  const refused = await defaultClient.callTool({name: 'query_launch_directory', arguments: {route: '/launch'}});
  assert.equal(refused.structuredContent.native.reason, 'concierge-only');
  assert.equal(refused.isError, true);
} finally {
  await defaultClient.close();
}
console.log('MCP stdio, one edition, refused edition argument, point lookup and prompt checks passed');
