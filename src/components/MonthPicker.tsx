import { useState } from 'react';
import { addMonths, formatMonth, monthOf, todaySP } from '../lib/dates';
import { tr } from '../lib/i18n';
import { Button } from './Button';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { MonthGrid } from './MonthGrid';
import { usePopover } from './usePopover';

/** Cápsula com setas; o nome do mês abre a lista de meses. */
export function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = usePopover<HTMLDivElement>(open, () => setOpen(false));
  const current = monthOf(todaySP());
  const pick = (m: string) => {
    setOpen(false);
    onChange(m);
  };
  return (
    <div ref={root} data-month-picker="" className="relative max-sm:flex-1">
      <div className="flex items-center rounded-full bg-surface shadow-card">
        <IconButton
          icon="left"
          label={tr('Mês anterior', 'Previous month')}
          onClick={() => onChange(addMonths(month, -1))}
        />
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 flex-1 items-center whitespace-nowrap sm:min-w-44 justify-center gap-1.5 rounded-full px-2 font-semibold max-[350px]:gap-1 max-[350px]:px-0 max-[350px]:text-sm hover:bg-fill"
        >
          <span aria-live="polite">{formatMonth(month)}</span>
          <Icon name="down" className="size-4 text-muted" />
        </button>
        <IconButton
          icon="right"
          label={tr('Próximo mês', 'Next month')}
          onClick={() => onChange(addMonths(month, 1))}
        />
      </div>
      {open && (
        <div
          role="group"
          aria-label={tr('Escolher mês', 'Choose month')}
          className="absolute right-0 left-0 z-30 mt-2 min-w-72 animate-pop rounded-3xl bg-surface p-3 shadow-float ring-1 ring-border sm:left-auto"
        >
          <MonthGrid value={month} start={month} onPick={pick} />
          {month !== current && (
            <Button variant="plain" className="mt-1 w-full" onClick={() => pick(current)}>
              {tr('Voltar ao mês atual', 'Back to this month')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
