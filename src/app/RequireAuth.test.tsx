import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeSession, renderAt } from './test-utils';

describe('protected routes', () => {
  it('sends a visitor without session from /inicio to the sign-in screen', async () => {
    renderAt('/inicio');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/myfinance/entrar');
  });

  it('shows the signed-in home with the user name', async () => {
    renderAt('/inicio', fakeSession);
    expect(await screen.findByRole('heading', { name: 'Olá, Ana' })).toBeInTheDocument();
  });

  it('sends a signed-in user from the public page to /inicio', async () => {
    renderAt('/', fakeSession);
    expect(await screen.findByRole('heading', { name: 'Olá, Ana' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/myfinance/inicio');
  });

  it('opens the public page without session', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'MyFinance', level: 1 })).toBeInTheDocument();
  });
});
