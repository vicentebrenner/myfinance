import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../../app/test-utils';

const auth = {
  signInWithOAuth: vi.fn(),
  signInWithIdToken: vi.fn(),
  exchangeCodeForSession: vi.fn(),
};
const profileUpdate = vi.fn();
const from = vi.fn(() => ({
  select: () => ({
    single: async () => ({
      data: { display_name: 'Ana', theme: 'light', onboarding_done: true },
      error: null,
    }),
  }),
  update: () => ({ eq: profileUpdate }),
}));
// O jsdom não tem showModal.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};
vi.mock('../../lib/supabase', () => ({ supabase: { auth, from } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  sessionStorage.clear();
  delete (window as { turnstile?: unknown }).turnstile;
  delete (window as { google?: unknown }).google;
  document.head.querySelectorAll('script').forEach((s) => s.remove());
});

// Aparelho onde alguém já entrou antes.
beforeEach(() => localStorage.setItem('myfinance.known-device', '1'));

describe('account flows', () => {
  it('sends a first-time visitor to the landing page instead of the sign-in form', async () => {
    localStorage.removeItem('myfinance.known-device');
    renderAt('/lancamentos');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Saiba quanto vai sobrar antes do mês acabar',
    );
  });

  it('gives search engines a canonical address and hides the error page', async () => {
    const { unmount } = renderAt('/termos?x=1');
    await waitFor(() =>
      expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
        'href',
        'https://myfinance.vicentebrenner.com/termos',
      ),
    );
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
    unmount();
    renderAt('/nao-existe');
    await waitFor(() =>
      expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex',
      ),
    );
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('opens the forgot password dialog for the old address', async () => {
    renderAt('/recuperar-senha');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('keeps the query and hash of a protected page to come back after sign-in', async () => {
    renderAt('/lancamentos?de=2026-01-01#lista');
    await screen.findByRole('heading', { name: 'Entrar' });
    expect((window.history.state as { usr?: { from?: string } }).usr?.from).toBe(
      '/lancamentos?de=2026-01-01#lista',
    );
  });

  it('explains an expired reset link without talking about e-mail confirmation', async () => {
    renderAt('/redefinir-senha');
    expect(await screen.findByText('Este link expirou ou já foi usado.')).toBeInTheDocument();
    expect(screen.queryByText(/confirmou o e-mail/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar para o MyFinance' })).toHaveAttribute(
      'href',
      '/myfinance/entrar',
    );
  });

  it('shows the expired message for #error=otp_expired on the callback', async () => {
    renderAt('/auth/callback#error=access_denied&error_code=otp_expired');
    expect(await screen.findByText('Este link expirou ou já foi usado.')).toBeInTheDocument();
  });

  it('says the e-mail is confirmed when the link opens in another browser', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({
      error: { code: 'pkce_code_verifier_not_found' },
    });
    renderAt('/auth/callback?code=abc');
    expect(await screen.findByRole('heading', { name: 'E-mail confirmado' })).toBeInTheDocument();
    expect(screen.queryByText('Este link expirou ou já foi usado.')).not.toBeInTheDocument();
  });

  it('asks for the second link after the first one of an e-mail change', async () => {
    renderAt('/auth/callback?message=Confirmation+link+accepted');
    expect(await screen.findByRole('heading', { name: 'Falta um link' })).toBeInTheDocument();
  });

  it('asks for a new reset link when it opens in another browser', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({
      error: { code: 'pkce_code_verifier_not_found' },
    });
    renderAt('/redefinir-senha?code=abc');
    expect(await screen.findByText(/no mesmo navegador/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pedir outro link' })).toHaveAttribute(
      'href',
      '/myfinance/entrar?recuperar',
    );
  });

  it('says the Google sign-in was cancelled instead of "link expired"', async () => {
    renderAt('/auth/callback?error=access_denied&error_description=cancelled');
    expect(await screen.findByText('Você cancelou a entrada com o Google.')).toBeInTheDocument();
    expect(screen.queryByText('Este link expirou ou já foi usado.')).not.toBeInTheDocument();
  });

  it('remembers where the user was going before Google sign-in', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: null });
    renderAt('/orcamento');
    fireEvent.click(await screen.findByRole('button', { name: 'Entrar com Google' }));
    await waitFor(() => expect(auth.signInWithOAuth).toHaveBeenCalled());
    expect(sessionStorage.getItem('myfinance:after-login')).toBe('/orcamento');
  });

  it('goes back to the saved page after the Google callback', async () => {
    sessionStorage.setItem('myfinance:after-login', '/orcamento');
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    renderAt('/auth/callback?code=abc', fakeSession);
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/orcamento'));
    expect(sessionStorage.getItem('myfinance:after-login')).toBeNull();
  });

  it('ignores a saved page that points outside the app', async () => {
    sessionStorage.setItem('myfinance:after-login', '//evil.example');
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    renderAt('/auth/callback?code=abc', fakeSession);
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
  });

  it('shows "Abrir o app" instead of Entrar on public pages when signed in', async () => {
    renderAt('/privacidade', fakeSession);
    expect(await screen.findByRole('link', { name: 'Abrir o app' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
  });

  it('says there is no connection when the captcha script fails to load', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    renderAt('/entrar');
    await screen.findByRole('heading', { name: 'Entrar' });
    const script = await waitFor(() => {
      const found = document.head.querySelector('script[src*="turnstile"]');
      expect(found).not.toBeNull();
      return found!;
    });
    act(() => {
      script.dispatchEvent(new Event('error'));
    });
    expect(
      await screen.findByText(/Sem conexão: a verificação de segurança não carregou/),
    ).toBeInTheDocument();
  });

  it('shows a failed name save as an error', async () => {
    profileUpdate.mockResolvedValue({ error: new TypeError('offline') });
    renderAt('/configuracoes', fakeSession);
    const name = await screen.findByLabelText('Nome');
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();
    fireEvent.input(name, { target: { value: 'Beatriz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão. Tente de novo.');
  });

  it('warns when the theme could not be saved', async () => {
    profileUpdate.mockResolvedValue({ error: new TypeError('offline') });
    renderAt('/configuracoes', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: 'Escuro' }));
    expect(
      await screen.findByText('O tema não foi salvo na conta. Sem conexão. Tente de novo.'),
    ).toBeInTheDocument();
  });

  it('uses the official Google button and opens the app after it', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cid');
    let callback: (r: { credential: string }) => void = () => {};
    window.google = {
      accounts: {
        id: {
          initialize: (o: { callback: typeof callback }) => {
            callback = o.callback;
          },
          renderButton: vi.fn(),
        },
      },
    } as unknown as typeof window.google;
    auth.signInWithIdToken.mockResolvedValue({ error: null });
    // Com a sessão já no contexto, a ida para o Início depois do Google não volta para Entrar.
    renderAt('/entrar', fakeSession);
    await screen.findByRole('heading', { name: 'Entrar' });
    expect(screen.queryByRole('button', { name: 'Entrar com Google' })).toBeNull();
    await waitFor(() => expect(window.google!.accounts.id.renderButton).toHaveBeenCalled());
    await act(async () => callback({ credential: 'jwt' }));
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
  });

  it('offers the official Google button on sign up too', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cid');
    const renderButton = vi.fn();
    window.google = {
      accounts: { id: { initialize: vi.fn(), renderButton } },
    } as unknown as typeof window.google;
    renderAt('/criar-conta');
    await waitFor(() => expect(renderButton).toHaveBeenCalled());
    expect(renderButton.mock.calls[0]![1]).toMatchObject({ text: 'signup_with' });
  });
});
