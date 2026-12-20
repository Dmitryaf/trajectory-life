import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { readDemoPayload, visualDemoFilePath } from './demo-data';

test.use({ confirmBackupImports: false });

test('saves a personal reminder offline and rereads it while reviewing a month without daily entries', async ({ page, context }, info) => {
  await page.clock.setFixedTime(new Date('2026-10-31T12:00:00.000Z'));
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/course');
  await page.getByRole('link', { name: 'Принципы и вопросы' }).click();
  await expect(page.getByRole('heading', { name: 'Мои ориентиры' })).toBeVisible();
  const principle = 'Не оценивай свою жизнь по отдельным дням.';
  const question = 'Насколько востребованы мои знания и в каком направлении мне стоит развиваться?';
  const examples = page.locator('.self-reminders__empty');
  await expect(examples).toContainText(principle);
  await expect(examples).toContainText(question);
  await page.getByRole('button', { name: /Добавить (вопрос|принцип)$/ }).click();
  await page.getByText('Примеры принципов', { exact: true }).click();
  await expect(page.getByText(/Вспомни, как ты разговариваешь/)).toBeVisible();
  const field = page.getByLabel('Текст записи');
  await expect(field).toHaveAttribute('placeholder', '«' + principle + '»');
  await expect(field).toHaveValue('');
  await page.getByLabel('Категория').selectOption('question');
  await expect(page.getByText(/С чем ко мне обращаются коллеги/)).toBeVisible();
  await expect(field).toHaveAttribute('placeholder', '«' + question + '»');
  await expect(field).toHaveValue('');
  const firstText = 'Какое решение я откладываю?';
  await page.getByLabel('Текст записи').fill(firstText);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Сохранить запись' }).click();
  await expect(page.getByText(firstText, { exact: true })).toBeVisible();
  await expect(examples).toHaveCount(0);
  await expect(page.getByText(question, { exact: true })).toHaveCount(0);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText(firstText, { exact: true })).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-11-02T12:00:00.000Z'));
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  await expect(page.getByRole('link', { name: /Вспомнить неделю/ })).toHaveCount(0);
  await page.getByRole('link', { name: /Вспомнить месяц/ }).click();
  await expect(page).toHaveURL(/\/month\?month=2026-10-01#month-review$/);
  await expect(page.getByText('За этот месяц пока нет записей')).toBeVisible();
  await page.getByText('Вопросы месяца', { exact: true }).click();
  await expect(page.getByText(firstText, { exact: true })).toBeVisible();
  await expectPageFitsViewport(page, 'month with expanded self-reminders');
  await page.locator('#month-review').screenshot({ path: info.outputPath('month-self-reminders.png'), animations: 'disabled' });
  const nextStep = page.locator('#month-impression');
  await expect(nextStep).toHaveValue('');
  await nextStep.fill('В четверг назначу разговор');
  // Hold through the navigation transition that starts when the textarea loses focus.
  await page.getByRole('button', { name: 'Сохранить обзор месяца' }).click({ delay: 220 });
  await expect(page.getByText('Итог месяца сохранён', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('.reading')).toContainText('В четверг назначу разговор');
  await page.getByRole('button', { name: 'Редактировать обзор' }).click();
  await expect(nextStep).toHaveValue('В четверг назначу разговор');
  await nextStep.blur();

  await page.getByRole('link', { name: 'Ориентиры', exact: true }).click();
  await page.getByRole('link', { name: 'Принципы и вопросы' }).click();
  await page.getByText(firstText, { exact: true }).click();
  await page.getByRole('button', { name: 'Редактировать' }).click();
  await expect(page.getByLabel('Категория').locator('option')).toHaveText(['Принципы', 'Вопросы к себе']);
  await page.locator('.record-extras summary').click();
  await page.getByLabel('Заголовок').fill('Проверка идеи');
  const editedText = 'После разговора стало понятнее, что проверить дальше.';
  await page.getByLabel('Текст записи').fill(editedText);
  await page.getByRole('link', { name: 'Направление', exact: true }).click();
  await page.getByRole('link', { name: 'Принципы и вопросы' }).click();
  await expect(page.getByLabel('Текст записи')).toHaveValue(editedText);
  await expect(page.getByLabel('Заголовок')).toHaveValue('Проверка идеи');
  await page.getByRole('button', { name: 'Сохранить запись' }).click();
  await expect(page.getByRole('heading', { name: 'Вопросы к себе' })).toBeVisible();
  await page.getByText('Проверка идеи', { exact: true }).click();
  await expect(page.getByText(editedText, { exact: true })).toBeVisible();
  await expect(page.getByText('Проверка идеи', { exact: true })).toBeVisible();
  const edit = page.getByRole('button', { name: 'Редактировать' });
  const remove = page.getByRole('button', { name: 'Удалить' });
  await expect(edit).toHaveCSS('text-decoration-line', 'none');
  await expect(remove).toHaveCSS('border-top-style', 'solid');
  for (const button of [edit, remove]) {
    const initialFill = await button.evaluate((element) => getComputedStyle(element).backgroundColor);
    await button.hover();
    await expect(button).not.toHaveCSS('background-color', initialFill);
  }
  await expectPageFitsViewport(page, 'journal with a saved reminder');
  await page.screenshot({ path: info.outputPath('journal-self-reminders.png'), animations: 'disabled' });
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Удалить' }).click();
  await expect(page.getByText(editedText, { exact: true })).toHaveCount(0);
});

test('keeps all principles on wide Today and shows the same optional topics across monthly reviews', async ({ page }, info) => {
  const createdAt = '2026-08-01T12:00:00Z';
  const groupedExamples = [
    { count: 20, group: 'foundation' },
    { count: 22, group: 'practice' },
    { count: 24, group: 'foresight' },
  ];
  const selfReminders = [
    ...Array.from({ length: 26 }, (_, index) => ({
      id: `sample-principle-${index}`,
      category: 'principle',
      title: `Принцип ${index + 1}`,
      text: `Подробности принципа ${index + 1}`,
      createdAt: new Date(Date.parse(createdAt) - index * 1000).toISOString(),
      principleGroup: groupedExamples.find(({ count }) => index < count)?.group,
      ...(index === 4 || index === 11 ? { pinned: true, order: 26 - index } : {}),
    })),
    { id: 'sample-topic', category: 'question', title: 'Тема месяца', text: 'Первый вопрос\nВторой вопрос', createdAt },
  ];
  const payload = { ...readDemoPayload(visualDemoFilePath), selfReminders };
  await page.clock.setFixedTime(new Date('2026-11-02T12:00:00.000Z'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/settings');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'reminders.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(page.locator('input[type=file]')).toHaveValue('');
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Мои принципы' });
  const foundation = panel.locator('.principle-group').filter({ hasText: 'Основополагающие принципы' });
  const list = foundation.getByRole('list');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS('position', 'sticky');
  await expect(panel.locator('.principle-group > summary')).toHaveText([
    'Основополагающие принципы',
    'Принципы повседневной жизни',
    'Принципы предусмотрительности',
    'Без группы',
  ]);
  await expect(panel.locator('.principle-group li')).toHaveCount(26);
  await expect(foundation).not.toHaveAttribute('open', '');
  await expectPageFitsViewport(page, 'Today with all principles');
  await page.screenshot({ path: info.outputPath('today-principles.png'), animations: 'disabled' });
  await foundation.locator(':scope > summary').click();
  await expect(list.locator('summary').nth(0)).toHaveText('Принцип 12');
  await expect(list.locator('summary').nth(1)).toHaveText('Принцип 5');
  await expect
    .poll(() => panel.locator('.today-principles__list').evaluate((element) => element.scrollHeight > element.clientHeight))
    .toBe(true);
  await page.evaluate(() => window.scrollTo(0, 240));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await expect.poll(async () => (await panel.boundingBox())?.y).toBeGreaterThanOrEqual(64);
  await panel.getByText('Без группы', { exact: true }).click();
  await panel.getByText('Принцип 26', { exact: true }).click();
  await expect(panel.getByText('Подробности принципа 26', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel).toBeHidden();
  const mobile = page.locator('.mobile-principles');
  const mobileTrigger = mobile.locator(':scope > summary');
  const practice = mobile.getByText('Принципы повседневной жизни', { exact: true });
  await expect(mobileTrigger).toBeVisible();
  await expect(mobile).not.toHaveAttribute('open', '');
  await mobileTrigger.focus();
  await mobileTrigger.press('Enter');
  await expect(practice).toBeVisible();
  await practice.click();
  await mobile.getByText('Принцип 21', { exact: true }).click();
  await expect(mobile.getByText('Подробности принципа 21', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('today-principles-mobile.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 320, height: 780 });
  await expectPageFitsViewport(page, 'mobile Today with existing principles');
  await mobile.getByRole('link', { name: 'Все принципы', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Редактировать' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Вопросы к себе', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Вопросы к себе' })).toBeVisible();
  await page.goto('/self-reminders?entry=sample-topic');
  await expect(page.getByText('Первый вопрос', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Редактировать' })).toBeVisible();

  for (const month of ['2026-10-01', '2026-09-01']) {
    await page.goto(`/month?month=${month}`);
    const questions = page.locator('#month-review').getByText('Вопросы месяца', { exact: true });
    await expect(questions).toBeVisible();
    await expect(page.getByText('Тема месяца', { exact: true })).toBeHidden();
    await questions.click();
    await expect(page.getByText('Тема месяца', { exact: true })).toBeVisible();
    await expect(page.getByText('Первый вопрос', { exact: false })).toBeHidden();
    await page.getByText('Тема месяца', { exact: true }).click();
    await expect(page.getByText('Первый вопрос', { exact: false })).toBeVisible();
    await expect(page.locator('#month-impression')).toHaveValue('');
    await page.getByText('Перечитать напоминания', { exact: true }).click();
    await expect(page.getByText('Принцип 26', { exact: true })).toBeVisible();
    await expect(page.getByText('Подробности принципа 26', { exact: true })).toBeHidden();
    await expectPageFitsViewport(page, 'month with expanded questions');
  }
});

test('previews a reminders file, imports once and finds archived entries in principles', async ({ page }, info) => {
  const createdAt = '2026-10-19T13:00:00.000Z';
  const file = (items: unknown[]) => ({
    name: 'sample-self-reminders.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'trajectory-self-reminders', version: 1, items })),
  });
  const foundation = {
    id: 'group-one',
    category: 'principle',
    principleGroup: 'foundation',
    title: 'Гулять после обеда',
    text: 'Прогуляться вокруг дома.\n\nЕсли идёт дождь, пройтись позже.',
    createdAt,
    order: 1,
  };
  const practice = {
    ...foundation,
    id: 'group-two',
    principleGroup: 'practice',
    title: 'Проверять прогноз',
    text: 'Посмотреть погоду утром.',
    order: 2,
  };

  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/self-reminders');
  const importPanel = page.locator('.reminder-import');
  const importTrigger = importPanel.locator(':scope > summary');
  await importTrigger.click();
  const input = page.getByLabel('Файл напоминаний');
  await input.setInputFiles(file([foundation, { ...practice, order: -1 }]));
  await expect(page.getByRole('alert')).toContainText('Запись 2');
  await expect(page.getByRole('button', { name: 'Добавить напоминания' })).toHaveCount(0);
  await input.setInputFiles(file([foundation, practice]));
  await expect(page.getByText('Будет добавлено: 2')).toBeVisible();
  await expect(input).toHaveValue(/sample-self-reminders\.json$/);
  await page.getByText('Посмотреть записи', { exact: true }).click();
  await page.getByText(foundation.title, { exact: true }).click();
  await expect(page.getByText(foundation.text, { exact: true })).toBeVisible();
  await expectPageFitsViewport(page, 'reminders import preview');
  await page.screenshot({ path: info.outputPath('reminders-import.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Отменить импорт' }).click();
  await expect(input).toHaveValue('');
  await expect(page.getByText(foundation.title, { exact: true })).toHaveCount(0);
  await input.setInputFiles(file([foundation, practice]));
  await page.getByRole('button', { name: 'Добавить напоминания' }).click();
  await expect(page.getByText('Добавлено: 2. Уже было: 0.')).toBeVisible();

  const record = page.locator('#reminder-entry-group-one');
  await record.locator('summary').click();
  await record.getByRole('button', { name: 'Редактировать' }).click();
  await expect(page.locator('.record-extras')).toHaveAttribute('open', '');
  await page.getByLabel('Группа принципа').selectOption('foresight');
  await page.getByLabel('Текст записи').fill(foundation.text + '\nЧерновик');
  await expect(input).toBeDisabled();
  await page.getByRole('link', { name: 'Направление', exact: true }).click();
  await page.getByRole('link', { name: 'Принципы и вопросы' }).click();
  await expect(page.getByLabel('Группа принципа')).toHaveValue('foresight');
  await expect(page.getByLabel('Текст записи')).toHaveValue(foundation.text + '\nЧерновик');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Редактировать запись', exact: true })).toHaveCount(0);
  const disclosure = record.locator('details');
  const summary = disclosure.locator('summary');
  if ((await disclosure.getAttribute('open')) !== null) {
    await summary.press('Enter');
    await expect(disclosure).not.toHaveAttribute('open', '');
  }
  await summary.press('Enter');
  await expect(disclosure).toHaveAttribute('open', '');
  await record.getByRole('button', { name: 'Закрепить', exact: true }).click();
  await expect(record.getByRole('button', { name: 'Открепить', exact: true })).toBeVisible();
  await record.getByRole('button', { name: 'В архив', exact: true }).click();
  await expect(record).toHaveCount(0);
  if ((await importPanel.getAttribute('open')) === null) {
    await importTrigger.click();
  }
  await expect(input).toBeVisible();
  await input.setInputFiles(file([foundation, practice]));
  await expect(page.getByText('Уже есть: 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Добавить напоминания' })).toBeDisabled();
  await page.getByRole('button', { name: 'Отменить импорт' }).click();
  await page.getByRole('link', { name: 'Направление', exact: true }).click();
  await page.getByRole('link', { name: 'Принципы и вопросы' }).click();
  await page.getByRole('button', { name: 'Архив', exact: true }).click();
  await record.locator('summary').press('Enter');
  await expect(page.getByRole('button', { name: 'Архив', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(record.locator('summary')).toBeFocused();
  await expect(record.getByText(foundation.text, { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 900 });
  await expectPageFitsViewport(page, 'archived reminder in principles');
  await page.screenshot({ path: info.outputPath('reminders-archived.png'), animations: 'disabled' });
  await record.getByRole('button', { name: 'Вернуть из архива' }).click();
  await expect(record).toHaveCount(0);
  await page.getByRole('button', { name: 'Актуальные', exact: true }).click();
  await record.locator('summary').press('Enter');
  await expect(record.getByRole('button', { name: 'Открепить', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectPageFitsViewport(page, 'grouped active reminders');
  await page.screenshot({ path: info.outputPath('reminders-grouped.png'), animations: 'disabled' });
});

test('returns to a weekly decision, a due goal and an ended experiment from the current day', async ({ page }) => {
  const payload = readDemoPayload(visualDemoFilePath);
  const today = '2026-08-31';
  await page.clock.setFixedTime(new Date(today + 'T12:00:00Z'));
  const sampleReview = payload.weeklyReviews[0] as Record<string, unknown>;
  payload.weeklyReviews = [{ ...sampleReview, weekStart: '2026-08-24', nextLever: 'Выделить вечер на чтение', ifThenPlan: '' }];
  payload.dailyEntries = payload.dailyEntries.filter((entry) => entry.date < '2026-08-30');
  payload.settings = {
    ...payload.settings,
    activeFocusTitle: 'Прочитать книгу',
    focusReviewDate: '2026-08-30',
    experiment: {
      ...(payload.settings.experiment as Record<string, unknown>),
      active: true,
      title: 'Читать вечером',
      startDate: '2026-08-01',
      endDate: '2026-08-29',
    },
  };
  await page.goto('/settings');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(page.locator('input[type=file]')).toHaveValue('');
  await page.goto('/today');
  await expect(page.getByText('Выделить вечер на чтение', { exact: true })).toBeVisible();
  const note = await page.locator('.today-writing textarea').boundingBox();
  const followUps = await page.getByRole('region', { name: 'Пора пересмотреть' }).boundingBox();
  expect(note!.y + note!.height).toBeLessThan(followUps!.y);
  await page.getByRole('link', { name: 'Перечитать', exact: true }).click();
  await page.getByRole('button', { name: 'Пересмотреть ориентиры' }).click();
  await page.locator('#course-date').fill('2026-09-30');
  await page.getByRole('button', { name: 'Сохранить ориентиры' }).click();
  await expect(page.locator('.course-reading')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Перечитать', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Подвести итог эксперимента' }).click();
  await expect(page.getByRole('button', { name: 'Завершить эксперимент' })).toBeVisible();
  await page.goto('/today?date=2026-08-20');
  await expect(page.getByRole('heading', { name: /20 августа/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Подвести итог эксперимента' })).toHaveCount(0);
  await expect(page.getByText('Выделить вечер на чтение')).toHaveCount(0);
});

test('keeps the original question with a thought across draft recovery and archive reading', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/self-reminders#question');
  await page.getByRole('button', { name: /Добавить (вопрос|принцип)$/ }).click();
  const question = 'Какие из моих убеждений основаны на опыте?';
  await page.getByLabel('Текст записи').fill(question);
  await page.getByRole('button', { name: 'Сохранить запись' }).click();
  const answer = 'Раньше я считал, что мне тяжело говорить перед людьми. За месяц провёл три встречи.';
  const write = async () => {
    const row = page.locator('.reminder-reading-list > li > details').filter({ hasText: question });
    if (!(await row.evaluate((node: HTMLDetailsElement) => node.open))) {
      await row.locator(':scope > summary').click();
    }
    await expect(row).toHaveAttribute('open', '');
    await page.getByText('Ответить на вопрос', { exact: true }).click();
  };
  await write();
  const field = page.getByLabel('Ответ на вопрос');
  await field.fill(answer);
  await expect(page.locator('.answers')).toContainText('Черновик сохранён');
  await page.reload();
  await page.getByText(question, { exact: true }).first().waitFor();
  await write();
  await expect(field).toHaveValue(answer);
  await page.getByRole('button', { name: 'Сохранить ответ' }).click();
  await expect(page.getByText('Мои ответы · 1')).toBeVisible();
  await expect(page.locator('.answers a')).toContainText(answer);
  await expect(page.getByLabel('Ответ на вопрос')).toHaveCount(0);
  await expect(page.getByText('Мысль добавлена', { exact: true })).toBeHidden({ timeout: 10000 });
  await page.locator('.answers').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('answers.png') });
  await page.locator('.answers a').click();
  await expect(page.locator('.answer-context')).toContainText(question);
  await page.goto('/more');
  await page.getByRole('searchbox').fill('провёл три встречи');
  await expect(page.locator('.journal-entry-link')).toHaveCount(1);
  await expect(page.locator('.journal-entry-link')).toContainText('Мысль');
  await page.getByRole('searchbox').blur();
  await page.screenshot({ path: info.outputPath('history.png') });
  await expectPageFitsViewport(page);
});
