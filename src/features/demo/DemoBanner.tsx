import { useState } from 'react';
import { useSession } from '../../app/session';
import { authErrorMessage } from '../auth/authErrors';
import { signOutAndLeave } from '../auth/client';

/** Aviso fixo da demonstração. "Criar minha conta" sai da conta anônima e abre o cadastro do zero. */
export function DemoBanner() {
  const { session } = useSession();
  const [error, setError] = useState<string>();
  if (!session?.user.is_anonymous) return null;

  function createAccount() {
    setError(undefined);
    signOutAndLeave('local', '/criar-conta').catch((e: unknown) => setError(authErrorMessage(e)));
  }

  return (
    <div
      role="region"
      aria-label="Demonstração"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-alert bg-surface px-5 py-2 text-sm"
    >
      <p>Você está numa demonstração. Os dados são fictícios e serão apagados em 24 horas.</p>
      <button
        type="button"
        onClick={createAccount}
        className="min-h-11 rounded-md bg-primary-btn px-4 font-medium text-on-primary"
      >
        Criar minha conta
      </button>
      {error && (
        <p role="alert" className="w-full text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
