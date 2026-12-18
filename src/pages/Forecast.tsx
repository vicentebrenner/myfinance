import { Link } from 'react-router';
import { QueryStatus } from '../components/QueryStatus';
import { useForecast, type ForecastMonth } from '../features/forecast/api';
import { useCommitments } from '../features/recurring/api';
import { formatMonth, monthOf, todaySP } from '../lib/dates';
import { formatBRL } from '../lib/money';

export function Forecast() {
  const forecast = useForecast();
  const commitments = useCommitments(monthOf(todaySP()));
  const ending = commitments.data?.filter((c) => c.end_month) ?? [];

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Próximos meses</h1>
        <p className="text-sm text-muted">
          O que deve sobrar em cada mês, com as receitas, os fixos e os orçamentos que você já
          definiu.
        </p>
      </div>
      <QueryStatus query={forecast}>
        <ul aria-label="Previsão por mês" className="flex flex-col gap-3">
          {forecast.data?.map((m) => (
            <MonthCard key={m.month} month={m} />
          ))}
        </ul>
      </QueryStatus>
      <section aria-labelledby="ending" className="flex flex-col gap-3">
        <h2 id="ending" className="text-lg font-semibold">
          Compromissos que terminam
        </h2>
        <QueryStatus query={commitments}>
          {ending.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface p-5">
              Nenhum fixo ou parcelado com data para terminar.
            </p>
          ) : (
            <ul
              aria-labelledby="ending"
              className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
            >
              {ending.map((c) => (
                <li key={c.id} className="flex flex-wrap justify-between gap-2 p-4">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-sm text-muted">
                    termina em {formatMonth(c.end_month).toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </QueryStatus>
      </section>
    </main>
  );
}

function MonthCard({ month: m }: { month: ForecastMonth }) {
  const name = formatMonth(m.month);
  // Só aparece o que existe no mês; lançamento com data futura também conta.
  const lines = [
    ['Entra', m.income_cents],
    ['Fixos', m.fixed_cents],
    ['Orçamento', m.budget_cents],
    ['Já lançado', m.variable_cents],
    ['Guardado', m.saved_cents],
    ['Resgatado', m.withdrawn_cents],
  ].filter(([, cents], i) => i < 3 || cents !== 0) as [string, number][];

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">{name}</h2>
        <p>
          <span className="text-sm text-muted">Sobra prevista </span>
          <span className={`text-lg font-semibold ${m.forecast_cents < 0 ? 'text-danger' : ''}`}>
            {formatBRL(m.forecast_cents)}
          </span>
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        {lines.map(([label, cents]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd>{formatBRL(cents)}</dd>
          </div>
        ))}
      </dl>
      {m.budget_cents === 0 && (
        <Link
          to={`/orcamento?mes=${m.month.slice(0, 7)}`}
          className="self-start text-sm text-primary underline"
        >
          Definir orçamento<span className="sr-only"> de {name.toLowerCase()}</span>
        </Link>
      )}
    </li>
  );
}
