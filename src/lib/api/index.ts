import type { Api } from './types';

export type { Api } from './types';

/** No modo `mock` não carrega o Supabase; senão usa o banco de verdade. */
export async function loadApi(): Promise<Api> {
  if (import.meta.env.MODE === 'mock') {
    return (await import('./mock')).mockApi;
  }
  return (await import('./supabaseApi')).supabaseApi;
}
