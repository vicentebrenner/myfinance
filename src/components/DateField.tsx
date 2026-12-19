import { useId, useState } from 'react';
import {
  addMonths,
  calendarDays,
  formatDate,
  formatMonth,
  monthOf,
  todaySP,
  WEEKDAYS,
} from '../lib/dates';
import { tr } from '../lib/i18n';
import { Button } from './Button';
import { inputClass } from './inputClass';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { MonthGrid } from './MonthGrid';
import { usePopover } from './usePopover';

interface PickerProps {
  label: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  error?: string | undefined;
  /** Pode ficar em branco: mostra "Limpar". */
  optional?: boolean;
  min?: string | undefined;
}

/** Campo com o nosso seletor, igual em todo aparelho. O valor vai no formulário num input escondido. */
function PickerField({
  label,
  name,
  value,
  defaultValue = '',
  onChange,
  error,
  optional,
  format,
  children,
}: PickerProps & {
  format: (value: string) => string;
  children: (current: string, pick: (value: string) => void) => React.ReactNode;
}) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const root = usePopover<HTMLDivElement>(open, () => setOpen(false));
  const current = value ?? inner;

  function pick(next: string) {
    setInner(next);
    onChange?.(next);
    setOpen(false);
    document.getElementById(`${id}-button`)?.focus();
  }

  return (
    <div ref={root} className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <input type="hidden" name={name} value={current} />
      <button
        id={`${id}-button`}
        type="button"
        aria-labelledby={`${id}-label ${id}-button`}
        aria-expanded={open}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => setOpen(!open)}
        className={`${inputClass} flex items-center justify-between text-left ${error ? 'border-danger' : ''}`}
      >
        <span>{current && format(current)}</span>
        <Icon name="calendar" className="size-5 text-muted" />
      </button>
      {open && (
        <div
          role="group"
          aria-labelledby={`${id}-label`}
          className="animate-pop rounded-2xl bg-surface p-2 ring-1 ring-border"
        >
          {children(current, pick)}
          {optional && current && (
            <Button variant="plain" small className="w-full" onClick={() => pick('')}>
              {tr('Limpar', 'Clear')}
            </Button>
          )}
        </div>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Mês ('YYYY-MM-01'). */
export function MonthField(props: PickerProps) {
  return (
    <PickerField {...props} format={formatMonth}>
      {(current, pick) => (
        <MonthGrid value={current} start={monthOf(todaySP())} min={props.min} onPick={pick} />
      )}
    </PickerField>
  );
}

/** Dia ('YYYY-MM-DD'). */
export function DateField(props: PickerProps) {
  return (
    <PickerField {...props} format={formatDate}>
      {(current, pick) => <Calendar value={current} min={props.min} onPick={pick} />}
    </PickerField>
  );
}

function Calendar({
  value,
  min,
  onPick,
}: {
  value: string;
  min?: string | undefined;
  onPick: (date: string) => void;
}) {
  const today = todaySP();
  const [month, setMonth] = useState(monthOf(value || today));
  return (
    <div>
      <div className="flex items-center justify-between">
        <IconButton
          icon="left"
          label={tr('Mês anterior', 'Previous month')}
          disabled={!!min && month <= min}
          onClick={() => setMonth(addMonths(month, -1))}
        />
        <span aria-live="polite" className="font-semibold">
          {formatMonth(month)}
        </span>
        <IconButton
          icon="right"
          label={tr('Próximo mês', 'Next month')}
          onClick={() => setMonth(addMonths(month, 1))}
        />
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((d, i) => (
          <span key={i} aria-hidden="true" className="py-1 text-xs font-medium text-muted">
            {d}
          </span>
        ))}
        {calendarDays(month).map((day, i) =>
          day ? (
            <button
              key={day}
              type="button"
              aria-label={formatDate(day)}
              aria-pressed={day === value}
              aria-current={day === today ? 'date' : undefined}
              disabled={!!min && day < min}
              onClick={() => onPick(day)}
              className="mx-auto flex size-10 items-center justify-center rounded-full text-sm tabular-nums hover:bg-fill disabled:opacity-35 aria-pressed:bg-primary-btn aria-pressed:text-on-primary aria-[current=date]:font-bold"
            >
              {Number(day.slice(8))}
            </button>
          ) : (
            <span key={`blank-${i}`} />
          ),
        )}
      </div>
      {value !== today && (!min || today >= min) && (
        <Button variant="plain" small className="w-full" onClick={() => onPick(today)}>
          {tr('Hoje', 'Today')}
        </Button>
      )}
    </div>
  );
}
