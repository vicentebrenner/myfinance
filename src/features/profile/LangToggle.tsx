import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { Flag } from '../../components/Flag';
import { Segmented } from '../../components/Segmented';
import { errorMessage } from '../../lib/errors';
import { lang, switchLang, tr, type Lang } from '../../lib/i18n';
import { saveLanguage } from './saveLanguage';

/** Troca o idioma e recarrega. `save`: guarda antes na conta (nas páginas públicas, só a leitura muda). */
export function LangToggle({ save = false }: { save?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function choose(value: Lang) {
    if (value === lang || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      if (save) await saveLanguage(value);
      switchLang(value);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Segmented
        label={tr('Idioma', 'Language')}
        value={lang}
        options={[
          { value: 'pt', label: 'Português', lang: 'pt-BR', content: <Flag lang="pt" /> },
          { value: 'en', label: 'English', lang: 'en', content: <Flag lang="en" /> },
        ]}
        onChange={(value) => void choose(value)}
      />
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
