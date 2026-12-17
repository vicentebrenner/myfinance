import { QueryClient } from '@tanstack/react-query';

// Mutações falham na hora sem internet (em vez de ficarem pausadas): a pessoa tenta de novo com o mesmo id.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
    mutations: { networkMode: 'always' },
  },
});
