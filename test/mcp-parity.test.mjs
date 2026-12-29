import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {prepareOwners, root} from '../scripts/owners.mjs';
import {emptyEdition, fixtureEdition} from './fixtures/edition.mjs';
import {bindDirectory} from '../scripts/gateway.mjs';
import {createMcpRuntime, parseMcpArgs} from '../scripts/mcp.mjs';
import {runQuery} from '../scripts/query.mjs';
import {MODERN_PROTOCOL_VERSION, createMsmeMcpDispatcher} from '../src/mcp-protocol.mjs';
import {READ_ONLY_ANNOTATIONS, SERVER_VERSION, mcpTools} from '../src/agent-tools.mjs';
import {board, filterListings, sortListings} from '../src/launches.mjs';
import {phraseFilters} from '../src/phrase.mjs';
import {queryPlanningAreas, planningAreasResourcePayload} from '../src/planning-areas.mjs';

prepareOwners();
const sampleSnapshot = await fixtureEdition();
const api = await bindDirectory(sampleSnapshot);
const dispatcher = createMsmeMcpDispatcher(api);

test('MCP server version, profiles, and read-only tool annotations match package metadata', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(SERVER_VERSION, pkg.version);
  assert.equal(dispatcher.serverInfo.version, pkg.version);
  assert.equal(mcpTools('all').length, 8);
  assert.deepEqual(mcpTools('directory').map(t => t.name), ['query_launch_directory', 'get_launch_listing', 'list_listing_journeys']);
  assert.deepEqual(mcpTools('spatial').map(t => t.name), ['list_planning_areas']);
  assert.deepEqual(mcpTools('places').map(t => t.name),
    ['search_pois', 'get_poi', 'compare_pois', 'inspect_coverage', 'list_listing_journeys']);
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

  const livePoint = await api.callTool('list_planning_areas', {point: [103.832, 1.284], nearestLimit: 5});
  assert.equal(livePoint.native.ok, true);
  assert.equal(livePoint.native.containingArea.id, 'sg-planning-area:bukit-merah');
  assert.equal(livePoint.native.containingArea.name, 'Bukit Merah');
  assert.equal(livePoint.native.containingArea.region, 'Central Region');
  assert.ok(livePoint.native.nearestAreas.some(a => a.id === 'sg-planning-area:bukit-merah' && a.contains === true));

  const editionRes = await dispatcher.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'resources/read',
    params: {uri: 'msme://edition/info'},
  });
  const editionInfo = JSON.parse(editionRes.result.contents[0].text);
  assert.deepEqual(editionInfo.edition, {day: sampleSnapshot.day, digest: sampleSnapshot.digest});
  assert.match(editionInfo.verification.unverified, /unverified/);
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

  const cliOut = await runQuery(['#directory', '--phrase=food & drink in tiong bahru', '--sort=name'], {compose: fixtureEdition});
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
  // Nothing is published, and a host runs whatever the named package resolves to on its registry.
  assert.equal(serverManifest.packages, undefined, 'declare a registry package only under a name this project controls');
  assert.doesNotMatch(JSON.stringify(serverManifest), /MSME_EDITION|--sample|--live/);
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

test('no switch, variable or argument chooses an edition, and each refusal says why', async () => {
  const reason = /There is one edition, so it cannot be chosen/;
  assert.deepEqual(parseMcpArgs([], {}), {http: false, host: '127.0.0.1', port: null, profile: 'all'});
  assert.throws(() => parseMcpArgs(['--http'], {}), /127\.0\.0\.1:4179\/mcp/, 'the agent tools share the port of npm run dev');
  for (const flag of ['--sample', '--live', '--edition=sample', '--edition']) {
    assert.throws(() => parseMcpArgs([flag, 'live'], {}), reason, flag);
    await assert.rejects(runQuery([flag, 'live'], {compose: fixtureEdition}), reason, flag);
  }
  assert.throws(() => parseMcpArgs([], {MSME_EDITION: 'live'}), /Remove it/);
  const run = (script, flag) => new Promise(done => execFile(process.execPath, ['scripts/' + script, flag], {cwd: root, timeout: 20_000}, (error, _, stderr) => done({code: error?.code ?? 0, stderr})).stdin.end());
  await Promise.all(['mcp.mjs', 'query.mjs', 'build.mjs', 'serve.mjs', 'dev.mjs', 'place-chat.mjs'].map(async script => {
    const [sample, venues] = await Promise.all([run(script, '--sample'), run(script, '--venues')]);
    assert.notEqual(sample.code, 0, script); assert.match(sample.stderr, /^--sample was removed\. [^\n]*automated tests/m, script);
    assert.notEqual(venues.code, 0, script); assert.match(venues.stderr, /^--venues was removed[^\n]*Agentic Data/m, script);
  }));
  const {api: empty, snapshot} = await createMcpRuntime({compose: emptyEdition});
  const found = await empty.callTool('query_launch_directory', {});
  assert.deepEqual([snapshot.sample, found.native, found.edition], [false, [], {day: snapshot.day, digest: snapshot.digest}]);
  assert.match(found.hint, /search_pois/);
  const refused = await empty.callTool('query_launch_directory', {edition: 'sample'});
  assert.deepEqual([refused.ok, refused.reason], [false, 'edition-removed']); assert.match(refused.message, reason);
});

test('planning area attribution comes from the owner and fails when absent', () => {
  const metadata = Object.fromEntries(['dataset', 'publisher', 'sourceUrl', 'sourceAsOf', 'sourceAccessedOn',
    'license', 'licenseUrl', 'attribution', 'geometry', 'caveat'].map(key => [key, 'owner-' + key]));
  const result = queryPlanningAreas({manifest: metadata, featureCollection: {features: []}});
  assert.deepEqual(result.metadata, metadata);
  assert.deepEqual(queryPlanningAreas(), {ok: false, reason: 'planning-area-metadata-unavailable'});
  assert.throws(() => planningAreasResourcePayload({}), /planning-area-metadata-unavailable/);
});
