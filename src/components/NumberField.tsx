import { Field, type FieldProps } from './Field';

/** Número inteiro curto (dia, parcelas): ignora qualquer outra coisa. */
export function NumberField({ onChange, ...props }: FieldProps) {
  return (
    <Field
      inputMode="numeric"
      autoComplete="off"
      maxLength={3}
      onChange={(e) => {
        const clean = e.target.value.replace(/\D/g, '');
        if (clean !== e.target.value) e.target.value = clean;
        onChange?.(e);
      }}
      {...props}
    />
  );
}
