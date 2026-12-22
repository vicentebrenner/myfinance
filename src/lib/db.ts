import { PostgrestClient } from '@supabase/postgrest-js';
import type { Database } from '../types/database';
import { getAnonymousToken, getToken } from './auth';

const url = import.meta.env.VITE_DATA_API_URL as string | undefined;
if (!url) throw new Error('Falta VITE_DATA_API_URL no .env.local');

const withToken = async (input: RequestInfo | URL, init?: RequestInit) => {
  const send = async (renew: boolean) => {
    const headers = new Headers(init?.headers);
    headers.set('authorization', `Bearer ${await getToken(renew)}`);
    return fetch(input, { ...init, headers });
  };
  const res = await send(false);
  // Relógio do aparelho errado ou token revogado: tenta uma vez com um novo.
  return res.status === 401 ? send(true) : res;
};

export const db = new PostgrestClient<Database>(url, { fetch: withToken });

/** Cria a conta temporária de um visitante. */
export async function createDemoUser(language: string) {
  const anonymous = new PostgrestClient<Database>(url!, {
    headers: { authorization: `Bearer ${await getAnonymousToken()}` },
  });
  const { data, error } = await anonymous
    .rpc('create_demo_user', { p_language: language })
    .single();
  if (error) throw error;
  return data;
}
