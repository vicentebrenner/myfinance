import { authMail, type LinkType } from './authMail';
import { rpc, type PushEnv } from './pushes';
import { HOST } from './rewrite';
import { b64, unb64 } from './webpush';

export const WEBHOOK_PATH = '/api/auth-mail';

export interface MailEnv extends PushEnv {
  RESEND_API_KEY: string;
  MAIL_LIMIT: RateLimit;
  MAIL_TOTAL: RateLimit;
}

const MAX_AGE = 5 * 60_000;
const utf8 = (text: string) => new TextEncoder().encode(text);

/** Confere a assinatura do Neon (JWS destacado, Ed25519) e a idade do pedido. */
export async function isFromNeon(body: string, headers: Headers, authUrl: string) {
  const signature = headers.get('neon-better-auth-signature') ?? '';
  const kid = headers.get('neon-better-auth-signature-kid');
  const timestamp = headers.get('neon-better-auth-timestamp') ?? '';
  const [header, payload, sign] = signature.split('.');
  if (!header || payload !== '' || !sign || !kid) return false;
  if (!(Math.abs(Date.now() - Number(timestamp)) < MAX_AGE)) return false;

  const res = await fetch(`${authUrl}/.well-known/jwks.json`);
  const { keys } = await res.json<{ keys: (JsonWebKey & { kid: string })[] }>();
  const jwk = keys.find((k) => k.kid === kid);
  if (!jwk) return false;
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: jwk.kty, crv: jwk.crv, x: jwk.x },
    { name: 'Ed25519' },
    false,
    ['verify'],
  );
  const signed = `${header}.${b64(utf8(`${timestamp}.${b64(utf8(body))}`))}`;
  return crypto.subtle.verify('Ed25519', key, unb64(sign), utf8(signed));
}

interface Event {
  event_id: string;
  event_type: string;
  user: { email: string };
  event_data: { link_type: string; link_url: string };
}

/** O Neon pede o envio; o e-mail sai pelo Resend com o texto do app. */
export async function sendAuthMail(request: Request, env: MailEnv): Promise<Response> {
  const body = await request.text();
  if (!(await isFromNeon(body, request.headers, env.AUTH_URL)))
    return new Response(null, { status: 401 });
  const event = JSON.parse(body) as Event;
  const { link_type: type, link_url: url } = event.event_data;
  if (
    event.event_type !== 'send.magic_link' ||
    !/^(email-verification|forget-password)$/.test(type)
  )
    return new Response(null, { status: 204 });
  // Ninguém recebe uma enxurrada de e-mails, venha o pedido de onde vier.
  if (!(await env.MAIL_LIMIT.limit({ key: event.user.email.toLowerCase() })).success)
    return new Response(null, { status: 204 });
  if (!(await env.MAIL_TOTAL.limit({ key: 'todos' })).success) {
    console.error('resend: limite por minuto');
    return new Response(null, { status: 204 });
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
      // O Neon tenta de novo com o mesmo id: não manda duas vezes.
      'idempotency-key': event.event_id,
    },
    body: JSON.stringify({
      from: 'MyFinance <myfinance@vicentebrenner.com>',
      to: event.user.email,
      ...authMail(type as LinkType, url, `https://${HOST}`),
    }),
  });
  if (!res.ok) {
    console.error(`resend: ${res.status}`);
    // O cron-health avisa por e-mail quando vê essa marca.
    await rpc(env, 'mail_failed', { p_secret: env.PUSH_SECRET }).catch(() => undefined);
  }
  return new Response(null, { status: res.ok ? 204 : 502 });
}
