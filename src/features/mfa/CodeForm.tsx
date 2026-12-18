import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../auth/authErrors';
import { verifyCode } from './mfa';

export function CodeForm({ factorId, submitLabel }: { factorId: string; submitLabel: string }) {
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const digits = code.replace(/\s/g, '');
    setError(undefined);
    setFieldError(/^\d{6}$/.test(digits) ? undefined : 'Digite os 6 números do código.');
    if (!/^\d{6}$/.test(digits)) return;
    setBusy(true);
    try {
      await verifyCode(factorId, digits);
    } catch (e) {
      setCode('');
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Field
        label="Código de 6 números"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        error={fieldError}
      />
      <div>
        <Button type="submit" busy={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
