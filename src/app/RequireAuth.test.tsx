import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from './test-utils';

// O perfil não carrega: o nome vem da sessão.
const never = new Promise(() => {});
const failed = async () => ({ data: null, error: new TypeError('offline') });
vi.mock('../lib/db', () => ({
  db: { rpc: () => never, from: () => ({ select: () => ({ maybeSingle: failed }) }) },
}));

beforeEach(() => localStorage.setItem('myfinance.known-device', '1'));

describe('protected routes', () => {
  it('sends a returning visitor without session from /inicio to the sign-in screen', async () => {
    renderAt('/inicio');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/myfinance/entrar');
  });

  it('shows the signed-in home with the user name', async () => {
    renderAt('/inicio', fakeSession);
    expect(await screen.findByRole('heading', { name: /, Ana/ })).toBeInTheDocument();
  });

  it('sends a signed-in user from the public page to /inicio', async () => {
    renderAt('/', fakeSession);
    expect(await screen.findByRole('heading', { name: /, Ana/ })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/myfinance/inicio');
  });

  it('opens the public page without session', async () => {
    renderAt('/');
    expect(
      await screen.findByRole('heading', { name: /Saiba quanto vai sobrar/, level: 1 }),
    ).toBeInTheDocument();
  });
});
