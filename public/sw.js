// Recebe os avisos e o arquivo compartilhado. Não guarda páginas: o app sempre vem da internet.
self.addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  if (method !== 'POST' || url !== `${self.registration.scope}compartilhar`) return;
  event.respondWith(
    (async () => {
      const file = (await event.request.formData()).get('file');
      // Fica no aparelho até a tela de importar abrir.
      if (file instanceof File) {
        const headers = { 'x-name': encodeURIComponent(file.name) };
        await (await caches.open('compartilhado')).put('arquivo', new Response(file, { headers }));
      }
      return Response.redirect(`${self.registration.scope}lancamentos?importar`, 303);
    })(),
  );
});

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
