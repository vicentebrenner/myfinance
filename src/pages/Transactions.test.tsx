import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';

const rpc = vi.fn(async () => ({ data: [], error: null }));
function chain() {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit', 'gte', 'is']) builder[name] = () => builder;
  builder.single = async () => ({ data: null, error: null });
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
  return builder;
}
vi.mock('../lib/supabase', () => ({ supabase: { rpc, from: () => chain(), auth: {} } }));

describe('Transactions interval', () => {
  it('refuses a start date after the end date', async () => {
    renderAt('/lancamentos?mes=2026-12', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: 'Filtros' }));
    fireEvent.change(screen.getByLabelText('Período'), { target: { value: 'range' } });
    fireEvent.click(screen.getByRole('button', { name: /^De / }));
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    fireEvent.click(screen.getByRole('button', { name: '05/01/2027' }));
    expect(
      await screen.findByText('A data inicial precisa vir antes da final.'),
    ).toBeInTheDocument();
  });
});
