import { formatMoney } from '../lib/money';

/** O número principal de um bloco. Acima de R$ 999.999,99 encolhe no celular, para caber na tela. */
export function BigMoney({ cents, danger = false }: { cents: number; danger?: boolean }) {
  const text = formatMoney(cents);
  const size = text.length > 13 ? 'text-[min(2.5rem,8.5vw)]' : 'text-[2.5rem]';
  return (
    <p
      className={`${size} leading-tight font-bold tracking-tight tabular-nums md:text-5xl ${danger ? 'text-danger' : ''}`}
    >
      {text}
    </p>
  );
}
