import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../../features/auth/authErrors';
import { AuthSplit, LegalLinks, Or } from '../../features/auth/AuthSplit';
import { ForgotPasswordDialog } from '../../features/auth/ForgotPasswordDialog';
import { clearPasswords, parseForm, type FieldErrors } from '../../features/auth/form';
import { GoogleButton } from '../../features/auth/GoogleButton';
import { signInSchema } from '../../features/auth/schemas';
import { AuthError, resendConfirmation, signIn } from '../../lib/auth';
import { lang, tr } from '../../lib/i18n';

export function SignIn() {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/inicio';
  // `?recuperar`: endereço antigo da página de recuperar senha.
  const [params, setParams] = useSearchParams();
  const [forgot, setForgot] = useState(() => params.has('recuperar'));
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(signInSchema, form);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    setNotice(undefined);
    setUnconfirmedEmail(undefined);
    if (!parsed.data) return;
    setBusy(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      navigate(from, { replace: true });
    } catch (error) {
      clearPasswords(form);
      setFormError(authErrorMessage(error));
      if (error instanceof AuthError && error.code === 'EMAIL_NOT_VERIFIED')
        setUnconfirmedEmail(parsed.data.email);
    } finally {
      setBusy(false);
    }
  }

  async function resend(to: string) {
    setBusy(true);
    try {
      await resendConfirmation(to, lang);
      setFormError(undefined);
      setNotice(tr(`Enviamos um novo link para ${to}.`, `We sent a new link to ${to}.`));
    } catch (error) {
      setFormError(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthSplit title={tr('Entrar', 'Sign in')}>
      {formError && <Alert tone="error">{formError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {unconfirmedEmail && (
        <Button variant="secondary" busy={busy} onClick={() => void resend(unconfirmedEmail)}>
          {tr('Reenviar e-mail', 'Resend email')}
        </Button>
      )}
      <div className="flex flex-col gap-1.5">
        <GoogleButton from={from} onError={setFormError} />
        {/* A primeira entrada com o Google cria a conta. */}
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
          label={tr('E-mail', 'Email')}
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <Field
          label={tr('Senha', 'Password')}
          name="password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
          aside={
            <button
              type="button"
              onClick={() => setForgot(true)}
              className="-my-3 py-3 text-sm font-medium text-primary hover:underline"
            >
              {tr('Esqueci minha senha', 'I forgot my password')}
            </button>
          }
        />
        <Button type="submit" busy={busy}>
          {tr('Entrar', 'Sign in')}
        </Button>
      </form>
      <p className="text-center text-sm text-muted">
        {tr('Não tem conta? ', "Don't have an account? ")}
        <Link to="/criar-conta" className="font-medium text-primary hover:underline">
          {tr('Criar conta', 'Sign up')}
        </Link>
      </p>
      {forgot && (
        <ForgotPasswordDialog
          email={email}
          onClose={() => {
            setForgot(false);
            if (params.has('recuperar')) setParams({}, { replace: true });
          }}
        />
      )}
    </AuthSplit>
  );
}
