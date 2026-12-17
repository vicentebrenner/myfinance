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
  it('asks for both dates instead of silently showing the month', async () => {
    renderAt('/lancamentos', fakeSession);
    fireEvent.change(await screen.findByLabelText('Período'), { target: { value: 'range' } });
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '' } });
    expect(await screen.findByText('Preencha as duas datas.')).toBeInTheDocument();
  });

  it('refuses a start date after the end date', async () => {
    renderAt('/lancamentos', fakeSession);
    fireEvent.change(await screen.findByLabelText('Período'), { target: { value: 'range' } });
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-31' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-01' } });
    expect(
      await screen.findByText('A data inicial precisa vir antes da final.'),
    ).toBeInTheDocument();
  });
});
