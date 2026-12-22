import { useEffect, useState, type ReactNode } from 'react';
import { loadSession, onSessionChange, savedSession } from '../lib/auth';
import { SessionContext, type SessionState } from './session';

// O build `--mode mock` (Lighthouse) roda sem banco: ninguém está logado.
const IS_MOCK = import.meta.env.MODE === 'mock';

export function AuthProvider({ children }: { children: ReactNode }) {
  // Visitante sem sessão neste navegador: nem pergunta ao servidor.
  const [state, setState] = useState<SessionState>(() => ({
    session: null,
    loading: !IS_MOCK && savedSession() !== null,
  }));

  useEffect(() => {
    if (IS_MOCK) return;
    const stop = onSessionChange((session) => setState({ session, loading: false }));
    // A sessão salva pode ter sido encerrada em outro aparelho: o servidor confirma.
    if (savedSession()) void loadSession();
    return stop;
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}
