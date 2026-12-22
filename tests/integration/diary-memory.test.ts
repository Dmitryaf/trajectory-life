// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { createStore, routerLinkStub } from '../helpers/viewScenario';
import { useAuthStore } from '@/stores/auth';
import { emptyDailyEntry, emptyWeeklyReview, emptyMonthlyReview } from '@/types';
import { memoryForDay, clearMemoryPreference } from '@/features/journal/memory';
import { emptyExperiment } from '@/features/experiments/model';
import DiaryMemory from '@/features/journal/ui/DiaryMemory.vue';
import * as protection from '@/services/cloudProtection';

describe('private daily memory', () => {
  it('prefers exact dates and never invents a February anniversary', () => {
    const { store } = createStore();
    const day = (date: string) => ({ ...emptyDailyEntry(date), importantFact: 'Прогулка' });
    store.dailyEntries = [day('2027-02-28')];
    expect(memoryForDay(store, '2028-02-29')?.key).toBe('week:2027-02-22');
    store.dailyEntries.push(day('2028-01-29'), day('2027-08-29'));
    expect(memoryForDay(store, '2028-02-29')?.label).toBe('Полгода назад');
    expect(memoryForDay(store, '2028-02-28')?.label).toBe('Год назад');
  });
  it('finds decisions across New Year and completed experiments on their end date', () => {
    const { store } = createStore();
    store.weeklyReviews = [{ ...emptyWeeklyReview('2025-12-29'), nextLever: 'Ложиться раньше' }];
    expect(memoryForDay(store, '2027-01-01')?.to).toBe('/more?from=2025-12-29&to=2026-01-04');
    expect(memoryForDay(store, '2027-01-01', '2026-12-31')).toBeUndefined();
    store.settings.experimentHistory = [
      { ...emptyExperiment(), id: 'evening', title: 'Прогулки', endDate: '2026-01-01', completedAt: '2026-01-01T10:00:00Z' },
    ];
    expect(memoryForDay(store, '2027-01-01')?.to).toContain('#experiment-evening');
  });
  it('keeps only the display date per owner and skips repeat months after reload', async () => {
    const { store, pinia } = createStore();
    useAuthStore().session = { user: { id: 'monthly' } } as Session;
    store.monthlyReviews = [{ ...emptyMonthlyReview('2025-11-01'), nextFocus: 'Вечера с семьёй' }];
    const render = (today: string) =>
      mount(DiaryMemory, { props: { today }, global: { plugins: [pinia], stubs: { RouterLink: routerLinkStub } } });
    const first = render('2026-11-12');
    expect(first.find('aside').exists()).toBe(true);
    first.unmount();
    const key = 'trajectory:memory-period:monthly';
    expect(localStorage.getItem(key)).toBe('2026-11-12');
    const next = render('2026-11-13');
    expect(next.find('aside').exists()).toBe(false);
    next.unmount();
    clearMemoryPreference('monthly');
    expect(localStorage.getItem(key)).toBeNull();
  });
  it('only reads the live owner and clears the preview after hiding, locking, switching or deleting', async () => {
    const { store, pinia } = createStore();
    const auth = useAuthStore();
    const session = (id: string) => ({ user: { id } }) as Session;
    auth.session = session('first');
    const lock = vi.spyOn(protection, 'cloudLocked').mockReturnValue(false);
    const add = () => (store.dailyEntries = [{ ...emptyDailyEntry('2025-11-18'), importantFact: 'Ужин у друзей' }]);
    add();
    const view = mount(DiaryMemory, {
      props: { today: '2026-11-18' },
      global: { plugins: [pinia], stubs: { RouterLink: routerLinkStub } },
    });
    const reveal = async () => {
      expect(view.text()).not.toContain('Ужин у друзей');
      await view.get('.memory-toggle').trigger('click');
      expect(view.text()).toContain('Ужин у друзей');
    };
    await reveal();
    document.dispatchEvent(new Event('visibilitychange'));
    await nextTick();
    await reveal();
    store.dailyEntries = [];
    await nextTick();
    expect(view.find('aside').exists()).toBe(false);
    add();
    await nextTick();
    await reveal();
    lock.mockReturnValue(true);
    store.loaded = false;
    await nextTick();
    store.loaded = true;
    await nextTick();
    expect(view.find('aside').exists()).toBe(false);
    lock.mockReturnValue(false);
    store.loaded = false;
    await nextTick();
    store.loaded = true;
    await nextTick();
    await reveal();
    auth.session = session('second');
    await nextTick();
    expect(view.find('aside').exists()).toBe(false);
    lock.mockRestore();
  });
});
