import type { Sheet } from './detect';
import { parseAmount } from './mapping';

export const isOfx = (text: string) => /<OFX>/i.test(text);

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};
const decode = (text: string) =>
  text
    .replace(/&#(\d{1,5});/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, name) => ENTITIES[name.toLowerCase()]!)
    .trim();

/** O OFX dos bancos nem sempre fecha as tags: o valor vai até a próxima ou o fim da linha. */
const tag = (block: string, name: string) =>
  decode(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)?.[1] ?? '');

/** Lançamentos do OFX como uma tabela, para seguir o mesmo caminho do CSV. */
export function parseOfx(text: string): Sheet {
  const cardBill = /<CCSTMTRS>/i.test(text);
  const items = text
    .split(/<STMTTRN>/i)
    .slice(1)
    .map((part) => {
      const block = part.split(/<\/(?:STMTTRN|BANKTRANLIST)>/i)[0]!;
      const day = /^(\d{4})(\d{2})(\d{2})/.exec(tag(block, 'DTPOSTED'));
      const [name, memo] = [tag(block, 'NAME'), tag(block, 'MEMO')];
      return {
        date: day ? `${day[1]}-${day[2]}-${day[3]}` : '',
        cents: parseAmount(tag(block, 'TRNAMT')) ?? 0,
        text: memo.length > name.length ? memo : name,
        type: tag(block, 'TRNTYPE').toUpperCase(),
        id: tag(block, 'FITID'),
      };
    });
  const negatives = items.filter((i) => i.cents < 0).length;
  // Há bancos que mandam a fatura com o gasto positivo, e o extrato sem sinal nenhum.
  const flipped = cardBill && items.length - negatives > negatives;
  const isExpense = (i: (typeof items)[number]) =>
    negatives === 0 && !cardBill
      ? /^(DEBIT|PAYMENT|CHECK|FEE|SRVCHG|ATM|POS|DIRECTDEBIT|REPEATPMT)$/.test(i.type)
      : i.cents < 0 !== flipped;

  const uses = new Map<string, number>();
  for (const { id } of items) uses.set(id, (uses.get(id) ?? 0) + 1);
  return {
    name: null,
    cardBill,
    rows: [
      ['Data', 'Descrição', 'Valor', 'Tipo', 'FITID'],
      ...items.map((i) => [
        i.date,
        i.text,
        Math.abs(i.cents) / 100,
        isExpense(i) ? 'saída' : 'entrada',
        // Alguns bancos numeram do 1 a cada arquivo: a data e o valor completam o código.
        i.id && uses.get(i.id) === 1 ? `${i.date}:${i.cents}:${i.id}`.slice(0, 200) : '',
      ]),
    ],
  };
}
