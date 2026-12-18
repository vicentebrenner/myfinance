import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../../features/auth/authErrors';
import { AuthCard } from '../../features/auth/AuthCard';
import { GoogleButton } from '../../features/auth/GoogleButton';
import { appUrl, loadSupabase, rememberAfterLogin } from '../../features/auth/client';
import { clearPasswords, parseForm, type FieldErrors } from '../../features/auth/form';
import { signInSchema } from '../../features/auth/schemas';
import { useCaptcha } from '../../features/auth/useCaptcha';
import { tr } from '../../lib/i18n';

export function SignIn() {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/inicio';
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(signInSchema, form);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    setNotice(undefined);
    setUnconfirmedEmail(undefined);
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
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.signInWithPassword({
        ...parsed.data,
        options: { captchaToken: captcha.token ?? undefined },
      });
      if (error) throw error;
      navigate(from, { replace: true });
    } catch (error) {
      clearPasswords(form);
      setFormError(authErrorMessage(error));
      if ((error as { code?: string }).code === 'email_not_confirmed') {
        setUnconfirmedEmail(parsed.data.email);
      }
    } finally {
      captcha.reset();
      setBusy(false);
    }
  }

  async function resend() {
    if (!unconfirmedEmail) return;
    if (captcha.token === null) {
      setFormError(
        tr(
          'Aguarde a verificação de segurança terminar.',
          'Wait for the security check to finish.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: unconfirmedEmail,
        options: {
          emailRedirectTo: appUrl('/auth/callback'),
          captchaToken: captcha.token ?? undefined,
        },
      });
      if (error) throw error;
      setFormError(undefined);
      setNotice(
        tr(
          `Enviamos um novo link para ${unconfirmedEmail}.`,
          `We sent a new link to ${unconfirmedEmail}.`,
        ),
      );
    } catch (error) {
      setFormError(authErrorMessage(error));
    } finally {
      captcha.reset();
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    rememberAfterLogin(from);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: appUrl('/auth/callback') },
      });
      if (error) throw error;
    } catch (error) {
      setFormError(authErrorMessage(error));
      setBusy(false);
    }
  }

  return (
    <AuthCard title={tr('Entrar', 'Sign in')}>
      {formError && <Alert tone="error">{formError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {unconfirmedEmail && (
        <Button variant="secondary" busy={busy} onClick={resend}>
          {tr('Reenviar e-mail', 'Resend email')}
        </Button>
      )}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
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
          autoComplete="current-password"
          error={errors.password}
        />
        {captcha.widget}
        <Button type="submit" busy={busy}>
          {tr('Entrar', 'Sign in')}
        </Button>
      </form>
      <Link to="/recuperar-senha" className="text-sm text-primary">
        {tr('Esqueci minha senha', 'I forgot my password')}
      </Link>
      {googleClientId ? (
        <GoogleButton
          clientId={googleClientId}
          captchaToken={captcha.token}
          onSignedIn={() => navigate(from, { replace: true })}
          onError={(message) => {
            setFormError(message);
            captcha.reset();
          }}
        />
      ) : (
        <Button variant="secondary" busy={busy} onClick={google}>
          {tr('Entrar com Google', 'Sign in with Google')}
        </Button>
      )}
      <p className="text-sm text-muted">
        {tr('Não tem conta? ', "Don't have an account? ")}
        <Link to="/criar-conta" className="font-medium text-primary">
          {tr('Criar conta', 'Sign up')}
        </Link>
      </p>
    </AuthCard>
  );
}
