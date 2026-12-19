import { beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.fn();
vi.mock('./sentry', () => ({ send }));

beforeEach(() => {
  vi.resetModules();
  send.mockClear();
  vi.stubEnv('VITE_SENTRY_DSN', 'https://key@o1.ingest.us.sentry.io/1');
});

describe('cleanText', () => {
  it('takes out amounts, e-mails, ids, quoted text and query strings', async () => {
    const { cleanText } = await import('./report');
    expect(cleanText('Aluguel "da Ana" de R$ 1.200,50 para ana@exemplo.com')).not.toMatch(
      /Ana|ana@|1|200|50/,
    );
    expect(cleanText('/caixinhas/0b7f0f7e-1111-4222-8333-444455556666?mes=2026-12')).toBe(
      '/caixinhas/[id]',
    );
  });
});

describe('report', () => {
  it('sends an error once', async () => {
    const { report } = await import('./report');
    const error = new Error('quebrou');
    await report(error);
    await report(error);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('stops after five errors on the same page', async () => {
    const { report } = await import('./report');
    for (let i = 0; i < 9; i++) await report(new Error(`erro ${i}`));
    expect(send).toHaveBeenCalledTimes(5);
  });

  it('ignores connection problems and runs without a DSN', async () => {
    const { report } = await import('./report');
    await report(new TypeError('Failed to fetch'));
    await report(new TypeError('Failed to fetch dynamically imported module: x'));
    vi.stubEnv('VITE_SENTRY_DSN', '');
    await report(new Error('sem dsn'));
    expect(send).not.toHaveBeenCalled();
  });
});
