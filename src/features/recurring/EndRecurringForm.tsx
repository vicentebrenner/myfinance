import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { monthInputToMonth, monthToMonthInput } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { useEndRecurring, type RecurringStatusRow } from './api';

/** Encerrar: o último mês que conta. Os meses anteriores ficam como estão. */
export function EndRecurringForm({
  row,
  month,
  onDone,
}: {
  row: RecurringStatusRow;
  month: string;
  onDone: () => void;
}) {
  const [last, setLast] = useState(monthToMonthInput(month));
  const [error, setError] = useState<string>();
  const end = useEndRecurring();
  const sending = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    if (!/^\d{4}-\d{2}$/.test(last)) {
      setError('Escolha o último mês.');
      return;
    }
    if (monthInputToMonth(last) < row.start_month) {
      setError('O fim não pode ser antes do início.');
      return;
    }
    setError(undefined);
    sending.current = true;
    try {
      await end.mutateAsync({ p_item: row.id, p_last_month: monthInputToMonth(last) });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {error && <Alert tone="error">{error}</Alert>}
      <p>
        <strong>{row.name}</strong> deixa de contar depois do mês escolhido. Os meses anteriores não
        mudam.
      </p>
      <Field
        label="Último mês"
        name="last_month"
        type="month"
        value={last}
        onChange={(e) => setLast(e.target.value)}
      />
      <Button type="submit" busy={end.isPending}>
        Encerrar
      </Button>
    </form>
  );
}
