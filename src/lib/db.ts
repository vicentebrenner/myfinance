import { PostgrestClient } from '@supabase/postgrest-js';
import type { Database } from '../types/database';
import { getToken } from './auth';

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
