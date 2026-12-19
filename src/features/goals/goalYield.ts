import { useQuery } from '@tanstack/react-query';

export interface Rates {
  cdi: number;
  ipca: number;
}

/** Alíquota de renda fixa para quem deixa 12 meses (de 361 a 720 dias). */
const INCOME_TAX = 0.175;

/** Quanto o saldo renderia em 12 meses a 100% do CDI, já sem o imposto. */
export function yearYield(balanceCents: number, cdi: number): number {
  return Math.round(((balanceCents * cdi) / 100) * (1 - INCOME_TAX));
}

export function parseRates(answer: unknown): Rates {
  const read = (name: string) => {
    const rate = Array.isArray(answer) ? answer.find((r) => r?.nome === name)?.valor : undefined;
    if (typeof rate !== 'number' || !(rate > -5 && rate < 100)) throw new Error(`taxa ${name}`);
    return rate;
  };
  return { cdi: read('CDI'), ipca: read('IPCA') };
}

/** Taxas do dia, da BrasilAPI. Nada da conta vai no pedido. */
export function useRates(enabled: boolean) {
  return useQuery({
    queryKey: ['rates'],
    enabled,
    staleTime: 12 * 60 * 60_000,
    queryFn: async () => {
      const res = await fetch('https://brasilapi.com.br/api/taxas/v1', {
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`taxas: ${res.status}`);
      return parseRates(await res.json());
    },
  });
}
