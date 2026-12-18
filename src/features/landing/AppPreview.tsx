import { Donut } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useCountUp } from './useCountUp';

const SLICES = [
  { key: 'home', value: 42, className: 'stroke-cat-teal animate-draw' },
  { key: 'food', value: 25, className: 'stroke-cat-green animate-draw' },
  { key: 'car', value: 15, className: 'stroke-cat-blue animate-draw' },
  { key: 'fun', value: 10, className: 'stroke-cat-purple animate-draw' },
  { key: 'other', value: 8, className: 'stroke-cat-orange animate-draw' },
];

const COINS = [
  'left-[34%]',
  'left-[47%] [animation-delay:1.2s]',
  'left-[60%] [animation-delay:2.4s]',
];

/** Cartão de exemplo do app: moedas caem no cofrinho, a sobra sobe e a rosca se desenha. Só enfeite. */
export function AppPreview() {
  const left = useCountUp(148000);
  return (
    <div
      aria-hidden="true"
      className="w-full max-w-sm rounded-[2rem] bg-surface p-6 text-text shadow-float"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{tr('Deve sobrar no mês', 'Left at month end')}</p>
          <p className="text-3xl font-bold tracking-tight tabular-nums">{formatMoney(left)}</p>
        </div>
        <div className="relative size-18 shrink-0 text-primary">
          {COINS.map((place) => (
            <span
              key={place}
              className={`absolute top-1 size-3.5 animate-coin rounded-full bg-[#e0a722] ring-2 ring-[#b98412] ring-inset ${place}`}
            />
          ))}
          <Icon name="piggy" className="absolute inset-0 size-18" />
        </div>
      </div>
      <div className="my-5">
        <Donut slices={SLICES}>
          <span className="text-xs text-muted">{tr('Gastos', 'Spending')}</span>
          <span className="text-lg font-semibold tabular-nums">{formatMoney(252000)}</span>
        </Donut>
      </div>
      <div className="flex gap-2 text-center text-sm">
        <p className="flex-1 rounded-2xl bg-primary-soft py-2.5 font-medium text-primary">
          {tr('Entra', 'In')}
          <span className="block font-semibold tabular-nums">{formatMoney(400000)}</span>
        </p>
        <p className="flex-1 rounded-2xl bg-fill py-2.5 font-medium">
          {tr('Sai', 'Out')}
          <span className="block font-semibold tabular-nums">{formatMoney(252000)}</span>
        </p>
      </div>
    </div>
  );
}
