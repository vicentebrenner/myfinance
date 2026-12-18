import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { Field } from '../../components/Field';
import { AuthCard } from '../../features/auth/AuthCard';
import { authErrorMessage, CAPTCHA_WAIT } from '../../features/auth/authErrors';
import { AuthSplit, LegalLinks, Or } from '../../features/auth/AuthSplit';
import { appUrl, loadSupabase } from '../../features/auth/client';
import { EmailField } from '../../features/auth/EmailField';
import { parseForm, type FieldErrors } from '../../features/auth/form';
import { GoogleButton } from '../../features/auth/GoogleButton';
import { PasswordRules } from '../../features/auth/PasswordRules';
import { signUpSchema } from '../../features/auth/schemas';
import { useCaptcha } from '../../features/auth/useCaptcha';
import { lang, tr } from '../../lib/i18n';

export function SignUp() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [password, setPassword] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha();
  const navigate = useNavigate();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(signUpSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    if (!parsed.data) return;
    if (captcha.token === null) return setFormError(CAPTCHA_WAIT);
    const { email, displayName } = parsed.data;
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.signUp({
        email,
        password: parsed.data.password,
        options: {
          data: { display_name: displayName, lang },
          emailRedirectTo: appUrl('/auth/callback'),
          captchaToken: captcha.token ?? undefined,
        },
      });
      if (error) throw error;
      setSentTo(email);
    } catch (error) {
      setPassword('');
      setFormError(authErrorMessage(error));
    } finally {
      captcha.reset();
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
      {googleClientId && (
        <>
          <div className="flex flex-col gap-1.5">
            <GoogleButton
              clientId={googleClientId}
              captchaToken={captcha.token}
              text="signup_with"
              onSignedIn={() => navigate('/inicio', { replace: true })}
              onError={(message) => {
                setFormError(message);
                captcha.reset();
              }}
            />
            <p className="text-center text-xs text-muted">
              <LegalLinks
                short
                before={tr('Ao continuar, você aceita os ', 'By continuing, you accept the ')}
              />
              .
            </p>
          </div>
          <Or />
        </>
      )}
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
        {captcha.widget}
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
