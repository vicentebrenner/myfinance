import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../../features/auth/authErrors';
import { AuthCard } from '../../features/auth/AuthCard';
import { GoogleButton } from '../../features/auth/GoogleButton';
import { appUrl, loadSupabase } from '../../features/auth/client';
import { clearPasswords, parseForm, type FieldErrors } from '../../features/auth/form';
import { signUpSchema } from '../../features/auth/schemas';
import { useCaptcha } from '../../features/auth/useCaptcha';
import { lang, tr } from '../../lib/i18n';

export function SignUp() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha();
  const navigate = useNavigate();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(signUpSchema, form);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    if (!parsed.data) return;
    if (captcha.token === null) {
      setFormError(
        tr(
          'Aguarde a verificação de segurança terminar.',
          'Wait for the security check to finish.',
        ),
      );
      return;
    }
    const { email, password, displayName } = parsed.data;
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName, lang },
          emailRedirectTo: appUrl('/auth/callback'),
          captchaToken: captcha.token ?? undefined,
        },
      });
      if (error) throw error;
      setSentTo(email);
    } catch (error) {
      clearPasswords(form);
      setFormError(authErrorMessage(error));
    } finally {
      captcha.reset();
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <AuthCard title={tr('Confirme seu e-mail', 'Confirm your email')}>
        <Alert tone="success">
          {tr(
            `Enviamos um link para ${sentTo}. Abra o e-mail e clique no link para ativar a conta.`,
            `We sent a link to ${sentTo}. Open the email and click the link to activate your account.`,
          )}
        </Alert>
        <Link to="/entrar" className="text-sm text-primary">
          {tr('Voltar para Entrar', 'Back to Sign in')}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={tr('Criar conta', 'Sign up')}>
      {formError && <Alert tone="error">{formError}</Alert>}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field
          label={tr('Nome', 'Name')}
          name="displayName"
          autoComplete="given-name"
          maxLength={60}
          error={errors.displayName}
        />
        <Field
          label={tr('E-mail', 'Email')}
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label={tr('Senha', 'Password')}
          name="password"
          type="password"
          autoComplete="new-password"
          error={errors.password}
        />
        <Field
          label={tr('Confirmar senha', 'Confirm password')}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="acceptTerms"
              aria-invalid={errors.acceptTerms ? true : undefined}
              className="mt-1"
            />
            <span>
              {tr('Li e aceito os ', 'I have read and accept the ')}
              <Link to="/termos" className="text-primary">
                {tr('Termos de Uso', 'Terms of Use')}
              </Link>
              {tr(' e a ', ' and the ')}
              <Link to="/privacidade" className="text-primary">
                {tr('Política de Privacidade', 'Privacy Policy')}
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms && <p className="text-sm text-danger">{errors.acceptTerms}</p>}
        </div>
        {captcha.widget}
        <Button type="submit" busy={busy}>
          {tr('Criar conta', 'Sign up')}
        </Button>
      </form>
      {googleClientId && (
        <>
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
          <p className="text-xs text-muted">
            {tr(
              'Ao continuar com o Google, você aceita os ',
              'By continuing with Google, you accept the ',
            )}
            <Link to="/termos" className="text-primary">
              {tr('Termos de Uso', 'Terms of Use')}
            </Link>
            {tr(' e a ', ' and the ')}
            <Link to="/privacidade" className="text-primary">
              {tr('Política de Privacidade', 'Privacy Policy')}
            </Link>
            .
          </p>
        </>
      )}
      <p className="text-sm text-muted">
        {tr('Já tem conta? ', 'Already have an account? ')}
        <Link to="/entrar" className="font-medium text-primary">
          {tr('Entrar', 'Sign in')}
        </Link>
      </p>
    </AuthCard>
  );
}
