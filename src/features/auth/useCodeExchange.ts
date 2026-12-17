import { useEffect, useRef, useState } from 'react';
import { loadSupabase } from './client';

export type ExchangeState = 'working' | 'ok' | 'invalid' | 'cancelled';

/**
 * Troca o `?code=` do link do e-mail (ou do Google) por uma sessão.
 * Link sem código, com erro na URL, usado de novo ou aberto em outro aparelho vira 'invalid'.
 * `error=access_denied` sem `otp_expired` é o usuário que cancelou no Google: 'cancelled'.
 */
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
    if (!code || error) {
      queueMicrotask(() => setState('invalid'));
      return;
    }
    loadSupabase()
      .then((supabase) => supabase.auth.exchangeCodeForSession(code))
      .then(({ error }) => setState(error ? 'invalid' : 'ok'))
      .catch(() => setState('invalid'));
  }, []);

  return state;
}
