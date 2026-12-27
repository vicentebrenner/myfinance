import { useState } from 'react';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { addMonthsToDate } from '../../lib/dates';
import { tr } from '../../lib/i18n';

const PERIODS = [
  { months: 3, label: tr('3 meses', '3 months') },
  { months: 12, label: tr('1 ano', '1 year') },
  { months: 24, label: tr('2 anos', '2 years') },
];

/** Fim da garantia da compra. Fica fechado: a maioria dos gastos não tem. */
export function WarrantyField({
  bought,
  initial,
  error,
}: {
  bought: string;
  initial?: string | null | undefined;
  error?: string | undefined;
}) {
  const [open, setOpen] = useState(!!initial);
  const [until, setUntil] = useState(initial ?? '');

  if (!open)
    return (
      <Button
        small
        variant="plain"
        icon="shield"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        {tr('Adicionar garantia', 'Add a warranty')}
      </Button>
    );
  return (
    <div className="flex flex-col gap-2">
      <DateField
        optional
        label={tr('Garantia até (opcional)', 'Warranty until (optional)')}
        name="warranty_until"
        min={bought}
        value={until}
        onChange={setUntil}
        error={error}
      />
      <div
        role="group"
        aria-label={tr('Tempo de garantia', 'Warranty period')}
        className="flex flex-wrap gap-2"
      >
        {PERIODS.map((p) => (
          <Button
            key={p.months}
            small
            variant="secondary"
            onClick={() => setUntil(addMonthsToDate(bought, p.months))}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted">
        {tr('Avisamos 30 dias antes de acabar.', 'We let you know 30 days before it ends.')}
      </p>
    </div>
  );
}
