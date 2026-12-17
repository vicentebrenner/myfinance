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
      setFormError('Aguarde a verificação de segurança terminar.');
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
          data: { display_name: displayName },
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
      <AuthCard title="Confirme seu e-mail">
        <Alert tone="success">
          Enviamos um link para {sentTo}. Abra o e-mail e clique no link para ativar a conta.
        </Alert>
        <Link to="/entrar" className="text-sm text-primary">
          Voltar para Entrar
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Criar conta">
      {formError && <Alert tone="error">{formError}</Alert>}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field
          label="Nome"
          name="displayName"
          autoComplete="given-name"
          maxLength={60}
          error={errors.displayName}
        />
        <Field label="E-mail" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field
          label="Senha"
          name="password"
          type="password"
          autoComplete="new-password"
          error={errors.password}
        />
        <Field
          label="Confirmar senha"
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
              Li e aceito os{' '}
              <Link to="/termos" className="text-primary">
                Termos de Uso
              </Link>{' '}
              e a{' '}
              <Link to="/privacidade" className="text-primary">
                Política de Privacidade
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms && <p className="text-sm text-danger">{errors.acceptTerms}</p>}
        </div>
        {captcha.widget}
        <Button type="submit" busy={busy}>
          Criar conta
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
            Ao continuar com o Google, você aceita os{' '}
            <Link to="/termos" className="text-primary">
              Termos de Uso
            </Link>{' '}
            e a{' '}
            <Link to="/privacidade" className="text-primary">
              Política de Privacidade
            </Link>
            .
          </p>
        </>
      )}
      <p className="text-sm text-muted">
        Já tem conta?{' '}
        <Link to="/entrar" className="font-medium text-primary">
          Entrar
        </Link>
      </p>
    </AuthCard>
  );
}
