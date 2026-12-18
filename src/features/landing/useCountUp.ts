import { useEffect, useRef, useState } from 'react';

const MS = 900;

/** Número que sobe (ou desce) até o valor. Com animação desligada no sistema, muda na hora. */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ? 0 : target,
  );
  const from = useRef(value);
  useEffect(() => {
    const still = !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches;
    const start = performance.now();
    const origin = from.current;
    let frame = requestAnimationFrame(function step(now) {
      const progress = still ? 1 : Math.min(1, Math.max(0, now - start) / MS);
      const eased = 1 - (1 - progress) ** 3;
      from.current = Math.round(origin + (target - origin) * eased);
      setValue(from.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}
