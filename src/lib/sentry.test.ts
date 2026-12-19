import { describe, expect, it } from 'vitest';
import { cleanEvent } from './sentry';

describe('cleanEvent', () => {
  it('keeps only the error, the place in the code, the screen and the browser', () => {
    const event = cleanEvent({
      type: undefined,
      user: { email: 'ana@exemplo.com', ip_address: '1.2.3.4' },
      request: { url: 'https://x/?code=abc' },
      breadcrumbs: [{ message: 'Aluguel' }],
      extra: { valor: 1 },
      exception: {
        values: [
          {
            type: 'Error',
            value: 'falhou com ana@exemplo.com',
            stacktrace: {
              frames: [{ filename: 'https://x/myfinance/auth/callback?code=abc', lineno: 3 }],
            },
          },
        ],
      },
    });
    expect(JSON.stringify(event)).not.toMatch(/ana@|1\.2\.3\.4|code=|Aluguel|valor/);
    expect(event.exception?.values?.[0]).toMatchObject({
      type: 'Error',
      value: 'falhou com [email]',
      stacktrace: { frames: [{ filename: 'https://x/myfinance/auth/callback', lineno: 3 }] },
    });
    expect(event.tags).toHaveProperty('screen');
  });
});
