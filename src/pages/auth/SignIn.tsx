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
      setFormError('Aguarde a verificação de segurança terminar.');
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
      setFormError('Aguarde a verificação de segurança terminar.');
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
      setNotice(`Enviamos um novo link para ${unconfirmedEmail}.`);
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
    <AuthCard title="Entrar">
      {formError && <Alert tone="error">{formError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {unconfirmedEmail && (
        <Button variant="secondary" busy={busy} onClick={resend}>
          Reenviar e-mail
        </Button>
      )}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="E-mail" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field
          label="Senha"
          name="password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
        />
        {captcha.widget}
        <Button type="submit" busy={busy}>
          Entrar
        </Button>
      </form>
      <Link to="/recuperar-senha" className="text-sm text-primary">
        Esqueci minha senha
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
          Entrar com Google
        </Button>
      )}
      <p className="text-sm text-muted">
        Não tem conta?{' '}
        <Link to="/criar-conta" className="font-medium text-primary">
          Criar conta
        </Link>
      </p>
    </AuthCard>
  );
}
