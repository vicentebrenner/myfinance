import { BASENAME } from '../../app/basename';

/** O Supabase só é baixado quando uma tela de conta precisa dele. */
export async function loadSupabase() {
  return (await import('../../lib/supabase')).supabase;
}

export function appUrl(path: string): string {
  return `${window.location.origin}${BASENAME}${path}`;
}

/** Sai e recarrega a página pública: nada do usuário anterior fica em memória. */
export async function signOutAndLeave(scope: 'local' | 'global' = 'local') {
  const supabase = await loadSupabase();
  await supabase.auth.signOut({ scope });
  window.location.replace(appUrl('/'));
}
