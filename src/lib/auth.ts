import { BASENAME } from '../app/basename';

export interface Session {
  user: { id: string; email: string; name: string; createdAt: string; demo: boolean };
}

export class AuthError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = 'AuthError';
    this.code = code;
  }
}

/** O Worker repassa este caminho para o Neon Auth: assim o cookie é do próprio site e o Safari aceita. */
const API = '/api/auth';
const SAVED = 'myfinance:session';

export function appUrl(path: string): string {
  return `${window.location.origin}${BASENAME}${path}`;
}

async function request(path: string, body?: object): Promise<Response> {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    ...(body && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  if (res.ok) return res;
  if (res.status === 429) throw new AuthError('RATE_LIMIT');
  const { code } = (await res.json().catch(() => ({}))) as { code?: string };
  throw new AuthError(code ?? `HTTP_${res.status}`);
}

let token: { value: string; expiresAt: number } | undefined;
const listeners = new Set<(session: Session | null) => void>();

function setToken(value: string) {
  const payload = value.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
  const { exp } = JSON.parse(atob(payload)) as { exp: number };
  token = { value, expiresAt: exp * 1000 };
}

/** A última sessão vista neste navegador: serve para abrir sem rede. Quem libera os dados é o token. */
export function savedSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(SAVED) ?? 'null') as Session | null;
  } catch {
    return null;
  }
}

function publish(session: Session | null) {
  if (session) localStorage.setItem(SAVED, JSON.stringify(session));
  else {
    localStorage.removeItem(SAVED);
    token = undefined;
  }
  listeners.forEach((listener) => listener(session));
}

/** Avisa quando alguém entra ou sai, também em outra aba. */
export function onSessionChange(listener: (session: Session | null) => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SAVED) return;
    token = undefined;
    listener(savedSession());
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function toSession(user: { id: string; email: string; name: string; createdAt: string }): Session {
  const { id, email, name, createdAt } = user;
  return { user: { id, email, name, createdAt, demo: email.endsWith('@demo.invalid') } };
}

let loading: Promise<Session | null> | undefined;

/** Confirma a sessão no servidor. Na volta do Google, troca o código da URL pela sessão. */
export function loadSession(): Promise<Session | null> {
  loading ??= (async () => {
    const verifier = new URLSearchParams(window.location.search).get('neon_auth_session_verifier');
    let session: Session | null;
    try {
      const res = await request(
        `/get-session${verifier ? `?neon_auth_session_verifier=${encodeURIComponent(verifier)}` : ''}`,
      );
      const data = (await res.json()) as { user: Parameters<typeof toSession>[0] } | null;
      const jwt = res.headers.get('set-auth-jwt');
      if (jwt) setToken(jwt);
      session = data && toSession(data.user);
    } catch {
      session = savedSession();
    }
    publish(session);
    return session;
  })().finally(() => {
    loading = undefined;
  });
  return loading;
}

let refreshing: Promise<string> | undefined;

/** Token de 15 minutos que a API de dados pede. */
export async function getToken(renew = false): Promise<string> {
  if (!renew && token && token.expiresAt > Date.now() + 30_000) return token.value;
  refreshing ??= request('/token')
    .then(async (res) => {
      const { token: value } = (await res.json()) as { token: string };
      setToken(value);
      return value;
    })
    .catch((error: unknown) => {
      // A sessão acabou, por exemplo encerrada em outro aparelho.
      if (error instanceof AuthError && error.code === 'UNAUTHORIZED') publish(null);
      throw error;
    })
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

/** Cria a conta temporária de um visitante. */
export async function createDemoUser(lang: string): Promise<{ email: string; password: string }> {
  return (await (await request('/demo', { lang })).json()) as { email: string; password: string };
}

export async function signIn(email: string, password: string): Promise<void> {
  const res = await request('/sign-in/email', { email, password });
  token = undefined;
  publish(toSession(((await res.json()) as { user: Parameters<typeof toSession>[0] }).user));
}

/** O idioma vai no endereço de volta: o e-mail sai no mesmo idioma da tela. */
const emailReturn = (path: string, lang: string) => appUrl(`${path}?lang=${lang}`);

export async function signUp(input: {
  email: string;
  password: string;
  name: string;
  lang: string;
}): Promise<void> {
  const { lang, ...account } = input;
  await request('/sign-up/email', { ...account, callbackURL: emailReturn('/auth/callback', lang) });
}

export async function resendConfirmation(email: string, lang: string): Promise<void> {
  await request('/send-verification-email', {
    email,
    callbackURL: emailReturn('/auth/callback', lang),
  });
}

export async function requestPasswordReset(email: string, lang: string): Promise<void> {
  await request('/request-password-reset', {
    email,
    redirectTo: emailReturn('/redefinir-senha', lang),
  });
}

export async function resetPassword(linkToken: string, newPassword: string): Promise<void> {
  await request('/reset-password', { token: linkToken, newPassword });
}

/** Troca a senha e encerra as sessões dos outros aparelhos. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await request('/change-password', { currentPassword, newPassword, revokeOtherSessions: true });
}

export async function signInWithGoogle(): Promise<void> {
  const callbackURL = appUrl('/auth/callback');
  const res = await request('/sign-in/social', {
    provider: 'google',
    callbackURL,
    errorCallbackURL: callbackURL,
    disableRedirect: true,
  });
  window.location.assign(((await res.json()) as { url: string }).url);
}

export async function signOut(everywhere = false): Promise<void> {
  if (everywhere) await request('/revoke-sessions', {});
  await request('/sign-out', {});
  // Sem avisar a tela: quem chama recarrega a página em seguida.
  localStorage.removeItem(SAVED);
  token = undefined;
}
