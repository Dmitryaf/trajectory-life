import { test, expect } from './fixtures';
import { readDemoPayload } from './demo-data';
import { prepareBackupSeries, protectNextBackup } from '../src/services/diaryProtection';

test('restores independent files with one series code in fresh offline profiles', async ({ browser, baseURL }) => {
  test.slow();
  const { series, recoveryCode } = await prepareBackupSeries('Вымышленный пароль для теста');
  const data = readDemoPayload();
  const day = data.dailyEntries[0]!;
  for (const importantFact of ['Зашёл в магазин за хлебом', 'Собрал рюкзак на завтра']) {
    const file = await protectNextBackup({ ...data, dailyEntries: [{ ...day, importantFact }] }, series.writer);
    const profile = await browser.newContext({ baseURL });
    try {
      const page = await profile.newPage();
      await page.goto('/settings#data-settings');
      await expect(page.locator('#backup-settings')).toBeVisible();
      await page
        .locator('.backup-actions input[type=file]')
        .setInputFiles({ name: 'trajectory-week.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
      await page.getByRole('button', { name: 'Использовать код восстановления' }).click();
      await page.locator('.backup-actions input[type=password]').evaluate((field, code) => {
        const data = new DataTransfer();
        data.setData('text/plain', code.replace(/(.{6})/g, '$1\n'));
        const paste = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(paste, 'clipboardData', { value: data });
        field.dispatchEvent(paste);
      }, recoveryCode);
      await profile.setOffline(true);
      page.once('dialog', (dialog) => dialog.accept());
      await page.getByRole('button', { name: 'Открыть копию' }).click();
      await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
      const restored = await page.evaluate(
        () =>
          new Promise<unknown>((resolve, reject) => {
            const open = indexedDB.open('trajectory');
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const rows = db.transaction('dailyEntries').objectStore('dailyEntries').getAll();
              rows.onsuccess = () => {
                resolve(rows.result.map((row) => row.importantFact));
                db.close();
              };
              rows.onerror = () => reject(rows.error);
            };
          }),
      );
      expect(restored).toEqual([importantFact]);
    } finally {
      await profile.setOffline(false);
      await profile.close();
    }
  }
});
