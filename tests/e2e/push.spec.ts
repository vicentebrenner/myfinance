import { expect, test } from '@playwright/test';
import { signUpConfirmed } from './helpers';

// O Chromium reduzido dos outros testes bloqueia notificações.
test.use({ channel: 'chromium' });
test.skip(({ browserName }) => browserName !== 'chromium', 'usa o protocolo do Chromium');

test('turns the alerts on and off and shows one that arrives', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  // O navegador de teste não fala com um serviço de push de verdade.
  await page.addInitScript(() => {
    let current: unknown = null;
    const key = (size: number) => 'A'.repeat(size);
    PushManager.prototype.getSubscription = async () => current as PushSubscription;
    PushManager.prototype.subscribe = async () => {
      const endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;
      const subscription = {
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: key(87), auth: key(22) } }),
        unsubscribe: async () => {
          current = null;
          return true;
        },
      } as unknown as PushSubscription;
      current = subscription;
      return subscription;
    };
  });
  await signUpConfirmed(page);
  await page.goto('configuracoes');

  const row = page.getByRole('region', { name: 'Preferências' });
  await row.getByRole('button', { name: 'Ativar' }).click();
  await expect(page.getByText('Avisos ativados.')).toBeVisible();

  // Aviso que chega antes de o service worker ativar se perde.
  await page.waitForFunction(
    async () => (await navigator.serviceWorker.ready).active?.state === 'activated',
  );
  const cdp = await context.newCDPSession(page);
  const worker = new Promise<string>((resolve) =>
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const ours = registrations.find((r) => r.scopeURL.endsWith('/myfinance/'));
      if (ours) resolve(ours.registrationId);
    }),
  );
  await cdp.send('ServiceWorker.enable');
  const registrationId = await worker;
  // O Chromium às vezes perde a entrega simulada: entrega de novo até aparecer.
  await expect(async () => {
    await cdp.send('ServiceWorker.deliverPushMessage', {
      origin: new URL(page.url()).origin,
      registrationId,
      data: JSON.stringify({ title: 'Aluguel vence em 20/12', body: 'x', path: '/fixos' }),
    });
    await page.waitForTimeout(500);
    const titles = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return (await registration.getNotifications()).map((n) => n.title);
    });
    expect(titles).toEqual(['Aluguel vence em 20/12']);
  }).toPass({ timeout: 15_000 });

  await row.getByRole('button', { name: 'Desativar' }).click();
  await expect(page.getByText('Avisos desativados.')).toBeVisible();
  await expect(row.getByRole('button', { name: 'Ativar' })).toBeVisible();
});
