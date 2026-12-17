import { useEffect, useState } from 'react';
import { useSession } from '../../app/session';
import { authErrorMessage } from '../auth/authErrors';
import { signOutAndLeave } from '../auth/client';

const DAY_MS = 24 * 3600_000;

/**
 * Aviso fixo da demonstração. "Criar minha conta" sai da conta anônima e abre o cadastro do zero.
 * Depois de 24 h a limpeza de hora em hora apaga a conta, mas o token ainda vale até 1 h:
 * em vez de erros genéricos, o aviso diz que acabou e oferece começar de novo.
 */
export function DemoBanner() {
  const { session } = useSession();
  const [error, setError] = useState<string>();
  // Relógio que anda de minuto em minuto: a aba pode ficar aberta até passar das 24 h.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (!session?.user.is_anonymous) return null;
  const expired = now - Date.parse(session.user.created_at) > DAY_MS;

  function leave(path: string) {
    setError(undefined);
    signOutAndLeave('local', path).catch((e: unknown) => setError(authErrorMessage(e)));
  }

  return (
    <div
      role="region"
      aria-label="Demonstração"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-alert bg-surface px-5 py-2 text-sm"
    >
      <p>
        {expired
          ? 'Esta demonstração passou de 24 horas e os dados foram apagados.'
          : 'Você está numa demonstração. Os dados são fictícios e serão apagados em 24 horas.'}
      </p>
      <button
        type="button"
        onClick={() => leave(expired ? '/demonstracao' : '/criar-conta')}
        className="min-h-11 rounded-md bg-primary-btn px-4 font-medium text-on-primary"
      >
        {expired ? 'Começar de novo' : 'Criar minha conta'}
      </button>
      {error && (
        <p role="alert" className="w-full text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
