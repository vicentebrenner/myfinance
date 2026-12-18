import { useState } from 'react';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { errorMessage } from '../../lib/errors';
import { lang, switchLang, tr, type Lang } from '../../lib/i18n';
import { saveLanguage } from './saveLanguage';

const OPTIONS: { value: Lang; label: string; locale: string }[] = [
  { value: 'pt', label: 'Português', locale: 'pt-BR' },
  { value: 'en', label: 'English', locale: 'en' },
];

/** Troca o idioma e recarrega. Logado, salva antes na conta. */
export function LangToggle() {
  const signedIn = !!useSession().session;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function choose(value: Lang) {
    if (value === lang || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      if (signedIn) await saveLanguage(value);
      switchLang(value);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div
        role="group"
        aria-label={tr('Idioma', 'Language')}
        className="inline-flex rounded-lg border border-border p-0.5"
      >
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            lang={option.locale}
            aria-pressed={lang === option.value}
            onClick={() => void choose(option.value)}
            className="rounded-md px-3 py-1.5 text-sm text-muted aria-pressed:bg-primary-btn aria-pressed:text-on-primary"
          >
            {option.label}
          </button>
        ))}
      </div>
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
