import { ASSET_LINKS, assetLinks } from './assetLinks';
import { AUTH_PATH, authRequest, authResponse } from './authProxy';
import { sendAuthMail, WEBHOOK_PATH, type MailEnv } from './authWebhook';
import { rpc, sendPushes, type PushEnv } from './pushes';
import {
  fixHeaders,
  HOST,
  newAddress,
  originRequest,
  rewriteToOrigin,
  rootManifest,
} from './rewrite';

interface Env extends PushEnv, MailEnv {
  ORIGIN: string;
}

const CLEANUP = '0 */3 * * *';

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
      if (url.pathname.startsWith(AUTH_PATH))
        return authResponse(await fetch(authRequest(request, env.AUTH_URL)));
    }
    const target = rewriteToOrigin(url, env.ORIGIN);

    if (target === 'redirect-https') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    if (target === 'redirect-root') return Response.redirect(newAddress(url), 301);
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
    // Apaga as contas de demonstração com mais de 24 h.
    if (event.cron === CLEANUP) await rpc(env, 'cleanup_demo_users', { p_secret: env.PUSH_SECRET });
    else await sendPushes(env);
  },
} satisfies ExportedHandler<Env>;
