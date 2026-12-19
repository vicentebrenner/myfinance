import { useState } from 'react';
import { formatMonth, formatShortMonth } from '../lib/dates';
import { tr } from '../lib/i18n';
import { IconButton } from './IconButton';

export function MonthGrid({
  value,
  start,
  min,
  onPick,
}: {
  value: string;
  /** Mês que define o ano aberto quando ainda não há escolha. */
  start: string;
  min?: string | undefined;
  onPick: (month: string) => void;
}) {
  const [year, setYear] = useState(Number((value || start).slice(0, 4)));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <IconButton
          icon="left"
          label={tr('Ano anterior', 'Previous year')}
          disabled={!!min && `${year - 1}-12-01` < min}
          onClick={() => setYear(year - 1)}
        />
        <span aria-live="polite" className="font-semibold tabular-nums">
          {year}
        </span>
        <IconButton
          icon="right"
          label={tr('Próximo ano', 'Next year')}
          onClick={() => setYear(year + 1)}
        />
      </div>
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, '0')}-01`;
          return (
            <button
              key={month}
              type="button"
              aria-label={formatMonth(month)}
              aria-pressed={month === value}
              disabled={!!min && month < min}
              onClick={() => onPick(month)}
              className="min-h-11 rounded-xl text-sm font-medium hover:bg-fill disabled:opacity-35 aria-pressed:bg-primary-btn aria-pressed:text-on-primary"
            >
              {formatShortMonth(month)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
