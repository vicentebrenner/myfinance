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
  id: '2027-01-weekly',
  since: '2027-01-01',
  icon: 'repeat',
  title: tr('Novos tipos de conta fixa', 'New kinds of fixed bills'),
  detail: tr(
    'Por semana, todo ano e com aviso de reajuste',
    'Weekly, yearly and with a price change reminder',
  ),
  to: '/fixos',
};

export function pendingNews(
  user: { createdAt: string; demo: boolean } | undefined,
  seen: string | null | undefined,
): News | undefined {
  if (!user || user.demo || seen === undefined) return undefined;
  return user.createdAt.slice(0, 10) < NEWS.since && seen !== NEWS.id ? NEWS : undefined;
}
