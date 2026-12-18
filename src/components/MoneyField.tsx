import { AMOUNT_PLACEHOLDER, currencySymbol, onlyAmount } from '../lib/money';
import { Field, type FieldProps } from './Field';

/** Campo de valor: símbolo da moeda no canto e só aceita número. */
export function MoneyField({ onChange, ...props }: FieldProps) {
  return (
    <Field
      inputMode="decimal"
      autoComplete="off"
      placeholder={AMOUNT_PLACEHOLDER}
      prefix={currencySymbol}
      onChange={(e) => {
        const clean = onlyAmount(e.target.value);
        if (clean !== e.target.value) e.target.value = clean;
        onChange?.(e);
      }}
      {...props}
    />
  );
}
