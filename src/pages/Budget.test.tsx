import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';

const rpc = vi.fn(async () => ({ data: [], error: null }));
function chain() {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit']) builder[name] = () => builder;
  builder.single = async () => ({ data: null, error: null });
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
  return builder;
}
vi.mock('../lib/supabase', () => ({ supabase: { rpc, from: () => chain(), auth: {} } }));

describe('Budget', () => {
  it('explains what to do when there is no category', async () => {
    renderAt('/orcamento', fakeSession);
    expect(await screen.findByText(/Nenhuma categoria ativa/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Categorias' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Categorias' })).toBeNull();
  });
});
