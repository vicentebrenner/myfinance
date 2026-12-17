import { BASENAME } from '../../app/basename';

/** O Supabase só é baixado quando uma tela de conta precisa dele. */
export async function loadSupabase() {
  return (await import('../../lib/supabase')).supabase;
}

export function appUrl(path: string): string {
  return `${window.location.origin}${BASENAME}${path}`;
}
