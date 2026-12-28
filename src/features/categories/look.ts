import { isIconName, type IconName } from '../../components/iconPaths';
import { tr } from '../../lib/i18n';

// Classes escritas por inteiro: o Tailwind só gera o que encontra no código.
const LOOKS = {
  green: { bg: 'bg-cat-green', stroke: 'stroke-cat-green', label: tr('Verde', 'Green') },
  teal: { bg: 'bg-cat-teal', stroke: 'stroke-cat-teal', label: tr('Azul-petróleo', 'Teal') },
  blue: { bg: 'bg-cat-blue', stroke: 'stroke-cat-blue', label: tr('Azul', 'Blue') },
  indigo: { bg: 'bg-cat-indigo', stroke: 'stroke-cat-indigo', label: tr('Anil', 'Indigo') },
  purple: { bg: 'bg-cat-purple', stroke: 'stroke-cat-purple', label: tr('Roxo', 'Purple') },
  pink: { bg: 'bg-cat-pink', stroke: 'stroke-cat-pink', label: tr('Rosa', 'Pink') },
  red: { bg: 'bg-cat-red', stroke: 'stroke-cat-red', label: tr('Vermelho', 'Red') },
  orange: { bg: 'bg-cat-orange', stroke: 'stroke-cat-orange', label: tr('Laranja', 'Orange') },
  yellow: { bg: 'bg-cat-yellow', stroke: 'stroke-cat-yellow', label: tr('Amarelo', 'Yellow') },
  brown: { bg: 'bg-cat-brown', stroke: 'stroke-cat-brown', label: tr('Marrom', 'Brown') },
  lime: { bg: 'bg-cat-lime', stroke: 'stroke-cat-lime', label: tr('Verde-limão', 'Lime') },
  gray: { bg: 'bg-cat-gray', stroke: 'stroke-cat-gray', label: tr('Cinza', 'Gray') },
};

export type CategoryColor = keyof typeof LOOKS;
export const COLORS = Object.keys(LOOKS) as CategoryColor[];

export function colorLook(color: string | undefined) {
  return LOOKS[color as CategoryColor] ?? LOOKS.gray;
}

export function categoryIcon(icon: string | undefined): IconName {
  return icon && isIconName(icon) ? icon : 'tag';
}

/** Ícones oferecidos para categorias, com o nome lido em voz alta. */
export const CATEGORY_ICONS: { icon: IconName; label: string }[] = [
  { icon: 'tag', label: tr('Etiqueta', 'Tag') },
  { icon: 'cart', label: tr('Carrinho', 'Cart') },
  { icon: 'bag', label: tr('Sacola', 'Bag') },
  { icon: 'food', label: tr('Talheres', 'Cutlery') },
  { icon: 'coffee', label: tr('Café', 'Coffee') },
  { icon: 'home', label: tr('Casa', 'House') },
  { icon: 'receipt', label: tr('Conta', 'Bill') },
  { icon: 'bolt', label: tr('Raio', 'Bolt') },
  { icon: 'drop', label: tr('Gota', 'Drop') },
  { icon: 'flame', label: tr('Chama', 'Flame') },
  { icon: 'wifi', label: 'Wi-Fi' },
  { icon: 'phone', label: tr('Celular', 'Phone') },
  { icon: 'play', label: tr('Tela', 'Screen') },
  { icon: 'repeat', label: tr('Repetição', 'Repeat') },
  { icon: 'ticket', label: tr('Ingresso', 'Ticket') },
  { icon: 'plane', label: tr('Avião', 'Plane') },
  { icon: 'car', label: tr('Carro', 'Car') },
  { icon: 'heart', label: tr('Coração', 'Heart') },
  { icon: 'dumbbell', label: tr('Halter', 'Dumbbell') },
  { icon: 'book', label: tr('Livro', 'Book') },
  { icon: 'shirt', label: tr('Camisa', 'Shirt') },
  { icon: 'gift', label: tr('Presente', 'Gift') },
  { icon: 'paw', label: tr('Pata', 'Paw') },
  { icon: 'laptop', label: 'Notebook' },
  { icon: 'tool', label: tr('Ferramenta', 'Tool') },
  { icon: 'landmark', label: tr('Banco', 'Bank') },
  { icon: 'wallet', label: tr('Carteira', 'Wallet') },
];
