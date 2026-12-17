import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../../features/auth/authErrors';
import { AuthCard } from '../../features/auth/AuthCard';
import { appUrl, loadSupabase } from '../../features/auth/client';
import { parseForm, type FieldErrors } from '../../features/auth/form';
import { emailSchema } from '../../features/auth/schemas';
import { useCaptcha } from '../../features/auth/useCaptcha';

export function ForgotPassword() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(emailSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    if (!parsed.data) return;
    if (captcha.token === null) {
      setFormError('Aguarde a verificação de segurança terminar.');
      return;
    }
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: appUrl('/redefinir-senha'),
        captchaToken: captcha.token ?? undefined,
      });
      if (error) throw error;
      setSent(true);
    } catch (error) {
      setFormError(authErrorMessage(error));
    } finally {
      captcha.reset();
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Recuperar senha">
      {sent ? (
        <Alert tone="success">
          Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.
        </Alert>
      ) : (
        <>
          {formError && <Alert tone="error">{formError}</Alert>}
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
            <Field
              label="E-mail"
              name="email"
              type="email"
              autoComplete="email"
              error={errors.email}
            />
            {captcha.widget}
            <Button type="submit" busy={busy}>
              Enviar link
            </Button>
          </form>
        </>
      )}
      <Link to="/entrar" className="text-sm text-primary">
        Voltar para Entrar
      </Link>
    </AuthCard>
  );
}
