// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { h, ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAppStore } from '@/stores/app';
import { provideReviewReminders } from '../useReviewReminders';
import { clearDismissedReviews, readDismissedReviews } from '../reminders';
import WeeklyReadingInvite from '../ui/WeeklyReadingInvite.vue';

beforeEach(() => {
  setActivePinia(createPinia());
  useAppStore().settings.activeFocusTitle = '';
  window.localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-31T12:00:00'));
});
afterEach(() => vi.useRealTimers());

function show(owner = 'local') {
  return mount(
    {
      setup() {
        provideReviewReminders(useAppStore(), ref(owner), ref(true));
        return () => h(WeeklyReadingInvite);
      },
    },
    { global: { stubs: { RouterLink: true } } },
  );
}

it('skips empty content without consuming the invitation, then shows only a goal', () => {
  const store = useAppStore();
  store.selfReminders = [{ id: 'old', category: 'principle', text: 'Архив', archived: true, createdAt: '2026-10-01' }];
  const empty = show();
  expect(empty.find('summary').exists()).toBe(false);
  expect(readDismissedReviews('local')).toEqual({});
  empty.unmount();
  store.settings.activeFocusTitle = 'Цель на год';
  const goal = show();
  expect(goal.text()).toContain('Цель на год');
  expect(goal.find('ul').exists()).toBe(false);
  goal.unmount();
  for (const [owner, visible] of [
    ['local', false],
    ['another', true],
    ['local', false],
  ] as const) {
    const next = show(owner);
    expect(next.find('summary').exists()).toBe(visible);
    next.unmount();
  }
});

it.each([1, 5, 6])('reads %i principles in reverse date order without moving them', (count) => {
  const store = useAppStore();
  store.selfReminders = Array.from({ length: count }, (_, i) => ({
    id: String(i),
    text: 'Принцип ' + i,
    category: 'principle',
    createdAt: '2026-10-0' + (i + 1),
    order: i,
  }));
  const invite = show();
  expect(invite.findAll('li').map((li) => li.text())).toEqual(
    store.selfReminders
      .map((r) => r.text)
      .reverse()
      .slice(0, 5),
  );
  expect(store.selfReminders[0]?.id).toBe('0');
  expect(invite.text()).not.toContain('Направление');
  expect(readDismissedReviews('local')).toEqual({});
  const duplicate = show();
  expect(duplicate.find('summary').exists()).toBe(false);
  duplicate.unmount();
  invite.unmount();
  vi.setSystemTime(new Date('2026-11-02T09:00:00'));
  const next = show();
  expect(next.find('summary').exists()).toBe(true);
  next.unmount();
  clearDismissedReviews('local');
  const recreated = show();
  expect(recreated.find('summary').exists()).toBe(true);
  recreated.unmount();
});
