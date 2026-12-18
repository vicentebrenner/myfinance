import { PATHS, type IconName } from './iconPaths';

export type { IconName };

const DOTS: ReadonlySet<IconName> = new Set<IconName>(['more', 'grip']);

/** Decorativo: o nome acessível fica no botão ou texto ao lado. */
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={DOTS.has(name) ? 2.8 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
