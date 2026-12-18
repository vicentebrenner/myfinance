import { useEffect, useRef, useState } from 'react';
import { lang, tr } from '../../lib/i18n';

interface TurnstileOptions {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
  language?: string;
  appearance?: 'interaction-only';
}

declare global {
  interface Window {
    turnstile?: {
      render(el: HTMLElement, options: TurnstileOptions): string;
      reset(id: string): void;
      remove(id: string): void;
    };
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<void> | undefined;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      reject(new Error('turnstile'));
    };
    document.head.append(script);
  });
  return loading;
}

interface Props {
  siteKey: string;
  onToken: (token: string | null) => void;
  onWidgetId: (id: string | undefined) => void;
}

/** Widget gerenciado do Cloudflare Turnstile; o script é criado em código (a CSP não aceita inline). */
export function Turnstile({ siteKey, onToken, onWidgetId }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState<'load' | 'verify'>();

  useEffect(() => {
    let id: string | undefined;
    let active = true;
    loadScript()
      .then(() => {
        if (!active || !ref.current || !window.turnstile) return;
        id = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          language: lang === 'en' ? 'en' : 'pt-br',
          // Só aparece quando o Cloudflare precisa de um clique.
          appearance: 'interaction-only',
          callback: (token) => {
            setFailed(undefined);
            onToken(token);
          },
          'expired-callback': () => onToken(null),
          'error-callback': () => {
            setFailed('verify');
            onToken(null);
          },
        });
        onWidgetId(id);
      })
      .catch(() => {
        onToken(null);
        if (active) setFailed('load');
      });
    return () => {
      active = false;
      if (id) window.turnstile?.remove(id);
      onWidgetId(undefined);
    };
  }, [siteKey, onToken, onWidgetId]);

  return (
    <>
      <div ref={ref} className="empty:hidden" />
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {failed === 'load'
            ? tr(
                'Sem conexão: a verificação de segurança não carregou. Confira a internet e recarregue a página.',
                "No connection: the security check didn't load. Check your internet connection and reload the page.",
              )
            : tr(
                'A verificação de segurança falhou. Recarregue a página e tente de novo.',
                'The security check failed. Reload the page and try again.',
              )}
        </p>
      )}
    </>
  );
}
