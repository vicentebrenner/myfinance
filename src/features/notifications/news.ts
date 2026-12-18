import type { IconName } from '../../components/Icon';
import { tr } from '../../lib/i18n';

export interface News {
  id: string;
  /** Só aparece para quem já tinha conta antes deste dia. */
  since: string;
  icon: IconName;
  title: string;
  detail: string;
  to: string;
}

/** Última novidade do app. Trocar a cada versão que tenha algo para contar. */
export const NEWS: News = {
  id: '2026-12-redesign',
  since: '2026-12-19',
  icon: 'sparkle',
  title: tr('O MyFinance está de cara nova', 'MyFinance has a new look'),
  detail: tr('Agora dá para importar a sua planilha', 'You can now import your spreadsheet'),
  to: '/configuracoes#dados',
};

export function pendingNews(
  user: { created_at: string; is_anonymous?: boolean | undefined } | undefined,
  seen: string | null | undefined,
): News | undefined {
  if (!user || user.is_anonymous || seen === undefined) return undefined;
  return user.created_at.slice(0, 10) < NEWS.since && seen !== NEWS.id ? NEWS : undefined;
}
