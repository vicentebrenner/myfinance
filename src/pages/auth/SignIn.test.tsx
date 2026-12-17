import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../../app/test-utils';

const auth = {
  signInWithPassword: vi.fn(),
  resend: vi.fn(),
};
vi.mock('../../lib/supabase', () => ({ supabase: { auth } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  delete (window as { turnstile?: unknown }).turnstile;
});

/** Turnstile falso: entrega um token novo a cada render e a cada reset; diz quantos já entregou. */
function fakeTurnstile() {
  let n = 0;
  let callback: (token: string) => void = () => {};
  window.turnstile = {
    render: (_el, options) => {
      callback = options.callback;
      setTimeout(() => callback(`tok${++n}`));
      return 'w1';
    },
    reset: () => setTimeout(() => callback(`tok${++n}`)),
    remove: vi.fn(),
  };
  return { delivered: () => n };
}

describe('SignIn', () => {
  it('sends a fresh captcha token when resending the confirmation e-mail', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    const turnstile = fakeTurnstile();
    auth.signInWithPassword.mockResolvedValue({
      error: Object.assign(new Error('Email not confirmed'), { code: 'email_not_confirmed' }),
    });
    auth.resend.mockResolvedValue({ error: null });
    renderAt('/entrar');

    fireEvent.change(await screen.findByLabelText('E-mail'), {
      target: { value: 'ana@exemplo.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha1234' } });
    // Espera o token de verdade (e não um tique): com a máquina carregada, a ordem dos timers varia.
    await waitFor(() => expect(turnstile.delivered()).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    const resend = await screen.findByRole('button', { name: 'Reenviar e-mail' });
    await waitFor(() => expect(turnstile.delivered()).toBe(2));
    await act(() => Promise.resolve());
    fireEvent.click(resend);

    await waitFor(() => expect(auth.resend).toHaveBeenCalled());
    expect(auth.resend).toHaveBeenCalledWith(
      expect.objectContaining({ options: expect.objectContaining({ captchaToken: 'tok2' }) }),
    );
  });
});
