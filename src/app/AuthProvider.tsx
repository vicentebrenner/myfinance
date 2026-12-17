import { useEffect, useState, type ReactNode } from 'react';
import { SessionContext, type SessionState } from './session';

// O build `--mode mock` (Lighthouse) roda sem banco: ninguém está logado.
const IS_MOCK = import.meta.env.MODE === 'mock';

/** Carrega o Supabase só depois da primeira pintura, para a página pública abrir leve. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: !IS_MOCK });

  useEffect(() => {
    if (IS_MOCK) return;
    let unsubscribe = () => {};
    let active = true;
    import('../lib/supabase')
      .then(async ({ supabase }) => {
        let { session } = (await supabase.auth.getSession()).data;
        // A sessão salva no navegador pode ter sido encerrada em outro aparelho: o servidor confirma.
        if (session) {
          const { error } = await supabase.auth.getUser();
          if (error && (error.status === 401 || error.status === 403)) {
            await supabase.auth.signOut({ scope: 'local' });
            session = null;
          }
        }
        if (active) setState({ session, loading: false });
        const sub = supabase.auth.onAuthStateChange((_event, session) => {
          if (active) setState({ session, loading: false });
        });
        unsubscribe = () => sub.data.subscription.unsubscribe();
      })
      .catch(() => {
        if (active) setState({ session: null, loading: false });
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}
