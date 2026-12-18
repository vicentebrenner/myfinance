import { Field } from '../../components/Field';
import { tr } from '../../lib/i18n';

/** Código do app autenticador, pedido de novo nas ações mais sérias da conta. */
export function CodeField({ error }: { error?: string | undefined }) {
  return (
    <Field
      label={tr('Código do app autenticador', 'Code from your authenticator app')}
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      error={error}
    />
  );
}
