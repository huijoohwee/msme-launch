// The agent tools in the panel: the address an agent connects to, and each tool with a form made from its own input schema.
import {el, button} from './dom.mjs';

const endpoint = new URL('/mcp', location.origin).href;
let calls = 0;
async function rpc(method, params = {}) {
  let response;
  try {
    response = await fetch(endpoint, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: ++calls, method, params})});
  } catch { throw Error('The agent tools are not running. Start npm run dev, then try again.'); }
  const {result, error} = await response.json().catch(() => ({}));
  if (error || !result) throw Error(typeof error === 'string' ? error : error?.message ?? 'The agent tools did not answer. Try again.');
  return result;
}

function field(name, schema, required) {
  const label = el('label', name + (required ? ' (required)' : ''));
  const control = el(schema.enum ? 'select' : 'input');
  control.name = name;
  if (schema.enum) for (const value of ['', ...schema.enum]) control.append(Object.assign(el('option', value || 'Any'), {value}));
  else if (schema.type === 'boolean') control.type = 'checkbox';
  else if (schema.type === 'number' || schema.type === 'integer') { control.type = 'number'; control.step = schema.type === 'integer' ? '1' : 'any'; }
  else if (schema.format === 'date') control.type = 'date';
  else {
    control.type = 'text'; control.autocomplete = 'off';
    if (name === 'point') control.placeholder = '103.83, 1.285 (longitude, latitude)';
    else if (schema.type === 'array') control.placeholder = 'Separate with commas';
  }
  control.required = required && control.type !== 'checkbox';
  label.append(control);
  return {label, read() {
    if (control.type === 'checkbox') return control.checked || undefined;
    const value = control.value.trim();
    if (!value) return undefined;
    if (schema.type === 'number' || schema.type === 'integer') return Number(value);
    if (schema.type !== 'array') return value;
    const items = value.split(',').map(item => item.trim()).filter(Boolean);
    if (schema.items?.type !== 'number') return items;
    // JSON has no NaN, so a word here would reach the tool as an empty value.
    if (items.some(item => !Number.isFinite(Number(item)))) throw Error(name + ' needs numbers separated by commas.');
    return items.map(Number);
  }};
}

function toolEntry({name, title, description, inputSchema}) {
  const entry = el('details'), summary = el('summary'), form = el('form');
  summary.append(el('strong', title ?? name), el('code', name));
  const fields = Object.entries(inputSchema?.properties ?? {}).map(([key, schema]) => [key, field(key, schema, inputSchema.required?.includes(key) ?? false)]);
  const run = Object.assign(el('button', 'Run', 'agentic-toolbar-item touch-action'), {type: 'submit'});
  const status = el('p', undefined, 'tools-soft'), answer = el('pre');
  status.setAttribute('role', 'status'); answer.hidden = true; answer.tabIndex = 0; answer.setAttribute('aria-label', 'Answer from ' + name);
  form.append(...fields.map(([, item]) => item.label), run);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (run.disabled) return;
    run.disabled = true; status.textContent = 'Running…';
    try {
      const values = fields.map(([key, item]) => [key, item.read()]).filter(([, value]) => value !== undefined);
      const result = await rpc('tools/call', {name, arguments: Object.fromEntries(values)});
      answer.textContent = JSON.stringify(result.structuredContent ?? result.content, null, 2); answer.hidden = false;
      status.textContent = result.isError ? 'The tool reported a problem.' : 'The answer an agent receives:';
    } catch (error) { answer.hidden = true; status.textContent = error.message; }
    finally { run.disabled = false; }
  });
  entry.append(summary, el('p', description), form, status, answer);
  return entry;
}

export function mountToolsPanel(page) {
  const status = el('p', 'Loading the tools…', 'tools-soft'), list = el('div', undefined, 'tools-list'), address = el('div', undefined, 'tools-address');
  status.setAttribute('role', 'status');
  const copy = button('Copy address', 'agentic-toolbar-item touch-action', async () => {
    try { await navigator.clipboard.writeText(endpoint); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy failed'; }
    setTimeout(() => { copy.textContent = 'Copy address'; }, 2000);
  });
  address.append(el('code', endpoint), copy);
  page.replaceChildren(el('p', 'AI agents on this computer can connect to this address over MCP. The tools only read the places this map shows.', 'tools-soft'), address, status, list);
  return {async refresh() {
    // An open form or answer stays as it was. After a failure the next visit tries again.
    if (list.childElementCount) return;
    try {
      const {tools} = await rpc('tools/list');
      list.replaceChildren(...tools.map(toolEntry));
      status.textContent = tools.length + ' tools. Open one to try it.';
    } catch (error) { status.textContent = error.message; }
  }};
}
