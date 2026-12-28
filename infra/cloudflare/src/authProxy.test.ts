import { describe, expect, it } from 'vitest';
import { authRequest, authResponse, HIDDEN } from './authProxy';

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
  const out = authResponse(upstream, AUTH);
  expect(out.headers.getSetCookie()).toEqual([
    '__Secure-neon-auth.a=1; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax',
    '__Secure-neon-auth.b=1; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax',
  ]);
  expect(out.headers.get('access-control-allow-origin')).toBeNull();
});

it('protects every answer and brings Google errors back to the site', () => {
  const back = authResponse(
    new Response(null, {
      status: 302,
      headers: { location: `${AUTH}/error?error=state_mismatch` },
    }),
    AUTH,
  );
  expect(back.headers.get('location')).toBe('/auth/callback?error=state_mismatch');
  expect(back.headers.get('content-security-policy')).toContain("default-src 'none'");
  expect(back.headers.get('x-content-type-options')).toBe('nosniff');
  const google = 'https://accounts.google.com/o/oauth2';
  const out = authResponse(
    new Response(null, { status: 302, headers: { location: google } }),
    AUTH,
  );
  expect(out.headers.get('location')).toBe(google);
});

it('hides the documentation pages of the login service', () => {
  expect(HIDDEN.test('/api/auth/reference')).toBe(true);
  expect(HIDDEN.test('/api/auth/open-api/generate-schema')).toBe(true);
  expect(HIDDEN.test('/api/auth/get-session')).toBe(false);
});
