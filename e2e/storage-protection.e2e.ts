import { expect, test } from './fixtures';

test('requests persistent storage after a meaningful mobile action and reports a denial honestly', async ({ page }) => {
  await page.addInitScript(() => {
    const calls = { persisted: 0, persist: 0 };
    Object.defineProperty(globalThis, '__trajectoryStorageCalls', { value: calls, configurable: true });
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        persisted: async () => {
          calls.persisted += 1;
          return false;
        },
        persist: async () => {
          calls.persist += 1;
          return false;
        },
      },
    });
  });

  await page.goto('/today');
  const introClose = page.getByRole('button', { name: 'Закрыть объяснение' });
  if (await introClose.isVisible()) {
    await introClose.click();
  }
  await page.getByRole('button', { name: 'Начать с сегодняшнего дня' }).click();

  await page.getByRole('link', { name: 'Мой курс' }).click();
  await page.getByRole('button', { name: 'Записать курс' }).click();
  await page.getByText('Конкретная цель', { exact: true }).click();
  await page.locator('#course-goal').fill('Проверить сохранность записей');
  await page.getByRole('button', { name: 'Сохранить курс' }).click();
  await expect(page.locator('.course-reading')).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(() => {
        const calls = (globalThis as typeof globalThis & { __trajectoryStorageCalls: { persisted: number; persist: number } })
          .__trajectoryStorageCalls;
        return calls.persist;
      }),
    )
    .toBe(1);

  await page.goto('/settings#data-settings');
  await expect(page.getByText('Локальное хранилище работает без дополнительной защиты')).toBeVisible();
  await expect(page.getByText('Используйте облачную копию и периодически скачивайте JSON.', { exact: false })).toBeVisible();
});
