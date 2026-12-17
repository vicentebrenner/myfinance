import { BASENAME } from '../../app/basename';

/** O Supabase só é baixado quando uma tela de conta precisa dele. */
export async function loadSupabase() {
  return (await import('../../lib/supabase')).supabase;
}

export function appUrl(path: string): string {
  return `${window.location.origin}${BASENAME}${path}`;
}

/**
 * Sai e recarrega a página pública (ou `path`): nada do usuário anterior fica em memória.
 * Se o Supabase recusar (ex.: sem rede no "sair de todos"), lança o erro e fica na página.
 */
export async function signOutAndLeave(scope: 'local' | 'global' = 'local', path = '/') {
  const supabase = await loadSupabase();
  const { error } = await supabase.auth.signOut({ scope });
  if (error) throw error;
  window.location.replace(appUrl(path));
}
