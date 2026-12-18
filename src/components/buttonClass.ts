const VARIANTS = {
  primary: 'bg-primary-btn text-on-primary hover:brightness-110',
  secondary: 'bg-fill text-text hover:brightness-97 dark:hover:brightness-115',
  soft: 'bg-primary-soft text-primary hover:brightness-97 dark:hover:brightness-115',
  danger: 'bg-danger-btn text-on-primary hover:brightness-110',
  plain: 'text-primary hover:bg-fill',
};

export type ButtonVariant = keyof typeof VARIANTS;

/** Aparência de botão, também para links. */
export function buttonClass(variant: ButtonVariant = 'primary', small = false): string {
  return `inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[0.98] disabled:opacity-50 ${
    small ? 'min-h-9 px-4 text-sm' : 'min-h-11 px-5'
  } ${VARIANTS[variant]}`;
}
