import { useState } from 'react';
import { Select } from '../../components/Select';
import { tr } from '../../lib/i18n';
import { useCards } from './api';
import { MAX_INSTALLMENTS } from './installments';

/** Cartão e parcelas do gasto. Só aparece para quem cadastrou um cartão. */
export function CardFields({
  initial,
  installments,
}: {
  initial: string | null | undefined;
  /** Parcelar só na criação. */
  installments: boolean;
}) {
  const cards = useCards().data ?? [];
  const [card, setCard] = useState(initial ?? '');
  if (cards.length === 0) return <input type="hidden" name="card_id" value={initial ?? ''} />;
  return (
    <>
      <Select
        label={tr('Pago com', 'Paid with')}
        name="card_id"
        value={card}
        onChange={(e) => setCard(e.target.value)}
      >
        <option value="">{tr('Pix, débito ou dinheiro', 'Bank account or cash')}</option>
        {cards.map((c) => (
          <option key={c.id} value={c.id}>
            {tr(`Cartão ${c.name}`, `${c.name} card`)}
          </option>
        ))}
      </Select>
      {card && installments && (
        <Select label={tr('Parcelas', 'Installments')} name="installments" defaultValue="1">
          <option value="1">{tr('À vista', 'Paid in full')}</option>
          {Array.from({ length: MAX_INSTALLMENTS - 1 }, (_, i) => (
            <option key={i} value={i + 2}>
              {tr(`${i + 2}x, dividindo o valor`, `${i + 2} payments, splitting the amount`)}
            </option>
          ))}
        </Select>
      )}
    </>
  );
}
