import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {checkRepositoryBudgets, scanTextUrlFindings, verifyUrlAllowlistSelfCheck} from '../scripts/check-budgets.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

test('authored repository files contain only allowlisted URL hosts and approved GitHub owner paths', () => {
  verifyUrlAllowlistSelfCheck();
  const report = checkRepositoryBudgets({root: repoRoot});
  const urlFindings = report.findings.filter(f => f.kind.startsWith('unapproved-'));
  assert.deepEqual(urlFindings, []);
});

test('the URL host guard rejects URL schemes separated from dynamic authorities', () => {
  const scheme = 'https' + '://';
  assert.deepEqual(
    scanTextUrlFindings('const destination = "' + scheme + '" + host + "/path";', 'split.mjs')
      .map(item => `${item.kind}:${item.host}`),
    ['unapproved-url-host:<dynamic-or-missing>'],
  );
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
  writeFileSync(
    join(fixture, 'package-lock.json'),
    JSON.stringify({
      name: 'fixture',
      lockfileVersion: 3,
      packages: {'': {}, 'node_modules/fixture': {resolved: `${scheme}unapproved-host.invalid/lockfile`}},
    }) + '\n'.repeat(650),
  );
  execFileSync('git', ['add', 'sample.mjs', 'package-lock.json'], {cwd: fixture});
  const report = checkRepositoryBudgets({root: fixture});
  assert.equal(report.ok, false);
  assert.deepEqual(
    report.findings.map(item => `${item.kind}:${item.path}`),
    ['unapproved-url-host:package-lock.json', 'unapproved-url-host:sample.mjs', 'unapproved-github-owner:sample.mjs'],
  );
  assert.equal(report.findings.some(item => item.kind === 'line-budget' && item.path === 'package-lock.json'), false);
});
