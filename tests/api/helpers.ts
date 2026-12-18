import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import type { Database } from '../../src/types/database';
import { latestLinkFor } from '../e2e/mailpit';

config({ path: '.env.local', quiet: true });

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

/** Cadastra, confirma o e-mail pelo Mailpit local e devolve o cliente já logado. */
export async function createTestUser(
  email: string,
  password: string = crypto.randomUUID(),
): Promise<SupabaseClient<Database>> {
  if (!url || !anonKey)
    throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local');
  const client = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  const verify = await fetch(await latestLinkFor(email), { redirect: 'manual' });
  if (verify.status >= 400) throw new Error(`Confirmação falhou: ${verify.status}`);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return client;
}
