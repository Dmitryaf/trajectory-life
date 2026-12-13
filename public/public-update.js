/* global self */

// Keep the current precache available to every open diary, including other tabs.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'ACTIVATE_PUBLIC_UPDATE' || !event.source?.id) {
    return;
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      if (windows.length === 1 && windows[0].id === event.source.id) {
        return self.skipWaiting();
      }
    }),
  );
});
