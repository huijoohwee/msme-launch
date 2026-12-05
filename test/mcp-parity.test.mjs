import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {MODERN_PROTOCOL_VERSION, createMsmeMcpDispatcher} from '../src/mcp-protocol.mjs';
import {READ_ONLY_ANNOTATIONS, SERVER_VERSION, mcpTools} from '../src/routes.mjs';
import {queryPlanningAreas} from '../src/planning-areas.mjs';
import {board, filterListings, sortListings} from '../src/launches.mjs';
import {phraseFilters} from '../src/phrase.mjs';

prepareOwners();
const sampleSnapshot = await snapshotFor(true);
const api = await bindDirectory(sampleSnapshot);
const dispatcher = createMsmeMcpDispatcher(api);

test('MCP server version, profiles, and read-only tool annotations match package metadata', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(SERVER_VERSION, pkg.version);
  assert.equal(dispatcher.serverInfo.version, pkg.version);
  assert.equal(mcpTools('all').length, 3);
  assert.deepEqual(mcpTools('directory').map(t => t.name), ['query_launch_directory', 'get_launch_listing']);
  assert.deepEqual(mcpTools('spatial').map(t => t.name), ['list_planning_areas']);
  assert.throws(() => mcpTools('unknown'), /Unsupported MCP tool profile/);
  for (const tool of mcpTools('all')) {
    assert.deepEqual(tool.annotations, READ_ONLY_ANNOTATIONS);
  }
});

test('query_launch_directory enforces alphabetical board order and full directory phrase/filter/sort parity', async () => {
  const todayCall = await dispatcher.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {name: 'query_launch_directory', arguments: {route: '@today'}},
  });
  assert.equal(todayCall.result.isError, false);
  assert.deepEqual(todayCall.result.structuredContent, JSON.parse(todayCall.result.content[0].text));
  assert.deepEqual(todayCall.result.structuredContent.native, board(sampleSnapshot.listings, sampleSnapshot.day));
  assert.doesNotMatch(todayCall.result.content[0].text, /\b(votes?|rank|totalCount)\b/i);

  const rejectedSort = await api.callTool('query_launch_directory', {route: '@today', sort: 'opened'});
  assert.equal(rejectedSort.native.ok, false);
  assert.equal(rejectedSort.native.reason, 'board-order-fixed');

  const labels = {
    categories: [...new Set(sampleSnapshot.listings.map(r => r.category))].sort(),
    areas: [...new Set(sampleSnapshot.listings.map(r => r.area))].sort(),
  };
  for (const phrase of ['food & drink in tiong bahru', 'RETAIL joo chiat', 'Moss']) {
    const parsed = phraseFilters(phrase, labels);
    const expected = filterListings(sortListings(sampleSnapshot.listings, 'name'), parsed);
    const got = await api.callTool('query_launch_directory', {route: '#directory', phrase, sort: 'name'});
    assert.deepEqual(got.native, expected, `phrase parity for "${phrase}"`);
  }

  const sinceFiltered = await api.callTool('query_launch_directory', {
    route: '#directory',
    area: 'Queenstown',
    category: 'Services',
    since: '2026-12-02',
    sort: 'opened',
  });
  assert.deepEqual(sinceFiltered.native.map(r => r.id), ['second-stitch']);

  const badSince = await api.callTool('query_launch_directory', {route: '#directory', since: '2026-12-99'});
  assert.equal(badSince.native.reason, 'invalid-date');

  const refused = await api.callTool('query_launch_directory', {route: '/launch'});
  assert.equal(refused.native.reason, 'concierge-only');
});

test('get_launch_listing returns consented details, nearby alternatives, and validated walking routes', async () => {
  const detail = await api.callTool('get_launch_listing', {slug: 'common-loaf', radiusKm: 20});
  assert.equal(detail.ok, true);
  assert.equal(detail.native.ok, true);
  assert.equal(detail.native.listing.id, 'common-loaf');
  assert.equal(detail.native.listing.reviewUrl, 'https://reviews.example/common-loaf');
  assert.match(detail.native.openStreetMapUrl, /^https:\/\/www\.openstreetmap\.org\//);
  assert.deepEqual(detail.native.alternatives.map(a => a.listing.id), ['little-mill']);
  assert.equal(detail.native.walks.length, 1);
  assert.equal(detail.native.walks[0].toSlug, 'paper-harbour');
  assert.equal(detail.native.walks[0].meters, 815.2);
  assert.match(detail.native.walkAttribution, /OpenStreetMap contributors/);

  const unlocated = await api.callTool('get_launch_listing', {slug: 'roving-repair'});
  assert.equal(unlocated.native.ok, true);
  assert.equal(unlocated.native.openStreetMapUrl, null);
  assert.deepEqual(unlocated.native.alternatives, []);

  assert.equal((await api.callTool('get_launch_listing', {slug: 'missing-shop'})).native.reason, 'listing-not-found');
  assert.equal((await api.callTool('get_launch_listing', {slug: 'BAD SLUG'})).native.reason, 'invalid-slug');
  assert.equal((await api.callTool('get_launch_listing', {slug: 'common-loaf', radiusKm: 99})).native.reason, 'invalid-radius');
});

test('list_planning_areas, resources, prompts, and CLI query preserve URA attribution and caveats', async () => {
  const allAreas = await api.callTool('list_planning_areas', {});
  assert.equal(allAreas.native.ok, true);
  assert.equal(allAreas.native.areas.length, 55);
  assert.equal(allAreas.native.regions.length, 5);
  assert.equal(allAreas.native.metadata.license, 'Singapore Open Data Licence');
  assert.match(allAreas.native.metadata.caveat, /Indicative planning-area boundaries/i);

  const central = await api.callTool('list_planning_areas', {region: 'Central Region', query: 'bukit'});
  assert.ok(central.native.areas.length >= 2);
  assert.ok(central.native.areas.every(a => a.region === 'Central Region'));

  const described = await api.callTool('list_planning_areas', {area: 'queenstown'});
  assert.equal(described.native.ok, true);
  assert.equal(described.native.area.name, 'Queenstown');

  const badCoords = await api.callTool('list_planning_areas', {point: [999, 1.3]});
  assert.equal(badCoords.native.ok, false);
  assert.equal(badCoords.native.reason, 'invalid-coordinates');

  const indexedPoint = queryPlanningAreas({
    boundaryIndex: {
      groups: ['Central Region'],
      metadata: allAreas.native.metadata,
      lookupPoint: () => ({id: 'sg-planning-area:bukit-merah', name: 'Bukit Merah', group: 'Central Region', centroid: [103.823, 1.275], bounds: [[103.799, 1.254], [103.852, 1.294]]}),
      nearest: () => [{id: 'sg-planning-area:bukit-merah', name: 'Bukit Merah', group: 'Central Region', centroid: [103.823, 1.275], bounds: [[103.799, 1.254], [103.852, 1.294]], distanceMeters: 1365.91, contains: true}],
    },
  }, {point: [103.832, 1.284], nearestLimit: 1});
  assert.equal(indexedPoint.ok, true);
  assert.equal(indexedPoint.containingArea.name, 'Bukit Merah');
  assert.equal(indexedPoint.nearestAreas[0].contains, true);

  const editionRes = await dispatcher.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'resources/read',
    params: {uri: 'msme://edition/info'},
  });
  const editionInfo = JSON.parse(editionRes.result.contents[0].text);
  assert.equal(editionInfo.edition, 'sample');
  assert.equal(editionInfo.invariants.publicCounts, false);
  assert.equal('listingsCount' in editionInfo, false);

  const modernDiscover = await dispatcher.handleMessage({
    jsonrpc: '2.0',
    id: 3,
    method: 'server/discover',
    params: {
      _meta: {
        'io.modelcontextprotocol/protocolVersion': MODERN_PROTOCOL_VERSION,
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    },
  });
  assert.equal(modernDiscover.result.resultType, 'complete');
  assert.ok(modernDiscover.result.supportedVersions.includes(MODERN_PROTOCOL_VERSION));

  const promptReply = await dispatcher.handleMessage({
    jsonrpc: '2.0',
    id: 4,
    method: 'prompts/get',
    params: {name: 'discover_openings', arguments: {area: 'Tiong Bahru', category: 'Food & drink'}},
  });
  assert.match(promptReply.result.messages[0].content.text, /Tiong Bahru/);

  const cliOut = JSON.parse(execFileSync(process.execPath, [
    'scripts/query.mjs', '--sample', '#directory', '--phrase=food & drink in tiong bahru', '--sort=name',
  ], {cwd: root, encoding: 'utf8'}));
  assert.deepEqual(cliOut.native.map(r => r.id), ['common-loaf']);
});

test('portable skill and plugin/registry manifests satisfy line, byte, and schema budgets', () => {
  const skillPath = join(root, 'skills/msme-launch/SKILL.md');
  const skill = readFileSync(skillPath, 'utf8');
  assert.ok(Buffer.byteLength(skill, 'utf8') < 8192, 'SKILL.md must stay under 8,192 bytes');
  const lines = skill.trimEnd().split('\n');
  assert.ok(lines.length <= 120, 'SKILL.md must stay at or below 120 lines');
  for (const line of lines) assert.ok([...line].length <= 120, `SKILL.md line exceeds 120 chars: ${line}`);
  const fm = skill.match(/^---\nname: msme-launch\ndescription: >-\n((?:  .+\n)+)---\n/u);
  assert.ok(fm, 'SKILL.md must start with strict 2-key YAML frontmatter');
  assert.ok(fm[1].trim().replace(/\s+/gu, ' ').length <= 1024);
  assert.doesNotMatch(skill, /\.\.\//);

  const serverManifest = JSON.parse(readFileSync(join(root, 'server.json'), 'utf8'));
  assert.equal(serverManifest.version, SERVER_VERSION);
  assert.equal(serverManifest.packages[0].transport.type, 'stdio');
  assert.equal(serverManifest.remotes[0].type, 'streamable-http');
  assert.match(serverManifest.remotes[0].url, /\/mcp$/);

  for (const rel of [
    'plugins/msme-launch/plugin.json',
    'plugins/msme-launch/mcp_config.json',
    '.claude-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    '.mcp.json',
  ]) {
    const full = join(root, rel);
    assert.equal(existsSync(full), true, `missing manifest ${rel}`);
    const parsed = JSON.parse(readFileSync(full, 'utf8'));
    assert.equal(typeof parsed, 'object');
  }
});
