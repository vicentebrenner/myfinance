import { Link } from 'react-router';
import { Alert } from '../../components/Alert';
import { buttonClass } from '../../components/buttonClass';
import { tr } from '../../lib/i18n';

const CONFIRM_HINT = tr(
  'Se você já confirmou o e-mail em outro aparelho, é só entrar com sua senha.',
  'If you already confirmed the email on another device, just sign in with your password.',
);

export function ExpiredLink({
  message = tr('Este link expirou ou já foi usado.', 'This link has expired or was already used.'),
  hint = CONFIRM_HINT,
}: {
  message?: string;
  hint?: string;
}) {
  return (
    <>
      <Alert tone="error">{message}</Alert>
      <p className="text-sm text-muted">{hint}</p>
      <Link to="/entrar" className={buttonClass()}>
        {tr('Ir para Entrar', 'Go to Sign in')}
      </Link>
    </>
  );
}
