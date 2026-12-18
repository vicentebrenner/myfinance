import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Donut } from '../../components/charts';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { saveSimulation, type Simulation } from './simulation';

const STEP = 5000;

const CONTROLS: { key: keyof Simulation; label: string; max: number; accent: string }[] = [
  {
    key: 'income',
    label: tr('Quanto entra por mês', 'How much comes in per month'),
    max: 1_500_000,
    accent: 'accent-cat-green',
  },
  {
    key: 'fixed',
    label: tr('Aluguel e contas', 'Rent and bills'),
    max: 800_000,
    accent: 'accent-cat-blue',
  },
  {
    key: 'groceries',
    label: tr('Mercado e dia a dia', 'Groceries and daily life'),
    max: 800_000,
    accent: 'accent-cat-orange',
  },
];

/** "Quanto sobra para você?": a conta muda na hora, e os valores vão para o primeiro acesso. */
export function Simulator() {
  const id = useId();
  const navigate = useNavigate();
  const [values, setValues] = useState<Simulation>({
    income: 300_000,
    fixed: 140_000,
    groceries: 90_000,
  });
  const left = values.income - values.fixed - values.groceries;

  return (
    <div className="grid items-center gap-8 rounded-[2rem] bg-surface p-6 shadow-card md:grid-cols-2 md:p-10">
      <div className="flex flex-col gap-6">
        {CONTROLS.map((c) => (
          <div key={c.key}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-${c.key}`} className="font-medium">
                {c.label}
              </label>
              <output htmlFor={`${id}-${c.key}`} className="text-lg font-semibold tabular-nums">
                {formatMoney(values[c.key])}
              </output>
            </div>
            <input
              id={`${id}-${c.key}`}
              type="range"
              min={0}
              max={c.max}
              step={STEP}
              value={values[c.key]}
              aria-valuetext={formatMoney(values[c.key])}
              onChange={(e) => setValues({ ...values, [c.key]: Number(e.target.value) })}
              className={`h-8 w-full cursor-pointer ${c.accent}`}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col items-center gap-5 text-center">
        <Donut
          slices={[
            { key: 'fixed', value: values.fixed, className: 'stroke-cat-blue' },
            { key: 'groceries', value: values.groceries, className: 'stroke-cat-orange' },
            { key: 'left', value: Math.max(0, left), className: 'stroke-cat-green' },
          ]}
        >
          <span className="text-sm text-muted">
            {left >= 0 ? tr('Sobra', 'Left over') : tr('Falta', 'Short by')}
          </span>
          <span
            role="status"
            className={`text-xl font-bold tabular-nums ${left < 0 ? 'text-danger' : 'text-primary'}`}
          >
            {formatMoney(Math.abs(left))}
          </span>
        </Donut>
        <Button
          onClick={() => {
            saveSimulation(values);
            void navigate('/criar-conta');
          }}
        >
          {tr('Criar conta com esses valores', 'Sign up with these numbers')}
        </Button>
      </div>
    </div>
  );
}
