import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { test, expect, type Page } from './fixtures';
import { readDemoPayload } from './demo-data';
import { protectDiary, unlockDiary, isProtectedDiary } from '../src/services/diaryProtection';
import { expectPageFitsViewport } from './layout-assertions';

test('locks a protected profile and preserves in-app reminders without pushing data', async ({ page, browser }) => {
  test.setTimeout(85000);
  page.setDefaultTimeout(12000);
  const backend = 'https://diary.example.test';
  const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const user = {
    id: owner,
    email: 'account@example.test',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-07-14T12:00:00Z',
  };
  const server = await createServer({
    logLevel: 'error',
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(backend),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('synthetic-public-key'),
      'import.meta.env.VITE_ENABLE_DIARY_PROTECTION': JSON.stringify('true'),
      'import.meta.env.VITE_REQUIRE_AUTH': JSON.stringify('true'),
      'import.meta.env.VITE_PRODUCT_TELEMETRY_ENABLED': JSON.stringify('false'),
    },
    server: { host: '127.0.0.1', port: 0 },
  });
  await server.listen();
  try {
    const address = server.httpServer!.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing local server');
    }
    const origin = 'http://127.0.0.1:' + address.port;
    const password = 'Очень длинная строка для теста';
    const context = { purpose: 'cloud', owner, revision: 1 } as const;
    const payload = readDemoPayload();
    const { file, recoveryCode } = await protectDiary(payload, password, context);
    let row: { payload: unknown; revision: number; updated_at: string } = { payload: file, revision: 1, updated_at: payload.exportedAt };
    const requests: string[] = [];
    let cancelled = 0;
    let conversions = 0;
    const ticket = '55555555-5555-4555-8555-555555555555';
    async function prepareProfile(page: Page, token: string) {
      await page.addInitScript(
        ({ user, token }) => {
          localStorage.setItem(
            'sb-diary-auth-token',
            JSON.stringify({
              access_token: token,
              refresh_token: 'synthetic',
              expires_in: 3600,
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              token_type: 'bearer',
              user,
            }),
          );
        },
        { user, token },
      );
      await page.routeWebSocket('wss://diary.example.test/**', () => {});
      await page.route(backend + '/**', async (route) => {
        const req = route.request();
        requests.push(req.url() + ' ' + (req.postData() ?? ''));
        const path = new URL(req.url()).pathname;
        if (path === '/auth/v1/user') {
          return route.fulfill({ json: user });
        }
        if (path === '/rest/v1/rpc/diary_protection_ticket') {
          const body = req.postDataJSON();
          expect(body.p_owner).toBe(owner);
          if (body.p_action === 'cancel') {
            cancelled++;
          }
          return route.fulfill({ json: ticket });
        }
        if (path === '/rest/v1/rpc/protect_diary_snapshot') {
          const body = req.postDataJSON();
          expect(body.p_ticket).toBe(ticket);
          expect(body.p_revision).toBe(row.revision);
          expect(isProtectedDiary(body.p_snapshot)).toBe(true);
          row = { payload: body.p_snapshot, revision: row.revision + 1, updated_at: new Date().toISOString() };
          conversions++;
          // Simulate a lost acknowledgement with an empty success response after commit.
          return route.fulfill({ status: 204 });
        }
        if (path === '/rest/v1/trajectory_snapshots') {
          if (req.method() === 'POST') {
            return route.fulfill({ status: 409, json: { code: '23505' } });
          }
          if (req.method() === 'PATCH') {
            const updated = req.postDataJSON();
            expect(isProtectedDiary(updated.payload)).toBe(true);
            row = updated;
          }
          return route.fulfill({ json: [row] });
        }
        return route.fulfill({ json: [] });
      });
    }
    const transition = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      row = { payload, revision: 1, updated_at: payload.exportedAt };
      await prepareProfile(transition, 'transition-session');
      await transition.goto(origin + '/settings#data-settings');
      await transition.getByRole('button', { name: 'Защитить облачную копию' }).click();
      await transition.getByLabel('Пароль дневника', { exact: true }).fill(password);
      await transition.getByLabel('Повторите пароль дневника').fill(password);
      await transition.getByLabel('Я сохранил резервную копию', { exact: false }).check();
      await transition.getByRole('button', { name: 'Получить код' }).click();
      const panel = transition.locator('.protection');
      await expect(panel).toContainText('Сохраните код восстановления');
      await expectPageFitsViewport(transition);
      await panel.screenshot({ path: test.info().outputPath('recovery.png'), animations: 'disabled' });
      await panel.getByText('Показать код', { exact: true }).click();
      const code = await panel.locator('code').innerText();
      const field = panel.getByLabel('Вставьте сохранённый код');
      await field.fill('не совпадает');
      await panel.getByRole('button', { name: 'Включить шифрование' }).click();
      await expect(panel.getByRole('alert')).toContainText('Код не совпадает');
      expect(conversions).toBe(0);
      await field.fill(code);
      await panel.getByRole('button', { name: 'Включить шифрование' }).click();
      await expect(transition.locator('#cloud-settings')).toContainText('Копия в облаке проверена');
      expect(conversions).toBe(1);
      expect(cancelled).toBe(1);
      expect(requests.join(' ')).not.toContain(code);
      const converted = (await unlockDiary(row.payload, { recoveryCode: code }, { ...context, revision: 2 })) as typeof payload;
      expect(converted.dailyEntries).toHaveLength(payload.dailyEntries.length);
      await transition.reload();
      await expect(transition.getByLabel('Пароль дневника', { exact: true })).toBeVisible();
    } finally {
      await transition.close();
    }
    row = { payload: file, revision: 1, updated_at: payload.exportedAt };
    await prepareProfile(page, 'first-session');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + '/settings#reminder-settings');
    await expect(page.getByLabel('Пароль дневника', { exact: true })).toBeVisible();
    await page.locator('.unlock-diary').screenshot({ path: test.info().outputPath('unlock.png'), animations: 'disabled' });
    await expect(page.locator('.bottom-nav')).toHaveCount(0);
    await expectPageFitsViewport(page);
    await page.getByLabel('Пароль дневника', { exact: true }).fill('другой пароль');
    await page.getByRole('button', { name: 'Открыть', exact: true }).click();
    await expect(page.getByText('Не удалось открыть дневник.', { exact: false })).toBeVisible();
    await page.getByLabel('Пароль дневника', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Открыть', exact: true }).click();
    await expect(page.getByText('В защищённом дневнике', { exact: false })).toBeVisible();
    await expect(page.getByText('Фоновые уведомления')).toHaveCount(0);
    await page.getByRole('button', { name: 'Дневник', exact: true }).click();
    const toggle = page.getByRole('switch', { name: /Заметка дня/ });
    const before = await toggle.getAttribute('aria-checked');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
    await page.getByRole('button', { name: 'Данные', exact: true }).click();
    await expect(page.locator('#cloud-settings')).toContainText('Облако синхронизировано', { timeout: 10000 });
    await expect.poll(() => row.revision).toBeGreaterThan(1);
    const regular = page.locator('.regular');
    await regular.getByRole('button', { name: 'Настроить копии' }).click();
    await regular.getByLabel('Пароль дневника', { exact: true }).fill(password);
    await regular.getByLabel('Код восстановления дневника').fill(recoveryCode);
    await regular.getByRole('button', { name: 'Связать копии' }).click();
    const files = [];
    for (const name of ['Скачать и включить напоминания', 'Скачать защищённую копию']) {
      const download = page.waitForEvent('download');
      await regular.getByRole('button', { name, exact: true }).click();
      const encrypted = JSON.parse(await readFile(await (await download).path(), 'utf8'));
      expect(isProtectedDiary(encrypted)).toBe(true);
      files.push(encrypted);
      for (const secret of [{ password }, { recoveryCode }]) {
        const copy = (await unlockDiary(encrypted, secret, { purpose: 'backup' })) as typeof payload;
        expect(copy.dailyEntries.length).toBe(payload.dailyEntries.length);
        expect(copy.settings.showDailyNote).toBe(before !== 'true');
      }
    }
    expect(files[0].keys.password.data).not.toEqual(files[1].keys.password.data);
    await expect(regular).toContainText('Для этих файлов подходят пароль и код');

    await page.getByRole('button', { name: 'Дневник', exact: true }).click();
    const opened = (await unlockDiary(row.payload, { recoveryCode }, { ...context, revision: row.revision })) as typeof payload;
    expect(opened.dailyEntries.length).toBe(payload.dailyEntries.length);
    expect(opened.settings.showDailyNote).toBe(before !== 'true');
    const second = await browser.newPage({ colorScheme: 'dark' });
    try {
      await prepareProfile(second, 'new-account-session');
      await second.goto(origin + '/settings#daily-settings');
      await expect(second.getByLabel('Пароль дневника', { exact: true })).toBeVisible();
      await expect(second.locator('.bottom-nav')).toHaveCount(0);
      await second.getByRole('button', { name: 'Использовать код восстановления' }).click();
      await second.getByLabel('Код восстановления').fill(recoveryCode);
      await second.getByRole('button', { name: 'Открыть', exact: true }).click();
      await expect(second.getByRole('switch', { name: /Заметка дня/ })).toHaveAttribute(
        'aria-checked',
        before === 'true' ? 'false' : 'true',
      );
    } finally {
      await second.close();
    }
    await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }));
    await page.reload();
    await page.getByRole('button', { name: 'Использовать код восстановления' }).click();
    await page.getByLabel('Код восстановления').fill(recoveryCode);
    await page.getByRole('button', { name: 'Открыть', exact: true }).click();
    await expect(toggle).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
    const marker = 'Сегодня впервые пробежал вдоль набережной';
    if ((await toggle.getAttribute('aria-checked')) === 'false') {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
    }
    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    await nav.getByRole('link', { name: 'Сегодня' }).click();
    const note = page.getByLabel('Заметка дня', { exact: true });
    await note.fill(marker);
    await expect(page.locator('.floating-save-button')).toBeVisible();
    await note.blur();
    await nav.getByRole('link', { name: 'Обзоры' }).click();
    await expect(page.locator('.page--week')).toBeVisible();
    await nav.getByRole('link', { name: 'Сегодня' }).click();
    await expect(note).toHaveValue(marker);
    await page.locator('.floating-save-button').click();
    await expect(page.getByText(/Запись за .* обновлена на устройстве|День сохранён на устройстве/)).toBeVisible();
    await nav.getByRole('link', { name: 'Журнал' }).click();
    await page.getByRole('searchbox', { name: 'Поиск по всем записям' }).fill(marker);
    await expect(page.locator('.journal-entry-link')).toHaveCount(1);
    for (const secret of [marker, password, recoveryCode, 'dailyEntries', 'weeklyReviews', 'reminder_push_devices']) {
      expect(requests.join(' ')).not.toContain(secret);
    }
  } finally {
    await server.close();
  }
});
