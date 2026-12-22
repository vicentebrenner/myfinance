import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { Field } from '../../components/Field';
import { AuthCard } from '../../features/auth/AuthCard';
import { authErrorMessage } from '../../features/auth/authErrors';
import { clearPasswords, parseForm, type FieldErrors } from '../../features/auth/form';
import { PasswordRules } from '../../features/auth/PasswordRules';
import { newPasswordSchema } from '../../features/auth/schemas';
import { AuthError, resetPassword } from '../../lib/auth';
import { tr } from '../../lib/i18n';

export function ResetPassword() {
  const token = useSearchParams()[0].get('token');
  const [expired, setExpired] = useState(!token);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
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
      await resetPassword(token!, parsed.data.password);
      setSaved(true);
    } catch (error) {
      if (error instanceof AuthError && error.code === 'INVALID_TOKEN') return setExpired(true);
      clearPasswords(form);
      setPassword('');
      setFormError(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (saved)
    return (
      <AuthCard
        icon="check"
        title={tr('Sua senha foi salva com sucesso', 'Your password was saved')}
      >
        <p className="text-muted">
          {tr('Agora é só entrar com a nova senha.', 'Now just sign in with the new password.')}
        </p>
        <Link to="/entrar" className={buttonClass()}>
          {tr('Entrar', 'Sign in')}
        </Link>
      </AuthCard>
    );

  if (expired)
    return (
      <AuthCard
        icon="clock"
        title={tr(
          'Este link expirou ou já foi usado.',
          'This link has expired or was already used.',
        )}
      >
        <Link to="/entrar?recuperar" className={buttonClass()}>
          {tr('Pedir outro link', 'Request another link')}
        </Link>
      </AuthCard>
    );

  return (
    <AuthCard title={tr('Nova senha', 'New password')}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        <Field
          label={tr('Nova senha', 'New password')}
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <PasswordRules password={password} />
        <Field
          label={tr('Confirmar senha', 'Confirm password')}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
        <Button type="submit" busy={busy}>
          {tr('Salvar', 'Save')}
        </Button>
      </form>
    </AuthCard>
  );
}
