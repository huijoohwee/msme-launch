// Zero-dependency stateless Streamable HTTP MCP transport for msme-launch.
import {createServer} from 'node:http';
import {editionName} from '../src/edition-name.mjs';
import {MAX_WIRE_BYTES, SUPPORTED_PROTOCOL_VERSIONS} from '../src/mcp-protocol.mjs';

const SECURITY_HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
});

function normalizeHost(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end > 0 ? trimmed.slice(0, end + 1) : '';
  }
  return trimmed.split(':')[0];
}

function allowedHostSet(boundHost) {
  const allowed = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
  const norm = normalizeHost(boundHost);
  if (norm && norm !== '0.0.0.0' && norm !== '::' && norm !== '[::]') allowed.add(norm);
  return allowed;
}

function checkRebindingAndOrigin(req, allowedHosts) {
  const hostHeader = req.headers.host;
  const reqHost = normalizeHost(hostHeader ?? '');
  if (!reqHost || !allowedHosts.has(reqHost)) {
    return {ok: false, reason: 'Forbidden Host header'};
  }
  const origin = req.headers.origin;
  if (origin === undefined) return {ok: true, corsOrigin: null};
  if (typeof origin !== 'string' || origin === 'null') {
    return {ok: false, reason: 'Cross-origin MCP requests are forbidden'};
  }
  try {
    const parsed = new URL(origin);
    if (!['http:', 'https:'].includes(parsed.protocol)) return {ok: false, reason: 'Invalid Origin protocol'};
    const originHost = normalizeHost(parsed.hostname.includes(':') && !parsed.hostname.startsWith('[') ? `[${parsed.hostname}]` : parsed.hostname);
    if (!allowedHosts.has(originHost)) return {ok: false, reason: 'Disallowed Origin'};
    return {ok: true, corsOrigin: origin};
  } catch {
    return {ok: false, reason: 'Malformed Origin header'};
  }
}

function writeJson(res, status, body, extraHeaders = {}) {
  const payload = Buffer.from(JSON.stringify(body), 'utf8');
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    ...extraHeaders,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(payload.byteLength),
  });
  res.end(payload);
}

function readBoundedBody(req, maxBytes = MAX_WIRE_BYTES) {
  const declared = req.headers['content-length'];
  if (declared !== undefined) {
    const parsedLen = Number(declared);
    if (!Number.isFinite(parsedLen) || parsedLen < 0) return Promise.reject(Object.assign(new Error('Invalid Content-Length'), {statusCode: 400}));
    if (parsedLen > maxBytes) return Promise.reject(Object.assign(new Error('Request body exceeds 256 KiB cap'), {statusCode: 413}));
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const fail = (message, statusCode) => {
      if (settled) return;
      settled = true;
      req.resume();
      reject(Object.assign(new Error(message), {statusCode}));
    };
    req.on('data', chunk => {
      if (settled) return;
      total += chunk.byteLength;
      if (total > maxBytes) {
        fail('Request body exceeds 256 KiB cap', 413);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        resolve(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks, total)));
      } catch {
        reject(Object.assign(new Error('Request body must be valid UTF-8'), {statusCode: 400}));
      }
    });
    req.on('error', err => fail(err.message || 'Stream error', 400));
  });
}

/** Answers POST /mcp and GET /healthz on any server. npm run dev mounts it beside the site. */
export function createMcpHandler({dispatcher, snapshot, profile = 'all', host = '127.0.0.1'}) {
  const allowedHosts = allowedHostSet(host);

  return async (req, res) => {
    const guard = checkRebindingAndOrigin(req, allowedHosts);
    if (!guard.ok) {
      writeJson(res, 403, {jsonrpc: '2.0', id: null, error: {code: -32600, message: guard.reason}});
      return;
    }
    const corsHeaders = guard.corsOrigin ? {'Access-Control-Allow-Origin': guard.corsOrigin, Vary: 'Origin'} : {};
    let pathname = '/';
    try {
      pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    } catch {
      writeJson(res, 400, {error: 'Invalid request URL'}, corsHeaders);
      return;
    }

    if (pathname === '/healthz') {
      if (!['GET', 'HEAD'].includes(req.method ?? '')) {
        writeJson(res, 405, {error: 'Method Not Allowed'}, {...corsHeaders, Allow: 'GET, HEAD'});
        return;
      }
      const health = {
        ok: true,
        name: dispatcher.serverInfo.name,
        version: dispatcher.serverInfo.version,
        transport: 'streamable-http',
        endpoint: '/mcp',
        edition: editionName(snapshot),
        profile,
        protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
      };
      if (req.method === 'HEAD') {
        res.writeHead(200, {...SECURITY_HEADERS, ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8'});
        res.end();
        return;
      }
      writeJson(res, 200, health, corsHeaders);
      return;
    }

    if (pathname !== '/mcp') {
      writeJson(res, 404, {error: 'Not found', endpoints: ['/mcp', '/healthz']}, corsHeaders);
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...SECURITY_HEADERS,
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version',
      });
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      writeJson(res, 405, {
        jsonrpc: '2.0',
        id: null,
        error: {code: -32600, message: 'Stateless Streamable HTTP accepts POST /mcp only'},
      }, {...corsHeaders, Allow: 'POST, OPTIONS'});
      return;
    }

    const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') {
      writeJson(res, 415, {jsonrpc: '2.0', id: null, error: {code: -32600, message: 'Content-Type must be application/json'}}, corsHeaders);
      return;
    }

    const versionHeader = req.headers['mcp-protocol-version'];
    if (versionHeader !== undefined && !SUPPORTED_PROTOCOL_VERSIONS.includes(String(versionHeader).trim())) {
      writeJson(res, 400, {
        jsonrpc: '2.0',
        id: null,
        error: {code: -32602, message: `Unsupported MCP-Protocol-Version: ${versionHeader}`},
      }, corsHeaders);
      return;
    }

    let rawBody;
    try {
      rawBody = await readBoundedBody(req, MAX_WIRE_BYTES);
    } catch (err) {
      const code = err.statusCode === 413 ? 413 : 400;
      writeJson(res, code, {jsonrpc: '2.0', id: null, error: {code: -32600, message: err.message}}, corsHeaders);
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      writeJson(res, 400, {jsonrpc: '2.0', id: null, error: {code: -32700, message: 'Parse error'}}, corsHeaders);
      return;
    }

    if (Array.isArray(parsed)) {
      if (parsed.length < 1 || parsed.length > 16) {
        writeJson(res, 400, {jsonrpc: '2.0', id: null, error: {code: -32600, message: 'JSON-RPC batch must contain 1 to 16 items'}}, corsHeaders);
        return;
      }
      const replies = (await Promise.all(parsed.map(item => dispatcher.handleMessage(item)))).filter(r => r !== null);
      if (!replies.length) {
        res.writeHead(202, {...SECURITY_HEADERS, ...corsHeaders});
        res.end();
        return;
      }
      writeJson(res, 200, replies, corsHeaders);
      return;
    }

    const reply = await dispatcher.handleMessage(parsed);
    if (reply === null) {
      res.writeHead(202, {...SECURITY_HEADERS, ...corsHeaders});
      res.end();
      return;
    }
    writeJson(res, 200, reply, corsHeaders);
  };
}

/** The agent tools alone on their own port. */
export async function startMcpHttpServer({dispatcher, snapshot, profile = 'all', host = '127.0.0.1', port} = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new RangeError('Invalid HTTP port');
  const server = createServer(createMcpHandler({dispatcher, snapshot, profile, host}));

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const address = server.address();
  const boundHost = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
  const url = `http://${boundHost}:${address.port}`;
  return {
    server,
    host,
    port: address.port,
    url,
    close: () => new Promise((resolve, reject) => {
      server.closeAllConnections?.();
      server.close(err => (err ? reject(err) : resolve()));
    }),
  };
}
