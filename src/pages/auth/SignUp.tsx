import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { Field } from '../../components/Field';
import { AuthCard } from '../../features/auth/AuthCard';
import { authErrorMessage } from '../../features/auth/authErrors';
import { AuthSplit, LegalLinks, Or } from '../../features/auth/AuthSplit';
import { EmailField } from '../../features/auth/EmailField';
import { parseForm, type FieldErrors } from '../../features/auth/form';
import { GoogleButton } from '../../features/auth/GoogleButton';
import { PasswordRules } from '../../features/auth/PasswordRules';
import { signUpSchema } from '../../features/auth/schemas';
import { signUp } from '../../lib/auth';
import { lang, tr } from '../../lib/i18n';

export function SignUp() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [password, setPassword] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(signUpSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    if (!parsed.data) return;
    const { email, displayName } = parsed.data;
    setBusy(true);
    try {
      await signUp({ email, password: parsed.data.password, name: displayName, lang });
      setSentTo(email);
    } catch (error) {
      setPassword('');
      setFormError(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo)
    return (
      <AuthCard icon="mail" title={tr('Confirme seu e-mail', 'Confirm your email')}>
        <p role="status">
          {tr(
            `Enviamos um link para ${sentTo}. Abra o e-mail e clique no link para ativar a conta.`,
            `We sent a link to ${sentTo}. Open the email and click the link to activate your account.`,
          )}
        </p>
        <p className="text-sm text-muted">
          {tr('Não chegou? Olhe também no spam.', "Didn't get it? Check the spam folder too.")}
        </p>
        <Link to="/entrar" className={buttonClass('secondary')}>
          {tr('Voltar para Entrar', 'Back to Sign in')}
        </Link>
      </AuthCard>
    );

  return (
    <AuthSplit title={tr('Criar conta', 'Sign up')}>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="flex flex-col gap-1.5">
        <GoogleButton from="/inicio" onError={setFormError} />
        <p className="text-center text-xs text-muted">
          <LegalLinks
            short
            before={tr('Ao continuar, você aceita os ', 'By continuing, you accept the ')}
          />
          .
        </p>
      </div>
      <Or />
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field
          label={tr('Nome', 'Name')}
          name="displayName"
          autoComplete="given-name"
          maxLength={60}
          error={errors.displayName}
        />
        <EmailField error={errors.email} />
        <Field
          label={tr('Senha', 'Password')}
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <PasswordRules password={password} />
        <div className="flex flex-col gap-1">
          <label className="flex min-h-9 items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              name="acceptTerms"
              aria-invalid={errors.acceptTerms ? true : undefined}
              className="size-5 shrink-0 accent-primary-btn"
            />
            <span>
              <LegalLinks short before={tr('Aceito os ', 'I accept the ')} />
            </span>
          </label>
          {errors.acceptTerms && <p className="text-sm text-danger">{errors.acceptTerms}</p>}
        </div>
        <Button type="submit" busy={busy}>
          {tr('Criar conta', 'Sign up')}
        </Button>
      </form>
      <p className="text-center text-sm text-muted">
        {tr('Já tem conta? ', 'Already have an account? ')}
        <Link to="/entrar" className="font-medium text-primary hover:underline">
          {tr('Entrar', 'Sign in')}
        </Link>
      </p>
    </AuthSplit>
  );
}
