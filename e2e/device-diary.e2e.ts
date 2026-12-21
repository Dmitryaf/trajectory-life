import { readCode, confirmSuffix } from './recovery-code';
import { openLegacyNote } from './legacy-note';
import { readFile } from 'node:fs/promises';
import { isProtectedDiary, unlockDiary } from '../src/services/diaryProtection';
import { readDemoPayload } from './demo-data';
import { createServer } from 'vite';
import { test, expect } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';

const backend = 'https://device.example.test';
const user = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'account@example.test',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-07-14T12:00:00Z',
};

test('separates the explicit device diary from an account in a second tab', async ({ page, context, browser }, info) => {
  test.setTimeout(100000);
  page.setDefaultTimeout(14000);
  const server = await createServer({
    logLevel: 'error',
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(backend),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('synthetic'),
      'import.meta.env.VITE_ENABLE_DIARY_PROTECTION': JSON.stringify('true'),
      'import.meta.env.VITE_ENABLE_SIGNUP': JSON.stringify('false'),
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
    const requests: string[] = [];
    let snapshot: unknown;
    let writes = 0;
    const note = 'Вечером купил билеты на поезд';
    await context.routeWebSocket('wss://device.example.test/**', () => {});
    await context.route(backend + '/**', async (route) => {
      const req = route.request();
      requests.push(req.url() + ' ' + (req.postData() ?? ''));
      const path = new URL(req.url()).pathname;
      if (path.endsWith('/rpc/diary_protection_ticket')) {
        return route.fulfill({ json: '55555555-5555-4555-8555-555555555555' });
      }
      if (path.endsWith('/rpc/protect_diary_snapshot')) {
        const body = req.postDataJSON();
        expect(body.p_revision).toBe(0);
        expect(body.p_owner).toBe(user.id);
        expect(isProtectedDiary(body.p_snapshot)).toBe(true);
        snapshot = body.p_snapshot;
        writes++;
        return route.fulfill({ status: 204 });
      }
      if (path.endsWith('/trajectory_snapshots')) {
        expect(req.method()).toBe('GET');
        return route.fulfill({ json: snapshot ? [{ payload: snapshot, revision: 1, updated_at: new Date().toISOString() }] : [] });
      }
      const json = req.url().includes('/auth/v1/user') ? user : [];
      await route.fulfill({ json });
    });
    await page.setViewportSize({ width: 390, height: 850 });
    await page.goto(origin + '/login');
    const help = page.locator('.recovery-help');
    await help.locator('summary').click();
    await help.locator('select').selectOption({ label: 'Потерял пароль и код' });
    await expect(help).toContainText('поддержка не сможет восстановить доступ к защищённым записям');
    await expect(help.getByRole('link')).toHaveAttribute('href', /^mailto:trajectory-life@mail.ru/);
    await page.getByRole('link', { name: 'Вести дневник без регистрации' }).click();
    await expect(page.getByText(/очистить данные браузера/)).toBeVisible();
    await expectPageFitsViewport(page);
    await page.screenshot({ path: info.outputPath('device.png') });
    await page.getByRole('button', { name: 'Начать без регистрации' }).click();
    await page.getByRole('button', { name: 'Пока пропустить' }).click();
    await openLegacyNote(page);
    const field = page.getByLabel('Заметка дня', { exact: true });
    await field.fill(note);
    await page.locator('.floating-save-button').click();
    await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
    await page.reload();
    await expect(field).toHaveValue(note);
    await field.fill(note + ' на пятницу');
    await expect(page.getByText(/Черновик сохранён/)).toBeVisible();
    await page.getByRole('link', { name: 'Открыть настройки' }).click();
    await expect(page).toHaveURL(/\/device\/settings/);
    await page.getByRole('button', { name: 'Данные', exact: true }).click();
    await expect(page.locator('#cloud-settings')).toContainText('Записи хранятся в этом браузере');
    await expect(page.getByRole('heading', { name: 'Мои данные и защита' })).toBeVisible();
    await expect(page.locator('#cloud-settings')).not.toContainText('Защита в облаке');
    await expectPageFitsViewport(page);
    await page.screenshot({ path: info.outputPath('local-protection.png') });
    await expect(page.getByRole('button', { name: 'Сохранить копию' })).toBeVisible();
    await page.getByRole('button', { name: 'Аккаунт', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Открыть аккаунт' })).toHaveAttribute('href', '/login');
    expect(requests).toEqual([]);
    const account = await context.newPage();
    await account.goto(origin + '/');
    await expect(account.locator('#privacy')).toContainText('сквозное шифрование');
    await account.goto(origin + '/today');
    await expect(account).toHaveURL(/\/login/);
    await account.getByRole('link', { name: 'Вести дневник без регистрации' }).click();
    await expect(account.getByRole('button', { name: 'Продолжить вести дневник' })).toBeVisible();
    await expect(account.getByRole('link', { name: 'Создать аккаунт' })).toHaveCount(0);
    await account.getByRole('link', { name: 'Войти в аккаунт' }).click();
    await expect(account).toHaveURL(origin + '/login');
    await expect(account.getByRole('button', { name: 'Не помню пароль' })).toBeVisible();
    await account.evaluate(
      (user) =>
        localStorage.setItem(
          'sb-device-auth-token',
          JSON.stringify({
            access_token: 'synthetic',
            refresh_token: 'mock',
            expires_in: 3600,
            token_type: 'bearer',
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user,
          }),
        ),
      user,
    );
    await account.goto(origin + '/today');
    await expect(account.getByRole('heading', { name: 'Что запомнилось за последние дни?' })).toBeVisible();
    await expect(account.locator('body')).not.toContainText(note);
    await account.getByText('Как защищены мои записи?', { exact: true }).click();
    await expect(account.getByRole('link', { name: 'Защитить дневник' })).toHaveAttribute('href', '/settings#cloud-settings');
    await expect(account.locator('.privacy-offer')).toHaveCount(0);
    await page.goto(origin + '/device/today');
    await expect(field).toHaveValue(note + ' на пятницу');
    expect(requests.some((r) => r.includes(note))).toBe(false);
    expect(requests.some((r) => r.includes('trajectory_snapshots'))).toBe(true);
    account.setDefaultTimeout(11000);
    await account.goto(origin + '/login?connect=device');
    const panel = account.locator('.protection');
    const begin = async (expected = 'Записей по дням — 1') => {
      await panel.getByRole('button', { name: 'Подготовить копию с устройства' }).click();
      await panel.getByLabel('Пароль дневника', { exact: true }).fill('Пример пароля для входа в дневник');
      await panel.getByLabel('Повторите пароль дневника').fill('Пример пароля для входа в дневник');
      await panel.getByRole('checkbox', { name: /Я проверил другие устройства/ }).check();
      await panel.getByRole('button', { name: 'Получить код' }).click();
      await expect(panel).toContainText(expected);
    };
    await expect(panel.getByRole('button', { name: 'Подготовить копию с устройства' })).toBeEnabled();
    snapshot = readDemoPayload();
    await begin('В аккаунте уже есть данные');
    await panel.getByRole('button', { name: 'Отмена' }).click();
    expect(writes).toBe(0);
    snapshot = undefined;
    await begin();
    await panel.getByRole('button', { name: 'Отмена' }).click();
    expect(writes).toBe(0);
    await begin();
    await panel.getByText('Показать код', { exact: true }).click();
    const recoveryCode = await readCode(panel);
    await panel.getByText('Показать код', { exact: true }).click();
    await confirmSuffix(panel, recoveryCode);
    await account.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
    await panel.getByRole('button', { name: 'Зашифровать и скопировать' }).click();
    await expect(panel.getByRole('alert')).toBeVisible();
    expect(writes).toBe(0);
    await account.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: true, configurable: true }));
    await panel.getByRole('button', { name: 'Зашифровать и скопировать' }).click();
    await expect(account.locator('#cloud-settings')).toContainText('Копия в облаке проверена');
    expect(writes).toBe(1);
    expect(requests.some((r) => r.includes(note) || r.includes(recoveryCode))).toBe(false);
    await expect(unlockDiary(snapshot, { recoveryCode }, { purpose: 'cloud', owner: user.id, revision: 1 })).resolves.toMatchObject({
      dailyEntries: [{ importantFact: note }],
    });
    await account.getByRole('navigation', { name: 'Основная навигация' }).getByRole('link', { name: 'Сегодня' }).click();
    await expect(account.getByLabel('Заметка дня', { exact: true })).toHaveValue(note);
    await page.goto(origin + '/device/settings#backup-settings');
    const backup = page.locator('#backup-settings');
    await expect(backup.getByText('Отдельный файл с другим паролем')).toHaveCount(0);
    await backup.getByRole('button', { name: 'Сохранить копию' }).click();
    const password = 'Тест переноса в другой профиль';
    await backup.getByLabel('Придумайте пароль для копий').fill(password);
    await backup.getByLabel('Повторите пароль').fill(password);
    await backup.getByRole('button', { name: 'Получить код для копий' }).click();
    const download = page.waitForEvent('download');
    await backup.getByText('Показать код').click();
    const code = await readCode(backup);
    await confirmSuffix(backup, code);
    await backup.getByRole('button', { name: 'Проверить код' }).click();
    await backup.getByRole('button', { name: 'Скачать первую копию' }).click();
    const buffer = await readFile(await (await download).path());
    const clean = await browser.newContext();
    try {
      await clean.route(backend + '/**', (route) => route.abort());
      const restored = await clean.newPage();
      await restored.goto(origin + '/device/today');
      await restored.getByRole('button', { name: 'Начать без регистрации' }).click();
      await restored.getByRole('button', { name: 'Пока пропустить' }).click();
      await expect(restored.locator('.today-writing textarea')).toBeVisible();
      await restored.goto(origin + '/device/settings#backup-settings');
      const target = restored.locator('#backup-settings');
      await target.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer });
      await target.getByLabel('Пароль для копии').fill(password);
      restored.once('dialog', (dialog) => dialog.accept());
      await target.getByRole('button', { name: 'Открыть копию' }).click();
      await expect(restored.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
      await restored.goto(origin + '/device/today');
      await expect(restored.getByLabel('Заметка дня', { exact: true })).toHaveValue(note);
    } finally {
      await clean.close();
    }
    await page.goto(origin + '/device/today');
    await expect(field).toHaveValue(note + ' на пятницу');
    await page.reload();
    await expect(field).toHaveValue(note + ' на пятницу');
    expect(writes).toBe(1);
    await account.close();
  } finally {
    await server.close();
  }
});
