import { addMonths, formatMonth } from '../lib/dates';
import { tr } from '../lib/i18n';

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
        aria-label={tr('Mês anterior', 'Previous month')}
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
        aria-label={tr('Próximo mês', 'Next month')}
        className={arrow}
        onClick={() => onChange(addMonths(month, 1))}
      >
        ›
      </button>
    </div>
  );
}
