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
  id: '2026-12-subscriptions',
  since: '2026-12-28',
  icon: 'play',
  title: tr('Veja quanto vai em assinaturas', 'See how much goes to subscriptions'),
  detail: tr('O app acha o que se repete todo mês', 'The app finds what repeats every month'),
  to: '/assinaturas',
};

export function pendingNews(
  user: { createdAt: string; demo: boolean } | undefined,
  seen: string | null | undefined,
): News | undefined {
  if (!user || user.demo || seen === undefined) return undefined;
  return user.createdAt.slice(0, 10) < NEWS.since && seen !== NEWS.id ? NEWS : undefined;
}
