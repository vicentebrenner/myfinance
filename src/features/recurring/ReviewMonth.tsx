import { Select } from '../../components/Select';
import { formatMonth } from '../../lib/dates';
import { tr } from '../../lib/i18n';

const MONTHS = Array.from(
  { length: 12 },
  (_, i) => formatMonth(`2027-${String(i + 1).padStart(2, '0')}-01`).split(' ')[0]!,
);

/** Mês em que a conta costuma mudar de valor (aluguel, escola, plano de saúde). */
export function ReviewMonth({ current }: { current?: number | null }) {
  return (
    <Select
      label={tr('Mês do reajuste (opcional)', 'Month the price changes (optional)')}
      name="review_month"
      defaultValue={current ?? ''}
    >
      <option value="">{tr('Não avisar', "Don't remind me")}</option>
      {MONTHS.map((name, i) => (
        <option key={name} value={i + 1}>
          {tr(`Avisar em ${name.toLowerCase()}`, `Remind me in ${name}`)}
        </option>
      ))}
    </Select>
  );
}
