const BASE = '/myfinance';
export const HOST = 'myfinance.vicentebrenner.com';

/** Onde o pedido está no build (tudo em /myfinance/); `null` quando não é do app (ex.: /myfinancex). */
export function toBuild(url: URL): URL | 'redirect-https' | 'redirect-root' | null {
  if (url.hostname === HOST) return fromSubdomain(url);
  if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return null;
  // Os arquivos continuam aqui para as abas que já estavam abertas.
  if (!isFile(url)) return 'redirect-root';
  return url;
}

const isFile = (url: URL) => /\.\w+$/.test(url.pathname);

/** Endereço novo de uma página pedida em /myfinance. */
export function newAddress(url: URL): string {
  return `https://${HOST}${url.pathname.slice(BASE.length) || '/'}${url.search}`;
}

/** No subdomínio o app fica na raiz; só os arquivos do build continuam pedidos em /myfinance/. */
function fromSubdomain(url: URL) {
  if (url.protocol === 'http:') return 'redirect-https';
  const underBase = url.pathname === BASE || url.pathname.startsWith(`${BASE}/`);
  if (underBase && !isFile(url)) return 'redirect-root';
  return new URL((underBase ? '' : BASE) + url.pathname + url.search, url);
}

/** O manifesto do build aponta para /myfinance/; no subdomínio o app começa na raiz. */
export function rootManifest(text: string): string {
  return text.replaceAll('"/myfinance/"', '"/"');
}
