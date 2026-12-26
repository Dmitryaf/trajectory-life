import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium, expect } from '@playwright/test';

const root = resolve('.local/native-preview');
const origin = 'https://diary.invalid';
const entry = 'Прогулка вдоль озера';
const draft = 'Черновик после прогулки';
const external = new Set();

async function visit(profile, task) {
  const context = await chromium.launchPersistentContext(profile, { offline: true });
  try {
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) {
        external.add(url.origin);
        return route.abort();
      }
      const file = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + sep) || !(await stat(file).catch(() => null))?.isFile()) {
        return route.fulfill({ status: 404 });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-12T10:00:00Z'));
    await page.goto(origin);
    await expect(page).toHaveURL(origin + '/today');
    await task(page, page.locator('.today-writing .quick-line textarea'));
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
    assert.deepEqual([...external], []);
  } finally {
    await context.close();
  }
}

const temp = await mkdtemp(resolve('.local/native-test-'));
try {
  const profile = resolve(temp, 'first');
  await visit(profile, async (page, field) => {
    await page.getByRole('button', { name: 'Пока пропустить' }).click();
    await field.fill(entry);
    await page.locator('.quick-line button[type=submit]').click();
    await expect(page.locator('.saved-line')).toContainText(entry);
    await field.fill(draft);
    await expect(page.locator('.quick-line .line-status')).toContainText('Черновик сохранён');
  });
  await visit(profile, async (page, field) => {
    await expect(page.locator('.saved-line')).toContainText(entry);
    await expect(field).toHaveValue(draft);
  });
  await visit(resolve(temp, 'second'), async (page, field) => {
    await page.getByRole('button', { name: 'Пока пропустить' }).click();
    await expect(field).toHaveValue('');
    await expect(page.locator('.saved-line')).toHaveCount(0);
  });
  console.log('Offline restart, draft and profile separation passed in Chromium.');
} finally {
  await rm(temp, { recursive: true, force: true });
}
