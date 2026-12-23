const CSP =
  "default-src 'self'; script-src 'self'; frame-src 'none'; connect-src 'self' https://*.apirest.c-2.sa-east-1.aws.neon.tech https://brasilapi.com.br https://o4512050795315200.ingest.us.sentry.io; img-src 'self' data: blob:; style-src 'self'; font-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

const SECURITY = {
  'content-security-policy': CSP,
  // Sem includeSubDomains: no domínio pessoal alcançaria todos os subdomínios.
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const HASHED = '/myfinance/assets/';

/** Cabeçalhos de um arquivo do build. O HTML nunca fica guardado, para não abrir versão velha. */
export function siteHeaders(headers: Headers, pathname: string): Headers {
  const out = new Headers(headers);
  for (const [name, value] of Object.entries(SECURITY)) out.set(name, value);
  const html = out.get('content-type')?.startsWith('text/html');
  if (html) out.set('cache-control', 'no-cache');
  else if (pathname.startsWith(HASHED))
    out.set('cache-control', 'public, max-age=31536000, immutable');
  if (pathname.endsWith('.webmanifest')) out.set('content-type', 'application/manifest+json');
  return out;
}

/** O arquivo pedido ou, se não existir, o app: ele mostra a tela da rota ou a de não encontrado. */
export async function fromBuild(target: URL, request: Request, assets: Fetcher): Promise<Response> {
  if (!target.pathname.endsWith('/')) {
    const file = await assets.fetch(new Request(target, request));
    if (file.status !== 404) return file;
  }
  return assets.fetch(new Request(new URL('/myfinance/index.html', target), request));
}
