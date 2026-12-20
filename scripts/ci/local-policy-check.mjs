import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachReleaseSource,
  supportedNode,
  acceptsProof,
  browserCounts,
  checkUnchangedSettings,
  projects,
  requireProductionInputs,
} from './local-policy.mjs';
import { prebuiltArgs, releaseTargets } from './release-policy.mjs';

const now = Date.now();
const identity = { tree: 'a'.repeat(40), node: 'v22.24.0', platform: 'win32', arch: 'x64', npm: 'npm/10' };
function report() {
  const tests = projects.map((projectName) => ({ projectName, status: 'expected', results: [{ status: 'passed' }] }));
  return { errors: [], stats: { expected: 3, unexpected: 0, flaky: 0 }, suites: [{ specs: [], suites: [{ specs: [{ tests }] }] }] };
}
test('local evidence requires every browser and rejects retries, skipped projects and failed tests', () => {
  assert.deepEqual(browserCounts(report()), { chromium: 1, webkit: 1, 'mobile-webkit': 1 });
  for (const change of [
    { status: 'skipped' },
    { status: 'flaky' },
    { results: [{ status: 'failed' }] },
    { results: [{ status: 'failed' }, { status: 'passed' }] },
  ]) {
    const r = report();
    Object.assign(r.suites[0].suites[0].specs[0].tests[2], change);
    assert.throws(() => browserCounts(r));
  }
});
test('reuse is limited to the exact tree and local toolchain for one day', () => {
  const proof = { ...identity, finishedAt: new Date(now).toISOString(), status: 'passed', passed: browserCounts(report()) };
  assert.ok(acceptsProof(proof, identity, now));
  for (const field of Object.keys(identity)) {
    assert.ok(!acceptsProof(proof, { ...identity, [field]: 'different' }, now));
  }
  for (const patch of [{ status: 'pending' }, { passed: {} }, { finishedAt: 'invalid' }]) {
    assert.ok(!acceptsProof({ ...proof, ...patch }, identity, now));
  }
  for (const time of [now - 1, now + 86400000]) {
    assert.ok(!acceptsProof(proof, identity, time));
  }
});
test('main needs same-tree staging still live, human acceptance and a recent verified backup', () => {
  const staging = { tree: identity.tree, status: 'promoted-and-verified', branch: 'develop', candidate: { id: 'dpl_dev' } };
  const backup = { finishedAt: new Date(now).toISOString(), digestMatched: true, status: 'uploaded-and-downloaded' };
  const input = { staging, backup, accepted: true, tree: identity.tree, stagingId: 'dpl_dev' };
  requireProductionInputs(input, now);
  for (const patch of [
    { stagingId: 'dpl_other' },
    { accepted: false },
    { tree: 'other' },
    { staging: { ...staging, status: 'candidate' } },
    { backup: { ...backup, digestMatched: false } },
    { backup: { ...backup, finishedAt: 'invalid' } },
  ]) {
    assert.throws(() => requireProductionInputs({ ...input, ...patch }, now));
  }
  assert.throws(() => requireProductionInputs(input, now + 26 * 3600000));
});
test('local candidates cannot change backend, registration or telemetry or impersonate push CI', () => {
  const url = releaseTargets.main.selfHostedUrl;
  const prev = { meta: { backendUrl: url, signupEnabled: 'true', telemetryEnabled: 'false' } };
  const env = { VITE_SUPABASE_URL: url, VITE_ENABLE_SIGNUP: 'true' };
  checkUnchangedSettings('main', prev, env);
  for (const patch of [
    { VITE_ENABLE_SIGNUP: 'false' },
    { VITE_PRODUCT_TELEMETRY_ENABLED: 'true' },
    { VITE_SUPABASE_URL: 'https://example.test' },
  ]) {
    assert.throws(() => checkUnchangedSettings('main', prev, { ...env, ...patch }));
  }
  const args = prebuiltArgs('main', identity.tree);
  assert.ok(args.includes('--skip-domain'));
  assert.ok(!args.some((a) => a.startsWith('ciRun=') || a.startsWith('githubDeployment=')));
});

test('runtime follows the project Node range even before installation', () => {
  for (const version of ['v22.22.2', 'v22.24.0']) {
    assert.ok(supportedNode(version));
  }
  for (const version of ['v22.17.0', 'v22.22.1', 'v24.20.0']) {
    assert.ok(!supportedNode(version));
  }
});

test('release uses the source branch and origin in the isolated copy and refuses a different tree or unsafe URL', () => {
  const source = { root: '/source', branch: 'develop', sha: 'b'.repeat(40), tree: identity.tree };
  const origin = 'https://github.com/Dmitryaf/trajectory-life.git';
  const calls = [];
  function fake(overrides = {}) {
    return (...args) => {
      calls.push(args);
      return {
        '-C /source config --get remote.origin.url': origin,
        'branch --show-current': 'develop',
        'rev-parse HEAD': source.sha,
        'rev-parse HEAD^{tree}': source.tree,
        ...overrides,
      }[args.join(' ')];
    };
  }
  attachReleaseSource(source, fake());
  assert.ok(calls.some((args) => args.join(' ') === 'init --quiet --initial-branch=develop'));
  assert.ok(calls.some((args) => args.join(' ') === 'remote add origin ' + origin));
  assert.ok(calls.some((args) => args.join(' ') === 'fetch --quiet --depth=1 --no-tags /source ' + source.sha));
  for (const delta of [
    { 'rev-parse HEAD^{tree}': 'c'.repeat(40) },
    { 'rev-parse HEAD': 'c'.repeat(40) },
    { 'branch --show-current': 'main' },
    { '-C /source config --get remote.origin.url': 'https://user@example.com/other.git' },
  ]) {
    assert.throws(() => attachReleaseSource(source, fake(delta)));
  }
});
