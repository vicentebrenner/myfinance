const spDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Data de hoje em São Paulo, 'YYYY-MM-DD'. */
export function todaySP(now: Date = new Date()): string {
  return spDate.format(now);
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
