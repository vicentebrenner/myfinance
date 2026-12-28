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
  id: '2026-12-cards',
  since: '2026-12-29',
  icon: 'card',
  title: tr('Acompanhe a fatura do cartão', 'Follow your card bill'),
  detail: tr(
    'Com parcelas e aviso antes de vencer',
    'With installments and a reminder before it is due',
  ),
  to: '/cartoes',
};

export function pendingNews(
  user: { createdAt: string; demo: boolean } | undefined,
  seen: string | null | undefined,
): News | undefined {
  if (!user || user.demo || seen === undefined) return undefined;
  return user.createdAt.slice(0, 10) < NEWS.since && seen !== NEWS.id ? NEWS : undefined;
}
