import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QueryStatus, type QueryLike } from './QueryStatus';

function query(overrides: Partial<QueryLike>): QueryLike {
  return {
    isPending: false,
    isError: false,
    error: null,
    fetchStatus: 'idle',
    refetch: vi.fn(),
    ...overrides,
  };
}

describe('QueryStatus', () => {
  it('shows a skeleton while loading', () => {
    render(
      <QueryStatus query={query({ isPending: true, fetchStatus: 'fetching' })}>ok</QueryStatus>,
    );
    expect(screen.getByTestId('skeleton')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('ok')).not.toBeInTheDocument();
  });

  it('a paused query without data says there is no connection and retries', () => {
    const q = query({ isPending: true, fetchStatus: 'paused' });
    render(<QueryStatus query={q}>ok</QueryStatus>);
    expect(screen.getByRole('alert')).toHaveTextContent('Sem conexão. Tente de novo.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(q.refetch).toHaveBeenCalled();
  });

  it('an error shows the message and a retry button', () => {
    render(
      <QueryStatus query={query({ isError: true, error: new TypeError('x') })}>ok</QueryStatus>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Sem conexão. Tente de novo.');
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('success renders the children', () => {
    render(<QueryStatus query={query({})}>ok</QueryStatus>);
    expect(screen.getByText('ok')).toBeInTheDocument();
  });
});
