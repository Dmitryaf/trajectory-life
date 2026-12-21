import { readFile } from 'node:fs/promises';
import { devices, expect, test, type Page } from '@playwright/test';
import { buildDemoPayload } from '../scripts/generate-test-user-data.mjs';

const anchor = '2026-11-30';
const marker = 'Первая поездка в Калугу';

function archive(years: number) {
  const base = buildDemoPayload(anchor);
  const samples = base.dailyEntries.filter((entry) => !entry.experimentId);
  const end = Date.parse(anchor);
  const start = Date.parse(`${2026 - years}-11-30`);
  const dates = Array.from({ length: (end - start) / 86400000 }, (_, i) => new Date(start + (i + 1) * 86400000).toISOString().slice(0, 10));
  return {
    ...base,
    dailyEntries: dates.map((date, i) => ({ ...samples[i % samples.length], date, updatedAt: date + 'T21:00:00.000Z' })),
    results: dates.map((date, i) => ({
      ...base.results[i % base.results.length],
      id: i + 1,
      date,
      ...(i === 0 ? { title: marker } : {}),
      createdAt: date + 'T20:00:00.000Z',
    })),
    lifeEvents: dates
      .filter((_, i) => i % 7 === 0)
      .map((date, i) => ({ ...base.lifeEvents[i % base.lifeEvents.length], id: i + 1, date, createdAt: date + 'T18:00:00.000Z' })),
  };
}

async function prepare(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await session.send('Performance.enable');
  await page.clock.setFixedTime(new Date(anchor + 'T12:00:00Z'));
  page.on('dialog', (dialog) =>
    dialog.type() === 'confirm' && dialog.message().startsWith('Заменить текущие записи') ? dialog.accept() : dialog.dismiss(),
  );
  await page.goto('/settings#backup-settings');
  await page.locator('#backup-settings').waitFor();
  return session;
}

async function restore(page: Page, buffer: Buffer, code?: string) {
  const card = page.locator('#backup-settings');
  await card.locator('input[type=file]').setInputFiles({ name: 'archive.json', mimeType: 'application/json', buffer });
  if (code) {
    await card.getByRole('button', { name: 'Использовать код восстановления' }).click();
    await card.getByLabel('Код восстановления').fill(code);
    await card.getByRole('button', { name: 'Открыть копию' }).click();
  }
  await page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true }).waitFor({ timeout: 60000 });
}

async function download(page: Page, name = 'Скачать копию без пароля') {
  const visible = await page.getByRole('button', { name, exact: true }).isVisible();
  if (name === 'Скачать копию без пароля' && !visible) {
    await page.getByText('Экспорт без пароля', { exact: true }).click();
  }
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name, exact: true }).click();
  return readFile((await (await pending).path())!);
}

for (const years of [1, 5, 10]) {
  test(`archive round trip in years: ${years}`, async ({ page, browser, baseURL }) => {
    page.setDefaultTimeout(30000);
    const data = archive(years);
    const session = await prepare(page);
    const ms: Record<string, number> = {};
    let start = performance.now();
    function mark(key: string) {
      ms[key] = Math.round(performance.now() - start);
      start = performance.now();
    }
    await restore(page, Buffer.from(JSON.stringify(data)));
    mark('import');
    await page.goto('/today');
    await page.locator('.today-writing textarea').waitFor();
    mark('today');
    await page.goto('/more');
    const search = page.getByRole('searchbox');
    await search.waitFor();
    mark('journal');
    await search.fill(marker);
    await page.locator('.journal-entry-link').filter({ hasText: marker }).waitFor();
    mark('search');
    await page.goto('/trends');
    await page.locator('.trend-metric-card canvas').first().waitFor();
    mark('trends');
    const heapBytes = (await session.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize')?.value;
    await page.goto('/settings#backup-settings');
    const card = page.locator('#backup-settings');
    await card.waitFor();
    start = performance.now();
    const plain = await download(page);
    mark('export');
    const baseline = JSON.parse(plain.toString());
    for (const key of ['dailyEntries', 'results', 'lifeEvents'] as const) {
      expect(baseline[key]).toHaveLength(data[key].length);
    }
    await expect(card.getByText('Отдельный файл с другим паролем')).toHaveCount(0);
    await card.getByRole('button', { name: 'Сохранить копию' }).click();
    const secret = 'Временная строка для испытаний';
    await card.getByLabel('Придумайте пароль для копий').fill(secret);
    await card.getByLabel('Повторите пароль').fill(secret);
    start = performance.now();
    await card.getByRole('button', { name: 'Получить код для копий' }).click();
    await card.getByText('Показать код для копий').click();
    const code = await card.locator('code').innerText();
    await card.getByLabel('Код для копий', { exact: true }).fill(code);
    await card.getByRole('button', { name: 'Проверить код' }).click();
    const encrypted = await download(page, 'Скачать первую копию');
    mark('protect');
    const context = await browser.newContext({ ...devices['Pixel 5'], baseURL });
    try {
      const receiver = await context.newPage();
      await prepare(receiver);
      start = performance.now();
      await restore(receiver, encrypted, code);
      mark('recover');
      await receiver.reload();
      const restored = JSON.parse((await download(receiver)).toString());
      expect(restored).toEqual({ ...baseline, exportedAt: expect.any(String) });
      console.log(JSON.stringify({ years, days: data.dailyEntries.length, bytes: plain.length, heapBytes, ms }));
    } finally {
      await context.close();
    }
  });
}
