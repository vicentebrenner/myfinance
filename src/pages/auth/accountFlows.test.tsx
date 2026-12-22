import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../../app/test-utils';

const loadSession = vi.fn();
const signInWithGoogle = vi.fn(async () => {});
const profileUpdate = vi.fn();
const from = vi.fn(() => ({
  select: () => ({
    maybeSingle: async () => ({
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
vi.mock('../../lib/db', () => ({ db: { from, rpc: async () => ({ data: true, error: null }) } }));
vi.mock('../../lib/auth', async (original) => ({
  ...(await original<object>()),
  loadSession: () => loadSession(),
  signInWithGoogle: () => signInWithGoogle(),
}));

afterEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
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
    expect(screen.getByRole('link', { name: 'Pedir outro link' })).toHaveAttribute(
      'href',
      '/myfinance/entrar?recuperar',
    );
  });

  it('shows the expired message when the confirmation link is over', async () => {
    renderAt('/auth/callback?error=TOKEN_EXPIRED');
    expect(await screen.findByText('Este link expirou ou já foi usado.')).toBeInTheDocument();
  });

  it('says the e-mail is confirmed when the link opens in another browser', async () => {
    loadSession.mockResolvedValue(null);
    renderAt('/auth/callback');
    expect(await screen.findByRole('heading', { name: 'E-mail confirmado' })).toBeInTheDocument();
    expect(screen.queryByText('Este link expirou ou já foi usado.')).not.toBeInTheDocument();
  });

  it('says the Google sign-in was cancelled instead of "link expired"', async () => {
    renderAt('/auth/callback?error=access_denied&error_description=cancelled');
    expect(await screen.findByText('Você cancelou a entrada com o Google.')).toBeInTheDocument();
    expect(screen.queryByText('Este link expirou ou já foi usado.')).not.toBeInTheDocument();
  });

  it('remembers where the user was going before Google sign-in', async () => {
    renderAt('/orcamento');
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar com o Google' }));
    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalled());
    expect(sessionStorage.getItem('myfinance:after-login')).toBe('/orcamento');
  });

  it('goes back to the saved page after the Google callback', async () => {
    sessionStorage.setItem('myfinance:after-login', '/orcamento');
    loadSession.mockResolvedValue(fakeSession);
    renderAt('/auth/callback?neon_auth_session_verifier=abc', fakeSession);
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/orcamento'));
    expect(sessionStorage.getItem('myfinance:after-login')).toBeNull();
  });

  it('ignores a saved page that points outside the app', async () => {
    sessionStorage.setItem('myfinance:after-login', '//evil.example');
    loadSession.mockResolvedValue(fakeSession);
    renderAt('/auth/callback?neon_auth_session_verifier=abc', fakeSession);
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
  });

  it('shows "Abrir o app" instead of Entrar on public pages when signed in', async () => {
    renderAt('/privacidade', fakeSession);
    expect(await screen.findByRole('link', { name: 'Abrir o app' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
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

  it('has the Google button on sign up too', async () => {
    renderAt('/criar-conta');
    expect(await screen.findByRole('button', { name: 'Continuar com o Google' })).toBeVisible();
  });
});
