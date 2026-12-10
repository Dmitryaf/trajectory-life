import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { createReminderPushHandler, isBrowserPushEndpoint } from '../../supabase/functions/reminder-push/handler';

const secret = 'synthetic-dispatch-key-for-tests-only';
const endpoint = 'https://fcm.googleapis.com/fcm/send/synthetic';

describe('background reminder delivery', () => {
  it('validates provider HTTPS endpoints and sends a minimal payload only for a claimed reminder', async () => {
    for (const bad of [
      endpoint.replace('https', 'http'),
      'https://updates.push.services.mozilla.com.evil.test/push',
      'https://127.0.0.1/push',
      'https://fake@web.push.apple.com/push',
    ]) {
      expect(isBrowserPushEndpoint(bad)).toBe(false);
    }
    expect(isBrowserPushEndpoint('https://web.push.apple.com/example')).toBe(true);
    const slot = { id: 'device1', kind: 'month', day: '2026-01-31', period: '2026-01-01', configuration_version: 'revision' };
    const push = { endpoint, auth_key: 'secret-auth', public_key: 'client-key', sound: false };
    const due = vi.fn(async () => [slot, { ...slot, id: 'expired' }, { ...slot, id: 'unclaimed' }]);
    const claim = vi.fn(async ({ id }) => (id === 'unclaimed' ? undefined : push));
    const remove = vi.fn();
    const send = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce({ statusCode: 410 });
    const handler = createReminderPushHandler({ secret, due, claim, remove, send });
    const url = 'https://example.test/functions/v1/reminder-push';
    const unauthorized = await handler(new Request(url, { method: 'POST' }));
    expect(unauthorized.status).toBe(401);
    expect(due).not.toHaveBeenCalled();
    const authorized = await handler(new Request(url, { method: 'POST', headers: { 'x-reminder-dispatch-key': secret } }));
    expect(await authorized.json()).toEqual({ due: 3, sent: 1, expired: 1, failed: 0 });
    expect(send).toHaveBeenCalledWith(push, { kind: 'month', period: '2026-01-01', sound: false });
    expect(remove).toHaveBeenCalledWith('expired', endpoint);
  });

  it('shows neutral notifications and opens only known internal destinations', async () => {
    const listeners = new Map<string, (event: object) => void>();
    const showNotification = vi.fn();
    const openWindow = vi.fn();
    const self = {
      addEventListener: (name: string, handler: (event: object) => void) => listeners.set(name, handler),
      registration: { showNotification },
      location: { origin: 'https://example.test' },
      clients: { matchAll: async () => [], openWindow },
    };
    const waitUntil = vi.fn();
    runInNewContext(readFileSync('public/reminder-push.js', 'utf8'), { self, URL });
    const notify = listeners.get('push')!;
    const click = listeners.get('notificationclick')!;
    const items = [
      { kind: 'decision', title: 'Вернуться к решению недели', path: '/today#weekly-decision' },
      { kind: 'principle', title: 'Вспомнить выбранный принцип', path: '/today?reminder=principle#selected-principle' },
      { kind: 'week', title: 'Подвести итоги недели', path: '/week?week=2026-01-26#week-review' },
      { kind: 'month', title: 'Подвести итоги месяца', path: '/month?month=2026-01-26#month-review' },
    ];
    for (const { kind, title, path } of items) {
      const period = '2026-01-26';
      notify({ data: { json: () => ({ kind, period, sound: false, text: 'Private', url: 'https://evil.test' }) }, waitUntil });
      expect(showNotification).toHaveBeenLastCalledWith(
        'Траектория',
        expect.objectContaining({ body: title, silent: true, data: { kind, period } }),
      );
      click({ notification: { tag: 'trajectory-reminder:' + kind, data: { kind, period }, close: vi.fn() }, waitUntil });
      await waitUntil.mock.lastCall?.[0];
      expect(openWindow).toHaveBeenLastCalledWith('https://example.test' + path);
    }
    notify({ data: { json: () => ({ kind: 'month', period: '//evil.test' }) }, waitUntil });
    expect(showNotification).toHaveBeenCalledTimes(4);
  });
});
