import { tr } from '../../lib/i18n';

const spHour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  hour: 'numeric',
  hourCycle: 'h23',
});

/** "Bom dia", "Boa tarde" ou "Boa noite", pelo horário de São Paulo. */
export function greeting(now: Date = new Date()): string {
  const hour = Number(spHour.format(now));
  if (hour >= 5 && hour < 12) return tr('Bom dia', 'Good morning');
  if (hour >= 12 && hour < 18) return tr('Boa tarde', 'Good afternoon');
  return tr('Boa noite', 'Good evening');
}
