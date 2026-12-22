import type { Lang } from '../../lib/i18n';
import { loadDb } from '../auth/client';

/** Guarda o idioma na conta e traduz as categorias padrão. */
export async function saveLanguage(language: Lang): Promise<void> {
  const db = await loadDb();
  const { error } = await db.rpc('set_language', { p_language: language });
  if (error) throw error;
}
