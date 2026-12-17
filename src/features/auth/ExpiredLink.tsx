import { Link } from 'react-router';
import { Alert } from '../../components/Alert';

export function ExpiredLink({ retryTo, retryLabel }: { retryTo: string; retryLabel: string }) {
  return (
    <>
      <Alert tone="error">Este link expirou ou já foi usado.</Alert>
      <p className="text-sm text-muted">
        Se você já confirmou o e-mail em outro aparelho, é só entrar com sua senha.
      </p>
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
