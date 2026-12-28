import { useEffect } from 'react';

const SITE_TITLE = document.title || 'MyFinance';

/** Nome da página na aba e para o leitor de tela. Sem nome, fica o título do site. */
export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · MyFinance` : SITE_TITLE;
  }, [title]);
}
