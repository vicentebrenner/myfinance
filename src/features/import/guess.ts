import { tr } from '../../lib/i18n';
import { chargeName } from '../subscriptions/find';
import { plain } from './mapping';

export interface Known {
  text: string | null;
  category_id: string | null;
}

export interface Guess {
  categoryId: string;
  /** Com certeza entra direto; sem ela, a pessoa confirma. */
  sure: boolean;
}

type Rule = { names: string[]; sure: string; maybe?: string };

/** Nomes que já dizem a categoria. `maybe`: pode ser outra coisa, então pergunta. */
const RULES: Rule[] = [
  {
    names: ['Assinaturas', 'Subscriptions'],
    sure: 'netflix|spotify|youtube|disney|hbo|globoplay|deezer|icloud|google one|prime video|amazon prime|paramount|crunchyroll|canva|chatgpt|openai|claude|anthropic|adobe|dropbox|streaming',
    maybe: 'google|apple|microsoft',
  },
  {
    names: ['Contas', 'Bills'],
    sure: 'vivo|claro|tim|energia|internet|telefone|celular|saneamento|enel|cemig|copel|cpfl|rge|sabesp|corsan',
    maybe: 'luz|agua|gas|fatura',
  },
  { names: ['Impostos', 'Taxes'], sure: 'iptu|ipva|iof|darf|receita federal|simples nacional' },
  {
    names: ['Educação', 'Education'],
    sure: 'faculdade|universidade|escola|colegio|udemy|alura|unisinos|curso',
    maybe: 'livraria|papelaria',
  },
  {
    names: ['Lazer', 'Leisure'],
    sure: 'cinema|cinemark|cinepolis|ingresso|steam|playstation|xbox|nintendo|teatro',
    maybe: 'show|bar|clube',
  },
  {
    names: ['Moradia', 'Housing'],
    sure: 'aluguel|condominio|rent',
    maybe: 'leroy merlin|construcao|moveis',
  },
  {
    names: ['Mercado', 'Groceries'],
    sure: 'supermercado|supermercados|supermarket|atacadao|assai|carrefour|zaffari|hortifruti|acougue|feira|pao acucar',
    maybe: 'mercado|mercearia|atacado',
  },
  {
    names: ['Alimentação', 'Dining'],
    sure: 'ifood|uber eats|restaurante|restaurant|lanchonete|pizzaria|pizza|hamburgueria|mcdonald|mcdonalds|burger king|subway|starbucks|cafeteria|churrascaria|almoco|sushi',
    maybe: 'padaria|cafe|rappi|lanche|lanches',
  },
  {
    names: ['Saúde', 'Health'],
    sure: 'farmacia|farmacias|drogaria|drogasil|droga raia|panvel|pharmacy|hospital|clinica|dentista|unimed',
    maybe: 'academia|laboratorio|otica',
  },
  {
    names: ['Transporte', 'Transport'],
    sure: 'uber|cabify|combustivel|gasolina|ipiranga|estacionamento|pedagio|sem parar|onibus|fuel',
    maybe: 'posto|shell|metro|taxi',
  },
  {
    names: ['Compras', 'Shopping'],
    sure: 'decathlon|centauro|netshoes|kabum|aliexpress',
    maybe:
      'mercado livre|mercadolivre|amazon|shopee|magalu|magazine luiza|casas bahia|havan|loja|lojas|shopping',
  },
  {
    names: ['Roupas', 'Clothes'],
    sure: 'renner|riachuelo|marisa|shein|zara|roupa|roupas|clothes',
    maybe: 'calcados|modas|boutique',
  },
  {
    names: ['Viagens', 'Travel'],
    sure: 'booking|decolar|latam|azul linhas|passagem|passagens',
    maybe: 'hotel|airbnb|pousada|hostel',
  },
  {
    names: ['Cuidados pessoais', 'Personal care'],
    sure: 'barbearia|cabeleireiro|manicure|sephora',
    maybe: 'salao|estetica|boticario|natura|perfumaria',
  },
  { names: ['Pets'], sure: 'petz|cobasi|petlove|petshop|pet shop|veterinaria|racao' },
  { names: ['Presentes', 'Gifts'], sure: 'presente|presentes', maybe: 'floricultura' },
  {
    names: ['Taxas e juros', 'Fees and interest'],
    sure: 'juros|tarifa|multa|anuidade',
    maybe: 'taxa',
  },
];

/** Categorias que o app oferece e só cria se a pessoa usar. */
export const SUGGESTED = [
  tr('Compras', 'Shopping'),
  tr('Roupas', 'Clothes'),
  tr('Viagens', 'Travel'),
  tr('Cuidados pessoais', 'Personal care'),
  'Pets',
  tr('Presentes', 'Gifts'),
  tr('Taxas e juros', 'Fees and interest'),
];

const PHRASES = RULES.flatMap(({ names, sure, maybe = '' }) => [
  ...sure.split('|').map((phrase) => ({ phrase, names, sure: true })),
  ...maybe
    .split('|')
    .filter(Boolean)
    .map((phrase) => ({ phrase, names, sure: false })),
]);

const size = (phrase: string) => phrase.split(' ').length;
const within = (phrase: string, name: string) => ` ${name} `.includes(` ${phrase} `);

function byWords(name: string, categories: { id: string; name: string }[]): Guess | null {
  const hits = PHRASES.filter((p) => within(p.phrase, name));
  // A frase mais longa manda: "uber eats" é comida, "uber" é transporte.
  const longest = Math.max(0, ...hits.map((h) => size(h.phrase)));
  const best = hits.filter((h) => size(h.phrase) === longest);
  const first = best.find((h) => h.sure) ?? best[0];
  const category = categories.find((c) => first?.names.some((n) => plain(n) === plain(c.name)));
  if (!first || !category) return null;
  return {
    categoryId: category.id,
    sure: first.sure && best.every((h) => !h.sure || h.names === first.names),
  };
}

/** A categoria de um gasto pelo nome: primeiro o que a pessoa já fez, depois os nomes conhecidos. */
export function categoryGuesser(known: Known[], categories: { id: string; name: string }[]) {
  const active = new Set(categories.map((c) => c.id));
  const used = new Map<string, Map<string, number>>();
  for (const { text, category_id } of known) {
    const name = chargeName(text);
    if (!name || !category_id || !active.has(category_id)) continue;
    const counts = used.get(name) ?? new Map<string, number>();
    used.set(name, counts.set(category_id, (counts.get(category_id) ?? 0) + 1));
  }
  return (text: string | null): Guess | null => {
    const name = chargeName(text);
    if (!name) return null;
    const counts = [...(used.get(name) ?? [])].sort((a, b) => b[1] - a[1]);
    // Já usou duas categorias para o mesmo nome: pergunta.
    if (counts[0]) return { categoryId: counts[0][0], sure: counts.length === 1 };
    return byWords(name, categories);
  };
}
