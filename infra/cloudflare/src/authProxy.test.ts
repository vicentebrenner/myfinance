import { describe, expect, it } from 'vitest';
import { authRequest, authResponse } from './authProxy';

const AUTH = 'https://ep.neonauth.example/neondb/auth';
const SITE = 'https://myfinance.vicentebrenner.com';

describe('authRequest', () => {
  it('sends only the Neon Auth cookies and keeps path and query', () => {
    const request = new Request(`${SITE}/api/auth/get-session?a=1`, {
      headers: { cookie: 'outro=1; __Secure-neon-auth.session_token=t', 'x-secreto': '1' },
    });
    const out = authRequest(request, AUTH);
    expect(out.url).toBe(`${AUTH}/get-session?a=1`);
    expect(out.headers.get('cookie')).toBe('__Secure-neon-auth.session_token=t');
    expect(out.headers.get('origin')).toBe(SITE);
    expect(out.headers.get('x-secreto')).toBeNull();
  });

  it('keeps the origin of another site, so Neon refuses it', () => {
    const request = new Request(`${SITE}/api/auth/sign-out`, {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    expect(authRequest(request, AUTH).headers.get('origin')).toBe('https://evil.example');
  });
});

it('turns the cookie into one of the site itself', () => {
  const upstream = new Response('{}', { headers: { 'access-control-allow-origin': '*' } });
  for (const name of ['a', 'b'])
    upstream.headers.append(
      'set-cookie',
      `__Secure-neon-auth.${name}=1; Max-Age=60; Path=/; Domain=neon.tech; HttpOnly; Secure; SameSite=None; Partitioned`,
    );
  const out = authResponse(upstream);
  expect(out.headers.getSetCookie()).toEqual([
    '__Secure-neon-auth.a=1; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax',
    '__Secure-neon-auth.b=1; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax',
  ]);
  expect(out.headers.get('access-control-allow-origin')).toBeNull();
});
