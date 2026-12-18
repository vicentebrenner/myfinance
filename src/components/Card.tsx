import type { HTMLAttributes } from 'react';

/** Bloco branco arredondado, a base de todas as telas. */
export function Card({
  as: Tag = 'section',
  flush = false,
  className = '',
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: 'section' | 'div' | 'li' | 'article'; flush?: boolean }) {
  return (
    <Tag
      className={`rounded-card bg-surface shadow-card ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}
      {...rest}
    />
  );
}
