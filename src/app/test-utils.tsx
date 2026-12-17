import type { Session } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider } from 'react-router';
import { createAppRouter } from './router';
import { SessionContext } from './session';

// As telas são lazy: a primeira de cada arquivo seria transformada no meio de um findBy, e com
// todos os workers juntos isso passava do tempo de espera. Carregadas aqui, na coleta do arquivo.
await Promise.all(
  Object.values({
    ...import.meta.glob(['../pages/**/*.tsx', '!../pages/**/*.test.tsx']),
    ...import.meta.glob('./layouts/AppLayout.tsx'),
  }).map((load) => load()),
);

export const fakeSession = {
  access_token: 't',
  refresh_token: 'r',
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: '00000000-0000-0000-0000-00000000000a',
    email: 'ana@exemplo.com',
    user_metadata: { display_name: 'Ana' },
    app_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
  },
} as Session;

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
