import { useEffect, useRef, useState } from 'react';
import { authErrorMessage } from './authErrors';
import { loadSupabase } from './client';
import { LOCALE, tr } from '../../lib/i18n';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(options: {
            client_id: string;
            nonce: string;
            callback: (response: { credential: string }) => void;
            use_fedcm_for_prompt?: boolean;
          }): void;
          renderButton(el: HTMLElement, options: Record<string, unknown>): void;
        };
      };
    };
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading: Promise<void> | undefined;

function loadScript(): Promise<void> {
  if (window.google) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      reject(new Error('google'));
    };
    document.head.append(script);
  });
  return loading;
}

function randomNonce() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
}

async function sha256Hex(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

interface Props {
  clientId: string;
  /** `undefined`: captcha desligado; `null`: ainda não resolvido. */
  captchaToken: string | null | undefined;
  text?: 'signin_with' | 'signup_with';
  onSignedIn: () => void;
  onError: (message: string) => void;
}

/**
 * Botão oficial do Google (Google Identity Services) no próprio site: o Google devolve um ID token
 * e o Supabase cria a sessão com `signInWithIdToken`. Assim a tela do Google mostra o MyFinance,
 * e não o endereço do Supabase. O nonce vai com hash para o Google e puro para o Supabase conferir.
 */
export function GoogleButton({
  clientId,
  captchaToken,
  text = 'signin_with',
  onSignedIn,
  onError,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // O callback do Google é registrado uma vez: lê sempre os valores atuais.
  const latest = useRef({ captchaToken, onSignedIn, onError });
  useEffect(() => {
    latest.current = { captchaToken, onSignedIn, onError };
  });

  useEffect(() => {
    let active = true;
    const nonce = randomNonce();
    Promise.all([loadScript(), sha256Hex(nonce)])
      .then(([, hashed]) => {
        if (!active || !ref.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce: hashed,
          use_fedcm_for_prompt: true,
          callback: ({ credential }) => {
            const { captchaToken: token, onSignedIn: done, onError: fail } = latest.current;
            if (token === null) {
              fail(
                tr(
                  'Aguarde a verificação de segurança terminar.',
                  'Wait for the security check to finish.',
                ),
              );
              return;
            }
            loadSupabase()
              .then((supabase) =>
                supabase.auth.signInWithIdToken({
                  provider: 'google',
                  token: credential,
                  nonce,
                  ...(token && { options: { captchaToken: token } }),
                }),
              )
              .then(({ error }) => (error ? fail(authErrorMessage(error)) : done()))
              .catch((e: unknown) => fail(authErrorMessage(e)));
          },
        });
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'left',
          locale: LOCALE,
          width: ref.current.clientWidth || 320,
        });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [clientId, text]);

  return (
    <>
      {/* Esconde o botão provisório do Google, que aparece sem estilo até o iframe carregar. */}
      <div
        ref={ref}
        className="flex h-12 items-center justify-center overflow-hidden [&>div>div:first-child]:invisible"
      />
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {tr(
            'O botão do Google não carregou. Confira a internet e recarregue a página.',
            "The Google button didn't load. Check your internet connection and reload the page.",
          )}
        </p>
      )}
    </>
  );
}
