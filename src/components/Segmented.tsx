import type { ReactNode } from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  content?: ReactNode;
  lang?: string;
}

/** Escolha única entre poucas opções, num trilho só. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex w-fit rounded-full bg-fill p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.lang}
          disabled={disabled}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className="flex min-h-9 items-center gap-2 rounded-full px-3 text-sm sm:px-4 font-medium text-muted transition aria-pressed:bg-surface aria-pressed:text-text aria-pressed:shadow-card"
        >
          {o.content}
          {o.label}
        </button>
      ))}
    </div>
  );
}
