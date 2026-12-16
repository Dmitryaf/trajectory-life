// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { createStore, routerLinkStub } from '../helpers/viewScenario';
import { useAuthStore } from '@/stores/auth';
import { emptyDailyEntry } from '@/types';
import DiaryMemory from '@/features/journal/ui/DiaryMemory.vue';
import * as protection from '@/services/cloudProtection';

describe('private daily memory', () => {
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
