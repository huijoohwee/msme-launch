import {execFileSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const DEFAULT_ROOT = fileURLToPath(new URL('..', import.meta.url));
const LINE_EXEMPT = new Set(['package-lock.json']);

export const countLines = text =>
  text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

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
    if (LINE_EXEMPT.has(rel)) continue;
    const lines = countLines(readFileSync(full, 'utf8'));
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

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const report = checkRepositoryBudgets();
  console.log(JSON.stringify(report));
  if (!report.ok) process.exitCode = 1;
}
