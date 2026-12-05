import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {checkRepositoryBudgets, countLines} from '../scripts/check-budgets.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

test('repository authored files stay <=600 lines, <500 KB, and web/app.mjs stays <500 lines', () => {
  const report = checkRepositoryBudgets({root: repoRoot});
  assert.equal(report.ok, true, JSON.stringify(report.findings));
  assert.equal(report.findings.length, 0);
  const appLines = countLines(readFileSync(join(repoRoot, 'web/app.mjs'), 'utf8'));
  const mapSessionLines = countLines(readFileSync(join(repoRoot, 'web/map-session.mjs'), 'utf8'));
  assert.ok(appLines < 500, `expected web/app.mjs < 500 lines, got ${appLines}`);
  assert.ok(mapSessionLines <= 600, `expected web/map-session.mjs <= 600 lines, got ${mapSessionLines}`);
});

test('checkRepositoryBudgets rejects >600-line authored files and >=500 KB assets', t => {
  const fixture = mkdtempSync(join(tmpdir(), 'msme-budgets-'));
  t.after(() => rmSync(fixture, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q'], {cwd: fixture});
  writeFileSync(join(fixture, 'oversized-lines.mjs'), 'export const x = 1;\n'.repeat(601));
  writeFileSync(join(fixture, 'oversized-bytes.bin'), Buffer.alloc(500_000, 0x61));
  writeFileSync(join(fixture, 'package-lock.json'), '{}\n'.repeat(650));
  execFileSync('git', ['add', 'oversized-lines.mjs', 'oversized-bytes.bin', 'package-lock.json'], {cwd: fixture});

  const report = checkRepositoryBudgets({root: fixture});
  assert.equal(report.ok, false);
  assert.deepEqual(
    report.findings.map(item => `${item.kind}:${item.path}`).sort(),
    ['byte-budget:oversized-bytes.bin', 'line-budget:oversized-lines.mjs'],
  );
});
