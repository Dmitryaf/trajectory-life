import { expect, test } from './fixtures';
import { expectPageFitsViewport, expectVerticalSeparation, readLayoutBox } from './layout-assertions';

test('recovers the text of the active first review step before continuing', async ({ page }) => {
  await page.goto('/today');
  await page.getByText('Другие способы начать').click();
  await page.locator('.first-use-retrospective > summary').click();
  await page.getByRole('button', { name: 'Начать обзор' }).click();
  const field = page.getByLabel('По одному пункту в строке');
  await field.fill('Ответ, который ещё не добавлен в обзор');
  await page.getByRole('heading', { name: 'Что вам удалось закончить или получить?' }).click();
  const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
  await navigation.getByRole('link', { name: 'Моя история' }).click();
  await expect(page.getByRole('heading', { name: 'Моя история', exact: true })).toBeVisible();
  await navigation.getByRole('link', { name: 'Сегодня' }).click();
  await expect(field).toHaveValue('Ответ, который ещё не добавлен в обзор');
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue('Ответ, который ещё не добавлен в обзор');
});

test('saves and resumes the first week recovery on a small screen', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/today');

  await expect(page.getByRole('heading', { name: 'Что запомнилось за последние дни?' })).toBeVisible();
  await page.getByText('Другие способы начать').click();
  await page.locator('.first-use-retrospective > summary').click();
  await expect(page.getByRole('radio', { name: /Эта неделя/ })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Прошлая неделя/ })).toBeVisible();
  await page.getByRole('radio', { name: /Эта неделя/ }).click();
  await expect(page.locator('.checkin-grid')).toBeHidden();
  const choiceActionsBox = await readLayoutBox(
    page.locator('.first-use-card--choice .quick-line .line-tools:last-child'),
    'first-use actions',
  );
  const navigationBox = await readLayoutBox(page.locator('.bottom-nav'), 'first-use navigation');
  expectVerticalSeparation(choiceActionsBox, navigationBox, 0, 'first-use actions and navigation');
  await page.getByRole('button', { name: 'Начать обзор' }).click();
  await expect(page.getByRole('heading', { name: 'Что вам удалось закончить или получить?' })).toBeVisible();

  await page.getByLabel('По одному пункту в строке').fill('Закончил черновик\nОтправил важное письмо');
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Что важного произошло?' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Что важного произошло?' })).toBeVisible();

  await page.getByLabel('По одному пункту в строке').fill('Состоялся важный разговор');
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Что помогало, а что мешало?' })).toBeVisible();
  await expect(page.getByText('Шаг 3 из 4')).toBeVisible();
  await page.getByRole('textbox', { name: 'Что мешало' }).fill('К середине недели было мало сил');
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await page.getByRole('button', { name: 'Что-то изменить' }).click();
  await expect(page.locator('#first-use-plan')).toHaveCount(0);
  await page.getByRole('button', { name: 'Пока без решения' }).click();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ваш обзор недели' })).toBeVisible();
  const firstOverview = page.locator('.first-use-overview .weekly-review-overview');
  await expect(firstOverview.getByText('Закончил черновик')).toBeVisible();
  await expect(firstOverview.getByText('Состоялся важный разговор')).toBeVisible();

  const journal = page.locator('.weekly-review-journal');
  await journal.getByText('Добавить точные даты в историю').click();
  const resultItem = journal.locator('.weekly-review-journal__item').filter({ hasText: 'Закончил черновик' });
  const eventItem = journal.locator('.weekly-review-journal__item').filter({ hasText: 'Состоялся важный разговор' });
  const exactDate = await resultItem.locator('input[type="date"]').getAttribute('min');
  expect(exactDate).not.toBeNull();
  await resultItem.locator('input[type="date"]').fill(exactDate!);
  await resultItem.locator('select').selectOption('career');
  await resultItem.getByRole('button', { name: /Сохранить в истории/ }).click();
  await expect(resultItem.getByText('Уже есть в истории')).toBeVisible();
  await eventItem.locator('input[type="date"]').fill(exactDate!);
  await eventItem.locator('select').selectOption('event');
  await eventItem.getByRole('button', { name: /Сохранить в истории/ }).click();
  await expect(eventItem.getByText('Уже есть в истории')).toBeVisible();

  await expectPageFitsViewport(page, 'first-use mobile overview');

  await page.setViewportSize({ width: 1280, height: 900 });
  await expectPageFitsViewport(page, 'first-use desktop overview');
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByRole('button', { name: 'Готово' }).click();
  await expect(page).toHaveURL(/\/week\?week=\d{4}-\d{2}-\d{2}#first-use-overview$/);
  const restoredOverview = page.locator('#first-use-overview');
  await expect(restoredOverview.getByText('По вашим воспоминаниям')).toBeVisible();
  await expect(restoredOverview.getByText('К середине недели было мало сил')).toBeVisible();
  await restoredOverview.getByText('Добавить точные даты в историю').click();
  await expect(restoredOverview.getByText('Уже есть в истории')).toHaveCount(2);

  // Anonymous/local use must not create analytics or revive the pre-consent funnel.
  expect(await page.evaluate(() => window.localStorage.getItem('trajectory:first-use-funnel:v1'))).toBeNull();
  expect(await page.evaluate(() => window.localStorage.getItem('trajectory:product-telemetry:v1'))).toBeNull();

  await page.locator('.bottom-nav a[href="/today"]').press('Enter');
  await page.locator('.bottom-nav a[href="/more"]').press('Enter');
  await page.locator('.diary-periods summary').press('Enter');
  await page.getByRole('link', { name: 'Обзор недели', exact: true }).press('Enter');
  await expect(page.locator('.period-nav__label')).toContainText('Текущая неделя');
  await expect(page.locator('#first-use-overview')).toHaveCount(0);
  await expect(page.locator('.reading')).toContainText('К середине недели было мало сил');
  await page.getByRole('button', { name: 'Редактировать обзор' }).click();
  await expect(page.locator('#week-obstacle')).toHaveValue('К середине недели было мало сил');
  await expect(page.locator('#week-context, #week-plan')).toHaveCount(0);

  await page.getByRole('button', { name: 'Следующий период' }).press('Enter');
  const savedOverviewNotice = page.locator('.recovered-week-link');
  await expect(page.getByText('За эту неделю пока нет записей')).toBeVisible();
  await expect(savedOverviewNotice.getByText('Ваш первый обзор сохранён')).toBeVisible();
  await savedOverviewNotice.getByRole('link', { name: 'Открыть обзор' }).click();

  const reopenedOverview = page.locator('#first-use-overview');
  await reopenedOverview.getByRole('link', { name: 'Исправить ответы' }).click();
  await expect(page).toHaveURL(/\/today\?first-use=edit$/);
  await expect(page.getByRole('heading', { name: 'Что вам удалось закончить или получить?' })).toBeVisible();
  await expect(page.getByLabel('По одному пункту в строке')).toHaveValue('Закончил черновик\nОтправил важное письмо');
});
