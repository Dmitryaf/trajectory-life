import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { git } from './runtime.mjs';
import {
  attachReleaseSource,
  supportedNode,
  acceptsProof,
  browserCounts,
  checkUnchangedSettings,
  requireProductionInputs,
} from './local-policy.mjs';
import { deploy } from './deploy.mjs';
import { prebuiltArgs, releaseTargets } from './release-policy.mjs';
import { assertPublishedBackend, publishedJavaScript } from './smoke.mjs';

const [command, ...args] = process.argv.slice(2);
const root = process.cwd();
const storage = resolve('qa/local-release');
const json = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const npm = (...params) => execFileSync(process.execPath, [process.env.npm_execpath, ...params], { stdio: 'inherit' });
const proofPath = join(storage, 'proof.json');
const proof = () => (existsSync(proofPath) ? json(proofPath) : null);

async function isolated(tree, run) {
  const dir = mkdtempSync(join(tmpdir(), 'trajectory-release-'));
  try {
    const archive = join(dir, 'source.tar');
    git('archive', '--format=tar', '-o', archive, tree);
    const app = join(dir, 'app');
    mkdirSync(app);
    execFileSync('tar', ['-xf', archive, '-C', app]);
    process.chdir(app);
    // Never inherit a developer's backend, release secrets or alternate Playwright selection.
    for (const key of Object.keys(process.env)) {
      if (
        /^(VITE_|VERCEL_|SUPABASE_|PLAYWRIGHT_JSON_|GIT_INDEX_FILE$|GIT_DIR$|GIT_WORK_TREE$|GIT_COMMON_DIR$|GIT_OBJECT_DIRECTORY$|GIT_NAMESPACE$|CI$)/i.test(
          key,
        )
      ) {
        delete process.env[key];
      }
    }
    process.env.HUSKY = '0';
    await run();
  } finally {
    process.chdir(root);
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function verify(identity) {
  if (!args.includes('--force') && acceptsProof(proof(), identity)) {
    console.log('Reusing verified local tree', identity.tree);
    return;
  }
  writeFileSync(proofPath, JSON.stringify({ ...identity, status: 'pending' }));
  await isolated(identity.tree, async () => {
    npm('ci', '--no-audit', '--no-fund');
    npm('run', 'audit:dependencies');
    npm('run', 'check');
    process.env.E2E_PORT ||= '4393';
    process.env.PLAYWRIGHT_JSON_OUTPUT_FILE = resolve('test-results.json');
    try {
      const workers = process.env.TRAJECTORY_SERIAL_E2E === '1' ? '--workers=1' : '--workers=2';
      npm('run', 'test:e2e:ci', '--', '--forbid-only', workers, '--timeout=60000', '--reporter=list,json', '--update-snapshots=none');
    } finally {
      if (existsSync('test-results.json')) {
        copyFileSync('test-results.json', join(storage, 'tests.json'));
      }
    }
    const report = json('test-results.json');
    const passed = browserCounts(report);
    const record = { ...identity, status: 'passed', passed, skipped: report.stats.skipped, finishedAt: new Date().toISOString() };
    writeFileSync(proofPath, JSON.stringify(record, null, 2));
    console.log('Verified local tree', record);
  });
}

async function publish(branch, sha, identity) {
  const tree = identity.tree;
  const prod = branch === 'main';
  assert.ok(acceptsProof(proof(), identity), 'Run npm run release:verify before publishing');
  const backupPath = args.find((a) => a.startsWith('--backup='))?.slice(9);
  const backup = backupPath && json(resolve(backupPath));
  if (prod) {
    assert.ok(backup && args.includes('--staging-checked'), 'Staging and backup confirmation required');
  }
  const { orgId, projectId, projectName } = json('.vercel/project.json');
  assert.equal(projectId, 'prj_O0neiglfpJG0JKq6jBYLJOE6buR4');
  assert.equal(orgId, 'team_sZTFAJUNjw3uCHNZarBQgdVb');
  function assertCurrent() {
    assert.ok(acceptsProof(proof(), identity), 'Run npm run release:verify for this exact tree');
    assert.equal(
      git('-C', root, 'ls-remote', 'origin', 'refs/heads/' + branch).split(/\s/)[0],
      sha,
      'Local HEAD must match origin/' + branch,
    );
  }
  assertCurrent();
  await isolated(tree, async () => {
    attachReleaseSource({ root, branch, sha, tree }, git);
    mkdirSync('.vercel');
    writeFileSync('.vercel/project.json', JSON.stringify({ orgId, projectId, projectName }));
    npm('ci', '--no-audit', '--no-fund');
    process.env.VERCEL_TELEMETRY_DISABLED = '1';
    function vercel(params) {
      try {
        return execFileSync(
          process.execPath,
          [
            process.env.npm_execpath,
            'exec',
            '--yes',
            '--package=vercel@60.1.3',
            '--',
            'vercel',
            ...params,
            '--scope',
            orgId,
            '--no-color',
            '--non-interactive',
          ],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 480000, maxBuffer: 16000000 },
        ).trim();
      } catch {
        throw new Error('Vercel ' + params[0] + ' failed. Verify CLI login and project access.');
      }
    }
    const vercelApi = (path, method = 'GET') => {
      assert.equal(method, 'GET');
      return JSON.parse(vercel(['api', '/' + path + '?teamId=' + orgId]));
    };
    const local = {
      candidateArgs: [...prebuiltArgs(branch, sha), '--meta', 'verification=local', '--meta', 'sourceTree=' + tree],
      async checkTarget({ previous, inspect, clientEnvironment }) {
        checkUnchangedSettings(branch, previous, clientEnvironment);
        console.log('Verified backend and unchanged flags for', branch);
        if (prod) {
          requireProductionInputs({
            tree,
            staging: json(join(storage, 'develop.json')),
            stagingId: (await inspect(releaseTargets.develop.alias)).id,
            backup,
            accepted: args.includes('--staging-checked'),
          });
        }
      },
      async checkCandidate(origin, assets, environment) {
        const backend = environment.VITE_SUPABASE_URL.trim();
        const apikey = environment.VITE_SUPABASE_ANON_KEY.trim();
        assertPublishedBackend(
          await publishedJavaScript(origin, assets),
          backend,
          apikey,
          prod ? 'https://' + releaseTargets.main.projectRef + '.supabase.co' : releaseTargets.main.selfHostedUrl,
        );
        const response = await fetch(backend + '/auth/v1/settings', {
          headers: { apikey },
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        });
        assert.equal(response.status, 200);
        assert.equal(typeof (await response.json()).external, 'object');
      },
    };
    try {
      await deploy({ branch, sha, tree, projectId, vercel, vercelApi, assertCurrent, local });
      assert.equal(json('qa/ci/deployment.json').status, 'promoted-and-verified');
    } finally {
      if (existsSync('qa/ci/deployment.json')) {
        copyFileSync('qa/ci/deployment.json', join(storage, branch + '.json'));
      }
    }
    console.log('Published and verified', branch, sha, releaseTargets[branch].alias);
  });
}

function identityFor(tree) {
  return { tree, platform: process.platform, arch: process.arch, node: process.version, npm: process.env.npm_config_user_agent };
}

function reportStatus(identity, sha) {
  const branch = git('branch', '--show-current');
  const changes = git('--no-optional-locks', 'status', '--porcelain', '--untracked-files=normal');
  const valid = acceptsProof(proof(), identity);
  const linked = existsSync('.vercel/project.json');
  const runtime = supportedNode(identity.node);
  console.log('Локальная проверка без сети и публикации. Ветка', branch || '(отделённый HEAD)', sha.slice(0, 10));
  console.log(runtime ? 'Node.js ' + identity.node : 'Нужна Node.js 22.22.2 или новее в пределах 22.x. Сейчас ' + identity.node);
  console.log(changes ? 'Есть локальные изменения. В поставку войдёт только HEAD. Проверьте git status -sb.' : 'Локальных изменений нет.');
  console.log(
    linked
      ? 'Есть файл связи с Vercel. Доступ и проект проверяются при поставке.'
      : 'Нет привязки Vercel. См. docs/operations/DELIVERY.md.',
  );
  console.log(
    valid ? 'Проверка HEAD действует.' : 'Нет действующей проверки HEAD. После подготовки окружения выполните npm run release:verify.',
  );
  for (const target of ['develop', 'main']) {
    const file = join(storage, target + '.json');
    if (!existsSync(file)) {
      continue;
    }
    const receipt = json(file);
    const matches = receipt.branch === target && receipt.tree === identity.tree && receipt.status === 'promoted-and-verified';
    console.log(target, matches ? '— есть отчёт об успешном выпуске этого дерева.' : '— отчёт не подтверждает выпуск этого дерева.');
  }
  console.log('Состояние GitHub, доменов и резервной копии не проверялось.');
  if (!runtime || !valid || !linked || changes) {
    process.exitCode = 1;
  }
}

async function main() {
  assert.ok(!process.env.GITHUB_ACTIONS, 'Local release cannot run in GitHub Actions');
  if (command === 'status') {
    return reportStatus(identityFor(git('rev-parse', 'HEAD^{tree}')), git('rev-parse', 'HEAD'));
  }
  if (!supportedNode(process.version)) {
    console.error('Нужна Node.js 22.22.2 или новее в пределах 22.x. Сейчас ' + process.version + '. См. docs/README.md.');
    process.exitCode = 1;
    return;
  }
  const verifyOnly = command === 'verify';
  if (!verifyOnly) {
    console.log('Checking local proof, remote branch and access for', command);
  }
  assert.ok(verifyOnly || Object.hasOwn(releaseTargets, command));
  assert.ok(
    args.every((a) =>
      verifyOnly ? ['--force', '--staged'].includes(a) : command === 'main' && (a === '--staging-checked' || a.startsWith('--backup=')),
    ),
  );
  const sha = git('rev-parse', 'HEAD');
  const tree = args.includes('--staged') ? git('write-tree') : git('rev-parse', 'HEAD^{tree}');
  if (git('diff', '--name-only', tree, '--', 'package.json', 'scripts/ci')) {
    console.error('Команды поставки изменены относительно выбранного дерева. Проверьте git status -sb и согласуйте версию.');
    process.exitCode = 1;
    return;
  }
  const identity = identityFor(tree);
  mkdirSync(storage, { recursive: true });
  if (verifyOnly) {
    await verify(identity);
  } else {
    await publish(command, sha, identity);
  }
}

main().catch((error) => {
  // Do not leak provider responses or secret-bearing assertion details.
  if (command === 'verify') {
    console.error(error.message);
  } else if (command === 'status') {
    console.error('Проверьте корень Git и формат отчётов в qa/local-release. См. docs/operations/DELIVERY.md.');
  } else {
    console.error(
      'Выпуск остановлен. Сверьте фактическую версию на домене и отчёт поставки, затем npm run release:status и docs/operations/DELIVERY.md.',
    );
  }
  process.exitCode = 1;
});
