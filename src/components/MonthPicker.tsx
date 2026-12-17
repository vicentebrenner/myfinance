import { addMonths, formatMonth } from '../lib/dates';

const arrow =
  'flex size-11 items-center justify-center rounded-md text-xl text-text hover:bg-track';

/** "‹ Janeiro de 2027 ›": muda o mês das telas que dependem dele. */
export function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label="Mês anterior"
        className={arrow}
        onClick={() => onChange(addMonths(month, -1))}
      >
        ‹
      </button>
      <span className="min-w-40 text-center font-medium" aria-live="polite">
        {formatMonth(month)}
      </span>
      <button
        type="button"
        aria-label="Próximo mês"
        className={arrow}
        onClick={() => onChange(addMonths(month, 1))}
      >
        ›
      </button>
    </div>
  );
}
