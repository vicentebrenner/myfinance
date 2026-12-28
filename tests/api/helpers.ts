import { PostgrestClient } from '@supabase/postgrest-js';
import type { Database } from '../../src/types/database';
import { AUTH, latestLinkFor } from '../mails';

const DATA_API = 'http://localhost:54321';
const SITE = 'http://localhost:4173';

async function auth(path: string, options: { body?: object; cookie?: string } = {}) {
  const { body, cookie } = options;
  const res = await fetch(`${AUTH}/auth${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { origin: SITE, 'content-type': 'application/json', ...(cookie && { cookie }) },
    ...(body && { body: JSON.stringify(body) }),
    redirect: 'manual',
  });
  if (res.status >= 400) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res;
}

function client(token: string) {
  return new PostgrestClient<Database>(DATA_API, {
    headers: { authorization: `Bearer ${token}` },
  });
}

/** Cliente de quem não tem conta. */
export async function anonymousClient() {
  const { token } = (await (await auth('/token/anonymous')).json()) as { token: string };
  return client(token);
}

export async function signIn(email: string, password: string) {
  const res = await auth('/sign-in/email', { body: { email, password } });
  const { user } = (await res.json()) as { user: { id: string } };
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const { token } = (await (await auth('/token', { cookie })).json()) as { token: string };
  return Object.assign(client(token), { userId: user.id, cookie });
}

export type TestUser = Awaited<ReturnType<typeof signIn>>;

/** Cadastra, confirma pelo link do e-mail e devolve o cliente já logado, com o perfil criado. */
export async function createTestUser(
  email: string,
  password: string = crypto.randomUUID(),
): Promise<TestUser> {
  const callbackURL = `${SITE}/myfinance/auth/callback`;
  await auth('/sign-up/email', { body: { email, password, name: 'Ana', callbackURL } });
  await auth((await latestLinkFor(email)).replace(`${SITE}/api/auth`, ''));
  const user = await signIn(email, password);
  const { error } = await user.rpc('ensure_profile');
  if (error) throw error;
  return user;
}

/** Entra na demonstração como um visitante. */
export async function createDemoUser(): Promise<TestUser> {
  const res = await auth('/demo', { body: {} });
  const { email, password } = (await res.json()) as { email: string; password: string };
  return signIn(email, password);
}
