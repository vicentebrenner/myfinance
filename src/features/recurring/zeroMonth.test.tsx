import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import type { RecurringStatusRow } from './api';
import { EditRecurringForm } from './EditRecurringForm';
import { MarkPaidForm } from './MarkPaidForm';

const rpc = vi.fn();
const update = vi.fn();

function chain(data: () => unknown) {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit']) builder[name] = () => builder;
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: data(), error: null });
  return builder;
}

vi.mock('../auth/client', () => ({
  loadDb: async () => ({
    from: () => ({
      ...chain(() => [{ id: 'c1', name: 'Educação', sort_order: 1, archived_at: null }]),
      update: (changes: unknown) => ({ eq: () => update(changes) }),
    }),
    rpc,
  }),
}));

afterEach(() => vi.clearAllMocks());

// Faculdade com "só este mês" R$ 0 (férias).
const row = {
  id: 'i1',
  kind: 'expense',
  schedule: 'open_ended',
  name: 'Faculdade',
  category_id: 'c1',
  due_day: 10,
  start_month: '2027-01-01',
  end_month: null,
  installments_total: null,
  amount_cents: 0,
  due_on: '2027-07-10',
  installment_number: null,
  status: 'late',
  paid_on: null,
} as unknown as RecurringStatusRow;

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ session: fakeSession, loading: false }}>
        {children}
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

describe('a month set to R$ 0', () => {
  it('can be marked as paid without changing the value', async () => {
    rpc.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    wrap(<MarkPaidForm row={row} month="2027-07-01" onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc.mock.calls[0]![1]).not.toHaveProperty('p_amount_cents');
  });

  it('opens the edit form without a pending value change', async () => {
    rpc.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    wrap(
      <EditRecurringForm
        row={row}
        month="2027-07-01"
        onDone={onDone}
        onEnd={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.queryByRole('group', { name: 'Mudar o valor' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Faculdade X' } });
    await screen.findByRole('radio', { name: 'Educação' });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0]![0]).toBe('update_recurring_item');
    expect(rpc.mock.calls[0]![1]).not.toHaveProperty('p_amount_cents');
  });
});

describe('a yearly bill in a new year', () => {
  const ipva = {
    ...row,
    schedule: 'cycle',
    name: 'IPVA',
    amount_cents: 20000,
    installments_total: 6,
    installment_number: 2,
    every_months: 12,
    cycle_start: '2027-01-01',
    estimated: true,
  } as RecurringStatusRow;

  async function save(item: RecurringStatusRow) {
    rpc.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    wrap(
      <EditRecurringForm
        row={item}
        month="2027-02-01"
        onDone={onDone}
        onEnd={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    await screen.findByRole('radio', { name: 'Educação' });
    fireEvent.change(screen.getByLabelText('Em quantas vezes'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    return rpc.mock.calls[0]![1];
  }

  it('saving confirms the amount for the whole year', async () => {
    expect(await save(ipva)).toMatchObject({
      p_month: '2027-01-01',
      p_amount_cents: 20000,
      p_scope: 'from_now',
      p_installments: 1,
    });
  });

  it('once confirmed, changes only the number of payments', async () => {
    const sent = await save({ ...ipva, estimated: false });
    expect(sent).toMatchObject({ p_month: '2027-02-01', p_installments: 1 });
    expect(sent).not.toHaveProperty('p_amount_cents');
  });
});

describe('a weekly bill', () => {
  const cleaner = {
    ...row,
    schedule: 'weekly',
    name: 'Diarista',
    amount_cents: 75000,
    every_weeks: 1,
    times: 5,
    each_cents: 15000,
  } as RecurringStatusRow;

  async function change(scope: string) {
    rpc.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    wrap(
      <EditRecurringForm
        row={cleaner}
        month="2027-07-01"
        onDone={onDone}
        onEnd={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    await screen.findByRole('radio', { name: 'Educação' });
    expect(screen.getByLabelText('Valor de cada vez')).toHaveValue('150,00');
    fireEvent.change(screen.getByLabelText('Valor de cada vez'), { target: { value: '160' } });
    fireEvent.click(screen.getByRole('radio', { name: scope }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    return rpc.mock.calls[0]![1];
  }

  it('from now on changes the amount of each visit', async () => {
    expect(await change('Daqui pra frente')).toMatchObject({ p_amount_cents: 16000 });
  });

  it('this month only saves the month total', async () => {
    expect(await change('Só este mês')).toMatchObject({ p_amount_cents: 80000 });
  });
});

describe('the month to check the price', () => {
  it('is sent only when it changes, and zero turns it off', async () => {
    rpc.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    const props = { month: '2027-07-01', onDone, onEnd: vi.fn(), onDelete: vi.fn() };
    wrap(<EditRecurringForm row={{ ...row, review_month: 3 }} {...props} />);
    await screen.findByRole('radio', { name: 'Educação' });
    const save = screen.getByRole('button', { name: 'Salvar' });
    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(rpc.mock.calls[0]![1]).not.toHaveProperty('p_review_month');
    fireEvent.change(screen.getByLabelText('Mês do reajuste (opcional)'), {
      target: { value: '' },
    });
    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(2));
    expect(rpc.mock.calls[1]![1]).toMatchObject({ p_review_month: 0 });
  });
});

describe('editing a recurring item', () => {
  function renderEdit(onDone = vi.fn()) {
    wrap(
      <EditRecurringForm
        row={row}
        month="2027-07-01"
        onDone={onDone}
        onEnd={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    return onDone;
  }

  it('saves name and value in a single call', async () => {
    rpc.mockResolvedValue({ error: null });
    const onDone = renderEdit();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Faculdade X' } });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '900' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Daqui pra frente' }));
    await screen.findByRole('radio', { name: 'Educação' });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('update_recurring_item', {
      p_item: 'i1',
      p_name: 'Faculdade X',
      p_category_id: 'c1',
      p_due_day: 10,
      p_month: '2027-07-01',
      p_amount_cents: 90000,
      p_scope: 'from_now',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('says the item was deleted elsewhere instead of "saved"', async () => {
    rpc.mockResolvedValue({ error: { code: 'P0002', message: 'item not found' } });
    const onDone = renderEdit();
    await screen.findByRole('radio', { name: 'Educação' });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este item foi apagado em outro lugar. Feche e atualize a lista.',
    );
    expect(onDone).not.toHaveBeenCalled();
  });
});
