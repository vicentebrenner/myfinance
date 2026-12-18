import type { Lang } from '../../lib/i18n';
import { loadSupabase } from '../auth/client';

/** Guarda o idioma na conta e traduz as categorias padrão; os e-mails do Auth também seguem ele. */
export async function saveLanguage(language: Lang): Promise<void> {
  const supabase = await loadSupabase();
  const { error } = await supabase.rpc('set_language', { p_language: language });
  if (error) throw error;
}
