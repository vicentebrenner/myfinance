export const AUTH_PATH = '/api/auth/';
/** Páginas de documentação do Neon, que o app não usa. */
export const HIDDEN = /^\/api\/auth\/+(reference|open-api)(\/|$)/i;

const FORWARDED = ['user-agent', 'content-type', 'referer', 'origin', 'accept-language'];
const COOKIE = /^(__Secure-)?neon-auth\./;

/** Pedido de login repassado ao Neon Auth, só com os cookies dele. */
export function authRequest(request: Request, authUrl: string): Request {
  const url = new URL(request.url);
  const headers = new Headers();
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // O navegador não manda Origin em GET: o Neon exige um dos domínios confiáveis.
  if (!headers.has('origin')) headers.set('origin', url.origin);
  const cookies = (request.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .filter((c) => COOKIE.test(c))
    .join('; ');
  if (cookies) headers.set('cookie', cookies);
  return new Request(authUrl + url.pathname.slice(AUTH_PATH.length - 1) + url.search, {
    method: request.method,
    headers,
    body: request.body,
    redirect: 'manual',
  });
}

/** O cookie vira do próprio site: sem domínio, SameSite=Lax e sem Partitioned. */
export function authResponse(upstream: Response, authUrl: string): Response {
  const headers = new Headers(upstream.headers);
  headers.delete('set-cookie');
  for (const name of [...headers.keys()]) {
    if (name.startsWith('access-control-')) headers.delete(name);
  }
  for (const cookie of upstream.headers.getSetCookie()) {
    headers.append(
      'set-cookie',
      `${cookie.replace(/;\s*(Domain=[^;]*|SameSite=[^;]*|Partitioned)/gi, '')}; SameSite=Lax`,
    );
  }
  // O erro na volta do Google cairia numa página do Neon: a do app deixa tentar de novo.
  const to = headers.get('location');
  if (to?.startsWith(`${authUrl}/error`))
    headers.set('location', `/auth/callback${new URL(to).search || '?error=unknown'}`);
  headers.set('cache-control', 'no-store');
  headers.set('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
  headers.set('strict-transport-security', 'max-age=31536000');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(upstream.body, { status: upstream.status, headers });
}
