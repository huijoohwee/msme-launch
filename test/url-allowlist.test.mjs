import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {checkRepositoryBudgets, verifyUrlAllowlistSelfCheck} from '../scripts/check-budgets.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

test('authored repository files contain only allowlisted URL hosts and approved GitHub owner paths', () => {
  verifyUrlAllowlistSelfCheck();
  const report = checkRepositoryBudgets({root: repoRoot});
  const urlFindings = report.findings.filter(f => f.kind.startsWith('unapproved-'));
  assert.deepEqual(urlFindings, []);
});

test('checkRepositoryBudgets rejects unallowlisted domains and external GitHub owners in tracked files', t => {
  const fixture = mkdtempSync(join(tmpdir(), 'msme-url-allowlist-'));
  t.after(() => rmSync(fixture, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q'], {cwd: fixture});
  const scheme = 'https' + '://';
  writeFileSync(
    join(fixture, 'sample.mjs'),
    `export const bad = ["${scheme}unapproved-host.invalid/path", "${scheme}github.com/example-org/example-repo"];\n`,
  );
  execFileSync('git', ['add', 'sample.mjs'], {cwd: fixture});
  const report = checkRepositoryBudgets({root: fixture});
  assert.equal(report.ok, false);
  assert.deepEqual(
    report.findings.map(item => `${item.kind}:${item.path}`),
    ['unapproved-url-host:sample.mjs', 'unapproved-github-owner:sample.mjs'],
  );
});
