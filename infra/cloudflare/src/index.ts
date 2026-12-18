import { fixHeaders, originRequest, rewriteToOrigin } from './rewrite';

interface Env {
  ORIGIN: string;
  SUPABASE_URL: string;
  /** Chave pública (publishable/anon), cadastrada com `wrangler secret put`. */
  SUPABASE_ANON_KEY: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const target = rewriteToOrigin(url, env.ORIGIN);

    if (target === 'redirect-https') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    if (target === 'redirect-slash') {
      return Response.redirect(`${url.origin}/myfinance/${url.search}`, 301);
    }
    if (target === null) return fetch(request);

    const upstream = await fetch(originRequest(target, request), { redirect: 'manual' });
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: fixHeaders(upstream.headers),
    });
  },

  // Verificação diária: uma escrita real no banco.
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/keepalive`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        'content-type': 'application/json',
      },
      body: '{}',
    });
    if (!res.ok) throw new Error(`keepalive falhou: ${res.status}`);
  },
} satisfies ExportedHandler<Env>;
