import { ASSET_LINKS, assetLinks } from './assetLinks';
import { rpc, sendPushes, type PushEnv } from './pushes';
import { fixHeaders, HOST, originRequest, rewriteToOrigin, rootManifest } from './rewrite';

interface Env extends PushEnv {
  ORIGIN: string;
}

const KEEPALIVE = '0 9 * * *';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === ASSET_LINKS) {
      // Só o domínio principal tem outro site atrás.
      return assetLinks(url.hostname === HOST ? Response.json([]) : await fetch(request));
    }
    const target = rewriteToOrigin(url, env.ORIGIN);

    if (target === 'redirect-https') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    if (target === 'redirect-slash') {
      return Response.redirect(`${url.origin}/myfinance/${url.search}`, 301);
    }
    if (target === 'redirect-root') {
      const path = url.pathname.slice('/myfinance'.length) || '/';
      return Response.redirect(`${url.origin}${path}${url.search}`, 301);
    }
    if (target === null) return fetch(request);

    const upstream = await fetch(originRequest(target, request), { redirect: 'manual' });
    const headers = fixHeaders(upstream.headers);
    if (url.hostname === HOST && target.pathname.endsWith('/manifest.webmanifest') && upstream.ok) {
      headers.delete('content-length');
      headers.delete('etag');
      return new Response(rootManifest(await upstream.text()), { headers });
    }
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  },

  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    // Verificação diária: uma escrita real no banco.
    if (event.cron === KEEPALIVE) await rpc(env, 'keepalive', {});
    else await sendPushes(env);
  },
} satisfies ExportedHandler<Env>;
