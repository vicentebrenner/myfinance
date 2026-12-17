import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import type { Database } from '../../src/types/database';

config({ path: '.env.local', quiet: true });

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

/** Cadastra um usuário no Supabase local e devolve o cliente já logado. */
export async function createTestUser(email: string): Promise<SupabaseClient<Database>> {
  if (!url || !anonKey)
    throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local');
  const client = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { error } = await client.auth.signUp({ email, password: crypto.randomUUID() });
  if (error) throw error;
  return client;
}
