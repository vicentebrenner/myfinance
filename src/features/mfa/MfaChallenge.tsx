import { useState } from 'react';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { AuthCard } from '../auth/AuthCard';
import { authErrorMessage } from '../auth/authErrors';
import { signOutAndLeave } from '../auth/client';
import { CONTACT } from '../legal/LegalPage';
import { CodeForm } from './CodeForm';
import { verifiedFactor } from './mfa';

/** Segunda etapa do login. Ao acertar, a sessão muda e quem a mostrou segue em frente. */
export function MfaChallenge() {
  const { session } = useSession();
  const [error, setError] = useState<string>();
  const factor = session && verifiedFactor(session);
  if (!factor) return null;
  return (
    <AuthCard title="Verificação em duas etapas">
      <p className="text-muted">Digite o código que aparece no seu app autenticador.</p>
      <CodeForm factorId={factor.id} submitLabel="Confirmar" />
      {error && <Alert tone="error">{error}</Alert>}
      <p className="text-sm text-muted">
        Perdeu o acesso ao app autenticador? Escreva para{' '}
        <a href={`mailto:${CONTACT}`} className="text-primary underline">
          {CONTACT}
        </a>
        .
      </p>
      <div>
        <Button
          variant="secondary"
          onClick={() => signOutAndLeave().catch((e: unknown) => setError(authErrorMessage(e)))}
        >
          Sair
        </Button>
      </div>
    </AuthCard>
  );
}
