import { appUrl, signOut } from '../../lib/auth';

/** O cliente do banco só é baixado quando uma tela precisa dele. */
export async function loadDb() {
  return (await import('../../lib/db')).db;
}

/** Sai e recarrega a página, para nada do usuário anterior ficar em memória. */
export async function signOutAndLeave(scope: 'local' | 'global' = 'local', path = '/') {
  // Quem usar este aparelho depois não pode receber os avisos desta conta.
  await import('../push/device').then(({ turnOff }) => turnOff(scope === 'global')).catch(() => {});
  await signOut(scope === 'global');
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
