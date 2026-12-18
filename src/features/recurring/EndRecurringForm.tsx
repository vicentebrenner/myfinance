import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { MonthField } from '../../components/DateField';
import { useSubmit } from '../../components/useSubmit';
import { useEndRecurring, type RecurringStatusRow } from './api';
import { tr } from '../../lib/i18n';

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
  const [last, setLast] = useState(month);
  const [error, setError] = useState<string>();
  const { failure, send } = useSubmit();
  const end = useEndRecurring();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (last < row.start_month) {
      setError(tr('O fim não pode ser antes do início.', "The end can't be before the start."));
      return;
    }
    setError(undefined);
    await send(async () => {
      await end.mutateAsync({ p_item: row.id, p_last_month: last });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {(error ?? failure) && <Alert tone="error">{error ?? failure}</Alert>}
      <p>
        <strong>{row.name}</strong>
        {tr(
          ' deixa de contar depois do mês escolhido. Os meses anteriores não mudam.',
          " stops counting after the chosen month. Earlier months don't change.",
        )}
      </p>
      <MonthField
        label={tr('Último mês', 'Last month')}
        name="last_month"
        value={last}
        min={row.start_month}
        onChange={setLast}
      />
      <Button type="submit" busy={end.isPending}>
        {tr('Encerrar', 'End')}
      </Button>
    </form>
  );
}
