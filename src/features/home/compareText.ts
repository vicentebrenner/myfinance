import { LOCALE } from '../../lib/i18n';
import { formatBRL } from '../../lib/money';

const monthName = new Intl.DateTimeFormat(LOCALE, { month: 'long', timeZone: 'UTC' });

/** "↑ R$ 120,00 de gastos vs dezembro"; `null` quando não mudou. */
export function compareText(
  current: number,
  previous: number,
  label: string,
  previousMonth: string,
): string | null {
  const diff = current - previous;
  if (diff === 0) return null;
  const name = monthName.format(new Date(`${previousMonth}T00:00:00Z`));
  return `${diff > 0 ? '↑' : '↓'} ${formatBRL(Math.abs(diff))} ${label} vs ${name}`;
}
