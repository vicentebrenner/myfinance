import { useState } from 'react';
import { buttonClass } from '../../components/buttonClass';
import { Columns, Ring } from '../../components/charts';
import { Icon, type IconName } from '../../components/Icon';
import { addMonths, formatMonth, formatShortMonth, monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { CategoryBadge } from '../categories/CategoryBadge';

const BILLS = [
  { name: tr('Aluguel', 'Rent'), cents: 120000, color: 'teal', icon: 'home' },
  { name: 'Internet', cents: 9990, color: 'blue', icon: 'wifi' },
  { name: 'Streaming', cents: 3990, color: 'purple', icon: 'play' },
];

/** Contas de exemplo: um toque marca ou desmarca como paga. */
export function Bills() {
  const [paid, setPaid] = useState([true, true, false]);
  const due = BILLS.reduce((sum, b, i) => (paid[i] ? sum : sum + b.cents), 0);
  return (
    <>
      <ul className="-mx-2 flex flex-col">
        {BILLS.map((b, i) => (
          <li key={b.name}>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-1.5 transition hover:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-primary">
              <input
                type="checkbox"
                checked={paid[i]}
                onChange={() => setPaid(paid.map((p, j) => (j === i ? !p : p)))}
                className="sr-only"
              />
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${paid[i] ? 'border-primary-btn bg-primary-btn text-on-primary' : 'border-muted/50'}`}
              >
                {paid[i] && <Icon name="check" className="size-4" />}
              </span>
              <CategoryBadge color={b.color} icon={b.icon} />
              <span className="flex-1 font-medium">{b.name}</span>
              <span className="font-semibold tabular-nums">{formatMoney(b.cents)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p
        role="status"
        className={`mt-3 border-t border-border/70 pt-3 text-sm font-medium ${due ? 'text-muted' : 'text-primary'}`}
      >
        {due
          ? tr(`Falta pagar ${formatMoney(due)}`, `${formatMoney(due)} still to pay`)
          : tr('Tudo pago!', 'All paid!')}
      </p>
    </>
  );
}

const LIMITS = [
  {
    name: tr('Mercado', 'Groceries'),
    color: 'green',
    icon: 'cart',
    spent: 54000,
    max: 80000,
    accent: 'accent-cat-green',
  },
  {
    name: tr('Lazer', 'Leisure'),
    color: 'purple',
    icon: 'ticket',
    spent: 18500,
    max: 20000,
    accent: 'accent-cat-purple',
  },
  {
    name: tr('Transporte', 'Transport'),
    color: 'blue',
    icon: 'car',
    spent: 9000,
    max: 30000,
    accent: 'accent-cat-blue',
  },
];

/** Limites de exemplo: arrastar o gasto mostra quanto resta ou quanto passou. */
export function Limits() {
  const [spent, setSpent] = useState(LIMITS.map((l) => l.spent));
  return (
    <ul className="flex flex-col gap-3">
      {LIMITS.map((l, i) => {
        const left = l.max - spent[i]!;
        return (
          <li key={l.name} className="flex items-center gap-3">
            <CategoryBadge color={l.color} icon={l.icon} />
            <label className="min-w-0 flex-1">
              <span className="flex justify-between gap-2 text-sm">
                <span className="font-medium">{l.name}</span>
                <span className={left < 0 ? 'font-medium text-danger' : 'text-muted'}>
                  {left < 0
                    ? tr(`passou ${formatMoney(-left)}`, `${formatMoney(-left)} over`)
                    : tr(`restam ${formatMoney(left)}`, `${formatMoney(left)} left`)}
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={l.max * 1.25}
                step={500}
                value={spent[i]}
                aria-label={l.name}
                aria-valuetext={formatMoney(spent[i]!)}
                onChange={(e) =>
                  setSpent(spent.map((s, j) => (j === i ? Number(e.target.value) : s)))
                }
                className={`h-8 w-full cursor-pointer ${left < 0 ? 'accent-danger' : l.accent}`}
              />
            </label>
          </li>
        );
      })}
    </ul>
  );
}

const GOALS: { name: string; start: number; target: number; icon: IconName; stroke: string }[] = [
  {
    name: tr('Viagem', 'Trip'),
    start: 68,
    target: 200000,
    icon: 'plane',
    stroke: 'stroke-cat-blue',
  },
  {
    name: tr('Reserva', 'Savings'),
    start: 35,
    target: 100000,
    icon: 'shield',
    stroke: 'stroke-cat-green',
  },
];

const DEPOSIT = 10000;

/** Caixinhas de exemplo: cada toque guarda mais um pouco, até encher. */
export function Goals() {
  const [percents, setPercents] = useState(GOALS.map((g) => g.start));
  return (
    <div className="flex justify-around gap-4">
      {GOALS.map((g, i) => {
        const percent = percents[i]!;
        const full = percent >= 100;
        const next = full ? g.start : Math.min(100, percent + (DEPOSIT / g.target) * 100);
        return (
          <div key={g.name} className="flex flex-col items-center gap-2">
            <Ring percent={percent} label={g.name} className={g.stroke} size="size-28">
              <Icon
                name={full ? 'check' : g.icon}
                className={`size-9 ${full ? 'text-primary' : 'text-muted'}`}
              />
            </Ring>
            <span className="font-medium">{g.name}</span>
            <span className="text-sm text-muted">{Math.round(percent)}%</span>
            <button
              type="button"
              aria-label={
                full
                  ? tr(`Recomeçar: ${g.name}`, `Start over: ${g.name}`)
                  : tr(
                      `Guardar ${formatMoney(DEPOSIT)}: ${g.name}`,
                      `Save ${formatMoney(DEPOSIT)}: ${g.name}`,
                    )
              }
              onClick={() => setPercents(percents.map((p, j) => (j === i ? next : p)))}
              className={`${buttonClass('soft')} px-4! text-sm whitespace-nowrap`}
            >
              {full ? tr('Recomeçar', 'Start over') : `+ ${formatMoney(DEPOSIT)}`}
            </button>
          </div>
        );
      })}
    </div>
  );
}

const NEXT = [42000, 61000, 58000, 93000, 98000, 120000];

/** Próximos meses de exemplo: tocar num mês mostra a sobra dele. */
export function NextMonths() {
  const [selected, setSelected] = useState(0);
  const current = monthOf(todaySP());
  const months = NEXT.map((_, i) => addMonths(current, i + 1));
  return (
    <>
      <p role="status" className="mb-4">
        <span className="block text-sm text-muted">
          {tr(
            `Deve sobrar em ${formatMonth(months[selected]!).toLowerCase()}`,
            `Left in ${formatMonth(months[selected]!)}`,
          )}
        </span>
        <span className="text-2xl font-bold tabular-nums">{formatMoney(NEXT[selected]!)}</span>
      </p>
      <div className="relative">
        <div aria-hidden="true">
          <Columns
            data={months.map((month, i) => ({
              key: month,
              label: formatShortMonth(month),
              values: [NEXT[i]!],
            }))}
            series={[{ label: tr('Sobra', 'Surplus'), className: 'fill-cat-orange' }]}
            summary=""
          />
        </div>
        <div className="absolute -inset-y-2 inset-x-0 flex">
          {months.map((month, i) => (
            <button
              key={month}
              type="button"
              aria-label={formatMonth(month)}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
              className="flex-1 rounded-xl transition hover:bg-cat-orange/10 aria-pressed:bg-cat-orange/15"
            />
          ))}
        </div>
      </div>
    </>
  );
}
