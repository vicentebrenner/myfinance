import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { formatMonth, formatShortMonth, monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { colorLook } from '../categories/look';
import type { Goal, Movement } from './api';
import { balanceByMonth } from './balanceByMonth';
import { goalLook } from './goalLook';

const W = 100;
const H = 50;

/** Saldo crescendo mês a mês (últimos 12), com a linha da meta tracejada. */
export function BalanceChart({ goal, movements }: { goal: Goal; movements: Movement[] }) {
  const months = balanceByMonth(movements, monthOf(todaySP())).slice(-12);
  if (months.length < 2) return null;
  const top = Math.max(...months.map((m) => m.cents), 1);
  // Meta muito acima do saldo achataria a linha: aí ela sai do gráfico e fica só no texto.
  const near = goal.target_cents <= top * 2;
  const max = (near ? Math.max(goal.target_cents, top) : top) * 1.08;
  const x = (i: number) => (i / (months.length - 1)) * W;
  const y = (cents: number) => H - (cents / max) * H;
  const line = months.map((m, i) => `${x(i)},${y(m.cents)}`).join(' ');
  const first = months[0]!;
  const last = months.at(-1)!;
  const stroke = colorLook(goalLook(goal.name).color).stroke;
  return (
    <Card aria-labelledby="balance-title">
      <CardTitle id="balance-title">{tr('Saldo mês a mês', 'Balance month by month')}</CardTitle>
      <figure className="flex flex-col gap-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={tr(
            `Saldo de ${formatMoney(first.cents)} em ${formatMonth(first.month)} a ${formatMoney(last.cents)} em ${formatMonth(last.month)}. Meta de ${formatMoney(goal.target_cents)}.`,
            `Balance from ${formatMoney(first.cents)} in ${formatMonth(first.month)} to ${formatMoney(last.cents)} in ${formatMonth(last.month)}. Target of ${formatMoney(goal.target_cents)}.`,
          )}
          className="h-40 w-full"
        >
          {near && (
            <line
              x1="0"
              x2={W}
              y1={y(goal.target_cents)}
              y2={y(goal.target_cents)}
              strokeDasharray="4 4"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
              className="stroke-muted"
            />
          )}
          <polygon points={`0,${H} ${line} ${W},${H}`} className="fill-primary-soft" />
          <polyline
            points={line}
            fill="none"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className={stroke}
          />
        </svg>
        <figcaption className="flex justify-between text-xs text-muted">
          <span>{formatShortMonth(first.month)}</span>
          <span>
            {near && '- - '}
            {tr('meta de ', 'target of ')}
            {formatMoney(goal.target_cents)}
          </span>
          <span>{formatShortMonth(last.month)}</span>
        </figcaption>
      </figure>
    </Card>
  );
}
