import { useEffect, useRef, useState } from 'react';
import { loadSupabase } from './client';

export type ExchangeState = 'working' | 'ok' | 'invalid' | 'cancelled' | 'elsewhere' | 'half';

/** Troca o `?code=` do e-mail ou do Google por uma sessão. `cancelled`: desistiu no Google. `elsewhere`: abriu em outro navegador. `half`: falta o segundo link da troca de e-mail. */
export function useCodeExchange(): ExchangeState {
  const [state, setState] = useState<ExchangeState>('working');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const code = params.get('code');
    const error = params.get('error') ?? hash.get('error');
    const errorCode = params.get('error_code') ?? hash.get('error_code');
    if (error === 'access_denied' && errorCode !== 'otp_expired') {
      queueMicrotask(() => setState('cancelled'));
      return;
    }
    if (!code && !error && params.has('message')) {
      queueMicrotask(() => setState('half'));
      return;
    }
    if (!code || error) {
      queueMicrotask(() => setState('invalid'));
      return;
    }
    loadSupabase()
      .then((supabase) => supabase.auth.exchangeCodeForSession(code))
      .then(({ error }) =>
        setState(
          !error ? 'ok' : error.code === 'pkce_code_verifier_not_found' ? 'elsewhere' : 'invalid',
        ),
      )
      .catch(() => setState('invalid'));
  }, []);

  return state;
}
