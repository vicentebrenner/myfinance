import type { IconName } from '../../components/Icon';
import type { CategoryColor } from '../categories/look';

const LOOKS: [RegExp, IconName, CategoryColor][] = [
  [/viage|viaje|ferias|praia|trip|travel|vacation/, 'plane', 'blue'],
  [/reserva|emergenc|emergency/, 'shield', 'green'],
  [/present|natal|aniversario|gift|christmas|birthday/, 'gift', 'pink'],
  [/carro|moto|car\b/, 'car', 'orange'],
  [/casa|apartamento|reforma|aluguel|house|home/, 'home', 'teal'],
  [/notebook|computador|\bpc\b|laptop|computer/, 'laptop', 'indigo'],
  [/celular|telefone|phone/, 'phone', 'indigo'],
  [/faculdade|curso|estudo|livro|college|course/, 'book', 'purple'],
  [/casamento|wedding/, 'heart', 'red'],
];

/** Ícone e cor da caixinha, escolhidos pelo nome; sem palavra conhecida, o porquinho. */
export function goalLook(name: string): { icon: IconName; color: CategoryColor } {
  const plain = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const found = LOOKS.find(([words]) => words.test(plain));
  return found ? { icon: found[1], color: found[2] } : { icon: 'piggy', color: 'green' };
}
