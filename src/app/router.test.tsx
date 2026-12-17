import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderAt } from './test-utils';

describe('router under /myfinance base', () => {
  it('renders NotFound for unknown routes under the base', async () => {
    renderAt('/nao-existe');
    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
  });
});
