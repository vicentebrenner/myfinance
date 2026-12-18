import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { tr } from '../../lib/i18n';
import { authErrorMessage, CAPTCHA_WAIT } from './authErrors';
import { appUrl, loadSupabase } from './client';
import { parseForm, type FieldErrors } from './form';
import { emailSchema } from './schemas';
import { useCaptcha } from './useCaptcha';

const WAIT_SECONDS = 60;

/** Manda o link de nova senha. A mensagem é a mesma exista ou não a conta, para ninguém descobrir quem tem. */
export function ForgotPasswordDialog({
  email: initial = '',
  onClose,
}: {
  email?: string;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(initial);
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha();

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function send(to: string) {
    setFailure(undefined);
    if (captcha.token === null) return setFailure(CAPTCHA_WAIT);
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.auth.resetPasswordForEmail(to, {
        redirectTo: appUrl('/redefinir-senha'),
        captchaToken: captcha.token ?? undefined,
      });
      if (error) throw error;
      setSent(true);
      setWait(WAIT_SECONDS);
    } catch (e) {
      setFailure(authErrorMessage(e));
    } finally {
      captcha.reset();
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(emailSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    if (!parsed.data) return;
    setEmail(parsed.data.email);
    void send(parsed.data.email);
  }

  return (
    <Dialog
      title={sent ? tr('E-mail enviado', 'Email sent') : tr('Recuperar senha', 'Recover password')}
      onBack={sent ? () => setSent(false) : undefined}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {failure && <Alert tone="error">{failure}</Alert>}
        {sent ? (
          <div role="status" className="flex flex-col items-center gap-3 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Icon name="mail" className="size-8" />
            </span>
            <p>
              {tr(
                'Verifique a caixa de entrada e o spam de ',
                'Check the inbox and the spam folder of ',
              )}
              <strong>{email}</strong>.
            </p>
            <p className="text-sm text-muted">
              {tr(
                'Não chegou? Confira se o e-mail está certo.',
                "Didn't get it? Check that the email is right.",
              )}
            </p>
          </div>
        ) : (
          <form id="forgot" noValidate onSubmit={submit} className="flex flex-col gap-4">
            <p className="text-muted">
              {tr(
                'Enviamos um link para você criar uma nova senha.',
                "We'll send you a link to create a new password.",
              )}
            </p>
            <Field
              data-autofocus
              label={tr('E-mail', 'Email')}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={email}
              error={errors.email}
            />
          </form>
        )}
        {captcha.widget}
        {sent ? (
          <Button
            variant="secondary"
            busy={busy}
            disabled={wait > 0}
            onClick={() => void send(email)}
          >
            {wait > 0
              ? tr(`Reenviar em ${wait} s`, `Resend in ${wait} s`)
              : tr('Reenviar', 'Resend')}
          </Button>
        ) : (
          <Button type="submit" form="forgot" busy={busy}>
            {tr('Enviar link', 'Send link')}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
