/* Opens or focuses the app on the verse of the day when its reminder is tapped. */
self.addEventListener('notificationclick', (event) => {
  if (!event.notification || !event.notification.tag || !event.notification.tag.startsWith('daily-verse-')) {
    return;
  }
  event.notification.close();

  const path = (event.notification.data && event.notification.data.url) || '/home';
  const target = new URL(path, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin)) {
          await client.focus();
          try {
            await client.navigate(target);
          } catch {
            // A focused app is still a good outcome if navigation is refused.
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
