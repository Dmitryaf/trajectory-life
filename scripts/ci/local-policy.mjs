import assert from 'node:assert/strict';
import { releaseTargets } from './release-policy.mjs';
import { telemetryKey } from './telemetry-release-policy.mjs';

export const projects = ['chromium', 'mobile-webkit', 'webkit'];
const hour = 3600000;

export function supportedNode(version) {
  const match = /^v22\.(\d+)\.(\d+)$/.exec(version);
  return Boolean(match && (+match[1] > 22 || (+match[1] === 22 && +match[2] >= 2)));
}

// Build Git context only in the temporary application already unpacked by isolated().
// Fetch exactly the selected commit locally. Never copy a developer's .git/config or credentials.
export function attachReleaseSource({ root, branch, sha, tree }, git) {
  assert.ok(Object.hasOwn(releaseTargets, branch));
  assert.match(sha, /^[a-f0-9]{40}$/);
  assert.match(tree, /^[a-f0-9]{40}$/);
  const origin = git('-C', root, 'config', '--get', 'remote.origin.url');
  assert.ok(/^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)Dmitryaf\/trajectory-life(\.git)?\/?$/i.test(origin));
  git('init', '--quiet', '--initial-branch=' + branch);
  git('fetch', '--quiet', '--depth=1', '--no-tags', root, sha);
  git('update-ref', 'HEAD', sha);
  git('read-tree', sha);
  git('remote', 'add', 'origin', origin);
  assert.equal(git('branch', '--show-current'), branch);
  assert.equal(git('rev-parse', 'HEAD'), sha);
  assert.equal(git('rev-parse', 'HEAD^{tree}'), tree);
  git('diff', '--quiet', 'HEAD', '--');
}

export function browserCounts(report) {
  const counts = Object.fromEntries(projects.map((name) => [name, 0]));
  function visit(suite) {
    for (const spec of suite.specs) {
      for (const test of spec.tests) {
        assert.ok(Object.hasOwn(counts, test.projectName));
        if (test.status === 'skipped') {
          continue;
        }
        assert.equal(test.status, 'expected');
        assert.equal(test.results.length, 1);
        assert.equal(test.results[0].status, 'passed');
        counts[test.projectName]++;
      }
    }
    suite.suites?.forEach(visit);
  }
  report.suites.forEach(visit);
  assert.equal(report.errors.length, 0);
  assert.equal(report.stats.unexpected, 0);
  assert.equal(report.stats.flaky, 0);
  assert.equal(
    report.stats.expected,
    Object.values(counts).reduce((a, b) => a + b, 0),
  );
  for (const name of projects) {
    assert.ok(counts[name] > 0, 'Missing browser coverage: ' + name);
  }
  return counts;
}

export function acceptsProof(proof, identity, now = Date.now()) {
  const age = now - Date.parse(proof?.finishedAt);
  return (
    proof?.status === 'passed' &&
    age >= 0 &&
    age < 24 * hour &&
    Object.entries(identity).every(([key, value]) => proof[key] === value) &&
    projects.every((name) => Number.isInteger(proof.passed?.[name]) && proof.passed[name] > 0)
  );
}

export function requireProductionInputs({ staging, tree, stagingId, backup, accepted }, now = Date.now()) {
  assert.ok(accepted, 'Confirm the staging review with --staging-checked');
  assert.equal(staging.branch, 'develop');
  assert.equal(staging.status, 'promoted-and-verified');
  assert.equal(staging.tree, tree, 'Staging must have the same source tree');
  assert.ok(stagingId && staging.candidate.id === stagingId, 'Staging has changed');
  const age = now - Date.parse(backup.finishedAt);
  assert.ok(
    backup.status === 'uploaded-and-downloaded' && backup.digestMatched === true && age >= 0 && age < 26 * hour,
    'A fresh verified backup receipt is required',
  );
}

export function checkUnchangedSettings(branch, previous, environment) {
  const target = releaseTargets[branch];
  assert.ok(environment.VITE_SUPABASE_URL.trim() === (target.selfHostedUrl ?? 'https://' + target.projectRef + '.supabase.co'));
  assert.ok(previous.meta.backendUrl === environment.VITE_SUPABASE_URL.trim(), 'Backend change requires a separate operation');
  for (const [key, flag] of [
    ['VITE_ENABLE_SIGNUP', 'signupEnabled'],
    [telemetryKey, 'telemetryEnabled'],
  ]) {
    assert.equal(previous.meta[flag], String(environment[key] === 'true'), 'Flag change requires a separate operation: ' + key);
  }
}
