const BASE = '/myfinance';

/**
 * Para onde mandar um pedido de vicentebrenner.com/myfinance*.
 * Modo keep: o caminho vai igual para o Render, só muda o host.
 * `null`: não é o app (ex.: /myfinancex), segue para a origem normal do domínio.
 */
export function rewriteToOrigin(url: URL, origin: string): URL | 'redirect-slash' | null {
  if (url.pathname === BASE) return 'redirect-slash';
  if (!url.pathname.startsWith(`${BASE}/`)) return null;
  return new URL(url.pathname + url.search, origin);
}

/** O Render manda HSTS com includeSubDomains; no domínio pessoal isso alcançaria todos os subdomínios. */
export function fixHeaders(headers: Headers): Headers {
  const out = new Headers(headers);
  out.set('strict-transport-security', 'max-age=31536000');
  return out;
}
