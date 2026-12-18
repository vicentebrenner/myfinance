import type { Session } from '@supabase/supabase-js';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';

const auth = { signInAnonymously: vi.fn() };
const rpc = vi.fn();
const from = vi.fn(() => ({
  select: () => ({ maybeSingle: () => new Promise(() => {}), single: () => new Promise(() => {}) }),
}));
vi.mock('../lib/supabase', () => ({ supabase: { auth, rpc, from } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  delete (window as { turnstile?: unknown }).turnstile;
});

const anonymousSession = {
  ...fakeSession,
  user: { ...fakeSession.user, email: undefined, is_anonymous: true },
} as Session;

describe('Demo', () => {
  it('signs in anonymously, seeds the fictional data and opens Início', async () => {
    auth.signInAnonymously.mockResolvedValue({ error: null });
    rpc.mockResolvedValue({ error: null });
    renderAt('/demonstracao');

    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
    expect(auth.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('seed_demo_data');
    expect(auth.signInAnonymously.mock.invocationCallOrder[0]).toBeLessThan(
      rpc.mock.invocationCallOrder[0]!,
    );
  });

  it('retries only the seed when it fails', async () => {
    auth.signInAnonymously.mockResolvedValue({ error: null });
    rpc.mockResolvedValueOnce({ error: { code: '42501', message: 'x' } });
    rpc.mockResolvedValueOnce({ error: null });
    renderAt('/demonstracao');

    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
    expect(auth.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('skips the sign in when the demo session already exists', async () => {
    rpc.mockResolvedValue({ error: null });
    renderAt('/demonstracao', anonymousSession);

    await waitFor(() => expect(rpc).toHaveBeenCalledWith('seed_demo_data'));
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('a real account goes straight to Início without demo data', async () => {
    renderAt('/demonstracao', fakeSession);

    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalledWith('seed_demo_data');
  });

  it('asks for the captcha before saying it is creating data', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    window.turnstile = { render: () => 'w1', reset: vi.fn(), remove: vi.fn() };
    renderAt('/demonstracao');

    expect(await screen.findByText('Confirme que você é humano para começar.')).toBeInTheDocument();
    expect(screen.queryByText('Criando dados fictícios...')).not.toBeInTheDocument();
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('explains a failed captcha instead of waiting forever', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    let fail = () => {};
    window.turnstile = {
      render: (_el, options) => {
        fail = options['error-callback']!;
        return 'w1';
      },
      reset: vi.fn(),
      remove: vi.fn(),
    };
    renderAt('/demonstracao');
    await screen.findByText('Confirme que você é humano para começar.');
    await waitFor(() => expect(fail).not.toBe(undefined));
    act(() => fail());
    expect(
      await screen.findByText(/A verificação de segurança falhou\. Recarregue a página/),
    ).toBeInTheDocument();
  });
});
