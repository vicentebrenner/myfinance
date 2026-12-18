import { Card } from '../../components/Card';
import { QueryStatus } from '../../components/QueryStatus';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useCommitments, type CommitmentRow } from './api';

const sum = (rows: CommitmentRow[] | undefined) =>
  (rows ?? []).reduce((total, r) => total + r.total_cents, 0);

/** Quanto os fixos e parcelas comprometem até o fim do ano. Em dezembro, o ano seguinte. */
export function Commitments({ month }: { month: string }) {
  const december = month.slice(5, 7) === '12';
  const year = Number(month.slice(0, 4)) + (december ? 1 : 0);
  const months = 13 - Number(month.slice(5, 7));
  const commitments = useCommitments(december ? `${year}-01-01` : month, `${year}-12-01`);
  // Sem fixos, a tela já mostra o vazio com o botão de cadastro.
  if (commitments.isSuccess && commitments.data.length === 0) return null;
  return (
    <Card aria-labelledby="commitments-title">
      <h2 id="commitments-title" className="text-sm font-medium text-muted">
        {december
          ? tr(`Comprometido em ${year}`, `Committed in ${year}`)
          : tr('Comprometido até dezembro', 'Committed until December')}
      </h2>
      <QueryStatus query={commitments}>
        <p className="text-2xl font-bold tabular-nums">{formatMoney(sum(commitments.data))}</p>
        <p className="text-sm text-muted">
          {december
            ? tr('De janeiro a dezembro.', 'From January to December.')
            : tr(`${months} meses, contando este.`, `${months} months, including this one.`)}
        </p>
      </QueryStatus>
    </Card>
  );
}
