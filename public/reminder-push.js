/* global self, URL */

function reminderDestination(kind, period) {
  switch (kind) {
    case 'decision':
      return { title: 'Вернуться к решению недели', path: '/today#weekly-decision' };
    case 'principle':
      return { title: 'Вспомнить выбранный принцип', path: '/today?reminder=principle#selected-principle' };
    case 'week':
    case 'month':
      if (typeof period !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(period)) {
        return null;
      }
      return {
        title: kind === 'week' ? 'Подвести итоги недели' : 'Подвести итоги месяца',
        path: '/' + kind + '?' + kind + '=' + period + '#' + kind + '-review',
      };
    default:
      return null;
  }
}

self.addEventListener('push', (event) => {
  let message;
  try {
    message = event.data?.json();
  } catch {
    return;
  }
  const reminder = reminderDestination(message?.kind, message?.period);
  if (!reminder) {
    return;
  }
  const options = {
    body: reminder.title,
    icon: '/icons/icon-192.png',
    tag: 'trajectory-reminder:' + message.kind,
    data: { kind: message.kind, period: message.period },
    ...(message.sound ? {} : { silent: true }),
  };
  event.waitUntil(self.registration.showNotification('Траектория', options));
});

self.addEventListener('notificationclick', (event) => {
  if (!event.notification.tag?.startsWith('trajectory-reminder:')) {
    return;
  }
  event.notification.close();
  const { kind, period } = event.notification.data ?? {};
  const reminder = reminderDestination(kind, period);
  if (!reminder) {
    return;
  }
  const url = new URL(reminder.path, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const current = clients.find((client) => client.url === url);
      return current ? current.focus() : self.clients.openWindow(url);
    }),
  );
});
