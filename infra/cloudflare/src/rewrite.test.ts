import { describe, expect, it } from 'vitest';
import { fixHeaders, originRequest, rewriteToOrigin } from './rewrite';

const ORIGIN = 'https://myfinance-cumh.onrender.com';

describe('rewriteToOrigin', () => {
  it('keeps the path and query and swaps the host', () => {
    const url = new URL('https://vicentebrenner.com/myfinance/assets/a.js?v=1');
    expect(String(rewriteToOrigin(url, ORIGIN))).toBe(`${ORIGIN}/myfinance/assets/a.js?v=1`);
  });

  it('redirects /myfinance to /myfinance/', () => {
    expect(rewriteToOrigin(new URL('https://vicentebrenner.com/myfinance'), ORIGIN)).toBe(
      'redirect-slash',
    );
  });

  it('redirects http to https', () => {
    expect(rewriteToOrigin(new URL('http://vicentebrenner.com/myfinance/entrar'), ORIGIN)).toBe(
      'redirect-https',
    );
    expect(rewriteToOrigin(new URL('http://vicentebrenner.com/outro'), ORIGIN)).toBeNull();
  });

  it('returns null for paths that only start with the same letters', () => {
    expect(rewriteToOrigin(new URL('https://vicentebrenner.com/myfinancex'), ORIGIN)).toBeNull();
  });
});

describe('fixHeaders', () => {
  it('replaces the origin HSTS with one that has no includeSubDomains', () => {
    const headers = fixHeaders(
      new Headers({ 'strict-transport-security': 'max-age=315360000; includeSubdomains; preload' }),
    );
    expect(headers.get('strict-transport-security')).toBe('max-age=31536000');
  });
});

describe('cookies and cache', () => {
  it('does not send the domain cookies to the origin', () => {
    const request = new Request('https://vicentebrenner.com/myfinance/', {
      headers: { cookie: 'outro_site=1', accept: 'text/html' },
    });
    const sent = originRequest(new URL(`${ORIGIN}/myfinance/`), request);
    expect(sent.headers.get('cookie')).toBeNull();
    expect(sent.headers.get('accept')).toBe('text/html');
    expect(sent.url).toBe(`${ORIGIN}/myfinance/`);
  });

  it('drops cookies set by the origin', () => {
    expect(fixHeaders(new Headers({ 'set-cookie': 'a=1' })).get('set-cookie')).toBeNull();
  });

  it('asks every cache to revalidate the HTML', () => {
    const headers = fixHeaders(
      new Headers({
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=0, s-maxage=300',
      }),
    );
    expect(headers.get('cache-control')).toBe('no-cache');
  });

  it('keeps the long cache of the hashed assets', () => {
    const headers = fixHeaders(
      new Headers({
        'content-type': 'text/javascript',
        'cache-control': 'public, max-age=31536000, immutable',
      }),
    );
    expect(headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });
});
