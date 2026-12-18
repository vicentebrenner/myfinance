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

const AFTER_LOGIN = 'myfinance:after-login';

/** O Google volta sempre para /auth/callback: guarda para onde o usuário ia. */
export function rememberAfterLogin(path: string) {
  sessionStorage.setItem(AFTER_LOGIN, path);
}

/** Lê o caminho guardado; só aceita caminho interno ("/x", nunca "//host"). */
export function afterLoginPath(): string {
  const path = sessionStorage.getItem(AFTER_LOGIN);
  return path && /^\/(?![/\\])/.test(path) ? path : '/inicio';
}

export function forgetAfterLogin() {
  sessionStorage.removeItem(AFTER_LOGIN);
}

const KNOWN_DEVICE = 'myfinance.known-device';

/** Alguém já entrou neste aparelho? Quem volta vai para Entrar; quem nunca veio, para a página inicial. */
export function isKnownDevice(): boolean {
  return localStorage.getItem(KNOWN_DEVICE) !== null;
}

export function rememberDevice() {
  localStorage.setItem(KNOWN_DEVICE, '1');
}
