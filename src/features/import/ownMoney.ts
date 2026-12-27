import { plain } from './mapping';

const CARD =
  'de|do|da|cartao|credito|fatura|nubank|nu|itau|bradesco|santander|inter|caixa|bb|c6|xp|visa|mastercard|elo|final|\\d+';
/** Só palavras de cartão depois de "pagamento": "Pagamento de fatura Vivo" é uma conta de verdade. */
const BILL = new RegExp(`^(pagamento|pagto|pgto)( (${CARD}))* (fatura|cartao)( (${CARD}))*$`);
const RECEIVED = /^pagamento (recebido|efetuado)\b/;
const SAVINGS =
  /^((aplicacao|resgate)( de| do| da| em)?( (rdb|cdb|lci|lca|poupanca|fundo|fundos|tesouro|investimento|investimentos|caixinha|cofrinho)\b|$)|dinheiro (guardado|resgatado|reservado))/;

/** Dinheiro que só muda de lugar: contar como gasto ou entrada somaria duas vezes. */
export function ownMoney(description: string | null, cardBill: boolean): 'bill' | 'savings' | null {
  const text = plain(description ?? '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join(' ');
  if (BILL.test(text) || (cardBill && RECEIVED.test(text))) return 'bill';
  return SAVINGS.test(text) ? 'savings' : null;
}
