import { readCode, confirmSuffix } from './recovery-code';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { test, expect, type Page } from './fixtures';
import { readDemoPayload } from './demo-data';
import { openDiarySession, protectDiary, unlockDiary, isProtectedDiary } from '../src/services/diaryProtection';
import { expectPageFitsViewport } from './layout-assertions';

test('locks a protected profile and keeps scheduled notifications hidden without pushing data', async ({ page, browser, browserName }) => {
  test.setTimeout(160000);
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
    const origin = 'http://localhost:' + address.port;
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
        if (path === '/rest/v1/rpc/protect_diary_snapshot' || path === '/rest/v1/rpc/rotate_diary_snapshot') {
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
            if (new URL(req.url()).searchParams.get('revision') !== 'eq.' + row.revision) {
              return route.fulfill({ json: [] });
            }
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
      await transition.goto(origin + '/today');
      const offer = transition.getByRole('complementary', { name: 'Защита дневника' });
      await expect(offer).toBeVisible({ timeout: 15000 });
      await expectPageFitsViewport(transition);
      await offer.screenshot({ path: test.info().outputPath('privacy-offer.png') });
      await offer.getByRole('button', { name: 'Напомнить через месяц' }).click();
      await expect(offer).toBeHidden();
      await expect(transition.locator('.brand .cloud-status')).toHaveText('Синхронизировано');
      await expect(transition.locator('.brand a.cloud-status')).toHaveCount(0);
      await transition.getByLabel('Открыть меню аккаунта').click();
      const cloud = transition.getByRole('link', { name: 'Синхронизация', exact: true });
      await expect(cloud).toBeVisible();
      await expect(offer).toBeHidden();
      await cloud.click();
      await transition.getByText('Что изменится с шифрованием?').click();
      await expect(transition.locator('.protection-compare table')).toBeVisible();
      await expectPageFitsViewport(transition);
      await transition.getByRole('button', { name: 'Защитить облачную копию' }).click();
      await transition.getByLabel('Пароль дневника', { exact: true }).fill(password);
      await transition.getByLabel('Повторите пароль дневника').fill(password);
      const panel = transition.locator('.protection');
      await expect(panel).not.toContainText('сохраните резервную копию');
      await expect(panel).not.toContainText('Я сохранил резервную копию');
      await expect(panel).toContainText('Резервную копию можно скачать позже');
      await panel.getByRole('checkbox', { name: /Я проверил другие устройства/ }).check();
      await transition.getByRole('button', { name: 'Получить код' }).click();
      await expect(panel).toContainText('Сохраните код восстановления');
      await expect(panel.getByLabel('Последние 4 символа кода')).toHaveCount(0);
      await expect(panel.getByRole('button', { name: 'Включить шифрование' })).toBeDisabled();
      await expect(panel.getByRole('button', { name: 'Скачать памятку в PDF' })).toBeVisible();
      await expectPageFitsViewport(transition);
      await panel.screenshot({ path: test.info().outputPath('recovery.png'), animations: 'disabled' });
      const code = await readCode(panel);
      await confirmSuffix(panel, 'incorrect');
      await expect(panel.getByRole('button', { name: 'Включить шифрование' })).toBeDisabled();
      await expect(panel.getByRole('alert')).toContainText('Символы не совпадают');
      expect(conversions).toBe(0);
      await confirmSuffix(panel, code);
      await panel.getByRole('button', { name: 'Включить шифрование' }).click();
      await expect(transition.locator('#cloud-settings')).toContainText('Копия в облаке проверена');
      await expect(transition.locator('#cloud-settings')).toContainText('Дневник защищён');
      await expect(transition.locator('.cloud-status')).toHaveText('Синхронизировано');
      expect(conversions).toBe(1);
      expect(cancelled).toBe(1);
      expect(requests.join(' ')).not.toContain(code);
      const converted = (await unlockDiary(row.payload, { recoveryCode: code }, { ...context, revision: 2 })) as typeof payload;
      expect(converted.dailyEntries).toHaveLength(payload.dailyEntries.length);
      const backups = transition.locator('.regular');
      await backups.getByRole('button', { name: 'Сохранить копию' }).click();
      await expect(backups.getByLabel('Придумайте пароль для копий')).toHaveCount(0);
      await backups.getByLabel('Пароль дневника', { exact: true }).fill(password);
      await backups.getByLabel('Код восстановления дневника').fill(code);
      await backups.getByRole('button', { name: 'Связать копии' }).click();
      const firstDownload = transition.waitForEvent('download');
      await backups.getByRole('button', { name: 'Скачать первую копию' }).click();
      const firstFile = JSON.parse(await readFile(await (await firstDownload).path(), 'utf8'));
      await panel.getByRole('button', { name: 'Сменить пароль и код' }).click();
      await panel.getByRole('button', { name: 'Подтвердить кодом' }).click();
      await panel.getByLabel('Действующий код').fill(code);
      const replacement = 'Новый пароль для синтетического теста';
      await panel.getByLabel('Новый пароль дневника').fill(replacement);
      await panel.getByLabel('Повторите пароль дневника').fill(replacement);
      await panel.getByRole('checkbox').check();
      await panel.getByRole('button', { name: 'Получить код' }).click();
      const renewed = await readCode(panel);
      expect(renewed).not.toEqual(code);
      await confirmSuffix(panel, renewed);
      const rotate = panel.getByRole('button', { name: 'Обновить защиту' });
      await expect(rotate).toBeDisabled();
      const download = transition.waitForEvent('download');
      await panel.getByRole('button', { name: 'Скачать новую копию' }).click();
      const fresh = JSON.parse(await readFile(await (await download).path(), 'utf8'));
      await rotate.click();
      await expect(panel.getByRole('button', { name: 'Сменить пароль и код' })).toBeVisible();
      expect(conversions).toBe(2);
      expect(cancelled).toBe(2);
      for (const secret of [{ password: replacement }, { recoveryCode: renewed }]) {
        const decoded = (await unlockDiary(row.payload, secret, { ...context, revision: 3 })) as typeof payload;
        expect(decoded.dailyEntries).toHaveLength(payload.dailyEntries.length);
        expect(await unlockDiary(fresh, secret, { purpose: 'backup' })).toEqual(decoded);
      }
      await expect(unlockDiary(row.payload, { recoveryCode: code }, { ...context, revision: 3 })).rejects.toThrow();
      for (const secret of [{ password }, { recoveryCode: code }]) {
        const restored = (await unlockDiary(firstFile, secret, { purpose: 'backup' })) as typeof payload;
        expect(restored.dailyEntries).toEqual(converted.dailyEntries);
      }
      const renew = panel.getByRole('button', { name: 'Получить новый код восстановления' });
      await renew.click();
      await expect(panel.getByLabel('Новый пароль дневника')).toHaveCount(0);
      await expect(panel.getByRole('button', { name: 'Подтвердить кодом' })).toHaveCount(0);
      const currentPassword = panel.getByLabel('Действующий пароль');
      const issue = panel.getByRole('button', { name: 'Получить код', exact: true });
      await currentPassword.fill('Ошибочный пароль для проверки');
      await panel.getByRole('checkbox').check();
      await issue.click();
      await expect(panel.getByRole('alert')).toBeVisible();
      await expect(panel.getByRole('button', { name: 'Скачать памятку в PDF' })).toHaveCount(0);
      await currentPassword.fill(replacement);
      await issue.click();
      const abandoned = await readCode(panel);
      await panel.getByRole('button', { name: 'Отмена' }).click();
      expect(conversions).toBe(2);
      await expect(unlockDiary(row.payload, { recoveryCode: abandoned }, { ...context, revision: 3 })).rejects.toThrow();
      await expect(unlockDiary(row.payload, { recoveryCode: renewed }, { ...context, revision: 3 })).resolves.toMatchObject({
        dailyEntries: converted.dailyEntries,
      });
      await renew.click();
      await currentPassword.fill(replacement);
      await panel.getByRole('checkbox').check();
      await panel.getByRole('button', { name: 'Получить код', exact: true }).click();
      const lastCode = await readCode(panel);
      expect(lastCode).not.toEqual(renewed);
      expect(lastCode).not.toEqual(abandoned);
      const replaceCode = panel.getByRole('button', { name: 'Заменить код' });
      await expect(replaceCode).toBeDisabled();
      expect(conversions).toBe(2);
      await confirmSuffix(panel, lastCode);
      await replaceCode.click();
      await expect(renew).toBeVisible({ timeout: 15000 });
      expect(conversions).toBe(3);
      await expect(unlockDiary(row.payload, { recoveryCode: renewed }, { ...context, revision: 4 })).rejects.toThrow();
      for (const secret of [{ password: replacement }, { recoveryCode: lastCode }]) {
        const decoded = (await unlockDiary(row.payload, secret, { ...context, revision: 4 })) as typeof payload;
        expect(decoded.dailyEntries).toEqual(converted.dailyEntries);
      }
      await expect(unlockDiary(fresh, { recoveryCode: renewed }, { purpose: 'backup' })).resolves.toMatchObject({
        dailyEntries: converted.dailyEntries,
      });
      expect(requests.join(' ')).not.toContain(lastCode);
      expect(requests.join(' ')).not.toContain(renewed);
      expect(requests.join(' ')).not.toContain(replacement);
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
    await expect(page.locator('.settings-nav')).toBeVisible();
    await expect(page.locator('#reminder-settings')).toHaveCount(0);
    await expect(page.getByText('Фоновые уведомления')).toHaveCount(0);
    await page.getByRole('button', { name: 'Дневник', exact: true }).click();
    const toggle = page.getByRole('switch', { name: /Решение на неделю/ });
    const before = await toggle.getAttribute('aria-checked');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
    await page.getByRole('button', { name: 'Данные', exact: true }).click();
    await expect(page.locator('#cloud-settings')).toContainText('Облако синхронизировано', { timeout: 10000 });
    await expect.poll(() => row.revision).toBeGreaterThan(1);
    if (browserName === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('WebAuthn.enable');
      const device = page.locator('.trusted-device');
      await device.locator('summary').click();
      const enrollDevice = async (portable: boolean) => {
        const id = await cdp.send('WebAuthn.addVirtualAuthenticator', {
          options: {
            protocol: 'ctap2',
            ctap2Version: 'ctap2_1',
            transport: 'internal',
            hasResidentKey: true,
            hasPrf: true,
            hasHmacSecret: true,
            hasUserVerification: true,
            isUserVerified: true,
            automaticPresenceSimulation: true,
            defaultBackupEligibility: portable,
          },
        });
        await device.getByLabel('Код для подключения устройства').fill(recoveryCode);
        await device.getByRole('button', { name: 'Доверять этому устройству' }).click();
        return id;
      };
      const portable = await enrollDevice(true);
      await expect(device.getByRole('status')).toContainText('Проверьте код');
      await expect(device.getByRole('button', { name: 'Отозвать доверие' })).toHaveCount(0);
      await cdp.send('WebAuthn.removeVirtualAuthenticator', portable);
      const { authenticatorId } = await enrollDevice(false);
      await expect(device.getByRole('status')).toHaveText('Устройство подтверждено.');
      expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(recoveryCode);
      const isolated = await browser.newPage();
      try {
        await prepareProfile(isolated, 'untrusted-session');
        await isolated.goto(origin + '/settings#data-settings');
        await expect(isolated.getByLabel('Пароль дневника', { exact: true })).toBeVisible();
        await expect(isolated.getByRole('button', { name: 'Подтвердить на этом устройстве' })).toHaveCount(0);
      } finally {
        await isolated.close();
      }
      await page.reload();
      await page.getByRole('button', { name: 'Подтвердить на этом устройстве' }).click();
      await page.getByRole('button', { name: 'Данные', exact: true }).click();
      await device.locator('summary').click();
      const rotation = page.locator('.protection');
      await rotation.getByRole('button', { name: 'Сменить пароль и код' }).click();
      await rotation.getByRole('checkbox', { name: 'Подтвердить на этом устройстве' }).check();
      await expect(rotation.getByLabel('Действующий пароль')).toHaveCount(0);
      const alternate = 'Тест восстановления без старого кода';
      await rotation.getByLabel('Новый пароль дневника').fill(alternate);
      await rotation.getByLabel('Повторите пароль дневника').fill(alternate);
      await rotation.getByRole('checkbox', { name: /Я сохранил/ }).check();
      const beforeRotation = row.revision;
      await rotation.getByRole('button', { name: 'Получить код' }).click();
      await expect(rotation.getByRole('button', { name: 'Скачать новую копию' })).toBeVisible();
      await rotation.getByRole('button', { name: 'Отмена' }).click();
      expect(row.revision).toBe(beforeRotation);
      await device.getByRole('button', { name: 'Отозвать доверие' }).click();
      await page.reload();
      await expect(page.getByLabel('Пароль дневника', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Подтвердить на этом устройстве' })).toHaveCount(0);
      await page.getByLabel('Пароль дневника', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Открыть', exact: true }).click();
      await page.getByRole('button', { name: 'Данные', exact: true }).click();
      await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
    }
    const regular = page.locator('.regular');
    await regular.getByRole('button', { name: 'Сохранить копию' }).click();
    await regular.getByLabel('Пароль дневника', { exact: true }).fill(password);
    await regular.getByLabel('Код восстановления дневника').fill(recoveryCode);
    await regular.getByRole('button', { name: 'Связать копии' }).click();
    const files = [];
    for (const name of ['Скачать первую копию', 'Скачать защищённую копию']) {
      const download = page.waitForEvent('download');
      await regular.getByRole('button', { name, exact: true }).click();
      const encrypted = JSON.parse(await readFile(await (await download).path(), 'utf8'));
      expect(isProtectedDiary(encrypted)).toBe(true);
      files.push(encrypted);
      for (const secret of [{ password }, { recoveryCode }]) {
        const copy = (await unlockDiary(encrypted, secret, { purpose: 'backup' })) as typeof payload;
        expect(copy.dailyEntries.length).toBe(payload.dailyEntries.length);
        expect(copy.settings.showWeeklyDecision).toBe(before !== 'true');
      }
    }
    expect(files[0].keys.password.data).not.toEqual(files[1].keys.password.data);
    await expect(regular).toContainText('Для этих файлов подходят пароль и код');

    await page.getByRole('button', { name: 'Дневник', exact: true }).click();
    const opened = (await unlockDiary(row.payload, { recoveryCode }, { ...context, revision: row.revision })) as typeof payload;
    expect(opened.dailyEntries.length).toBe(payload.dailyEntries.length);
    expect(opened.settings.showWeeklyDecision).toBe(before !== 'true');
    const second = await browser.newPage({ colorScheme: 'dark' });
    try {
      await prepareProfile(second, 'new-account-session');
      await second.goto(origin + '/settings#daily-settings');
      await expect(second.getByLabel('Пароль дневника', { exact: true })).toBeVisible();
      await expect(second.locator('.bottom-nav')).toHaveCount(0);
      await second.getByRole('button', { name: 'Использовать код восстановления' }).click();
      await second.getByLabel('Код восстановления').fill(recoveryCode);
      await second.getByRole('button', { name: 'Открыть', exact: true }).click();
      await expect(second.getByRole('switch', { name: /Решение на неделю/ })).toHaveAttribute(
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
    const offlineRevision = row.revision;
    const marker = 'Сегодня впервые пробежал вдоль набережной';
    if ((await toggle.getAttribute('aria-checked')) === 'false') {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
    }
    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    await nav.getByRole('link', { name: 'Сегодня' }).click();
    const note = page.getByLabel('Заметка о сне', { exact: true });
    await note.fill(marker);
    await expect(page.locator('.floating-save-button')).toBeVisible();
    await note.blur();
    await nav.getByRole('link', { name: 'Моя история' }).click();
    await page.locator('.diary-periods summary').press('Enter');
    await page.getByRole('link', { name: 'Обзор недели', exact: true }).click();
    await expect(page.locator('.page--week')).toBeVisible();
    await nav.getByRole('link', { name: 'Сегодня' }).click();
    await expect(note).toHaveValue(marker);
    await page.locator('.floating-save-button').click();
    await expect(page.getByText(/Запись за .* обновлена на устройстве|День сохранён на устройстве/)).toBeVisible();
    await nav.getByRole('link', { name: 'Моя история' }).click();
    await page.getByRole('searchbox', { name: 'Поиск по всем записям' }).fill(marker);
    await expect(page.locator('.journal-entry-link')).toHaveCount(1);
    const bookmark = page.locator('.journal-row button');
    const key = await page.locator('.journal-entry-link').getAttribute('data-key');
    expect(key).toMatch(/^sleep:/);
    await page.context().setOffline(true);
    await bookmark.click();
    await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Избранное', exact: true }).click();
    await expect(page.locator('.journal-entry-link')).toHaveCount(1);
    expect(row.revision).toBe(offlineRevision);
    // Another writer saves a principle while the first device has no connection.
    const remote = await openDiarySession(row.payload, { password }, { ...context, revision: offlineRevision });
    const snapshot = remote.payload as typeof payload & { selfReminders?: unknown[] };
    const principle = {
      id: 'offline-peer',
      category: 'principle',
      text: 'Сначала проверить расписание поездов',
      createdAt: '2026-07-14T12:10:00.000Z',
    };
    const concurrent = { ...snapshot, selfReminders: [...(snapshot.selfReminders ?? []), principle] };
    row = {
      payload: await remote.write(concurrent, offlineRevision + 1),
      revision: offlineRevision + 1,
      updated_at: new Date().toISOString(),
    };
    await page.evaluate(() => Reflect.deleteProperty(navigator, 'onLine'));
    await page.context().setOffline(false);
    await expect.poll(() => row.revision, { timeout: 15000 }).toBeGreaterThan(offlineRevision + 1);
    const synced = (await unlockDiary(row.payload, { recoveryCode }, { ...context, revision: row.revision })) as typeof payload;
    expect(synced).toMatchObject({ selfReminders: expect.arrayContaining([principle]) });
    expect(requests.join(' ')).not.toContain(principle.text);
    expect(synced.settings.journalFavorites).toEqual({ [key!]: true });
    expect(synced.dailyEntries.find((entry) => 'sleep:' + entry.date === key)?.sleepNote).toBe(marker);
    for (const secret of [marker, password, recoveryCode, 'journalFavorites', 'dailyEntries', 'weeklyReviews', 'reminder_push_devices']) {
      expect(requests.join(' ')).not.toContain(secret);
    }
  } finally {
    await server.close();
  }
});
