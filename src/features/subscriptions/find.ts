import { addDays, addMonths, addMonthsToDate, lastDayOf, monthOf } from '../../lib/dates';
import { plain } from '../import/mapping';

export interface Charge {
  id: string;
  occurred_on: string;
  description: string | null;
  amount_cents: number;
  category_id: string | null;
}

export interface Subscription {
  key: string;
  name: string;
  amount_cents: number;
  category_id: string | null;
  last_on: string;
  due_day: number;
  next_on: string;
  raise: { from_cents: number; on: string } | null;
  yearly: boolean;
}

export interface DoubleCharge {
  key: string;
  name: string;
  amount_cents: number;
  dates: [string, string];
}

/** Gasto fixo da conta, com o valor de cada época. */
export interface Bill {
  name: string;
  start_month: string;
  end_month: string | null;
  /** Volta a cada tantos meses; nulo é todo mês. */
  every_months: number | null;
  /** Por semana: de 1 em 1 ou de 2 em 2, a partir do primeiro dia. */
  every_weeks: number | null;
  first_day: string | null;
  amounts: { effective_month: string; amount_cents: number; installments: number | null }[];
}

/** Intermediários que aparecem antes do nome na fatura: "PAG*SPOTIFY". */
const MIDDLEMAN = /^(pag|pagseguro|pg|mp|mercadopago|mercpago|paypal|pp|dl|ebn|ebanx|ec)\s*\*\s*/i;
const NOISE = new Set(
  'br bra brasil com www ltda sa compra cartao debito credito pagamento recorrente assinatura mensalidade parcela parc de do da no na em'.split(
    ' ',
  ),
);
const INSTALLMENT = /\b(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/;
/** Diferença que pode ser só a cotação do dólar. */
const NOISE_RATE = 0.02;
const MAX_STEP = 1.6;
const ACTIVE_DAYS = 60;
/** As mensais saem só dos últimos meses: uma pausa antiga não esconde a assinatura de hoje. */
const MONTHLY_WINDOW = 6;
const YEAR_DAYS = [350, 380] as const;
const YEARLY_NAME = /\b(anual|anuidade|annual|yearly)\b/;
const DOUBLE_DAYS = 10;
const DOUBLE_RECENT_DAYS = 90;
const DOUBLE_MIN_CENTS = 3000;

/** Quem recebeu, no texto do banco: "Transferência enviada pelo Pix - Ana - •••.123 - BANCO" vira "Ana". */
export function payee(description: string | null): string {
  const text = description ?? '';
  const parts = text.split(/\s+[-–]\s+/);
  return parts[1] && /^(transfer|pix|compra|pagamento)/.test(plain(text)) ? parts[1] : text;
}

function words(description: string | null): string[] {
  const all = payee(description)
    .replace(MIDDLEMAN, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const kept = all.filter((w) => !NOISE.has(plain(w)) && !/^\d+$|\d.*\d/.test(w));
  return kept.length > 0 ? kept : all;
}

/** O nome da cobrança sem intermediário, números e códigos que mudam a cada mês. */
export const chargeName = (description: string | null) => plain(words(description).join(' '));

/** O mesmo nome para mostrar, com os acentos: "SEGURO SAÚDE" vira "Seguro Saúde". */
const shownName = (description: string | null) =>
  words(description)
    // "iCloud" já vem escrito do jeito certo.
    .map((w) =>
      /\p{Ll}\p{Lu}/u.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
    )
    .join(' ')
    .slice(0, 60);

/** O nome mais curto aparece inteiro no outro: "Netflix" e "netflix premium". */
export function isSameBill(a: string, b: string): boolean {
  const [short, long] = [chargeName(a).split(' '), chargeName(b).split(' ')].sort(
    (x, y) => x.length - y.length,
  ) as [string[], string[]];
  return short[0] !== '' && short.every((word) => long.includes(word));
}

const closeAmount = (a: number, b: number) => Math.max(a, b) <= Math.min(a, b) * MAX_STEP;

/** A versão que vale no mês; antes da primeira, a primeira. */
function versionIn(bill: Bill, month: string) {
  const byMonth = [...bill.amounts].sort((a, b) =>
    a.effective_month.localeCompare(b.effective_month),
  );
  return byMonth.findLast((a) => a.effective_month <= month) ?? byMonth[0];
}

const amountIn = (bill: Bill, month: string) => versionIn(bill, month)?.amount_cents ?? 0;

const monthNumber = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

/** O fixo é cobrado neste mês? */
function isCharged(bill: Bill, month: string) {
  if (month < bill.start_month || (bill.end_month && month > bill.end_month)) return false;
  if (!bill.every_months) return true;
  const step = (monthNumber(month) - monthNumber(bill.start_month)) % bill.every_months;
  return step < (versionIn(bill, month)?.installments ?? 1);
}

/** Quantas vezes o fixo é cobrado no mês. */
function timesIn(bill: Bill, month: string) {
  if (!isCharged(bill, month)) return 0;
  if (!bill.every_weeks || !bill.first_day) return 1;
  const step = 7 * bill.every_weeks;
  const until = (date: string) => Math.floor(daysBetween(bill.first_day!, date) / step) + 1;
  return Math.max(0, until(lastDayOf(month))) - Math.max(0, until(addDays(month, -1)));
}

/** A assinatura já está cadastrada como gasto fixo? */
export function isFixed(s: Pick<Subscription, 'name' | 'amount_cents' | 'last_on'>, bills: Bill[]) {
  const month = monthOf(s.last_on);
  return bills.some(
    (b) =>
      (!b.end_month || b.end_month >= month) &&
      isSameBill(b.name, s.name) &&
      closeAmount(s.amount_cents, amountIn(b, month)),
  );
}

type Row = Pick<Charge, 'occurred_on' | 'description' | 'amount_cents'> & { kind: string };

/** Posições das linhas de um arquivo que o mês já conta como gasto fixo: uma por fixo e mês, ou uma por vez na conta por semana. */
export function findFixedRows(rows: Row[], bills: Bill[]): Set<number> {
  const found = new Set<number>();
  for (const bill of bills) {
    const name = chargeName(bill.name).split(' ');
    const byMonth = new Map<string, { at: number; gap: number }[]>();
    rows.forEach((r, at) => {
      const month = monthOf(r.occurred_on);
      if (r.kind !== 'expense' || found.has(at)) return;
      if (!isCharged(bill, month)) return;
      // Aqui o nome do fixo precisa aparecer inteiro: a corrida "Uber" não é o fixo "Uber One".
      const inRow = chargeName(r.description).split(' ');
      const cents = amountIn(bill, month);
      if (!name[0] || !name.every((w) => inRow.includes(w)) || !closeAmount(r.amount_cents, cents))
        return;
      const gap = Math.abs(r.amount_cents - cents);
      byMonth.set(month, [...(byMonth.get(month) ?? []), { at, gap }]);
    });
    for (const [month, matches] of byMonth) {
      matches.sort((a, b) => a.gap - b.gap);
      for (const { at } of matches.slice(0, timesIn(bill, month))) found.add(at);
    }
  }
  return found;
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
const sameAmount = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * NOISE_RATE;

function groups(charges: Charge[]) {
  const byName = new Map<string, Charge[]>();
  for (const c of [...charges].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))) {
    const key = chargeName(c.description);
    if (key) byName.set(key, [...(byName.get(key) ?? []), c]);
  }
  return byName;
}

/** "Loja 1/10", "Loja 2/10": o total fica igual e a parcela anda. Numa data é o contrário. */
function isInstallment(charges: Charge[]) {
  const parts = charges.map((c) => INSTALLMENT.exec(c.description ?? ''));
  return (
    parts.every((p) => p && Number(p[1]) <= Number(p[2])) &&
    new Set(parts.map((p) => p![2])).size === 1 &&
    new Set(parts.map((p) => p![1])).size === parts.length
  );
}

/** Sem a segunda cobrança igual em poucos dias, que é suspeita. Se isso é comum, é hábito (o café de sempre). */
function withoutDoubles(charges: Charge[]) {
  const single = charges.filter((c, i) => {
    const before = charges[i - 1];
    return !(
      before &&
      before.amount_cents === c.amount_cents &&
      daysBetween(before.occurred_on, c.occurred_on) <= DOUBLE_DAYS
    );
  });
  return charges.length - single.length > 1 ? charges : single;
}

function isMonthly(charges: Charge[]) {
  if (charges.length < 2 || isInstallment(charges)) return false;
  let steps = 0;
  for (let i = 1; i < charges.length; i++) {
    const [a, b] = [charges[i - 1]!, charges[i]!];
    const days = daysBetween(a.occurred_on, b.occurred_on);
    if (days < 25 || days > 36) return false;
    if (sameAmount(a.amount_cents, b.amount_cents)) continue;
    steps += 1;
    if (!closeAmount(a.amount_cents, b.amount_cents)) return false;
  }
  // Conta que muda quase todo mês (luz, mercado) não é assinatura.
  return steps <= Math.floor((charges.length - 1) / 2);
}

/** O último reajuste para cima, se o valor não caiu depois. */
function lastRaise(charges: Charge[]): Subscription['raise'] {
  for (let i = charges.length - 1; i > 0; i--) {
    const [a, b] = [charges[i - 1]!, charges[i]!];
    if (sameAmount(a.amount_cents, b.amount_cents)) continue;
    return b.amount_cents > a.amount_cents
      ? { from_cents: a.amount_cents, on: b.occurred_on }
      : null;
  }
  return null;
}

/** Uma cobrança por ano com valor parecido, ou uma que já diz "anual" no nome. */
function isYearly(charges: Charge[]) {
  if (charges.length === 1) return YEARLY_NAME.test(plain(charges[0]!.description ?? ''));
  return charges.every((b, i) => {
    const a = charges[i - 1];
    if (!a) return true;
    const days = daysBetween(a.occurred_on, b.occurred_on);
    return (
      days >= YEAR_DAYS[0] && days <= YEAR_DAYS[1] && closeAmount(a.amount_cents, b.amount_cents)
    );
  });
}

const recentOnly = (charges: Charge[], today: string) => {
  const from = addMonths(monthOf(today), -MONTHLY_WINDOW);
  return charges.filter((c) => c.occurred_on >= from);
};

/** Cobranças que se repetem todo mês ou todo ano e ainda estão ativas, da mais cara à mais barata. */
export function findSubscriptions(charges: Charge[], today: string): Subscription[] {
  const found: Subscription[] = [];
  for (const [key, all] of groups(charges)) {
    const recent = withoutDoubles(recentOnly(all, today));
    const monthly = isMonthly(recent);
    const series = monthly ? recent : withoutDoubles(all);
    if (!monthly && !isYearly(series)) continue;
    const last = series.at(-1)!;
    if (daysBetween(last.occurred_on, today) > (monthly ? ACTIVE_DAYS : YEAR_DAYS[1])) continue;
    // No fim do mês o dia encolhe (31, 30, 28): vale o maior.
    const day = Number(last.occurred_on.slice(8));
    const due_day =
      monthly && last.occurred_on === lastDayOf(monthOf(last.occurred_on))
        ? Math.max(...series.map((c) => Number(c.occurred_on.slice(8))))
        : day;
    found.push({
      key,
      name: shownName(last.description),
      amount_cents: last.amount_cents,
      category_id: last.category_id,
      last_on: last.occurred_on,
      due_day,
      next_on: addMonthsToDate(
        `${last.occurred_on.slice(0, 8)}${String(due_day).padStart(2, '0')}`,
        monthly ? 1 : 12,
      ),
      raise: lastRaise(series),
      yearly: !monthly,
    });
  }
  return found.sort((a, b) => b.amount_cents - a.amount_cents);
}

/** Mesma cobrança duas vezes: assinatura repetida em poucos dias, ou compra igual no mesmo dia. */
export function findDoubleCharges(charges: Charge[], today: string): DoubleCharge[] {
  const found: DoubleCharge[] = [];
  for (const all of groups(recentOnly(charges, today)).values()) {
    const monthly = isMonthly(withoutDoubles(all));
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1]!, all[i]!];
      if (a.amount_cents !== b.amount_cents) continue;
      if (daysBetween(b.occurred_on, today) > DOUBLE_RECENT_DAYS) continue;
      const days = daysBetween(a.occurred_on, b.occurred_on);
      if (monthly ? days > DOUBLE_DAYS : days > 0 || b.amount_cents < DOUBLE_MIN_CENTS) continue;
      found.push({
        key: `${a.id}:${b.id}`,
        name: shownName(b.description),
        amount_cents: b.amount_cents,
        dates: [a.occurred_on, b.occurred_on],
      });
    }
  }
  return found;
}
