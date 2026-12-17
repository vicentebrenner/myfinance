import { useSearchParams } from 'react-router';
import { monthOf, todaySP } from '../lib/dates';

/** Mês do endereço (`?mes=2027-01`); sem ele, o mês de hoje em São Paulo. */
export function useMonthParam(): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams();
  const param = params.get('mes') ?? '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(param) ? `${param}-01` : monthOf(todaySP());
  return [month, (m) => setParams({ mes: m.slice(0, 7) }, { replace: true })];
}
