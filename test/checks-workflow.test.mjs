import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('..', import.meta.url));
const workflow = readFileSync(join(root, '.github/workflows/checks.yml'), 'utf8');
const jobs = Object.fromEntries(workflow.slice(workflow.indexOf('\njobs:\n') + 7).split(/\n(?=  [a-z]+:\n)/u)
  .map(text => [text.trim().split(':')[0], text]));
const gate = "if: steps.tested.outputs.reused != 'true'";

test('main skips only the browser tests, and only when the merged pull request proved the same content', () => {
  assert.deepEqual(Object.keys(jobs), ['domain', 'browser', 'doctor']);
  for (const name of ['domain', 'doctor']) assert.equal(jobs[name].includes('tested'), false, name);
  const steps = jobs.browser.split(/\n      - /u).slice(1), gated = steps.filter(step => step.includes(gate));
  assert.deepEqual(gated.map(step => /run: (.+)/u.exec(step)[1]), ['npm run check:browser']);
  const lookup = steps.findIndex(step => step.includes('id: tested'));
  assert.match(steps[lookup], /if: github\.event_name == 'push'/u);
  assert.ok(steps.findIndex(step => step.startsWith('run: npm ci')) < lookup && lookup < steps.indexOf(gated[0]));
  assert.equal(/--job=([^"]+)"/u.exec(steps[lookup])[1], /\n    name: (.+)/u.exec(jobs.browser)[1]);
  assert.equal(/--step=([^"]+)"/u.exec(steps[lookup])[1], /^name: (.+)/u.exec(gated[0])[1]);
  assert.doesNotMatch(jobs.browser, /: write|continue-on-error/u);
});

test('the pinned Agentic OS has the lookup, and an unusable answer runs the tests', t => {
  const folder = mkdtempSync(join(tmpdir(), 'msme-tested-tree-'));
  t.after(() => rmSync(folder, {recursive: true, force: true}));
  const output = join(folder, 'tree.json');
  const run = spawnSync(process.execPath, ['node_modules/agentic-os/bin/agentic-os-ci-evidence.mjs', 'tree',
    '--workflow=.github/workflows/checks.yml', '--job=Checks / Browser tests', '--step=Run the browser tests',
    `--output=${output}`], {cwd: root, encoding: 'utf8',
    env: {...process.env, GITHUB_ACTIONS: 'false', GITHUB_EVENT_PATH: join(folder, 'missing.json'), GITHUB_OUTPUT: ''}});
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(readFileSync(output, 'utf8')).reused, false);
});
