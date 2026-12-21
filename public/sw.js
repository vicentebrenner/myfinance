// Só recebe os avisos. Não guarda páginas: o app sempre vem da internet.
self.addEventListener('push', (event) => {
  const { title, body, path } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: `${self.registration.scope}icon-192.png`,
      tag: 'myfinance',
      data: path,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = self.registration.scope + event.notification.data.slice(1);
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async ([open]) => {
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url);
    }),
  );
});
