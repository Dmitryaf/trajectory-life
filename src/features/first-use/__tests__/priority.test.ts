import { describe, expect, it } from 'vitest';
import type { FirstUseState } from '@/types';
import { createPinia } from 'pinia';
import { useAppStore } from '@/stores/app';
import { firstUseScreen, isFirstUsePrimary } from '../priority';

function firstUse(status: FirstUseState['status']): FirstUseState {
  return { status, weekStart: '', periodEnd: '', lastStep: 'choice', overviewSeen: false, updatedAt: '' };
}

describe('first-use priority', () => {
  it('cannot reopen the first review a year later', () => {
    const store = useAppStore(createPinia());
    store.settings.firstUse = { ...firstUse('in_progress'), weekStart: '2025-07-14', periodEnd: '2025-07-20' };
    expect(firstUseScreen(store, 'resume', '2026-07-19')).toBe('day');
    store.settings.firstUse.status = 'completed';
    expect(firstUseScreen(store, 'edit', '2026-07-19')).toBe('day');
  });
  it('lets a returning writer resume an old review or restart the guide explicitly', () => {
    const store = useAppStore(createPinia());
    store.settings.firstUse = {
      ...firstUse('in_progress'),
      periodEnd: '2026-07-12',
      weekStart: '2026-07-06',
      updatedAt: '2026-07-12T10:00:00Z',
      lastStep: 'results',
    };
    expect(firstUseScreen(store, '', '2026-07-18')).toBe('review');
    expect(firstUseScreen(store, '', '2026-07-19')).toBe('day');
    expect(firstUseScreen(store, 'resume', '2026-07-19')).toBe('review');
    expect(firstUseScreen(store, 'start', '2026-07-19')).toBe('choice');
    store.settings.firstUse.updatedAt = '2026-07-18T10:00:00Z';
    expect(firstUseScreen(store, '', '2026-07-19')).toBe('review');
  });
  it.each(['not_started', 'available'] as const)('waits for verified empty cloud data for %s', (status) => {
    const store = useAppStore(createPinia());
    store.settings.firstUse = firstUse(status);
    for (const state of ['pending', 'idle', 'error', 'conflict'] as const) {
      store.cloudSyncStatus = state;
      expect(firstUseScreen(store, '')).toBe('day');
    }
    store.cloudSyncStatus = 'synced';
    expect(firstUseScreen(store, '')).toBe('choice');
    store.settings.activeFocusTitle = 'Вспомнить про тренировки';
    expect(firstUseScreen(store, '')).toBe('day');
    store.settings.activeFocusTitle = '';
    store.settings.firstUse = { ...firstUse('available'), updatedAt: '2026-07-12T12:00:00Z' };
    expect(firstUseScreen(store, '')).toBe('day');
    for (const state of ['dismissed', 'completed', 'in_progress'] as const) {
      store.settings.firstUse = firstUse(state);
      expect(firstUseScreen(store, '')).toBe(state === 'in_progress' ? 'review' : 'day');
      expect(firstUseScreen(store, 'start')).toBe('choice');
      expect(firstUseScreen(store, 'remember')).toBe('day');
    }
  });
  it.each(['not_started', 'in_progress'] satisfies FirstUseState['status'][])('owns Today while the flow is %s', (status) =>
    expect(isFirstUsePrimary(firstUse(status))).toBe(true),
  );

  it('does not own Today when the optional reminder is available', () => {
    expect(isFirstUsePrimary(firstUse('available'))).toBe(false);
  });

  it('owns Today while completed answers are reopened', () => {
    expect(isFirstUsePrimary(firstUse('completed'), true)).toBe(true);
  });
});
