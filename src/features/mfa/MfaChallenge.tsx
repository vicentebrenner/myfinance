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
import { tr } from '../../lib/i18n';

/** Segunda etapa do login. Ao acertar, a sessão muda e quem a mostrou segue em frente. */
export function MfaChallenge() {
  const { session } = useSession();
  const [error, setError] = useState<string>();
  const factor = session && verifiedFactor(session);
  if (!factor) return null;
  return (
    <AuthCard title={tr('Verificação em duas etapas', 'Two-step verification')}>
      <p className="text-muted">
        {tr(
          'Digite o código que aparece no seu app autenticador.',
          'Type the code showing in your authenticator app.',
        )}
      </p>
      <CodeForm factorId={factor.id} submitLabel={tr('Confirmar', 'Confirm')} />
      {error && <Alert tone="error">{error}</Alert>}
      <p className="text-sm text-muted">
        {tr(
          'Perdeu o acesso ao app autenticador? Escreva para ',
          'Lost access to your authenticator app? Write to ',
        )}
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
          {tr('Sair', 'Sign out')}
        </Button>
      </div>
    </AuthCard>
  );
}
