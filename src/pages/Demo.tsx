import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../app/session';
import { Alert } from '../components/Alert';
import { authErrorMessage } from '../features/auth/authErrors';
import { loadSupabase } from '../features/auth/client';
import { useCaptcha } from '../features/auth/useCaptcha';
import { errorMessage } from '../lib/errors';

/** "Testar sem conta": login anônimo (com Turnstile em produção) e dados fictícios. */
export function Demo() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const captcha = useCaptcha();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const running = useRef(false);
  const [signedIn, setSignedIn] = useState(false);

  const realAccount = session !== null && !session.user.is_anonymous;
  const anonymous = signedIn || session?.user.is_anonymous === true;

  useEffect(() => {
    if (loading || running.current || error) return;
    if (realAccount) {
      navigate('/inicio', { replace: true });
      return;
    }
    if (!anonymous && captcha.token === null) return;
    running.current = true;
    (async () => {
      const supabase = await loadSupabase();
      if (!anonymous) {
        const { error } = await supabase.auth.signInAnonymously({
          options: { captchaToken: captcha.token ?? undefined },
        });
        if (error) {
          captcha.reset();
          setError(authErrorMessage(error));
          return;
        }
        setSignedIn(true);
      }
      const { error } = await supabase.rpc('seed_demo_data');
      if (error) {
        setError(errorMessage(error));
        return;
      }
      navigate('/inicio', { replace: true });
    })()
      .catch((e: unknown) => setError(errorMessage(e)))
      .finally(() => {
        running.current = false;
      });
  }, [loading, realAccount, anonymous, captcha, error, attempt, navigate]);

  function retry() {
    setError(undefined);
    setAttempt((n) => n + 1);
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-12">
      <h1 className="text-2xl font-semibold">Preparando a demonstração</h1>
      {error ? (
        <Alert tone="error">
          {error}{' '}
          <button type="button" className="underline" onClick={retry}>
            Tentar de novo
          </button>
        </Alert>
      ) : (
        <p role="status" className="text-muted">
          {!anonymous && captcha.token === null
            ? 'Confirme que você é humano para começar.'
            : 'Criando dados fictícios...'}
        </p>
      )}
      {!anonymous && captcha.widget}
    </main>
  );
}
