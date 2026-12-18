import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  tone?: 'default' | 'primary' | 'danger';
}

const TONES = {
  default: 'text-muted hover:text-text',
  primary: 'text-primary',
  danger: 'text-danger',
};

/** Botão só de ícone: o nome aparece para leitores de tela e ao passar o mouse. */
export function IconButton({
  icon,
  label,
  tone = 'default',
  className = '',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-fill disabled:opacity-40 ${TONES[tone]} ${className}`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}
