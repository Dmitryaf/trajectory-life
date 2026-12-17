// @vitest-environment happy-dom

import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { copyText } from '@/features/export/browser';
import { notifyUnknownError } from '@/services/notifications';
import { emptyDailyEntry, emptyMonthlyReview, emptyWeeklyReview } from '@/types';
import MonthView from '@/views/MonthView.vue';
import TrendsView from '@/views/TrendsView.vue';
import WeekView from '@/views/WeekView.vue';
import { createStore, routerLinkStub } from '../helpers/viewScenario';
import { hasUnsavedSyncEditors } from '@/features/sync/editing';

const emittedTelemetry = vi.hoisted(() => vi.fn());
vi.mock('@/features/telemetry/productTelemetry', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/telemetry/productTelemetry')>()),
  captureProductEvent: (name: string, props: unknown) => () => emittedTelemetry(name, props),
}));

vi.mock('@/services/notifications', () => ({
  notifyError: vi.fn(),
  notifyInfo: vi.fn(),
  notifySaved: vi.fn(),
  notifyUnknownError: vi.fn(),
}));

vi.mock('@/features/export/browser', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/export/browser')>()),
  copyText: vi.fn(),
}));

describe('period review navigation', () => {
  it.each(['week', 'month'] as const)('restores a legacy %s draft without treating the new field as a conflict', async (period) => {
    const { pinia, store } = createStore();
    const saved = period === 'week' ? emptyWeeklyReview('2026-07-20') : emptyMonthlyReview('2026-07-01');
    const { impression, ...legacy } = saved;
    const legacyDraft = 'Текст из прежнего черновика';
    if ('weekStart' in saved) {
      store.weeklyReviews = [saved];
    } else {
      store.monthlyReviews = [saved];
    }
    store.editorDrafts = [
      {
        key: period === 'week' ? 'week:2026-07-20' : 'month:2026-07-01',
        value: JSON.stringify({ ...legacy, support: legacyDraft }),
        baseline: JSON.stringify(legacy),
        updatedAt: '2026-07-21T12:00:00.000Z',
      },
    ];
    const wrapper = mount(period === 'week' ? WeekView : MonthView, {
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });
    await flushPromises();
    expect((wrapper.get(`#${period}-support`).element as HTMLTextAreaElement).value).toBe(legacyDraft);
    expect((wrapper.get(`#${period}-impression`).element as HTMLTextAreaElement).value).toBe('');
    expect(wrapper.find('.review-conflict').exists()).toBe(false);
    wrapper.unmount();
  });

  it('keeps earlier weekly fields editable through draft restoration and resaving', async () => {
    const { pinia, store } = createStore();
    const saved = emptyWeeklyReview('2026-07-20');
    store.weeklyReviews = [saved];
    const draft = { ...saved, stateContext: 'Поездка', ifThenPlan: 'Взять книгу' };
    store.editorDrafts = [{ key: 'week:2026-07-20', value: JSON.stringify(draft), baseline: JSON.stringify(saved), updatedAt: '' }];
    const save = vi.spyOn(store, 'saveReview').mockResolvedValue(undefined);
    const wrapper = mount(WeekView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    const plan = wrapper.get('#week-plan');
    await plan.setValue('');
    expect(wrapper.get('#week-plan').element).toBe(plan.element);
    await plan.setValue('Взять две книги');
    await wrapper.get('#week-impression').setValue('Хорошая неделя');
    await wrapper.get('.period-review-save').trigger('click');
    await flushPromises();
    expect(save.mock.calls[0]?.[0]).toMatchObject({ stateContext: 'Поездка', ifThenPlan: 'Взять две книги', impression: 'Хорошая неделя' });
    wrapper.unmount();
  });

  it('shows saved weekly reflections in a month even without daily entries and links to the source review', async () => {
    const { pinia, store } = createStore();
    store.weeklyReviews = [
      { ...emptyWeeklyReview('2026-06-29'), support: 'Помогал разговор с другом' },
      { ...emptyWeeklyReview('2026-07-13'), nextLever: 'Пока без решения', previousPlanOutcome: 'Стало проще отдыхать' },
      emptyWeeklyReview('2026-07-06'),
    ];
    const wrapper = mount(MonthView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    await flushPromises();
    expect(wrapper.find('.period-empty-guide').exists()).toBe(false);
    const weeks = wrapper.get('.month-week-reviews');
    expect(weeks.findAll('article')).toHaveLength(2);
    expect(weeks.text()).toContain('Помогал разговор с другом');
    expect(weeks.text()).toContain('Пока без решения');
    expect(weeks.text()).toContain('Стало проще отдыхать');
    expect(weeks.text()).toContain('включая дни соседнего месяца');
    const target = '/week?week=2026-07-13#week-review';
    expect(weeks.findAll('a').map((link) => link.attributes('href'))).toContain(target);
    const source = mount(WeekView, {
      props: { initialWeek: '2026-07-13' },
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });
    await source.get('.reading button').trigger('click');
    expect((source.get('#week-decision').element as HTMLTextAreaElement).value).toBe('Пока без решения');
  });

  it('does not present text-only periods as insufficient for reflection', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [{ ...emptyDailyEntry('2026-07-21'), importantFact: 'Важный разговор' }];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    for (const view of [WeekView, MonthView, TrendsView]) {
      const wrapper = mount(view, { global });
      expect(wrapper.findAll('.review-cue')).toHaveLength(0);
      expect(wrapper.get('.review-cue-empty').text()).toContain('Пока нет наблюдений по показателям.');
      expect(wrapper.text()).not.toContain('Данных пока мало');
      expect(wrapper.text()).not.toContain('Записей для сравнения пока мало');
    }
  });

  it.each(['week', 'month'] as const)('refreshes a clean %s review and preserves a dirty form after a remote change', async (period) => {
    const { pinia, store } = createStore();
    const weekReview = { ...emptyWeeklyReview('2026-07-20'), nextLever: 'original' };
    const monthReview = { ...emptyMonthlyReview('2026-07-01'), nextFocus: 'original' };
    store.weeklyReviews = [weekReview];
    store.monthlyReviews = [monthReview];
    const wrapper = mount(period === 'week' ? WeekView : MonthView, {
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });
    await wrapper.get('.reading button').trigger('click');
    const input = wrapper.get(period === 'week' ? '#week-decision' : '#month-focus');
    const changeRemote = (text: string) => {
      if (period === 'week') {
        store.weeklyReviews = [{ ...weekReview, nextLever: text }];
      } else {
        store.monthlyReviews = [{ ...monthReview, nextFocus: text }];
      }
    };
    expect(hasUnsavedSyncEditors()).toBe(false);
    changeRemote('remote clean');
    await flushPromises();
    expect((input.element as HTMLTextAreaElement).value).toBe('remote clean');
    await input.setValue('my unsaved text');
    expect(hasUnsavedSyncEditors()).toBe(true);
    changeRemote('remote conflicting');
    await flushPromises();
    expect((input.element as HTMLTextAreaElement).value).toBe('my unsaved text');
    expect(wrapper.get('.review-conflict').text()).toContain('Обзор изменился');
    expect(wrapper.get(`#${period}-review > .primary-button`).attributes('disabled')).toBeDefined();
    await wrapper.get('.review-conflict button').trigger('click');
    await flushPromises();
    expect((input.element as HTMLTextAreaElement).value).toBe('remote conflicting');
    expect(hasUnsavedSyncEditors()).toBe(false);
    await input.setValue('another draft');
    wrapper.unmount();
    expect(hasUnsavedSyncEditors()).toBe(false);
  });

  it('keeps changes typed during review saving dirty and saves them on the next attempt', async () => {
    const { pinia, store } = createStore();
    const initial = { ...emptyWeeklyReview('2026-07-20'), nextLever: 'original' };
    store.weeklyReviews = [initial];
    let complete!: () => void;
    vi.spyOn(store, 'saveReview')
      .mockImplementationOnce(async (review) => {
        await new Promise<void>((resolve) => {
          complete = resolve;
        });
        store.forgetEditorDraft(`week:${review.weekStart}`);
        store.weeklyReviews = [{ ...review, updatedAt: '2026-07-21T00:00:00.000Z' }];
      })
      .mockImplementationOnce(async (review) => {
        store.forgetEditorDraft(`week:${review.weekStart}`);
        store.weeklyReviews = [review];
      });
    const wrapper = mount(WeekView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    await wrapper.get('.reading button').trigger('click');
    const input = wrapper.get('#week-decision');
    await input.setValue('first edit');
    await wrapper.get('#week-review > .primary-button').trigger('click');
    await flushPromises();
    const button = wrapper.get('.period-review-save');
    expect(button.attributes('aria-busy')).toBe('true');
    expect(button.find('svg').exists()).toBe(false);
    await input.setValue('newer edit');
    complete();
    await flushPromises();
    expect(button.attributes('data-state')).toBe('idle');
    expect((input.element as HTMLTextAreaElement).value).toBe('newer edit');
    expect(hasUnsavedSyncEditors()).toBe(true);
    expect(JSON.parse(store.editorDraftByKey('week:2026-07-20')!.value).nextLever).toBe('newer edit');
    await wrapper.get('#week-review > .primary-button').trigger('click');
    await flushPromises();
    expect(button.attributes('data-state')).toBe('saved');
    expect(button.find('svg').exists()).toBe(true);
    expect(store.weeklyReviews[0]?.nextLever).toBe('newer edit');
    expect(hasUnsavedSyncEditors()).toBe(false);
  });

  it('replaces a changed review only after the explicit choice to keep the form version', async () => {
    const { pinia, store } = createStore();
    const initial = { ...emptyWeeklyReview('2026-07-20'), nextLever: 'original' };
    const remote = { ...initial, nextLever: 'remote version' };
    store.weeklyReviews = [initial];
    const persist = vi.spyOn(store, 'saveReview').mockImplementation(async (review) => {
      store.forgetEditorDraft(`week:${review.weekStart}`);
      store.weeklyReviews = [review];
    });
    const wrapper = mount(WeekView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    await wrapper.get('.reading button').trigger('click');
    const input = wrapper.get('#week-decision');
    await input.setValue('my version');
    store.weeklyReviews = [remote];
    await flushPromises();
    expect(persist).not.toHaveBeenCalled();
    await wrapper.findAll('.review-conflict button')[1]!.trigger('click');
    await flushPromises();
    expect(persist).toHaveBeenCalledWith(expect.objectContaining({ nextLever: 'my version' }), remote, 'week:2026-07-20');
    expect(wrapper.find('.review-conflict').exists()).toBe(false);
    expect(hasUnsavedSyncEditors()).toBe(false);
  });

  it('keeps review drafts available after a failed save and allows retrying', async () => {
    const { pinia, store } = createStore();
    store.weeklyReviews = [{ ...emptyWeeklyReview('2026-07-20'), results: ['Черновик недели', '', ''] }];
    store.monthlyReviews = [{ ...emptyMonthlyReview('2026-07-01'), mainPattern: 'Черновик месяца' }];
    const saveReview = vi
      .spyOn(store, 'saveReview')
      .mockRejectedValueOnce(new Error('IndexedDB unavailable'))
      .mockResolvedValueOnce(undefined);
    const saveMonthlyReview = vi
      .spyOn(store, 'saveMonthlyReview')
      .mockRejectedValueOnce(new Error('IndexedDB unavailable'))
      .mockResolvedValueOnce(undefined);
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });
    await week.get('.reading button').trigger('click');
    await month.get('.reading button').trigger('click');
    const weekButton = week.get('#week-review .primary-button');
    const monthButton = month.get('#month-review .primary-button');

    await weekButton.trigger('click');
    await monthButton.trigger('click');
    await flushPromises();

    expect(emittedTelemetry).not.toHaveBeenCalled();
    expect(notifyUnknownError).toHaveBeenCalledWith(expect.any(Error), 'Не удалось сохранить обзор недели');
    expect(notifyUnknownError).toHaveBeenCalledWith(expect.any(Error), 'Не удалось сохранить итог месяца');
    expect((week.get('#week-review input').element as HTMLInputElement).value).toBe('Черновик недели');
    expect((month.get('#month-mainPattern').element as HTMLTextAreaElement).value).toBe('Черновик месяца');
    expect(weekButton.attributes('data-state')).toBe('error');
    expect(monthButton.attributes('data-state')).toBe('error');
    expect(weekButton.attributes('disabled')).toBeUndefined();
    expect(monthButton.attributes('disabled')).toBeUndefined();

    await weekButton.trigger('click');
    await monthButton.trigger('click');
    await flushPromises();
    expect(weekButton.attributes('data-state')).toBe('saved');
    expect(monthButton.attributes('data-state')).toBe('saved');
    expect(saveReview).toHaveBeenCalledTimes(2);
    expect(saveMonthlyReview).toHaveBeenCalledTimes(2);
    expect(emittedTelemetry).toHaveBeenCalledWith('week_review_saved', { save_kind: 'updated' });
    expect(emittedTelemetry).toHaveBeenCalledWith('month_review_saved', { save_kind: 'updated' });
  });

  it('blocks repeated instruction copying in weekly and monthly reviews', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [{ ...emptyDailyEntry('2026-07-21'), importantFact: 'Есть данные для анализа' }];
    let finishWeekCopy!: () => void;
    let finishMonthCopy!: () => void;
    vi.mocked(copyText)
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finishWeekCopy = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finishMonthCopy = resolve;
        }),
      );
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });
    for (const wrapper of [week, month]) {
      const disclosure = wrapper.get<HTMLDetailsElement>('.period-analysis-card__external');
      disclosure.element.open = true;
      await disclosure.trigger('toggle');
      const customPeriodLink = wrapper.get('.range-custom-action a');
      expect(wrapper.get('.range-custom-action strong').text()).toBe('Данные для анализа за другие даты');
      expect(customPeriodLink.text()).toBe('Выбрать даты');
      expect(customPeriodLink.attributes('href')).toBe('/trends#analysis-settings');
    }
    const weekButton = week.findAll('button').find((button) => button.text() === 'Скопировать инструкцию')!;
    const monthButton = month.findAll('button').find((button) => button.text() === 'Скопировать инструкцию')!;

    await weekButton.trigger('click');
    await weekButton.trigger('click');
    await monthButton.trigger('click');
    await monthButton.trigger('click');

    expect(copyText).toHaveBeenCalledTimes(2);
    expect(weekButton.text()).toBe('Скопировать инструкцию');
    expect(monthButton.text()).toBe('Скопировать инструкцию');
    expect(weekButton.attributes('aria-busy')).toBe('true');
    expect(monthButton.attributes('aria-busy')).toBe('true');
    expect(weekButton.attributes('disabled')).toBeDefined();
    expect(monthButton.attributes('disabled')).toBeDefined();

    finishWeekCopy();
    finishMonthCopy();
    await flushPromises();

    expect(weekButton.text()).toBe('Скопировать инструкцию');
    expect(monthButton.text()).toBe('Скопировать инструкцию');
    expect(weekButton.attributes('disabled')).toBeUndefined();
    expect(monthButton.attributes('disabled')).toBeUndefined();
  });

  it('keeps long experiments compact and pages their daily notes inside the matching experiment', async () => {
    const { pinia, store } = createStore();
    const completed = { ...store.settings.experiment, title: 'Завтрак без телефона', startDate: '2026-07-19', endDate: '2026-07-20' };
    const { active: _active, ...completedRecord } = completed;
    store.settings.experiment = {
      ...store.settings.experiment,
      id: 'active-important-action',
      active: true,
      title: 'Каждый день начинать важное действие, даже если условие эксперимента занимает несколько строк '.repeat(4),
      hypothesis: 'Станет ли легче начинать без ожидания подходящего состояния',
      startDate: '2026-07-21',
      endDate: '2026-07-26',
    };
    store.settings.experimentHistory = [
      {
        ...completedRecord,
        conclusion: 'Телефон влиял меньше, чем ожидалось',
        decision: 'stop',
        id: 'completed-breakfast',
        completedAt: '2026-07-20T20:00:00.000Z',
      },
    ];
    store.dailyEntries = [
      {
        ...emptyDailyEntry('2026-07-20'),
        importantFact: 'Есть запись',
        experimentId: 'completed-breakfast',
        experimentCompleted: true,
        experimentNote: 'Заранее оставил телефон в другой комнате',
      },
      {
        ...emptyDailyEntry('2026-07-21'),
        importantFact: 'Есть запись',
        experimentId: 'active-important-action',
        experimentCompleted: false,
        experimentNote: 'Долго выбирал первое действие',
      },
      {
        ...emptyDailyEntry('2026-07-22'),
        importantFact: 'Есть запись',
        experimentId: 'active-important-action',
        experimentCompleted: true,
        experimentNote: 'Подготовил задачу с вечера',
      },
    ];
    const wrapper = mount(WeekView, {
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });
    let cards = wrapper.findAll('.experiment-period-card');

    expect(cards).toHaveLength(2);
    expect(cards[0]!.attributes('open')).toBeDefined();
    expect(cards[1]!.attributes('open')).toBeUndefined();
    expect(cards[0]!.get('summary strong').text().endsWith('…')).toBe(true);
    expect(cards[0]!.text()).toContain('Заметки этой недели · 2');
    expect(cards[0]!.find('.experiment-note-page').exists()).toBe(false);

    await cards[0]!
      .findAll('button')
      .find((button) => button.text() === 'Заметки этой недели · 2')!
      .trigger('click');
    expect(cards[0]!.get('.experiment-note-page').text()).toContain('Долго выбирал первое действие');
    expect(cards[0]!.get('.experiment-note-page').text()).toContain('1 из 2');

    await cards[0]!.get('[aria-label="Страницы заметок эксперимента"] button:last-child').trigger('click');
    expect(cards[0]!.get('.experiment-note-page').text()).toContain('Подготовил задачу с вечера');

    (cards[1]!.element as HTMLDetailsElement).open = true;
    await cards[1]!.trigger('toggle');
    await flushPromises();
    cards = wrapper.findAll('.experiment-period-card');
    expect(cards[0]!.attributes('open')).toBeUndefined();
    expect(cards[1]!.attributes('open')).toBeDefined();
    expect(cards[1]!.text()).toContain('Телефон влиял меньше, чем ожидалось');
    expect(cards[1]!.text()).toContain('Заметки этой недели · 1');
  });

  it('shows one cross-week experiment as clearly scoped weekly slices with one stable identity', () => {
    const { pinia, store } = createStore();
    store.settings.experiment = {
      ...store.settings.experiment,
      id: 'cross-week-experiment',
      active: true,
      title: 'Начинать важное действие сразу',
      startDate: '2026-07-16',
      endDate: '2026-07-27',
    };
    store.dailyEntries = [
      {
        ...emptyDailyEntry('2026-07-17'),
        experimentId: 'cross-week-experiment',
        experimentCompleted: true,
        experimentNote: 'Подготовил задачу заранее',
      },
      {
        ...emptyDailyEntry('2026-07-18'),
        experimentId: 'cross-week-experiment',
        experimentCompleted: false,
      },
      {
        ...emptyDailyEntry('2026-07-21'),
        experimentId: 'cross-week-experiment',
        experimentCompleted: true,
        experimentNote: 'Начал без долгой подготовки',
      },
    ];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };

    const currentWeek = mount(WeekView, { global });
    expect(currentWeek.find('.period-empty-guide').exists()).toBe(false);
    expect((currentWeek.get('details.week-data-details').element as HTMLDetailsElement).open).toBe(false);
    const currentCard = currentWeek.get('.experiment-period-card');
    expect(currentCard.text()).toContain('Идёт сейчас');
    expect(currentCard.text()).toContain('Период: 16 июл. — 27 июл.');
    expect(currentCard.get('[aria-label="Отметки эксперимента за эту неделю"]').text()).toContain('За неделю: получилось · 1');
    expect(currentCard.get('[aria-label="Отметки эксперимента за эту неделю"]').text()).toContain('Без отметки · 6 из 7');
    expect(currentCard.text()).toContain('За весь период: получилось 2, не получилось 1, без отметки 9 из 12');
    expect(currentCard.text()).toContain('Заметки этой недели · 1');

    const previousWeek = mount(WeekView, { props: { initialWeek: '2026-07-13' }, global });
    const previousCard = previousWeek.get('.experiment-period-card');
    expect(previousCard.text()).toContain('Шёл в эту неделю');
    expect(previousCard.get('[aria-label="Отметки эксперимента за эту неделю"]').text()).toContain('За неделю: получилось · 1');
    expect(previousCard.get('[aria-label="Отметки эксперимента за эту неделю"]').text()).toContain('Не получилось · 1');
    expect(previousCard.get('[aria-label="Отметки эксперимента за эту неделю"]').text()).toContain('Без отметки · 2 из 4');
    expect(previousCard.text()).toContain('Заметки этой недели · 1');
  });

  it('opens the full result and event inline and offers a direct route to their originals', () => {
    const { pinia, store } = createStore();
    const record = { id: 10, date: '2026-07-21', title: 'Встреча', note: 'Договорились о поездке', createdAt: '' };
    store.results = [{ ...record, area: 'career' }];
    store.lifeEvents = [{ ...record, type: 'event' }];
    for (const component of [WeekView, MonthView]) {
      const wrapper = mount(component, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
      const rows = wrapper.findAll('.period-record-preview details');
      expect(rows).toHaveLength(2);
      expect(rows[0]!.get('summary').text()).toContain('Встреча');
      expect(rows[0]!.get('p').text()).toBe(record.note);
      expect(rows.map((row) => row.get('a').attributes('href'))).toEqual(['/results?entry=10', '/events?entry=10']);
    }
  });

  it('keeps weekly and monthly results and events in matching bounded pages', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [{ ...emptyDailyEntry('2026-07-21'), importantFact: 'Есть данные недели' }];
    store.results = Array.from({ length: 6 }, (_, index) => ({
      id: index + 1,
      date: '2026-07-21',
      area: index === 0 ? ('sleep' as const) : ('career' as const),
      title: `Итог периода ${index + 1}`,
      note: '',
      createdAt: `2026-07-21T${String(12 + index).padStart(2, '0')}:00:00.000Z`,
    }));
    store.lifeEvents = Array.from({ length: 6 }, (_, index) => ({
      id: index + 1,
      date: '2026-07-21',
      type: 'event' as const,
      title: `Событие периода ${index + 1}`,
      note: '',
      createdAt: `2026-07-21T${String(12 + index).padStart(2, '0')}:00:00.000Z`,
    }));
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const periods = [
      { wrapper: mount(WeekView, { global }), label: 'недели' },
      { wrapper: mount(MonthView, { global }), label: 'месяца' },
    ];

    for (const { wrapper, label } of periods) {
      expect(wrapper.text()).not.toContain('Открыть все итоги');
      expect(wrapper.text()).not.toContain('Открыть все события');
      expect(wrapper.text()).toContain('Итог периода 5');
      expect(wrapper.text()).not.toContain('Итог периода 6');
      expect(wrapper.text()).toContain('Событие периода 5');
      expect(wrapper.text()).not.toContain('Событие периода 6');

      const resultCard = wrapper.findAll('article.period-record-card').find((card) => card.text().includes(`Итоги ${label}`))!;
      expect(resultCard.get('.period-record-preview li > span').text()).toBe('◒');

      const resultPages = wrapper.get(`nav[aria-label="Страницы итогов ${label}"]`);
      const eventPages = wrapper.get(`nav[aria-label="Страницы событий ${label}"]`);
      expect(resultPages.text()).toContain('1 из 2');
      expect(eventPages.text()).toContain('1 из 2');

      await resultPages.get('button:last-child').trigger('click');
      await eventPages.get('button:last-child').trigger('click');

      expect(wrapper.text()).not.toContain('Итог периода 5');
      expect(wrapper.text()).toContain('Итог периода 6');
      expect(wrapper.text()).not.toContain('Событие периода 5');
      expect(wrapper.text()).toContain('Событие периода 6');
    }
  });

  it('omits empty extra questions while keeping the main entry available', async () => {
    const { pinia, store } = createStore();
    store.weeklyReviews = [emptyWeeklyReview('2026-07-20')];
    store.monthlyReviews = [emptyMonthlyReview('2026-07-01')];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    for (const component of [WeekView, MonthView]) {
      const view = mount(component, { global });
      await view.get('.reading button').trigger('click');
      expect(view.find('details.review-context-details,details.month-review-context,#month-focus,#week-plan').exists()).toBe(false);
      expect(view.find('.period-impression textarea').exists()).toBe(true);
    }
  });

  it('keeps weekly observations and daily context before reflection and retains the week map', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = Array.from({ length: 5 }, (_, index) => ({
      ...emptyDailyEntry(`2026-07-${String(20 + index).padStart(2, '0')}`),
      recordedFields: ['sleepMinutes', 'energy', 'actionDirection', 'importantFact', 'lifeAreas'],
      lifeAreas: ['sport'],
      lifeAreasRecorded: true,
      sleepMinutes: 390,
      energy: 3,
      actionDirection: 'preparation' as const,
      importantFact: `Факт ${index + 1}`,
    }));
    store.results = [
      {
        id: 1,
        date: '2026-07-22',
        area: 'career',
        title: 'Завершённый итог',
        note: '',
        createdAt: '2026-07-22T12:00:00.000Z',
      },
    ];
    store.lifeEvents = [
      {
        id: 1,
        date: '2026-07-23',
        type: 'event',
        title: 'Важное событие',
        note: '',
        createdAt: '2026-07-23T12:00:00.000Z',
      },
    ];
    store.weeklyReviews = [emptyWeeklyReview('2026-07-20')];
    const wrapper = mount(WeekView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });

    if (wrapper.find('.reading button').exists()) {
      await wrapper.get('.reading button').trigger('click');
    }
    const review = wrapper.get('#week-review');
    const details = wrapper.get('details.week-data-details');
    const records = wrapper.get('.period-records--featured');
    const observations = wrapper.get('.period-analysis-card:not(#ai-analysis)');
    const externalAnalysis = wrapper.get('#ai-analysis');
    expect(records.element.compareDocumentPosition(observations.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(observations.element.compareDocumentPosition(review.element) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(review.element.compareDocumentPosition(externalAnalysis.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(observations.element.compareDocumentPosition(details.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(details.element.compareDocumentPosition(review.element) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(observations.find('.analysis-export').exists()).toBe(false);
    expect(externalAnalysis.find('.review-cue-grid').exists()).toBe(false);
    expect(wrapper.findAll('.review-cue-grid--primary .review-cue strong').map((item) => item.text())).toEqual([
      'Были дни со сном меньше 7 часов',
    ]);
    expect(wrapper.find('.review-cue-grid--additional').exists()).toBe(false);
    expect(review.find('.review-context-details').exists()).toBe(false);
    expect((review.get('#week-decision').element as HTMLTextAreaElement).value).toBe('');
    expect((details.element as HTMLDetailsElement).open).toBe(false);
    expect(details.get('summary').text()).toBe('Показать записи по дням');
    expect(details.find('.metrics-grid').exists()).toBe(false);
    expect(details.find('.week-story-list').exists()).toBe(true);
    expect(details.find('.heatmap').exists()).toBe(true);
    expect(details.get('.heatmap').text()).toContain('Тема · Спорт');
    expect(details.get('.heatmap').text()).not.toContain('Физическая активность');
    expect(details.find('e-chart-panel-stub').exists()).toBe(false);
  });

  it('shows sparse weekly data as a compact day story without a graph', () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [
      {
        ...emptyDailyEntry('2026-07-21'),
        recordedFields: ['sleepMinutes', 'energy', 'importantFact'],
        sleepMinutes: 420,
        energy: 3,
        importantFact: 'Одна заполненная запись',
      },
    ];
    const wrapper = mount(WeekView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    const details = wrapper.get('details.week-data-details');

    expect(details.get('.week-story-list').text()).toContain('Одна заполненная запись');
    expect(details.findAll('.week-story-day')).toHaveLength(7);
    expect(details.find('e-chart-panel-stub').exists()).toBe(false);
  });

  it('keeps the monthly decision before detailed analytics and compares filled weeks', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = Array.from({ length: 14 }, (_, index) => ({
      ...emptyDailyEntry('2026-07-' + String(index + 1).padStart(2, '0')),
      recordedFields: ['sleepMinutes', 'energy', 'actionDirection', 'importantFact', 'lifeAreas'],
      lifeAreas: ['friends'],
      lifeAreasRecorded: true,
      sleepMinutes: 390 + Math.floor(index / 7) * 30,
      energy: 2 + Math.floor(index / 7),
      actionDirection: 'external' as const,
      importantFact: 'Факт месяца ' + (index + 1),
    }));
    store.lifeEvents = [
      {
        id: 1,
        date: '2026-07-10',
        type: 'event',
        title: 'Событие, которое изменило месяц',
        note: '',
        createdAt: '2026-07-10T12:00:00.000Z',
      },
    ];
    store.monthlyReviews = [emptyMonthlyReview('2026-07-01')];
    const wrapper = mount(MonthView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });

    if (wrapper.find('.reading button').exists()) {
      await wrapper.get('.reading button').trigger('click');
    }
    const review = wrapper.get('#month-review');
    const analysis = wrapper.get('details.month-analysis-details');
    const records = wrapper.get('.period-records--featured');
    expect(review.element.compareDocumentPosition(analysis.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(records.element.compareDocumentPosition(review.element) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(wrapper.findAll('.month-week-overview .month-week-story > article').length).toBeGreaterThanOrEqual(2);
    expect(wrapper.findAll('.review-cue-grid--primary .review-cue strong').map((item) => item.text())).toEqual([
      'Были дни со сном меньше 7 часов',
    ]);
    expect(wrapper.find('.month-featured-events').exists()).toBe(false);
    expect(records.text()).toContain('Событие, которое изменило месяц');
    expect(review.find('.month-review-context').exists()).toBe(false);
    expect(wrapper.find('.month-facts-details').exists()).toBe(false);
    expect(wrapper.find('.metrics-grid').exists()).toBe(false);
    expect(wrapper.find('.month-calendar').exists()).toBe(false);
    expect((analysis.element as HTMLDetailsElement).open).toBe(false);
    expect(analysis.find('.month-chart-guide').exists()).toBe(false);
    expect(analysis.findAll('e-chart-panel-stub')).toHaveLength(0);
    (analysis.element as HTMLDetailsElement).open = true;
    await analysis.trigger('toggle');
    expect(analysis.findAll('e-chart-panel-stub')).toHaveLength(1);
    expect(analysis.text()).toContain('Области жизни');
    expect(analysis.find('.review-cue-grid--additional').exists()).toBe(false);
    expect(analysis.text()).not.toContain('Другие наблюдения и вопросы');
  });

  it('explains why monthly graphs are hidden when comparable data is scarce', () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [
      {
        ...emptyDailyEntry('2026-07-21'),
        recordedFields: ['sleepMinutes', 'energy', 'importantFact'],
        sleepMinutes: 420,
        energy: 3,
        importantFact: 'Одна запись месяца',
      },
    ];
    const wrapper = mount(MonthView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    const analysis = wrapper.get('details.month-analysis-details');

    expect(wrapper.get('.month-week-overview').text()).toContain('Для сравнения нужны записи хотя бы за две недели');
    expect(analysis.get('.month-chart-guide').text()).toContain('Для графика пока мало данных');
    expect(analysis.get('.month-chart-guide').text()).toContain('сон — 1, энергия — 1, вес — 0');
    expect(analysis.find('e-chart-panel-stub').exists()).toBe(false);
  });

  it('shows the monthly weight graph from the first measurement', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [
      {
        ...emptyDailyEntry('2026-07-21'),
        recordedFields: ['weightKg', 'importantFact'],
        weightKg: 81.4,
        importantFact: 'Первое измерение веса за месяц',
      },
    ];
    const wrapper = mount(MonthView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });
    const analysis = wrapper.get('details.month-analysis-details');

    expect(analysis.get('.metric-switcher').text()).toContain('Вес');
    expect(analysis.get('.month-metric-card').text()).toContain('1 изм.');
    (analysis.element as HTMLDetailsElement).open = true;
    await analysis.trigger('toggle');
    expect(analysis.findAll('e-chart-panel-stub')).toHaveLength(1);
    expect(analysis.find('.month-chart-guide').exists()).toBe(false);
  });

  it('keeps monthly record groups together and paginates detailed notes', async () => {
    const { pinia, store } = createStore();
    store.dailyEntries = Array.from({ length: 9 }, (_, index) => {
      const day = String(21 - index).padStart(2, '0');
      return {
        ...emptyDailyEntry(`2026-07-${day}`),
        actionDirection: index % 2 === 0 ? 'preparation' : 'external',
        actionNote: `Действие ${index + 1}`,
        contextNote: `Контекст ${index + 1}`,
      };
    });
    store.results = Array.from({ length: 4 }, (_, index) => ({
      id: index + 1,
      date: `2026-07-${String(21 - index).padStart(2, '0')}`,
      area: 'career' as const,
      title: `Обзор месяца ${index + 1}`,
      note: '',
      createdAt: `2026-07-${String(21 - index).padStart(2, '0')}T12:00:00.000Z`,
    }));
    store.lifeEvents = Array.from({ length: 4 }, (_, index) => ({
      id: index + 1,
      date: `2026-07-${String(21 - index).padStart(2, '0')}`,
      type: 'event' as const,
      title: `Событие месяца ${index + 1}`,
      note: '',
      createdAt: `2026-07-${String(21 - index).padStart(2, '0')}T12:00:00.000Z`,
    }));
    const wrapper = mount(MonthView, { global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } } });

    expect(wrapper.text()).toContain('Показать графики и сравнения');
    expect(wrapper.text()).toContain('Показать действия, заметки и особые дни');
    expect(wrapper.text()).not.toContain('Открыть все итоги');
    expect(wrapper.text()).not.toContain('Открыть все события');
    const recordGroups = wrapper.get('.period-records--featured').findAll('article.period-record-card');
    expect(recordGroups[0].text()).toContain('Итоги месяца');
    expect(recordGroups[1].text()).toContain('События месяца');
    expect(wrapper.text()).toContain('Обзор месяца 4');

    const actions = wrapper.get('details.period-records').get('.period-record-card--disclosure');
    await actions.get('summary').trigger('click');
    expect(actions.findAll('.note-item')).toHaveLength(7);
    expect(actions.text()).toContain('1 из 2');
    await actions.get('[aria-label="Страницы действий месяца"] button:last-child').trigger('click');
    expect(actions.text()).toContain('Действие 8');
    expect(actions.text()).toContain('Действие 9');
  });

  it('does not render an empty actions disclosure for daily records without actions or context', () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [
      {
        ...emptyDailyEntry('2026-07-21'),
        recordedFields: ['sleepMinutes', 'energy'],
        sleepMinutes: 420,
        energy: 3,
      },
    ];

    const wrapper = mount(MonthView, {
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });

    expect(wrapper.find('details.period-records').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Показать действия, заметки и особые дни');
  });

  it('shows journal records without pretending that daily analytics exist', () => {
    const { pinia, store } = createStore();
    store.results = [
      {
        id: 1,
        date: '2026-07-21',
        area: 'career',
        title: 'Завершённый итог без дневной записи',
        note: '',
        createdAt: '2026-07-21T12:00:00.000Z',
      },
    ];
    store.lifeEvents = [
      {
        id: 1,
        date: '2026-07-21',
        type: 'event',
        title: 'Важное событие без дневной записи',
        note: '',
        createdAt: '2026-07-21T13:00:00.000Z',
      },
    ];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });

    for (const wrapper of [week, month]) {
      expect(wrapper.find('.period-empty-guide').exists()).toBe(false);
      expect(wrapper.get('.period-data-guide').text()).toContain('нет дневных записей');
      expect(wrapper.find('.metrics-grid').exists()).toBe(false);
      expect(wrapper.text()).toContain('Завершённый итог без дневной записи');
      expect(wrapper.text()).toContain('Важное событие без дневной записи');
    }
    expect((week.get('details.week-data-details').element as HTMLDetailsElement).open).toBe(true);
    expect(month.get('.period-records--featured').text()).toContain('Итоги месяца');
    expect(month.find('details.period-records').exists()).toBe(false);
  });

  it('reads one impression and keeps legacy context closed and editable without rewriting it', async () => {
    const { pinia, store } = createStore();
    const impression = 'Наконец дошёл до бассейна';
    const support = 'Свободный вечер';
    store.weeklyReviews = [{ ...emptyWeeklyReview('2026-07-20'), impression, support, results: ['Доклад готов'] }];
    store.monthlyReviews = [{ ...emptyMonthlyReview('2026-07-01'), impression, support, nextFocus: 'Отдых' }];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    for (const wrapper of [mount(WeekView, { global }), mount(MonthView, { global })]) {
      expect(wrapper.find('.review-jump').exists()).toBe(false);
      expect(wrapper.get('.reading > div p').text()).toBe(impression);
      expect(wrapper.get('.reading details').text()).toContain(support);
      expect((wrapper.get('.reading details').element as HTMLDetailsElement).open).toBe(false);
      await wrapper.get('.reading button').trigger('click');
      expect((wrapper.get('.period-impression textarea').element as HTMLTextAreaElement).value).toBe(impression);
      const old = wrapper.get('textarea[id$="-support"]').element as HTMLTextAreaElement;
      expect(old.closest('details')?.open).toBe(false);
      expect(old.value).toBe(support);
      wrapper.unmount();
    }
  });

  it('keeps a saved period review visible without daily or journal records', async () => {
    const { pinia, store } = createStore();
    store.weeklyReviews = [{ ...emptyWeeklyReview('2026-07-20'), results: ['Неделя не была пустой', '', ''] }];
    store.monthlyReviews = [{ ...emptyMonthlyReview('2026-07-01'), mainPattern: 'Важный вывод месяца' }];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });

    for (const wrapper of [week, month]) {
      expect(wrapper.find('.period-empty-guide').exists()).toBe(false);
      expect(wrapper.find('.period-data-guide').exists()).toBe(true);
      expect(wrapper.find('.metrics-grid').exists()).toBe(false);
      expect(wrapper.find('.review-card').exists()).toBe(true);
      expect(wrapper.find('.period-details:not(.review-context-details):not(.month-review-context)').exists()).toBe(false);
    }
    expect(week.get('.reading').text()).toContain('Неделя не была пустой');
    expect(month.get('.reading').text()).toContain('Важный вывод месяца');
    await week.get('.reading button').trigger('click');
    await month.get('.reading button').trigger('click');
    expect((week.get('.review-card input').element as HTMLInputElement).value).toBe('Неделя не была пустой');
    expect(week.findAll('.review-context-details input')).toHaveLength(1);
    expect(week.find('#week-support, #week-obstacle').exists()).toBe(false);
    expect(month.find('#month-obstacle, #month-support, #month-courseChange').exists()).toBe(false);
    const existing = week.get('#week-result-0');
    await existing.setValue('');
    expect(week.get('#week-result-0').element).toBe(existing.element);
    expect((week.get('details.review-context-details').element as HTMLDetailsElement).open).toBe(false);
    expect((month.get('details.month-review-context').element as HTMLDetailsElement).open).toBe(false);
    expect(month.get('details.month-review-context summary').text()).toBe('Прежние ответы');
    expect((month.get('#month-mainPattern').element as HTMLTextAreaElement).value).toBe('Важный вывод месяца');
    for (const wrapper of [week, month]) {
      expect(wrapper.get('.review-card textarea').attributes('id')).toMatch(/-impression$/);
      expect(wrapper.get('.review-card textarea').attributes('rows')).toBe('4');
      expect(wrapper.find('#week-context, #week-plan, #month-plan').exists()).toBe(false);
    }
  });

  it('opens the recovered week on its exact dates and keeps all answers editable', async () => {
    window.history.replaceState(null, '', '/week?week=2026-07-13#first-use-overview');
    const { pinia, store } = createStore();
    store.weeklyReviews = [
      {
        ...emptyWeeklyReview('2026-07-13'),
        results: ['Закончил черновик'],
        highlights: ['Состоялся важный разговор'],
        stateContext: 'К середине недели было мало сил',
        ifThenPlan: 'Если задержусь, поеду на автобусе',
        support: 'Свободный вечер',
        obstacle: 'Недосып',
        nextLever: 'Пока без решения',
      },
    ];
    const wrapper = mount(WeekView, {
      props: { initialWeek: '2026-07-13' },
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });

    const overview = wrapper.get('#first-use-overview');
    expect(overview.text()).toContain('По вашим воспоминаниям');
    expect(overview.text()).toContain('Закончил черновик');
    expect(overview.text()).toContain('Состоялся важный разговор');
    expect(overview.text()).toContain('К середине недели было мало сил');
    expect(overview.get('a[href="/today"]').text()).toBe('Записать сегодняшний день');
    expect(overview.get('a[href="/today?first-use=edit"]').text()).toBe('Исправить ответы');

    await wrapper.get('.reading button').trigger('click');
    const reviewForm = wrapper.get('#week-review');
    const reviewContext = reviewForm.get('details.review-context-details');
    expect((reviewContext.element as HTMLDetailsElement).open).toBe(false);
    expect(reviewContext.get('summary').text()).toBe('Прежние ответы');
    expect(reviewForm.findAll('input')).toHaveLength(2);
    expect(reviewForm.text()).toContain('Событие, решение или мысль 1');
    expect((reviewForm.get('#week-context').element as HTMLTextAreaElement).value).toBe('К середине недели было мало сил');
    expect((reviewContext.get('#week-plan').element as HTMLTextAreaElement).value).toBe('Если задержусь, поеду на автобусе');
  });

  it('shows the real boundary of an incomplete recovered week', () => {
    window.history.replaceState(null, '', '/week?week=2026-07-13#first-use-overview');
    const { pinia, store } = createStore();
    store.settings.firstUse.periodEnd = '2026-07-17';
    store.weeklyReviews = [
      {
        ...emptyWeeklyReview('2026-07-13'),
        coveredThrough: '2026-07-17',
        results: ['Закончил черновик'],
      },
    ];
    const wrapper = mount(WeekView, {
      props: { initialWeek: '2026-07-13' },
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });

    expect(wrapper.get('#first-use-overview').text()).toContain('Ответы собраны по 17 июля');
    expect(wrapper.get('#first-use-overview').text()).toContain('Остальные дни этой недели не считаются пропущенными');
    expect(wrapper.get('#first-use-overview input[type="date"]').attributes('max')).toBe('2026-07-17');
  });

  it('keeps the current week as default and links to the recovered overview', () => {
    const { pinia, store } = createStore();
    store.weeklyReviews = [{ ...emptyWeeklyReview('2026-07-13'), results: ['Закончил черновик'] }];
    const wrapper = mount(WeekView, {
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });

    expect(wrapper.get('.period-nav__label').text()).toContain('Текущая неделя');
    expect(wrapper.find('#first-use-overview').exists()).toBe(false);
    expect(wrapper.get('.recovered-week-link').text()).toContain('Ваш первый обзор сохранён');
    expect(wrapper.find('.period-empty-guide').exists()).toBe(true);
  });

  it('keeps the current week as the default after it gets its own data', () => {
    const { pinia, store } = createStore();
    store.weeklyReviews = [{ ...emptyWeeklyReview('2026-07-13'), results: ['Закончил черновик'] }];
    store.dailyEntries = [{ ...emptyDailyEntry('2026-07-21'), importantFact: 'Первая запись текущей недели' }];
    const wrapper = mount(WeekView, {
      global: { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } },
    });

    expect(wrapper.get('.period-nav__label').text()).toContain('Текущая неделя');
    expect(wrapper.find('.week-story-list').exists()).toBe(true);
    expect(wrapper.find('.period-empty-guide').exists()).toBe(false);
    expect(wrapper.get('.recovered-week-link').text()).toContain('Ваш первый обзор сохранён');
  });

  it('links the week and month summaries to their review forms', () => {
    vi.setSystemTime(new Date(2026, 7, 30, 12));
    const { pinia, store } = createStore();
    store.dailyEntries = [{ ...emptyDailyEntry('2026-08-30'), importantFact: 'Есть данные для обзора' }];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });

    expect(week.get('.review-jump').attributes('href')).toBe('#week-review');
    expect(week.get('#week-review').classes()).toContain('review-card');
    expect(month.get('.review-jump').attributes('href')).toBe('#month-review');
    expect(month.get('#month-review').classes()).toContain('review-card');
  });

  it('keeps current-period reviews optional and out of the way until the end', () => {
    const { pinia, store } = createStore();
    store.dailyEntries = [{ ...emptyDailyEntry('2026-07-21'), importantFact: 'Обычная запись' }];
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });

    expect(week.get('#week-review').classes()).toContain('period-review-note');
    expect(week.text()).toContain('Обзор необязателен');
    expect(month.get('#month-review').classes()).toContain('period-review-note');
    expect(month.text()).toContain('Обзор необязателен');
    expect(week.find('.review-card').exists()).toBe(false);
    expect(month.find('.review-card').exists()).toBe(false);
  });

  it('does not show empty analytics or review forms as work to complete', () => {
    const { pinia } = createStore();
    const global = { plugins: [pinia], stubs: { EChartPanel: true, RouterLink: routerLinkStub } };
    const week = mount(WeekView, { global });
    const month = mount(MonthView, { global });
    const trends = mount(TrendsView, { global });

    for (const wrapper of [week, month, trends]) {
      expect(wrapper.find('.period-empty-guide').exists()).toBe(true);
      expect(wrapper.find('.metrics-grid').exists()).toBe(false);
      expect(wrapper.find('.dashboard-card').exists()).toBe(false);
    }
    expect(week.find('#week-review').exists()).toBe(false);
    expect(month.find('#month-review').exists()).toBe(false);
    expect(week.find('.review-jump').exists()).toBe(false);
    expect(month.find('.review-jump').exists()).toBe(false);
  });
});
