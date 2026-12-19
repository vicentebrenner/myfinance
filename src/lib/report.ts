const MAX_PER_PAGE = 5;
/** Queda de internet, versão nova no ar e avisos inofensivos do navegador. */
const IGNORED =
  /failed to fetch|load failed|networkerror|importing a module|dynamically imported|aborted|timed out|ResizeObserver/i;

const seen = new Set<unknown>();

/** Tira do texto tudo que pode ser da pessoa: e-mail, id, valor, texto entre aspas e parâmetros. */
export function cleanText(text: string): string {
  return text
    .replace(/[?#]\S*/g, '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, '[id]')
    .replace(/"[^"]*"|'[^']*'|“[^”]*”/g, '[texto]')
    .replace(/\d+([.,]\d+)*/g, '[n]')
    .slice(0, 300);
}

/** Avisa o Sentry, que só é baixado quando há um erro para mandar. */
export async function report(error: unknown): Promise<void> {
  if (!import.meta.env.VITE_SENTRY_DSN || !(error instanceof Error)) return;
  if (IGNORED.test(error.message) || seen.has(error) || seen.size >= MAX_PER_PAGE) return;
  seen.add(error);
  try {
    (await import('./sentry')).send(error);
  } catch {
    // Sem internet para baixar o Sentry: não há o que fazer.
  }
}

export function watchErrors(): void {
  window.addEventListener('error', (e) => void report(e.error));
  window.addEventListener('unhandledrejection', (e) => void report(e.reason));
}
