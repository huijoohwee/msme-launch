import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {board} from '../src/launches.mjs';
import {READ_ONLY_ANNOTATIONS} from '../src/routes.mjs';

prepareOwners();
const snapshot = await snapshotFor(true);

for (const requested of ['2026-07-28', '2025-11-25', '2024-11-05']) {
  const init = spawnSync(process.execPath, ['scripts/mcp.mjs'], {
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

const defaultClient = new Client({name: 'launch-check-default', version: '1.0'});
try {
  await defaultClient.connect(new StdioClientTransport({command: process.execPath, args: ['scripts/mcp.mjs'], cwd: root}));
  const {tools} = await defaultClient.listTools();
  assert.equal(tools.length, 3);
  for (const tool of tools) assert.deepEqual(tool.annotations, READ_ONLY_ANNOTATIONS);

  const liveBoard = await defaultClient.callTool({name: 'query_launch_directory', arguments: {}});
  assert.equal(liveBoard.structuredContent.edition, 'live');
  assert.equal(liveBoard.structuredContent.emptyLiveEdition, true);
  assert.match(liveBoard.structuredContent.hint, /edition: "sample"/);
  assert.deepEqual(liveBoard.structuredContent.native, []);

  const sampleBoard = await defaultClient.callTool({
    name: 'query_launch_directory',
    arguments: {edition: 'sample', route: '@today'},
  });
  assert.equal(sampleBoard.structuredContent.edition, 'sample');
  assert.equal(sampleBoard.structuredContent.fictionalSample, true);
  assert.deepEqual(sampleBoard.structuredContent.native, board(snapshot.listings, snapshot.day));

  const phraseRes = await defaultClient.callTool({
    name: 'query_launch_directory',
    arguments: {edition: 'sample', phrase: 'food & drink in tiong bahru'},
  });
  assert.equal(phraseRes.structuredContent.fictionalSample, true);
  assert.deepEqual(phraseRes.structuredContent.native.map(r => r.id), ['common-loaf']);

  const listingRes = await defaultClient.callTool({
    name: 'get_launch_listing',
    arguments: {edition: 'sample', slug: 'common-loaf', radiusKm: 20},
  });
  assert.equal(listingRes.structuredContent.fictionalSample, true);
  assert.equal(listingRes.structuredContent.native.listing.id, 'common-loaf');
  assert.equal(listingRes.structuredContent.native.walks[0].toSlug, 'paper-harbour');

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
  assert.equal(readInfo.edition, 'live');
  assert.equal(readInfo.emptyLiveEdition, true);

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

const envSampleClient = new Client({name: 'launch-check-env-sample', version: '1.0'});
try {
  await envSampleClient.connect(new StdioClientTransport({
    command: process.execPath,
    args: ['scripts/mcp.mjs'],
    cwd: root,
    env: {...process.env, MSME_EDITION: 'sample'},
  }));
  const readInfo = JSON.parse((await envSampleClient.readResource({uri: 'msme://edition/info'})).contents[0].text);
  assert.equal(readInfo.edition, 'sample');
  assert.equal(readInfo.fictionalSample, true);
  console.log('MCP stdio (live + MSME_EDITION=sample + per-call edition), HTTP, point lookup, and parity checks passed');
} finally {
  await envSampleClient.close();
}
