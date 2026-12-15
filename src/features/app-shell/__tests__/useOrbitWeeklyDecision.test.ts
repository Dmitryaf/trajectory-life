// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { nextTick, reactive, ref } from 'vue';
import { expect, it, vi } from 'vitest';
import { emptyWeeklyReview } from '@/types';
import { useOrbitWeeklyDecision } from '../useOrbitWeeklyDecision';

it('shares only the preceding week decision on an opted-in port, clears on lock and stops on disconnect', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-07-20T12:00:00'));
  const ready = ref(false);
  const review = {
    ...emptyWeeklyReview('2026-07-13'),
    nextLever: '  Прогулка  ',
    support: 'private',
    ifThenPlan: 'private',
    updatedAt: '2026-07-19T13:00:00.000Z',
  };
  const weeklyReviews = reactive([review]);
  const lookup = vi.fn(() => weeklyReviews[0]);
  const store = { weeklyReviews, reviewByWeek: lookup };
  const wrapper = mount({
    setup() {
      useOrbitWeeklyDecision(store, ready);
      return () => null;
    },
  });
  const port = { postMessage: vi.fn(), close: vi.fn(), onmessage: undefined as ((event: { data: string }) => void) | undefined };
  function connect(enabled: boolean, origin = location.origin) {
    window.dispatchEvent(
      Object.assign(new Event('message'), {
        source: window,
        origin,
        data: { type: 'orbit.trajectory.weekly.connect', enabled },
        ports: [port],
      }),
    );
  }
  try {
    connect(false);
    connect(true, 'https://other.invalid');
    expect(port.postMessage).not.toHaveBeenCalled();
    connect(true);
    expect(port.postMessage).toHaveBeenLastCalledWith(null);
    expect(lookup).not.toHaveBeenCalled();
    ready.value = true;
    expect(lookup).toHaveBeenCalledWith('2026-07-13');
    expect(port.postMessage).toHaveBeenLastCalledWith({ weekStart: '2026-07-20', title: 'Прогулка', reviewUpdatedAt: review.updatedAt });
    store.weeklyReviews[0] = { ...review, nextLever: 'Пока без решения' };
    await nextTick();
    expect(port.postMessage).toHaveBeenLastCalledWith({ weekStart: '2026-07-20', title: '', reviewUpdatedAt: review.updatedAt });
    ready.value = false;
    expect(port.postMessage).toHaveBeenLastCalledWith(null);
    port.onmessage?.({ data: 'disconnect' });
    expect(port.close).toHaveBeenCalledOnce();
    port.postMessage.mockClear();
    ready.value = true;
    await nextTick();
    expect(port.postMessage).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
    vi.useRealTimers();
  }
});
