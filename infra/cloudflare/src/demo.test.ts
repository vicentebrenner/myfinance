import { afterEach, expect, it, vi } from 'vitest';
import worker from './index';

const AUTH_URL = 'https://auth.example/neondb/auth';
let left = 3;
const env = {
  AUTH_URL,
  DATA_API_URL: 'https://db.example',
  PUSH_SECRET: 's',
  AUTH_LIMIT: { limit: async () => ({ success: true }) },
  DEMO_LIMIT: { limit: async () => ({ success: left-- > 0 }) },
} as unknown as Parameters<typeof worker.fetch>[1];
const ask = (body: string) =>
  worker.fetch(
    new Request('https://myfinance.vicentebrenner.com/api/auth/demo', { method: 'POST', body }),
    env,
  );
const db = vi.fn<(init: RequestInit) => Response>();

afterEach(() => vi.unstubAllGlobals());

it('creates the demo account with the secret, up to 3 a minute per person', async () => {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) =>
    url.endsWith('anonymous') ? Response.json({ token: 'anon' }) : db(init),
  );
  db.mockImplementation(() => Response.json([{ email: 'demo-1@demo.invalid', password: 'x' }]));
  const res = await ask('{"lang":"en"}');
  expect(await res.json()).toEqual({ email: 'demo-1@demo.invalid', password: 'x' });
  expect(JSON.parse(db.mock.calls[0]![0].body as string)).toEqual({
    p_secret: 's',
    p_language: 'en',
  });

  db.mockImplementation(() => new Response('{}', { status: 400 }));
  vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
  const busy = await ask('');
  expect([busy.status, await busy.json()]).toEqual([503, { code: 'demo_busy' }]);

  await ask('{}');
  expect((await ask('{}')).status).toBe(429);
});
