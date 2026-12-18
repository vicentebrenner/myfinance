import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import { ToastProvider } from '../../components/Toast';
import { DueSoonList } from './DueSoonList';

const rpc = vi.fn();
vi.mock('../auth/client', () => ({ loadSupabase: async () => ({ rpc }) }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('DueSoonList', () => {
  it('shows the error of the next month near the end of the month', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T15:00:00Z'));
    rpc.mockImplementation(async (_name: string, args: { p_month: string }) =>
      args.p_month === '2027-01-01'
        ? { data: null, error: { message: 'boom', code: 'X' } }
        : { data: [], error: null },
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <SessionContext.Provider value={{ session: fakeSession, loading: false }}>
          <MemoryRouter>
            <ToastProvider>
              <DueSoonList />
            </ToastProvider>
          </MemoryRouter>
        </SessionContext.Provider>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
    expect(screen.queryByText('Nada vence nos próximos 7 dias.')).toBeNull();
  });
});
