import type { ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  busy?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}

const VARIANTS = {
  primary: 'bg-primary-btn text-on-primary',
  secondary: 'border border-border bg-surface text-text',
  danger: 'bg-danger-btn text-on-primary',
};

export function Button({ busy, variant = 'primary', disabled, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`rounded-md px-4 py-2 font-medium disabled:opacity-60 ${VARIANTS[variant]}`}
      {...rest}
    >
      {children}
    </button>
  );
}
