import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { lang, switchLang } from '../../lib/i18n';
import { saveLanguage } from './saveLanguage';
import { useProfile } from './useProfile';

/** Logado, vale o idioma da conta. Quem entrou com o Google começa no idioma do navegador. */
export function ProfileLangSync() {
  const client = useQueryClient();
  const language = useProfile().data?.language;
  useEffect(() => {
    if (language && language !== lang) switchLang(language);
    if (language === null) {
      saveLanguage(lang)
        .then(() => client.invalidateQueries())
        // Sem rede: tenta de novo na próxima visita.
        .catch(() => {});
    }
  }, [language, client]);
  return null;
}
