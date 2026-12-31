import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { message, sendPushes } from './pushes';

const due = { kind: 'due', name: 'Aluguel', month: '2026-12-01', due_on: '2026-12-20' } as const;
const over = { kind: 'budget_over', name: 'Lazer', month: '2026-12-01', due_on: null } as const;

describe('message', () => {
  it('names one alert and opens its screen, without the amount', () => {
    expect(message([{ ...due, amount_cents: 120000 } as never], 'pt')).toEqual({
      title: 'Aluguel vence em 20/12',
      body: 'Toque para ver no MyFinance.',
      path: '/fixos?mes=2026-12',
    });
    expect(message([over], 'en').title).toBe('Lazer went over budget');
    expect(message([{ ...due, kind: 'warranty', name: 'Fone' }], 'pt')).toMatchObject({
      title: 'A garantia de Fone está acabando',
      path: '/lancamentos?mes=2026-12',
    });
    expect(message([{ ...due, kind: 'card_due', name: 'Nubank' }], 'pt')).toMatchObject({
      title: 'A fatura Nubank vence em 20/12',
      path: '/cartoes?mes=2026-12',
    });
    expect(message([{ ...due, kind: 'yearly', name: 'IPVA' }], 'pt')).toMatchObject({
      title: 'IPVA volta em dezembro',
      path: '/fixos?mes=2026-12',
    });
    expect(message([{ ...due, kind: 'review', due_on: null }], 'pt')).toMatchObject({
      title: 'Aluguel pode ter reajuste em dezembro',
      path: '/fixos?mes=2026-12',
    });
    expect(message([{ ...due, kind: 'closing', due_on: null }], 'pt')).toMatchObject({
      title: 'O resumo de dezembro está pronto',
      path: '/fechamento?mes=2026-12',
    });
  });

  it('puts several alerts in one message', () => {
    expect(message([due, over], null)).toEqual({
      title: '2 avisos no MyFinance',
      body: 'Aluguel vence em 20/12\nLazer passou do orçamento',
      path: '/inicio?avisos',
    });
  });
});

describe('sendPushes', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const run = async () => {
    const done = sendPushes(env);
    await vi.waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0));
    await vi.runAllTimersAsync();
    await done;
  };
  const env = {
    AUTH_URL: 'https://auth.example',
    DATA_API_URL: 'https://db.example',
    PUSH_SECRET: 's',
    VAPID_PUBLIC_KEY:
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    VAPID_PRIVATE_KEY: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  };
  const device = (n: number) => ({
    endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
    p256dh: env.VAPID_PUBLIC_KEY,
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    language: 'pt',
    alerts: [due],
  });

  it('sends to every device and drops the ones that no longer exist', async () => {
    const fetched = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith('/token/anonymous')) return Response.json({ token: 'anon' });
      if (url.endsWith('queue_pushes')) return new Response(null, { status: 204 });
      if (url.endsWith('take_pushes')) return Response.json([device(1), device(2), device(3)]);
      if (url.endsWith('/2')) return new Response(null, { status: 410 });
      if (url.endsWith('/3')) throw new Error('sem conexão');
      return new Response(null, { status: 201 });
    });
    vi.stubGlobal('fetch', fetched);
    await run();
    const drop = fetched.mock.calls.find(([url]) => url.endsWith('drop_pushes'))!;
    expect(JSON.parse(drop[1]!.body as string)).toEqual({
      p_secret: 's',
      p_endpoints: [device(2).endpoint],
    });
  });

  it('tries once more when the push service is down', async () => {
    const answers = [500, 201];
    const fetched = vi.fn(async (url: string) => {
      if (url.endsWith('/token/anonymous')) return Response.json({ token: 'anon' });
      if (url.endsWith('queue_pushes')) return new Response(null, { status: 204 });
      if (url.endsWith('take_pushes')) return Response.json([device(1)]);
      return new Response(null, { status: answers.shift()! });
    });
    vi.stubGlobal('fetch', fetched);
    await run();
    expect(fetched.mock.calls.filter(([url]) => url.endsWith('/send/1'))).toHaveLength(2);
  });

  it('fails loudly when the queue refuses the Worker', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      url.endsWith('anonymous')
        ? Response.json({ token: 'anon' })
        : new Response('{}', { status: 403 }),
    );
    await expect(sendPushes(env)).rejects.toThrow('queue_pushes falhou: 403');
  });
});
