import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const DEFAULT_ROOT = fileURLToPath(new URL('..', import.meta.url));
const LINE_EXEMPT = new Set(['package-lock.json']);
const ALLOWED_GITHUB_OWNER_PREFIX = '/huijoohwee/';

export const ALLOWED_URL_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  'o',
  'evil.example',
  'reviews.example',
  'social.example',
  'x.social.example',
  'social.example.evil',
  'github.com',
  'codeload.github.com',
  'msme-launch.pages.dev',
  'developers.cloudflare.com',
  'registry.npmjs.org',
  'static.modelcontextprotocol.io',
  'www.w3.org',
  'data.gov.sg',
  'opendatacommons.org',
  'openfreemap.org',
  'tiles.openfreemap.org',
  'www.openmaptiles.org',
  'www.openstreetmap.org',
  'routing.openstreetmap.de',
]);

export const countLines = text =>
  text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

function isAllowedHost(host) {
  return ALLOWED_URL_HOSTS.has(host) || host.endsWith('.msme-launch.pages.dev');
}

function hasApprovedDynamicHost(authority) {
  const marker = authority.search(/\$\{|\+/);
  if (marker < 0) return false;
  const open = authority.indexOf('${', marker);
  if (open < 0) return false;
  const close = authority.indexOf('}', open + 2);
  if (close < 0) return false;
  const prefix = authority.slice(0, open);
  const suffix = authority.slice(close + 1);
  const dynamicPort = /^:\$\{[^}]+\}$/.test(suffix);
  return (!prefix && (!suffix || dynamicPort))
    || ((!prefix || prefix === 'dev.') && suffix === '.pages.dev');
}

export function scanTextUrlFindings(text, relPath) {
  const findings = [];
  for (const match of text.matchAll(/https?:\/\/[^\s"'`)>]*/g)) {
    const raw = match[0].replace(/[.,;:!?]+$/, '');
    const authority = raw.slice(raw.indexOf('//') + 2).split(/[/?#]/, 1)[0];
    if (hasApprovedDynamicHost(authority)) continue;
    if (!authority || authority.includes('${') || authority.includes('+')) {
      findings.push({kind: 'unapproved-url-host', path: relPath, host: '<dynamic-or-missing>', url: raw});
      continue;
    }
    const clean = raw.split(/\$\{|\+/)[0];
    let parsed;
    try { parsed = new URL(clean); } catch {
      findings.push({kind: 'unapproved-url-host', path: relPath, host: '<invalid>', url: raw});
      continue;
    }
    const host = parsed.hostname.toLowerCase();
    if (!isAllowedHost(host)) {
      findings.push({kind: 'unapproved-url-host', path: relPath, host, url: clean});
    } else if ((host === 'github.com' || host === 'codeload.github.com') && !parsed.pathname.startsWith(ALLOWED_GITHUB_OWNER_PREFIX)) {
      findings.push({kind: 'unapproved-github-owner', path: relPath, host, url: clean});
    }
  }
  return findings;
}

function scanRepositoryUrlFindings(content, relPath) {
  if (relPath !== 'package-lock.json') return scanTextUrlFindings(content, relPath);

  // Lockfile funding metadata is not an application destination; validate dependency sources.
  let lock;
  try { lock = JSON.parse(content); } catch { return scanTextUrlFindings(content, relPath); }
  return Object.values(lock.packages ?? {}).flatMap(entry =>
    typeof entry.resolved === 'string' ? scanTextUrlFindings(entry.resolved, relPath) : [],
  );
}

function collectRegularFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectRegularFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

export function checkRepositoryBudgets({
  root = DEFAULT_ROOT,
  maxLines = 600,
  maxBytes = 500_000,
} = {}) {
  const tracked = [
    ...new Set(
      execFileSync(
        'git',
        ['--no-optional-locks', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'],
        {cwd: root, encoding: 'utf8'},
      )
        .split('\0')
        .filter(Boolean),
    ),
  ].sort();
  const findings = [];
  let largestLines = {path: null, lines: 0};
  let largestBytes = {path: null, bytes: 0};

  for (const rel of tracked) {
    const full = join(root, rel);
    if (!existsSync(full)) continue;
    const bytes = statSync(full);
    if (!bytes.isFile()) continue;
    if (bytes.size > largestBytes.bytes) largestBytes = {path: rel, bytes: bytes.size};
    if (bytes.size >= maxBytes) findings.push({kind: 'byte-budget', path: rel, bytes: bytes.size, maxBytes});
    const content = readFileSync(full, 'utf8');
    findings.push(...scanRepositoryUrlFindings(content, rel));
    if (LINE_EXEMPT.has(rel)) continue;
    const lines = countLines(content);
    if (lines > largestLines.lines) largestLines = {path: rel, lines};
    if (lines > maxLines) findings.push({kind: 'line-budget', path: rel, lines, maxLines});
  }

  for (const full of collectRegularFiles(join(root, 'dist'))) {
    const rel = relative(root, full);
    const {size} = statSync(full);
    if (size > largestBytes.bytes) largestBytes = {path: rel, bytes: size};
    if (size >= maxBytes) findings.push({kind: 'dist-byte-budget', path: rel, bytes: size, maxBytes});
  }

  return {ok: findings.length === 0, checkedTracked: tracked.length, largestLines, largestBytes, findings};
}

export function verifyUrlAllowlistSelfCheck() {
  assert.deepEqual(
    scanTextUrlFindings('See https://tiles.openfreemap.org/styles/liberty and https://github.com/huijoohwee/msme-launch.', 'doc.md'),
    [],
  );
  const scheme = 'https' + '://';
  assert.deepEqual(
    scanTextUrlFindings(`Ref ${scheme}unapproved-host.invalid/x and ${scheme}github.com/example-org/example-repo`, 'bad.mjs')
      .map(item => `${item.kind}:${item.host}`),
    ['unapproved-url-host:unapproved-host.invalid', 'unapproved-github-owner:github.com'],
  );
  assert.deepEqual(
    scanTextUrlFindings('const destination = `' + scheme + 'unapproved.${suffix}/path`;', 'composed.mjs')
      .map(item => `${item.kind}:${item.host}`),
    ['unapproved-url-host:<dynamic-or-missing>'],
  );
  assert.deepEqual(
    scanTextUrlFindings('const destination = "' + scheme + '" + host + "/path";', 'split.mjs')
      .map(item => `${item.kind}:${item.host}`),
    ['unapproved-url-host:<dynamic-or-missing>'],
  );
  const httpScheme = 'http' + '://';
  const dynamicHostText = 'const host = `' + httpScheme + '${boundHost}:${port}`; const page = `'
    + scheme + 'dev.${project}.pages.dev`;';
  assert.deepEqual(
    scanTextUrlFindings(dynamicHostText, 'dynamic.mjs'),
    [],
  );
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  verifyUrlAllowlistSelfCheck();
  const report = checkRepositoryBudgets();
  console.log(JSON.stringify(report));
  if (!report.ok) process.exitCode = 1;
}
