import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useArchiveCategory, useUpdateCategory } from './api';

vi.mock('../auth/client', () => ({
  loadSupabase: async () => ({
    from: () => ({ update: () => ({ eq: async () => ({ error: null }) }) }),
  }),
}));

function setup() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { invalidate, wrapper };
}

describe('category changes refresh the screens that show category names', () => {
  it('an edit refreshes the budget', async () => {
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useUpdateCategory(), { wrapper });
    await result.current.mutateAsync({ id: 'c1', name: 'Feira', color: 'green', icon: 'cart' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['budget'] });
  });

  it('archive refreshes the budget', async () => {
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useArchiveCategory(), { wrapper });
    await result.current.mutateAsync({ id: 'c1', archived: true });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['budget'] });
  });
});
