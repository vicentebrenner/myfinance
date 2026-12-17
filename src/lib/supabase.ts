import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local');
}

// PKCE, e a troca do `code` da URL é feita pelas telas de retorno, que mostram o erro se o link não valer.
export const supabase = createClient<Database>(url, anonKey, {
  auth: { flowType: 'pkce', detectSessionInUrl: false },
});
