import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sendAuthMail } from './authWebhook';
import { b64 } from './webpush';

const limit = vi.fn<RateLimit['limit']>(async () => ({ success: true }));
const env = {
  AUTH_URL: 'https://ep.neonauth.example/neondb/auth',
  DATA_API_URL: 'https://db.example',
  RESEND_API_KEY: 'chave',
  PUSH_SECRET: 's',
  VAPID_PUBLIC_KEY: '',
  VAPID_PRIVATE_KEY: '',
  MAIL_LIMIT: { limit },
  MAIL_TOTAL: { limit: async () => ({ success: true }) },
};
const utf8 = (text: string) => new TextEncoder().encode(text);
const back = 'https://myfinance.vicentebrenner.com/auth/callback?lang=en';
const event = {
  event_id: 'e1',
  event_type: 'send.magic_link',
  user: { email: 'ana@exemplo.com' },
  event_data: {
    link_type: 'email-verification',
    link_url: `${env.AUTH_URL}/verify-email?token=T&callbackURL=${encodeURIComponent(back)}`,
  },
};

let keys: CryptoKeyPair;
const sent = vi.fn<(init: RequestInit) => void>();
const failed = vi.fn();
let resend = 200;

beforeEach(async () => {
  keys = (await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = (await crypto.subtle.exportKey('jwk', keys.publicKey)) as JsonWebKey;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('jwks.json')) return Response.json({ keys: [{ ...jwk, kid: 'k1' }] });
    if (url.endsWith('/token/anonymous')) return Response.json({ token: 'anon' });
    if (url.endsWith('/rpc/mail_failed')) return (failed(), new Response(null, { status: 204 }));
    sent(init);
    return Response.json({ id: 'm1' }, { status: resend });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  sent.mockReset();
  failed.mockReset();
  resend = 200;
});

async function request(body: string, { signed = body, at = Date.now() } = {}) {
  const header = b64(utf8('{"alg":"EdDSA"}'));
  const input = `${header}.${b64(utf8(`${at}.${b64(utf8(signed))}`))}`;
  const signature = await crypto.subtle.sign('Ed25519', keys.privateKey, utf8(input));
  return new Request('https://myfinance.vicentebrenner.com/api/auth-mail', {
    method: 'POST',
    body,
    headers: {
      'neon-better-auth-signature': `${header}..${b64(new Uint8Array(signature))}`,
      'neon-better-auth-signature-kid': 'k1',
      'neon-better-auth-timestamp': String(at),
    },
  });
}

it('sends the e-mail in the language of the screen, with a link to the site', async () => {
  const res = await sendAuthMail(await request(JSON.stringify(event)), env);
  expect(res.status).toBe(204);
  const mail = JSON.parse(sent.mock.calls[0]![0].body as string) as Record<string, string>;
  expect(mail).toMatchObject({
    from: 'MyFinance <myfinance@vicentebrenner.com>',
    to: 'ana@exemplo.com',
    subject: 'Confirm your email · MyFinance',
  });
  expect(mail.text).toContain(
    'https://myfinance.vicentebrenner.com/api/auth/verify-email?token=T&callbackURL=',
  );
  expect(mail.html).not.toContain('neonauth');
  expect(mail.html).toContain('<html lang="en">');
  expect(mail.html).toContain('src="https://myfinance.vicentebrenner.com/email-icon.png"');
});

it('refuses a changed body, an old request and one without signature', async () => {
  const body = JSON.stringify(event);
  const refused = [
    await request(body.replace('ana@', 'eva@'), { signed: body }),
    await request(body, { at: Date.now() - 6 * 60_000 }),
    new Request('https://myfinance.vicentebrenner.com/api/auth-mail', { method: 'POST', body }),
  ];
  for (const r of refused) expect((await sendAuthMail(r, env)).status).toBe(401);
  expect(sent).not.toHaveBeenCalled();
});

it('stops sending to an address that asked too many times', async () => {
  limit.mockResolvedValueOnce({ success: false });
  const res = await sendAuthMail(await request(JSON.stringify(event)), env);
  expect(res.status).toBe(204);
  expect(limit).toHaveBeenLastCalledWith({ key: 'ana@exemplo.com' });
  expect(sent).not.toHaveBeenCalled();
});

it('leaves a sign when the e-mail could not be sent', async () => {
  resend = 500;
  vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
  const res = await sendAuthMail(await request(JSON.stringify(event)), env);
  expect(res.status).toBe(502);
  expect(failed).toHaveBeenCalledOnce();
});
