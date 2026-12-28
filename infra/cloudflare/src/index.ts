import { ASSET_LINKS, assetLinks } from './assetLinks';
import { AUTH_PATH, authRequest, authResponse, HIDDEN } from './authProxy';
import { sendAuthMail, WEBHOOK_PATH, type MailEnv } from './authWebhook';
import { createDemo, DEMO_PATH, type DemoEnv } from './demo';
import { pageStatus } from './pages';
import { rpc, sendPushes } from './pushes';
import { HOST, newAddress, rootManifest, toBuild } from './rewrite';
import { fromBuild, siteHeaders } from './site';

interface Env extends MailEnv, DemoEnv {
  ASSETS: Fetcher;
  AUTH_LIMIT: RateLimit;
}

const CLEANUP = '0 */3 * * *';

/** Por endereço: quem erra demais não gasta o limite das outras pessoas. */
async function allowed(request: Request, limit: RateLimit): Promise<boolean> {
  const key = request.headers.get('cf-connecting-ip') ?? 'sem-ip';
  return (await limit.limit({ key })).success;
}

const tooMany = () => new Response(null, { status: 429, headers: { 'retry-after': '60' } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === ASSET_LINKS) {
      // Só o domínio principal tem outro site atrás.
      return assetLinks(url.hostname === HOST ? Response.json([]) : await fetch(request));
    }
    if (url.hostname === HOST && url.protocol === 'https:') {
      if (url.pathname === WEBHOOK_PATH && request.method === 'POST')
        return sendAuthMail(request, env);
      // Quem recebe é o service worker; sem ele, abre a tela para escolher o arquivo.
      if (url.pathname === '/compartilhar')
        return Response.redirect(`https://${HOST}/lancamentos?importar`, 303);
      if (url.pathname.startsWith(AUTH_PATH)) {
        if (HIDDEN.test(url.pathname)) return new Response(null, { status: 404 });
        if (request.method === 'POST' && !(await allowed(request, env.AUTH_LIMIT)))
          return tooMany();
        if (url.pathname === DEMO_PATH && request.method === 'POST')
          return (await allowed(request, env.DEMO_LIMIT)) ? createDemo(request, env) : tooMany();
        return authResponse(await fetch(authRequest(request, env.AUTH_URL)), env.AUTH_URL);
      }
    }
    const target = toBuild(url);

    if (target === 'redirect-https') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    if (target === 'redirect-root') return Response.redirect(newAddress(url), 301);
    if (target === null) return fetch(request);

    const file = await fromBuild(target, request, env.ASSETS);
    const headers = siteHeaders(file.headers, target.pathname);
    if (url.hostname === HOST && target.pathname.endsWith('/manifest.webmanifest') && file.ok) {
      headers.delete('content-length');
      headers.delete('etag');
      return new Response(rootManifest(await file.text()), { headers });
    }
    return new Response(file.body, {
      status: pageStatus(
        url.hostname === HOST ? url.pathname.replace(/^\/myfinance(?=\/)/, '') : '/',
        file.status,
        headers.get('content-type'),
      ),
      headers,
    });
  },

  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    // Apaga as contas de demonstração com mais de 24 h.
    if (event.cron === CLEANUP) await rpc(env, 'cleanup_demo_users', { p_secret: env.PUSH_SECRET });
    else await sendPushes(env);
  },
} satisfies ExportedHandler<Env>;
