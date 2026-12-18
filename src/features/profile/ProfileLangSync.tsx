import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { lang, switchLang } from '../../lib/i18n';
import { currency, switchCurrency } from '../../lib/money';
import { saveLanguage } from './saveLanguage';
import { useProfile } from './useProfile';

/** Logado, valem o idioma e a moeda da conta. Quem entrou com o Google começa no idioma do navegador. */
export function ProfileLangSync() {
  const client = useQueryClient();
  const profile = useProfile().data;
  const language = profile?.language;
  const saved = profile?.currency;
  useEffect(() => {
    if (saved && saved !== currency) switchCurrency(saved);
  }, [saved]);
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
