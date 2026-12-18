import { Link } from 'react-router';
import { Alert } from '../../components/Alert';
import { tr } from '../../lib/i18n';

const CONFIRM_HINT = tr(
  'Se você já confirmou o e-mail em outro aparelho, é só entrar com sua senha.',
  'If you already confirmed the email on another device, just sign in with your password.',
);

export function ExpiredLink({
  retryTo,
  retryLabel,
  message = tr('Este link expirou ou já foi usado.', 'This link has expired or was already used.'),
  hint = CONFIRM_HINT,
}: {
  retryTo: string;
  retryLabel: string;
  message?: string;
  hint?: string;
}) {
  return (
    <>
      <Alert tone="error">{message}</Alert>
      <p className="text-sm text-muted">{hint}</p>
      <div className="flex gap-4 text-sm">
        <Link to={retryTo} className="font-medium text-primary">
          {retryLabel}
        </Link>
        <Link to="/entrar" className="text-primary">
          {tr('Entrar', 'Sign in')}
        </Link>
      </div>
    </>
  );
}
