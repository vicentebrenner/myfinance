import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider } from 'react-router';
import { createAppRouter } from './router';
import type { Session } from '../lib/auth';
import { SessionContext } from './session';

// As telas são lazy: carregar antes evita estourar o tempo de espera do findBy.
await Promise.all(
  Object.values({
    ...import.meta.glob(['../pages/**/*.tsx', '!../pages/**/*.test.tsx']),
    ...import.meta.glob('./layouts/AppLayout.tsx'),
  }).map((load) => load()),
);

export const fakeSession: Session = {
  user: {
    id: '00000000-0000-0000-0000-00000000000a',
    email: 'ana@exemplo.com',
    name: 'Ana',
    createdAt: '2026-01-01T00:00:00Z',
    demo: false,
  },
};

/** Renderiza o app num caminho sob /myfinance com uma sessão já resolvida. */
export function renderAt(path: string, session: Session | null = null) {
  window.history.pushState({}, '', `/myfinance${path}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ session, loading: false }}>
        <RouterProvider router={createAppRouter()} />
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}
