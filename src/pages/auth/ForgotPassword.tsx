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
import { tr } from '../../lib/i18n';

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
    <AuthCard title={tr('Recuperar senha', 'Recover password')}>
      {sent ? (
        <Alert tone="success">
          {tr(
            'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.',
            'If there is an account with this email, we sent a link to create a new password.',
          )}
        </Alert>
      ) : (
        <>
          {formError && <Alert tone="error">{formError}</Alert>}
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
            <Field
              label={tr('E-mail', 'Email')}
              name="email"
              type="email"
              autoComplete="email"
              error={errors.email}
            />
            {captcha.widget}
            <Button type="submit" busy={busy}>
              {tr('Enviar link', 'Send link')}
            </Button>
          </form>
        </>
      )}
      <Link to="/entrar" className="text-sm text-primary">
        {tr('Voltar para Entrar', 'Back to Sign in')}
      </Link>
    </AuthCard>
  );
}
