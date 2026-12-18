import { QueryStatus } from '../../components/QueryStatus';
import { formatMonth } from '../../lib/dates';
import { formatBRL } from '../../lib/money';
import { useCommitments } from './api';
import { tr } from '../../lib/i18n';

/** Quanto os fixos e parcelas comprometem nos próximos 12 meses e quando cada um termina. */
export function Commitments({ month }: { month: string }) {
  const commitments = useCommitments(month);
  const rows = commitments.data ?? [];
  const total = rows.reduce((sum, r) => sum + r.total_cents, 0);
  // Sem fixos, a tela já mostra o vazio com o botão de cadastro.
  if (commitments.isSuccess && rows.length === 0) return null;
  return (
    <section aria-labelledby="commitments-title" className="flex flex-col gap-2">
      <h2 id="commitments-title" className="text-lg font-semibold">
        {tr('Comprometido nos próximos 12 meses', 'Committed over the next 12 months')}
      </h2>
      <QueryStatus query={commitments}>
        <p className="text-lg">
          <strong>{formatBRL(total)}</strong>
        </p>
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="font-medium">{r.name}</p>
                <p className="text-sm text-muted">
                  {r.end_month
                    ? tr(
                        `termina em ${formatMonth(r.end_month)}`,
                        `ends in ${formatMonth(r.end_month)}`,
                      )
                    : tr('sem fim', 'no end date')}
                </p>
              </div>
              <p className="font-medium">{formatBRL(r.total_cents)}</p>
            </li>
          ))}
        </ul>
      </QueryStatus>
    </section>
  );
}
