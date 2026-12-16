import { render, screen } from '@testing-library/react';
import { RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { createAppRouter } from './router';

describe('router under /myfinance base', () => {
  it('renders the home at /myfinance/', async () => {
    window.history.pushState({}, '', '/myfinance/');
    render(<RouterProvider router={createAppRouter()} />);
    expect(await screen.findByRole('heading', { name: 'MyFinance' })).toBeInTheDocument();
  });

  it('renders NotFound for unknown routes under the base', async () => {
    window.history.pushState({}, '', '/myfinance/nao-existe');
    render(<RouterProvider router={createAppRouter()} />);
    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
  });
});
