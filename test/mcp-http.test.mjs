import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {root} from '../scripts/owners.mjs';
import {fixtureEdition} from './fixtures/edition.mjs';
import {createMcpRuntime} from '../scripts/mcp.mjs';
import {startMcpHttpServer} from '../scripts/mcp-http.mjs';
import {MODERN_PROTOCOL_VERSION} from '../src/mcp-protocol.mjs';

test('stateless Streamable HTTP enforces methods, Origin/Host guards, 256 KiB cap, and dual-era MCP', async () => {
  const {snapshot, dispatcher} = await createMcpRuntime({compose: fixtureEdition, profile: 'all'});
  const listener = await startMcpHttpServer({dispatcher, snapshot, host: '127.0.0.1', port: 0});
  try {
    const healthRes = await fetch(`${listener.url}/healthz`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('cache-control'), 'no-store');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.version, '0.3.0');
    assert.deepEqual(health.edition, {day: snapshot.day, digest: snapshot.digest});
    assert.equal(health.endpoint, '/mcp');

    for (const method of ['GET', 'DELETE']) {
      const wrong = await fetch(`${listener.url}/mcp`, {method});
      assert.equal(wrong.status, 405, `${method} /mcp must return 405`);
      assert.equal(wrong.headers.get('allow'), 'POST, OPTIONS');
    }

    const preflight = await fetch(`${listener.url}/mcp`, {
      method: 'OPTIONS',
      headers: {Origin: 'http://127.0.0.1:4179'},
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('allow'), 'POST, OPTIONS');
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4179');

    const crossOrigin = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: 'https://evil.example'},
      body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'ping'}),
    });
    assert.equal(crossOrigin.status, 403);

    const nullOrigin = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: 'null'},
      body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'ping'}),
    });
    assert.equal(nullOrigin.status, 403);

    const wrongType = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'text/plain'},
      body: '{}',
    });
    assert.equal(wrongType.status, 415);

    const oversized = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'ping', pad: 'x'.repeat(270_000)}),
    });
    assert.equal(oversized.status, 413);

    const notif = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', method: 'notifications/initialized'}),
    });
    assert.equal(notif.status, 202);
    assert.equal(await notif.text(), '');

    for (const version of [MODERN_PROTOCOL_VERSION, '2025-11-25']) {
      const initRes = await fetch(`${listener.url}/mcp`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'MCP-Protocol-Version': version},
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 10,
          method: 'initialize',
          params: {protocolVersion: version, capabilities: {}, clientInfo: {name: 'http-test', version: '1.0'}},
        }),
      });
      assert.equal(initRes.status, 200);
      const initJson = await initRes.json();
      assert.equal(initJson.result.protocolVersion, version);
      assert.equal(initJson.result.serverInfo.version, '0.3.0');
    }

    const modernTools = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/list',
        params: {
          _meta: {
            'io.modelcontextprotocol/protocolVersion': MODERN_PROTOCOL_VERSION,
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      }),
    });
    assert.equal(modernTools.status, 200);
    const toolsJson = await modernTools.json();
    assert.equal(toolsJson.result.resultType, 'complete');
    assert.equal(toolsJson.result.tools.length, 8);

    const callRes = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: {
          name: 'query_launch_directory',
          arguments: {route: '#directory', phrase: 'food & drink in tiong bahru'},
        },
      }),
    });
    assert.equal(callRes.status, 200);
    const callJson = await callRes.json();
    assert.equal(callJson.result.isError, false);
    assert.deepEqual(callJson.result.structuredContent.native.map(r => r.id), ['common-loaf']);

    const batchRes = await fetch(`${listener.url}/mcp`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify([
        {jsonrpc: '2.0', method: 'notifications/initialized'},
        {jsonrpc: '2.0', id: 21, method: 'ping'},
      ]),
    });
    assert.equal(batchRes.status, 200);
    const batchJson = await batchRes.json();
    assert.equal(batchJson.length, 1);
    assert.equal(batchJson[0].id, 21);
  } finally {
    await listener.close();
  }
});

test('scripts/mcp.mjs --http CLI serves /healthz, filters --profile, and shuts down cleanly', async () => {
  const child = spawn(process.execPath, [
    'test/fixtures/mcp.mjs', '--http', '--host', '127.0.0.1', '--port', '0', '--profile', 'spatial',
  ], {cwd: root, stdio: ['ignore', 'pipe', 'pipe']});

  try {
    const rl = createInterface({input: child.stdout});
    const [firstLine] = await once(rl, 'line');
    const info = JSON.parse(firstLine);
    assert.equal(info.transport, 'streamable-http');
    assert.equal(info.profile, 'spatial');

    const res = await fetch(info.endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/list', params: {}}),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.result.tools.map(t => t.name), ['list_planning_areas']);
  } finally {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }
});

test('every HTTP answer names one edition, and a request to choose another is refused with the reason', async () => {
  const child = spawn(process.execPath, ['test/fixtures/mcp.mjs', '--http', '--host', '127.0.0.1', '--port', '0'],
    {cwd: root, stdio: ['ignore', 'pipe', 'pipe']});
  try {
    const [firstLine] = await once(createInterface({input: child.stdout}), 'line');
    const info = JSON.parse(firstLine);
    const rpc = async (id, name, args) => (await fetch(info.endpoint, {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', id, method: 'tools/call', params: {name, arguments: args}})})).json();
    const found = (await rpc(1, 'query_launch_directory', {phrase: 'food & drink in tiong bahru'})).result.structuredContent;
    assert.deepEqual([found.edition, found.fictionalSample, found.native.map(row => row.id)], [info.edition, true, ['common-loaf']]);
    const listing = (await rpc(2, 'get_launch_listing', {slug: 'common-loaf'})).result.structuredContent;
    assert.deepEqual([listing.edition, listing.native.listing.id], [info.edition, 'common-loaf']);
    for (const edition of ['live', 'sample']) {
      assert.match((await rpc(3, 'query_launch_directory', {edition})).error.message, /There is one edition/, edition);
    }
    const point = (await rpc(4, 'list_planning_areas', {point: [103.832, 1.284]})).result.structuredContent.native.containingArea;
    assert.deepEqual([point.id, point.name, point.region], ['sg-planning-area:bukit-merah', 'Bukit Merah', 'Central Region']);
  } finally {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }
});
