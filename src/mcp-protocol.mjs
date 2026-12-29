// Dual-era JSON-RPC 2.0 MCP protocol dispatcher (2026-07-28, 2025-11-25, 2024-11-05).
import {EDITION_REMOVED} from './removed-switches.mjs';
import {SERVER_VERSION, mcpPrompts, mcpResources, mcpTools} from './agent-tools.mjs';

export const MODERN_PROTOCOL_VERSION = '2026-07-28';
export const LEGACY_PROTOCOL_VERSION = '2025-11-25';
export const FALLBACK_PROTOCOL_VERSION = '2024-11-05';
export const SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([
  MODERN_PROTOCOL_VERSION,
  LEGACY_PROTOCOL_VERSION,
  FALLBACK_PROTOCOL_VERSION,
]);
export const MAX_WIRE_BYTES = 262_144;

const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CLIENT_CAPS_KEY = 'io.modelcontextprotocol/clientCapabilities';
const SERVER_INFO_KEY = 'io.modelcontextprotocol/serverInfo';

const isRecord = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isValidId = id => id === null || typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));

function rpcError(code, message, data) {
  const err = new Error(message);
  err.rpcCode = code;
  if (data !== undefined) err.rpcData = data;
  return err;
}

function formatSuccess(id, result) {
  const response = {jsonrpc: '2.0', id, result};
  if (new TextEncoder().encode(JSON.stringify(response)).byteLength > MAX_WIRE_BYTES) {
    return {jsonrpc: '2.0', id, error: {code: -32603, message: 'Response exceeds 256 KiB wire cap'}};
  }
  return response;
}

function formatFailure(id, error) {
  const code = typeof error?.rpcCode === 'number' ? error.rpcCode : -32603;
  const payload = {code, message: error?.message || 'Internal error'};
  if (error?.rpcData !== undefined) payload.data = error.rpcData;
  return {jsonrpc: '2.0', id: isValidId(id) ? id : null, error: payload};
}

function checkSchemaArgs(schema, args) {
  if (!isRecord(args)) throw rpcError(-32602, 'Tool arguments must be an object');
  const props = schema.properties ?? {};
  if (schema.additionalProperties === false) {
    for (const key of Object.keys(args)) {
      if (!Object.hasOwn(props, key)) throw rpcError(-32602, key === 'edition' ? EDITION_REMOVED : `Unexpected argument: ${key}`);
    }
  }
  for (const req of schema.required ?? []) {
    if (args[req] === undefined) throw rpcError(-32602, `Missing required argument: ${req}`);
  }
}

const PUBLIC_INSTRUCTIONS = 'Read-only MSME Launch edition: approved launches, reviewed Singapore hawker centres, Malaysian OpenStreetMap places and URA 2019 planning areas ($0, offline). Every record states its source, date, licence and verification status. State them in every answer, and never present a listed or mapped place as approved or trading.';

/** The public directory by default. A private host may pass its own tools, so the two never mix. */
export function createMsmeMcpDispatcher(api, {profile = 'all', name = 'msme-launch', version = SERVER_VERSION, tools = mcpTools(profile), resources = mcpResources(), prompts = mcpPrompts(),
  instructions = PUBLIC_INSTRUCTIONS} = {}) {
  const toolMap = new Map(tools.map(tool => [tool.name, tool]));
  const serverInfo = Object.freeze({name, version});
  const serverMeta = Object.freeze({[SERVER_INFO_KEY]: serverInfo});
  const capabilities = Object.freeze({tools: {}, resources: {}, prompts: {}});

  const wrapModern = (body, modern, cacheable = false) =>
    modern ? {resultType: 'complete', ...body, ...(cacheable ? {ttlMs: 300_000, cacheScope: 'public'} : {}), _meta: serverMeta} : body;

  function inspectModern(params) {
    const meta = params?._meta;
    if (!isRecord(meta) || (!Object.hasOwn(meta, VERSION_KEY) && !Object.hasOwn(meta, CLIENT_CAPS_KEY))) return false;
    const requested = meta[VERSION_KEY];
    if (typeof requested !== 'string') throw rpcError(-32602, `${VERSION_KEY} is required`);
    if (requested !== MODERN_PROTOCOL_VERSION) {
      throw rpcError(-32602, `Unsupported protocol version: ${requested}`, {supported: [...SUPPORTED_PROTOCOL_VERSIONS]});
    }
    if (!isRecord(meta[CLIENT_CAPS_KEY])) throw rpcError(-32602, `${CLIENT_CAPS_KEY} must be an object`);
    return true;
  }

  async function dispatch(method, params = {}) {
    const modern = inspectModern(params);
    if (params?.cursor !== undefined) throw rpcError(-32602, 'Unknown pagination cursor');

    switch (method) {
      case 'initialize': {
        if (modern) throw rpcError(-32601, 'Modern stateless MCP uses server/discover instead of initialize');
        const requested = params?.protocolVersion;
        if (typeof requested !== 'string' || !requested.trim()) throw rpcError(-32602, 'initialize requires protocolVersion');
        const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : LEGACY_PROTOCOL_VERSION;
        return {protocolVersion: negotiated, capabilities, serverInfo, instructions};
      }
      case 'server/discover':
        if (!modern) throw rpcError(-32602, 'server/discover requires modern 2026-07-28 _meta');
        return wrapModern({supportedVersions: [...SUPPORTED_PROTOCOL_VERSIONS], capabilities, instructions}, true, true);
      case 'ping':
        return wrapModern({}, modern);
      case 'tools/list':
        return wrapModern({tools}, modern, true);
      case 'tools/call': {
        const toolName = params?.name;
        if (typeof toolName !== 'string' || !toolName) throw rpcError(-32602, 'tools/call requires tool name');
        const tool = toolMap.get(toolName);
        if (!tool) throw rpcError(-32602, `Unknown tool: ${toolName}`);
        const args = params?.arguments ?? {};
        checkSchemaArgs(tool.inputSchema, args);
        const result = await api.callTool(toolName, args);
        const isError = !result.ok || result.native?.ok === false;
        return wrapModern({
          content: [{type: 'text', text: JSON.stringify(result)}],
          structuredContent: result,
          isError,
        }, modern);
      }
      case 'resources/list':
        return wrapModern({resources}, modern, true);
      case 'resources/templates/list':
        return wrapModern({resourceTemplates: []}, modern, true);
      case 'resources/read': {
        const uri = params?.uri;
        if (typeof uri !== 'string' || !uri) throw rpcError(-32602, 'resources/read requires uri');
        const body = api.readResource(uri);
        if (!body) throw rpcError(-32602, `Unknown resource URI: ${uri}`);
        return wrapModern({contents: [{uri, mimeType: 'application/json', text: JSON.stringify(body)}]}, modern);
      }
      case 'prompts/list':
        return wrapModern({prompts}, modern, true);
      case 'prompts/get': {
        const promptName = params?.name;
        if (typeof promptName !== 'string' || !promptName) throw rpcError(-32602, 'prompts/get requires name');
        const prompt = api.getPrompt(promptName, params?.arguments ?? {});
        if (!prompt) throw rpcError(-32602, `Unknown prompt: ${promptName}`);
        return wrapModern(prompt, modern);
      }
      default:
        throw rpcError(-32601, `Method not found: ${method}`);
    }
  }

  return Object.freeze({
    serverInfo,
    capabilities,
    tools,
    resources,
    prompts,
    async handleMessage(message) {
      if (!isRecord(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string' || !message.method ||
          (Object.hasOwn(message, 'params') && message.params !== undefined && !isRecord(message.params)) ||
          Object.hasOwn(message, 'result') || Object.hasOwn(message, 'error')) {
        return formatFailure(isRecord(message) ? message.id : null, rpcError(-32600, 'Invalid Request'));
      }
      if (Object.hasOwn(message, 'id') && !isValidId(message.id)) {
        return formatFailure(null, rpcError(-32600, 'Invalid Request'));
      }
      if (!Object.hasOwn(message, 'id')) return null;
      try {
        return formatSuccess(message.id, await dispatch(message.method, message.params ?? {}));
      } catch (error) {
        return formatFailure(message.id, error);
      }
    },
  });
}
