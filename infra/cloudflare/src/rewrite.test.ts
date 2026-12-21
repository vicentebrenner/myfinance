import { describe, expect, it } from 'vitest';
import { fixHeaders, newAddress, originRequest, rewriteToOrigin, rootManifest } from './rewrite';

const ORIGIN = 'https://myfinance-cumh.onrender.com';

describe('rewriteToOrigin', () => {
  it('keeps the path and query and swaps the host', () => {
    const url = new URL('https://vicentebrenner.com/myfinance/assets/a.js?v=1');
    expect(String(rewriteToOrigin(url, ORIGIN))).toBe(`${ORIGIN}/myfinance/assets/a.js?v=1`);
  });

  it.each(['/myfinance', '/myfinance/', '/myfinance/entrar?a=1'])(
    'moves %s to the subdomain',
    (path) => {
      for (const site of ['https://vicentebrenner.com', 'http://vicentebrenner.com']) {
        expect(rewriteToOrigin(new URL(path, site), ORIGIN)).toBe('redirect-root');
      }
    },
  );

  it('leaves the rest of the domain alone', () => {
    expect(rewriteToOrigin(new URL('https://vicentebrenner.com/'), ORIGIN)).toBeNull();
    expect(rewriteToOrigin(new URL('http://vicentebrenner.com/outro'), ORIGIN)).toBeNull();
  });

  it('returns null for paths that only start with the same letters', () => {
    expect(rewriteToOrigin(new URL('https://vicentebrenner.com/myfinancex'), ORIGIN)).toBeNull();
  });
});

describe('newAddress', () => {
  it.each([
    ['https://vicentebrenner.com/myfinance', '/'],
    ['http://vicentebrenner.com/myfinance/', '/'],
    ['https://vicentebrenner.com/myfinance/fixos?mes=2026-12', '/fixos?mes=2026-12'],
    ['https://myfinance.vicentebrenner.com/myfinance/entrar', '/entrar'],
    ['https://vicentebrenner.com/myfinance//outro.com', '//outro.com'],
  ])('%s', (from, path) => {
    expect(newAddress(new URL(from))).toBe(`https://myfinance.vicentebrenner.com${path}`);
  });
});

describe('on the subdomain', () => {
  const HOST = 'https://myfinance.vicentebrenner.com';
  const go = (path: string) => String(rewriteToOrigin(new URL(path, HOST), ORIGIN));

  it('serves the app from the root', () => {
    expect(go('/')).toBe(`${ORIGIN}/myfinance/`);
    expect(go('/entrar?a=1')).toBe(`${ORIGIN}/myfinance/entrar?a=1`);
    expect(go('/sw.js')).toBe(`${ORIGIN}/myfinance/sw.js`);
    expect(go('/myfinancex')).toBe(`${ORIGIN}/myfinance/myfinancex`);
  });

  it('serves the build files where the HTML asks for them', () => {
    expect(go('/myfinance/assets/a-1.js')).toBe(`${ORIGIN}/myfinance/assets/a-1.js`);
  });

  it('moves old-style pages to the root and http to https', () => {
    expect(go('/myfinance')).toBe('redirect-root');
    expect(go('/myfinance/entrar')).toBe('redirect-root');
    expect(go('http://myfinance.vicentebrenner.com/')).toBe('redirect-https');
  });

  it('starts the installed app at the root', () => {
    const manifest = '{ "start_url": "/myfinance/", "scope": "/myfinance/" }';
    expect(rootManifest(manifest)).toBe('{ "start_url": "/", "scope": "/" }');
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
