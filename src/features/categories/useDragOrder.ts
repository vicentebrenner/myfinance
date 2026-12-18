import { useState, type PointerEvent } from 'react';

/**
 * Arrastar para mudar a ordem, com mouse ou dedo. `ids` é a ordem salva; enquanto arrasta,
 * `order` mostra a nova e `onDrop` recebe a ordem final.
 */
export function useDragOrder(ids: string[], onDrop: (ids: string[]) => void) {
  const [drag, setDrag] = useState<{ id: string; order: string[] }>();

  const handle = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ id, order: ids });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!drag) return;
      const over = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>('[data-drag-id]')?.dataset.dragId;
      if (!over || over === drag.id || !drag.order.includes(over)) return;
      const order = drag.order.filter((x) => x !== drag.id);
      const from = drag.order.indexOf(drag.id);
      const to = drag.order.indexOf(over);
      order.splice(order.indexOf(over) + (to > from ? 1 : 0), 0, drag.id);
      setDrag({ id: drag.id, order });
    },
    onPointerUp: () => {
      if (drag && drag.order.join() !== ids.join()) onDrop(drag.order);
      setDrag(undefined);
    },
    onPointerCancel: () => setDrag(undefined),
  });

  return { order: drag?.order ?? ids, dragging: drag?.id, handle };
}
