const BASE = '/myfinance';
export const HOST = 'myfinance.vicentebrenner.com';

/** Endereço no Render para um pedido de /myfinance; `null` quando não é do app (ex.: /myfinancex). */
export function rewriteToOrigin(
  url: URL,
  origin: string,
): URL | 'redirect-https' | 'redirect-slash' | 'redirect-root' | null {
  if (url.hostname === HOST) return fromSubdomain(url, origin);
  if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return null;
  if (url.protocol === 'http:') return 'redirect-https';
  if (url.pathname === BASE) return 'redirect-slash';
  return new URL(url.pathname + url.search, origin);
}

/** No subdomínio o app fica na raiz; só os arquivos do build continuam pedidos em /myfinance/. */
function fromSubdomain(url: URL, origin: string) {
  if (url.protocol === 'http:') return 'redirect-https';
  const underBase = url.pathname === BASE || url.pathname.startsWith(`${BASE}/`);
  if (underBase && !/\.\w+$/.test(url.pathname)) return 'redirect-root';
  return new URL((underBase ? '' : BASE) + url.pathname + url.search, origin);
}

/** O manifesto do build aponta para /myfinance/; no subdomínio o app começa na raiz. */
export function rootManifest(text: string): string {
  return text.replaceAll('"/myfinance/"', '"/"');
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
