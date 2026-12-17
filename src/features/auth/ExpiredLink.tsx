import { Link } from 'react-router';
import { Alert } from '../../components/Alert';

const CONFIRM_HINT = 'Se você já confirmou o e-mail em outro aparelho, é só entrar com sua senha.';

export function ExpiredLink({
  retryTo,
  retryLabel,
  message = 'Este link expirou ou já foi usado.',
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
          Entrar
        </Link>
      </div>
    </>
  );
}
