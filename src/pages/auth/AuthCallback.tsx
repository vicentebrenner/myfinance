import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { AuthCard } from '../../features/auth/AuthCard';
import { afterLoginPath, forgetAfterLogin } from '../../features/auth/client';
import { ExpiredLink } from '../../features/auth/ExpiredLink';
import { loadSession } from '../../lib/auth';
import { tr } from '../../lib/i18n';

type State = 'working' | 'ok' | 'invalid' | 'cancelled' | 'confirmed';

/** Volta do Google e do link que confirma o e-mail. */
export function AuthCallback() {
  const [state, setState] = useState<State>(() => {
    const error = new URLSearchParams(window.location.search).get('error');
    return !error ? 'working' : error === 'access_denied' ? 'cancelled' : 'invalid';
  });
  const [next] = useState(afterLoginPath);

  useEffect(() => {
    if (state !== 'working') return forgetAfterLogin();
    const fromGoogle = window.location.search.includes('neon_auth_session_verifier');
    let active = true;
    void loadSession().then((session) => {
      if (active) setState(session ? 'ok' : fromGoogle ? 'invalid' : 'confirmed');
    });
    return () => {
      active = false;
    };
  }, [state]);

  if (state === 'ok') return <Navigate to={next} replace />;
  if (state === 'confirmed')
    return (
      <AuthCard icon="check" title={tr('E-mail confirmado', 'Email confirmed')}>
        <p className="text-muted">
          {tr('Agora é só entrar com sua senha.', 'Now just sign in with your password.')}
        </p>
        <Link to="/entrar" className={buttonClass()}>
          {tr('Ir para Entrar', 'Go to Sign in')}
        </Link>
      </AuthCard>
    );
  return (
    <AuthCard title={tr('Entrando', 'Signing in')}>
      {state === 'working' ? (
        <p className="text-muted">{tr('Verificando o link…', 'Checking the link…')}</p>
      ) : state === 'cancelled' ? (
        <ExpiredLink
          message={tr(
            'Você cancelou a entrada com o Google.',
            'You canceled signing in with Google.',
          )}
          hint={tr(
            'Você pode entrar com o Google de novo ou com e-mail e senha.',
            'You can sign in with Google again or with your email and password.',
          )}
        />
      ) : (
        <ExpiredLink />
      )}
    </AuthCard>
  );
}
