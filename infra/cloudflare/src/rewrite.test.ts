import { describe, expect, it } from 'vitest';
import { fixHeaders, rewriteToOrigin } from './rewrite';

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
