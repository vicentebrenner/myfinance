const url = import.meta.env.VITE_SUPABASE_URL;

/** Há sessão guardada no navegador? Olha só a chave do Supabase, sem esperar a biblioteca baixar. */
export function hasSavedSession(): boolean {
  if (!url) return false;
  const project = new URL(url).hostname.split('.')[0];
  return localStorage.getItem(`sb-${project}-auth-token`) !== null;
}
