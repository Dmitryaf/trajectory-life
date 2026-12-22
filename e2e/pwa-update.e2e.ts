import { openLegacyNote } from './legacy-note';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });
let server: Server;
let origin: string;
let phase: 'A' | 'B' = 'A';
let fixtureRoot: string;
const contentTypes: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
};

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const outputs = path.resolve('test-results');
  await mkdir(outputs, { recursive: true });
  fixtureRoot = await mkdtemp(path.join(outputs, 'pwa-update-'));
  for (const version of ['A', 'B']) {
    await promisify(execFile)(
      process.execPath,
      [path.resolve('node_modules/vite/bin/vite.js'), 'build', '--outDir', path.join(fixtureRoot, version), '--logLevel', 'error'],
      {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          VITE_REQUIRE_AUTH: 'false',
          VITE_SUPABASE_URL: version === 'A' ? '' : 'https://unused.invalid',
          VITE_SUPABASE_ANON_KEY: '',
          VITE_ERROR_MONITORING_ENABLED: 'false',
        },
        timeout: 60_000,
      },
    );
    const directory = path.join(fixtureRoot, version);
    for (const file of ['index.html', 'diary.html']) {
      const html = (await readFile(path.join(directory, file), 'utf8')).replace(
        '<head>',
        `<head><meta name="pwa-test-version" content="${version}">`,
      );
      const revision = createHash('md5').update(html).digest('hex');
      const sw = await readFile(path.join(directory, 'sw.js'), 'utf8');
      const indexRevision = new RegExp(
        String.raw`((?:"url"|url):\s*"${file.replace('.', '\\.')}",\s*(?:"revision"|revision):\s*")[^"]+(")`,
      );
      expect(sw).toMatch(indexRevision);
      await writeFile(path.join(directory, file), html);
      await writeFile(
        path.join(directory, 'sw.js'),
        sw.replace(indexRevision, (_match, prefix: string, suffix: string) => `${prefix}${revision}${suffix}`),
      );
    }
  }
  server = createServer(async (request, response) => {
    const root = path.join(fixtureRoot, phase);
    const pathname = new URL(request.url!, 'http://localhost').pathname;
    const fallback = pathname === '/' ? '/index.html' : '/diary.html';
    const filename = path.resolve(root, '.' + (path.extname(pathname) ? pathname : fallback));
    if (!filename.startsWith(root + path.sep)) {
      response.writeHead(400).end();
      return;
    }
    try {
      const content = await readFile(filename);
      response.writeHead(200, {
        'Content-Type': contentTypes[path.extname(filename)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Expected a local diagnostic server');
  }
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function openInstalledVersion(page: Page) {
  phase = 'A';
  await page.goto(`${origin}/today`);
  await expect(page.locator('.app-shell')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

async function installNextVersion(page: Page) {
  phase = 'B';
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update();
  });
  await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting))).toBe(true);
}

test('refreshes an existing public landing after a real worker update and keeps its gallery usable', async ({ page }) => {
  test.setTimeout(30_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openInstalledVersion(page);
  await page.goto(origin);
  await expect(page.locator('.landing-hero')).toBeVisible();
  await expect(page.locator('meta[name="pwa-test-version"]')).toHaveAttribute('content', 'A');
  phase = 'B';
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  await expect(page.locator('meta[name="pwa-test-version"]')).toHaveAttribute('content', 'B', { timeout: 15_000 });
  for (const title of ['Сегодня', 'Дневник', 'Неделя', 'Месяц', 'Наблюдения', 'Настройки']) {
    await page.getByRole('tab', { name: title, exact: true }).click();
    await expect(page.getByRole('tabpanel').getByRole('img')).toHaveJSProperty('naturalWidth', 390);
  }
});

test('keeps the first thought, its draft and a favorite across offline reloads', async ({ page, context }) => {
  await openInstalledVersion(page);
  const field = page.getByLabel('Текст записи', { exact: true });
  await expect(field).toBeVisible();
  await context.setOffline(true);
  const marker = 'После дождя на тропинке появились следы птиц';
  await page.getByRole('button', { name: 'Мысль', exact: true }).click();
  await field.fill(marker);
  await expect(page.locator('.quick-line')).toContainText('Черновик сохранён');
  await page.reload();
  await expect(field).toHaveValue(marker);
  await expect(page.getByRole('button', { name: 'Мысль', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Записать', exact: true }).click();
  await expect(page.locator('.today-lines')).toContainText(marker);
  await page.getByRole('link', { name: 'Моя история', exact: true }).click();
  const bookmark = page.locator('.journal-row button');
  await bookmark.click();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Избранное', exact: true }).click();
  await expect(page.locator('.journal-entry-link')).toContainText(marker);
  await context.setOffline(false);
  await page.reload();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.journal-entry-link')).toHaveCount(1);
});

test('opens the first lazy journal route without reloading when the next build replaces its assets', async ({ page, context }) => {
  const eventsChunk = async (version: string) =>
    (await readdir(path.join(fixtureRoot, version, 'assets'))).find((file) => /^EventsView-.*\.js$/.test(file));
  const previous = await eventsChunk('A');
  expect(previous).toBeTruthy();
  const next = await eventsChunk('B');
  expect(next).toBeTruthy();
  expect(next).not.toBe(previous);
  await openInstalledVersion(page);
  const closeIntro = page.getByRole('button', { name: 'Закрыть объяснение' });
  if (await closeIntro.isVisible()) {
    await closeIntro.click();
  }
  await page.getByRole('button', { name: 'Пока пропустить', exact: true }).click();
  await page.getByRole('button', { name: 'Мысль', exact: true }).click();
  await page.locator('.today-writing textarea').fill('Проверка обновления');
  await page.locator('.today-writing button[type=submit]').click();
  const link = page.locator('.today-lines a');
  await expect(link).toContainText('Проверка обновления');
  const navigations: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) {
      navigations.push(request.url());
    }
  });
  await installNextVersion(page);
  const landing = await context.newPage();
  await landing.goto(origin);
  await expect(landing.locator('.landing-hero')).toBeVisible();
  await link.click();
  await expect(page.locator('.timeline-item').first()).toContainText('Проверка обновления');
  await expect(landing.locator('meta[name="pwa-test-version"]')).toHaveAttribute('content', 'A');
  expect(navigations).toEqual([]);
  await landing.close();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto(origin + '/today');
  await expect(reopened.locator('meta[name="pwa-test-version"]')).toHaveAttribute('content', 'B');
});

test('keeps unsaved input on the working screen while a new worker activates', async ({ page }) => {
  test.setTimeout(30_000);
  await openInstalledVersion(page);
  const closeIntro = page.getByRole('button', { name: 'Закрыть объяснение' });
  if (await closeIntro.isVisible()) {
    await closeIntro.click();
  }
  await page.getByRole('button', { name: 'Пока пропустить', exact: true }).click();
  await openLegacyNote(page);
  const note = page.getByLabel('Текст записи', { exact: true });
  await note.fill('Несохранённый текст во время обновления приложения');
  await expect(page.locator('.floating-save-button')).toBeVisible();
  await installNextVersion(page);
  // Even an explicitly forced activation must preserve dirty input.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const activated = new Promise<void>((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
    });
    registration.waiting!.postMessage({ type: 'SKIP_WAITING' });
    await activated;
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        for (const name of await caches.keys()) {
          const response = await (await caches.open(name)).match(new URL('/diary.html', location.href), { ignoreSearch: true });
          if (response && (await response.text()).includes('name="pwa-test-version" content="B"')) {
            return true;
          }
        }
        return false;
      }),
    )
    .toBe(true);
  await expect(page.locator('meta[name="pwa-test-version"]')).toHaveAttribute('content', 'A');
  await expect(note).toHaveValue('Несохранённый текст во время обновления приложения');
  await page.locator('.floating-save-button').click();
  await expect(page.locator('.floating-save-button')).toBeHidden();
});

for (const extension of ['js', 'css']) {
  test(`retries an unavailable shell ${extension} once and keeps manual recovery usable`, async ({ browser }) => {
    phase = 'A';
    const page = await browser.newPage({ serviceWorkers: 'block' });
    try {
      let attempts = 0;
      const pattern = `**/assets/ProductShell-*.${extension}`;
      await page.route(pattern, (route) => (++attempts <= 3 ? route.abort() : route.continue()));
      await page.goto(`${origin}/today?date=2026-10-25`, { waitUntil: 'commit' });
      await expect(page.getByRole('alert')).toContainText('Не удалось загрузить приложение');
      await expect.poll(() => attempts).toBe(2);
      await expect(page.locator('.page--today')).toHaveCount(0);
      await page.unroute(pattern);
      await page.getByRole('link', { name: 'Обновить страницу' }).click();
      await expect(page.locator('.page--today')).toBeVisible();
      await expect(page).toHaveURL(`${origin}/today?date=2026-10-25`);
      expect(await page.evaluate(() => sessionStorage.getItem('trajectory:preload-recovery'))).toBeNull();
    } finally {
      await page.close();
    }
  });
}
