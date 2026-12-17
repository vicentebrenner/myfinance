import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../../features/auth/authErrors';
import { AuthCard } from '../../features/auth/AuthCard';
import { loadSupabase } from '../../features/auth/client';
import { ExpiredLink } from '../../features/auth/ExpiredLink';
import { clearPasswords, parseForm, type FieldErrors } from '../../features/auth/form';
import { newPasswordSchema } from '../../features/auth/schemas';
import { useCodeExchange } from '../../features/auth/useCodeExchange';

export function ResetPassword() {
  const exchange = useCodeExchange();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(newPasswordSchema, form);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    if (!parsed.data) return;
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (error) throw error;
      navigate('/inicio', { replace: true });
    } catch (error) {
      clearPasswords(form);
      setFormError(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Nova senha">
      {exchange === 'working' && <p className="text-muted">Verificando o link…</p>}
      {exchange === 'invalid' && (
        <ExpiredLink
          retryTo="/recuperar-senha"
          retryLabel="Pedir outro link"
          hint="Peça um novo link: cada link de troca de senha vale uma vez só."
        />
      )}
      {exchange === 'ok' && (
        <>
          {formError && <Alert tone="error">{formError}</Alert>}
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
            <Field
              label="Nova senha"
              name="password"
              type="password"
              autoComplete="new-password"
              error={errors.password}
            />
            <Field
              label="Confirmar nova senha"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
            />
            <Button type="submit" busy={busy}>
              Salvar nova senha
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
