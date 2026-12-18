import { LOCALE } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';

const monthName = new Intl.DateTimeFormat(LOCALE, { month: 'long', timeZone: 'UTC' });

/** "↑ R$ 120,00 vs dezembro"; `null` quando não mudou. */
export function compareText(
  current: number,
  previous: number,
  previousMonth: string,
): string | null {
  const diff = current - previous;
  if (diff === 0) return null;
  const name = monthName.format(new Date(`${previousMonth}T00:00:00Z`));
  return `${diff > 0 ? '↑' : '↓'} ${formatMoney(Math.abs(diff))} vs ${name}`;
}
