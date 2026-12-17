import { createElement, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Turnstile } from './Turnstile';

export interface Captcha {
  /** `undefined` quando o captcha está desligado (local e CI); `null` enquanto não foi resolvido. */
  token: string | null | undefined;
  reset(): void;
  widget: ReactNode;
}

export function useCaptcha(): Captcha {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
  const [token, setToken] = useState<string | null>(null);
  const [widgetId, setWidgetId] = useState<string>();

  const reset = useCallback(() => {
    setToken(null);
    if (widgetId) window.turnstile?.reset(widgetId);
  }, [widgetId]);

  const widget = useMemo(
    () =>
      siteKey
        ? createElement(Turnstile, { siteKey, onToken: setToken, onWidgetId: setWidgetId })
        : null,
    [siteKey],
  );

  return { token: siteKey ? token : undefined, reset, widget };
}
