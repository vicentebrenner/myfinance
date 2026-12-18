import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { Field } from '../../components/Field';
import { AuthCard } from '../../features/auth/AuthCard';
import { authErrorMessage } from '../../features/auth/authErrors';
import { loadSupabase } from '../../features/auth/client';
import { clearPasswords, parseForm, type FieldErrors } from '../../features/auth/form';
import { PasswordRules } from '../../features/auth/PasswordRules';
import { newPasswordSchema } from '../../features/auth/schemas';
import { useCodeExchange } from '../../features/auth/useCodeExchange';
import { needsMfaCode } from '../../features/mfa/mfa';
import { MfaChallenge } from '../../features/mfa/MfaChallenge';
import { tr } from '../../lib/i18n';

function BackToApp({ to }: { to: string }) {
  return (
    <Link to={to} className={buttonClass()}>
      {tr('Voltar para o MyFinance', 'Back to MyFinance')}
    </Link>
  );
}

export function ResetPassword() {
  const exchange = useCodeExchange();
  const { session } = useSession();
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(newPasswordSchema, form);
    setErrors(parsed.errors ?? {});
    setFormError(undefined);
    if (!parsed.data) return;
    setBusy(true);
    try {
      const { auth } = await loadSupabase();
      const { error } = await auth.updateUser({ password: parsed.data.password });
      if (error) throw error;
      // Quem trocou por ter sido invadido quer os outros aparelhos fora. Falhar aqui não desfaz a senha.
      await auth.signOut({ scope: 'others' });
      setSaved(true);
    } catch (error) {
      clearPasswords(form);
      setPassword('');
      setFormError(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Com a verificação em duas etapas ligada, o link do e-mail sozinho não troca a senha.
  if (exchange === 'ok' && session && needsMfaCode(session)) return <MfaChallenge />;

  if (saved)
    return (
      <AuthCard
        icon="check"
        title={tr('Sua senha foi salva com sucesso', 'Your password was saved')}
      >
        <BackToApp to="/inicio" />
      </AuthCard>
    );

  if (exchange === 'elsewhere')
    return (
      <AuthCard
        icon="mail"
        title={tr('Link aberto em outro navegador', 'Link opened in another browser')}
      >
        <p className="text-muted">
          {tr(
            'Por segurança, o link só funciona no mesmo navegador em que você pediu. Peça outro e abra nele.',
            'For your security, the link only works in the same browser you requested it from. Request another one and open it there.',
          )}
        </p>
        <Link to="/entrar?recuperar" className={buttonClass()}>
          {tr('Pedir outro link', 'Request another link')}
        </Link>
      </AuthCard>
    );

  if (exchange === 'invalid' || exchange === 'cancelled')
    return (
      <AuthCard
        icon="clock"
        title={tr(
          'Este link expirou ou já foi usado.',
          'This link has expired or was already used.',
        )}
      >
        <BackToApp to="/entrar" />
      </AuthCard>
    );

  return (
    <AuthCard title={tr('Nova senha', 'New password')}>
      {exchange === 'working' ? (
        <p className="text-muted">{tr('Verificando o link…', 'Checking the link…')}</p>
      ) : (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          {formError && <Alert tone="error">{formError}</Alert>}
          <Field
            label={tr('Nova senha', 'New password')}
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <PasswordRules password={password} />
          <Field
            label={tr('Confirmar senha', 'Confirm password')}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword}
          />
          <Button type="submit" busy={busy}>
            {tr('Salvar', 'Save')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
