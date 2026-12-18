import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../../app/session';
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
import { needsMfaCode } from '../../features/mfa/mfa';
import { MfaChallenge } from '../../features/mfa/MfaChallenge';
import { tr } from '../../lib/i18n';

export function ResetPassword() {
  const exchange = useCodeExchange();
  const { session } = useSession();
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

  // Com a verificação em duas etapas ligada, o link do e-mail sozinho não troca a senha.
  if (exchange === 'ok' && session && needsMfaCode(session)) return <MfaChallenge />;

  return (
    <AuthCard title={tr('Nova senha', 'New password')}>
      {exchange === 'working' && (
        <p className="text-muted">{tr('Verificando o link…', 'Checking the link…')}</p>
      )}
      {exchange === 'invalid' && (
        <ExpiredLink
          retryTo="/recuperar-senha"
          retryLabel={tr('Pedir outro link', 'Request another link')}
          hint={tr(
            'Peça um novo link: cada link de troca de senha vale uma vez só.',
            'Request a new link: each password reset link works only once.',
          )}
        />
      )}
      {exchange === 'ok' && (
        <>
          {formError && <Alert tone="error">{formError}</Alert>}
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
            <Field
              label={tr('Nova senha', 'New password')}
              name="password"
              type="password"
              autoComplete="new-password"
              error={errors.password}
            />
            <Field
              label={tr('Confirmar nova senha', 'Confirm new password')}
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
            />
            <Button type="submit" busy={busy}>
              {tr('Salvar nova senha', 'Save new password')}
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
