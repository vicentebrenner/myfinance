import { lang, LOCALE } from './i18n';

const spDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Data de hoje em São Paulo, 'YYYY-MM-DD' (montada pelas partes, sem depender do formato do idioma). */
export function todaySP(now: Date = new Date()): string {
  const part = Object.fromEntries(spDate.formatToParts(now).map((p) => [p.type, p.value]));
  return `${part.year}-${part.month}-${part.day}`;
}

/** 'YYYY-MM-DD' → primeiro dia do mês, 'YYYY-MM-01'. */
export function monthOf(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

/** Soma n meses a um 'YYYY-MM-01'. */
export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  const year = Math.floor(total / 12);
  const m = total - year * 12 + 1;
  return `${year}-${String(m).padStart(2, '0')}-01`;
}

/** Soma n meses a um 'YYYY-MM-DD'; 31/01 mais um mês é o último dia de fevereiro. */
export function addMonthsToDate(date: string, n: number): string {
  const month = addMonths(monthOf(date), n);
  const last = lastDayOf(month);
  const same = `${month.slice(0, 8)}${date.slice(8)}`;
  return same < last ? same : last;
}

/** Primeira data que dá para escolher: um ano atrás, ou o mês de `saved` se for mais antigo. */
export function earliestDate(saved?: string): string {
  const yearAgo = addMonths(monthOf(todaySP()), -12);
  return saved && saved < yearAgo ? monthOf(saved) : yearAgo;
}

const monthName = new Intl.DateTimeFormat(LOCALE, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** 'YYYY-MM-01' → 'Janeiro de 2027'. */
export function formatMonth(month: string): string {
  const text = monthName.format(new Date(`${month}T00:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 'YYYY-MM-01' → último dia do mês, 'YYYY-MM-DD'. */
export function lastDayOf(month: string): string {
  const next = new Date(`${addMonths(month, 1)}T00:00:00Z`);
  next.setUTCDate(0);
  return next.toISOString().slice(0, 10);
}

/** Só o nome do mês no meio de uma frase: 'janeiro' ('January'). */
export function monthNameInText(month: string): string {
  return monthInText(month).split(' ')[0]!;
}

/** O mês no meio de uma frase: 'janeiro de 2027' (em inglês, sempre com maiúscula). */
export function monthInText(month: string): string {
  return lang === 'en' ? formatMonth(month) : formatMonth(month).toLowerCase();
}

const enDayMonth = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** 'YYYY-MM-DD' → 'DD/MM' (em inglês, 'Feb 9', que não confunde dia com mês). */
export function formatDayMonth(date: string): string {
  if (lang === 'en') return enDayMonth.format(new Date(`${date}T00:00:00Z`));
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** 'YYYY-MM-DD' → 'DD/MM/YYYY' (em inglês, 'Feb 9, 2027'). */
export function formatDate(date: string): string {
  const year = date.slice(0, 4);
  return `${formatDayMonth(date)}${lang === 'en' ? ', ' : '/'}${year}`;
}

/** Soma n dias a um 'YYYY-MM-DD'. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const shortMonth = new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' });

/** 'YYYY-MM-01' → 'jan' ('Jan' em inglês). */
export function formatShortMonth(month: string): string {
  return shortMonth.format(new Date(`${month}T00:00:00Z`)).replace('.', '');
}

const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'narrow', timeZone: 'UTC' });

/** Iniciais dos dias da semana, de domingo a sábado. */
export const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  weekday.format(new Date(Date.UTC(2027, 0, 3 + i))),
);

const weekdayName = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: 'UTC' });

/** 'YYYY-MM-DD' → 'terça' ('Tuesday'). */
export function formatWeekday(date: string): string {
  return weekdayName.format(new Date(`${date}T00:00:00Z`)).replace('-feira', '');
}

/** Dias da grade do calendário: `null` nas casas antes do dia 1. */
export function calendarDays(month: string): (string | null)[] {
  const first = new Date(`${month}T00:00:00Z`).getUTCDay();
  const last = Number(lastDayOf(month).slice(8));
  return [
    ...Array.from({ length: first }, () => null),
    ...Array.from(
      { length: last },
      (_, i) => `${month.slice(0, 8)}${String(i + 1).padStart(2, '0')}`,
    ),
  ];
}

const dayHeading = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** Título de um dia numa lista: 'Hoje', 'Ontem' ou '15 de dezembro'. */
export function formatDayHeading(date: string, today: string): string {
  if (date === today) return lang === 'en' ? 'Today' : 'Hoje';
  if (date === addDays(today, -1)) return lang === 'en' ? 'Yesterday' : 'Ontem';
  return dayHeading.format(new Date(`${date}T00:00:00Z`));
}
