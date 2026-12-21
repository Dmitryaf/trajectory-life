// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { nextTick, reactive, ref } from 'vue';
import { expect, it, vi } from 'vitest';
import { emptyDailyEntry, emptyWeeklyReview } from '@/types';
import { orbitSummary } from '../orbitSummary';
import { useOrbitSummary } from '../useOrbitSummary';

function fixture() {
  const at = '2026-07-20T12:00:00.000Z';
  const settings = reactive({ activeFocusTitle: ' Цель ', other: 'private' });
  const saved = { ...emptyDailyEntry('2026-07-20'), importantFact: 'private' };
  const review = { ...emptyWeeklyReview('2026-07-13'), nextLever: ' Шаг ', support: 'private', updatedAt: at };
  return {
    settings,
    entryByDate: vi.fn(() => saved),
    draftByDate: vi.fn(() => ({ date: saved.date, entry: saved, updatedAt: at })),
    reviewByWeek: vi.fn(() => review),
  };
}
it('projects only allowed fields from the current day and preceding review', () => {
  const store = fixture();
  const now = new Date('2026-07-20T12:00:00');
  const daily = { date: '2026-07-20', at: now.toISOString(), goal: 'Цель', entry: 'draft' };
  expect(orbitSummary(store, { daily: true, weekly: false }, now)).toEqual({ version: 1, daily });
  expect(store.reviewByWeek).not.toHaveBeenCalled();
  expect(orbitSummary(store, { daily: true, weekly: true }, now)).toEqual({
    version: 1,
    daily,
    weekly: { title: 'Шаг', weekStart: '2026-07-20', checkedAt: now.toISOString(), reviewUpdatedAt: '2026-07-20T12:00:00.000Z' },
  });
  expect(store.reviewByWeek).toHaveBeenCalledWith('2026-07-13');
  expect(store.draftByDate).toHaveBeenCalledWith('2026-07-20');
});
it('requires a matching opener, protocol, origin, explicit grant and uninterrupted session', async () => {
  const store = fixture();
  const access = ref(true);
  const opener = { postMessage: vi.fn() };
  vi.stubGlobal('opener', opener);
  history.replaceState(null, '', '/today#orbit-connect-4310');
  const pair = { postMessage: vi.fn(), close: vi.fn() };
  const origin = 'http://127.0.0.1:4310';
  let connection!: ReturnType<typeof useOrbitSummary>;
  const wrapper = mount({
    setup() {
      connection = useOrbitSummary(store, access);
      return () => null;
    },
  });
  const request = (source = opener, url = origin, version = 1, daily = true, weekly = false) =>
    window.dispatchEvent(
      Object.assign(new Event('message'), {
        source,
        origin: url,
        data: { type: 'orbit.trajectory.summary.connect', version, daily, weekly },
        ports: [pair],
      }),
    );
  try {
    request({ postMessage: vi.fn() });
    expect(opener.postMessage).toHaveBeenCalledWith({ type: 'orbit.trajectory.summary.ready', version: 1, weeklyOnly: true }, origin);
    request(opener, origin, 2);
    request(opener, origin, 1, false, false);
    request(opener, 'http://127.0.0.1:4332');
    expect(connection.request.value).toBeUndefined();
    request(opener, origin, 1, false, true);
    expect(connection.request.value).toMatchObject({ origin, daily: false, weekly: true });
    expect(store.reviewByWeek).not.toHaveBeenCalled();
    connection.allow();
    expect(pair.postMessage).toHaveBeenCalledExactlyOnceWith({ version: 1, weekly: expect.objectContaining({ title: 'Шаг' }) });
    store.settings.activeFocusTitle = 'Без передачи цели';
    await nextTick();
    expect(pair.postMessage).toHaveBeenCalledOnce();
    expect(store.entryByDate).not.toHaveBeenCalled();
    expect(store.draftByDate).not.toHaveBeenCalled();
    connection.disconnect();
    expect(pair.postMessage).toHaveBeenLastCalledWith(null);
    pair.postMessage.mockClear();
    pair.close.mockClear();
    request();
    expect(connection.request.value).toMatchObject({ origin, weekly: false });
    expect(store.entryByDate).not.toHaveBeenCalled();
    expect(store.draftByDate).not.toHaveBeenCalled();
    expect(pair.postMessage).not.toHaveBeenCalled();
    connection.allow();
    expect(pair.postMessage).toHaveBeenCalledTimes(1);
    store.settings.activeFocusTitle = 'Новая цель';
    await nextTick();
    expect(pair.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ daily: expect.objectContaining({ goal: 'Новая цель' }) }));
    access.value = false;
    expect(pair.postMessage).toHaveBeenLastCalledWith(null);
    expect(pair.close).toHaveBeenCalledOnce();
    pair.postMessage.mockClear();
    access.value = true;
    store.settings.activeFocusTitle = 'Другая запись';
    await nextTick();
    expect(pair.postMessage).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
    history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
  }
});
