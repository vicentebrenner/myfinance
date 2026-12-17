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

/** Pedido para o Render sem os cookies do domínio pessoal: o site estático não usa nenhum. */
export function originRequest(target: URL, request: Request): Request {
  const out = new Request(target, request);
  out.headers.delete('cookie');
  return out;
}

/**
 * Ajusta a resposta do Render:
 * - HSTS sem includeSubDomains (no domínio pessoal alcançaria todos os subdomínios);
 * - sem Set-Cookie;
 * - HTML com `no-cache` no lugar de `s-maxage=300`, para nenhum cache no caminho guardar a
 *   versão velha depois do deploy. Os assets com hash continuam com cache longo.
 */
export function fixHeaders(headers: Headers): Headers {
  const out = new Headers(headers);
  out.set('strict-transport-security', 'max-age=31536000');
  out.delete('set-cookie');
  if (out.get('content-type')?.startsWith('text/html')) out.set('cache-control', 'no-cache');
  return out;
}
