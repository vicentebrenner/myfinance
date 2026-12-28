import { describe, expect, it } from 'vitest';
import { newAddress, rootManifest, toBuild } from './rewrite';

describe('toBuild', () => {
  it('keeps the build files of the old address', () => {
    const url = new URL('https://vicentebrenner.com/myfinance/assets/a.js?v=1');
    expect(String(toBuild(url))).toBe('https://vicentebrenner.com/myfinance/assets/a.js?v=1');
  });

  it.each(['/myfinance', '/myfinance/', '/myfinance/entrar?a=1'])(
    'moves %s to the subdomain',
    (path) => {
      for (const site of ['https://vicentebrenner.com', 'http://vicentebrenner.com']) {
        expect(toBuild(new URL(path, site))).toBe('redirect-root');
      }
    },
  );

  it('leaves the rest of the domain alone', () => {
    expect(toBuild(new URL('https://vicentebrenner.com/'))).toBeNull();
    expect(toBuild(new URL('http://vicentebrenner.com/outro'))).toBeNull();
  });

  it('returns null for paths that only start with the same letters', () => {
    expect(toBuild(new URL('https://vicentebrenner.com/myfinancex'))).toBeNull();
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
  const go = (path: string) => String(toBuild(new URL(path, HOST)));

  it('serves the app from the root', () => {
    expect(go('/')).toBe(`${HOST}/myfinance/`);
    expect(go('/entrar?a=1')).toBe(`${HOST}/myfinance/entrar?a=1`);
    expect(go('/sw.js')).toBe(`${HOST}/myfinance/sw.js`);
    expect(go('/myfinancex')).toBe(`${HOST}/myfinance/myfinancex`);
  });

  it('serves the build files where the HTML asks for them', () => {
    expect(go('/myfinance/assets/a-1.js')).toBe(`${HOST}/myfinance/assets/a-1.js`);
  });

  it('moves old-style pages to the root and http to https', () => {
    expect(go('/myfinance')).toBe('redirect-root');
    expect(go('/myfinance/entrar')).toBe('redirect-root');
    expect(go('http://myfinance.vicentebrenner.com/')).toBe('redirect-https');
  });

  it('starts the installed app at the root', () => {
    const manifest = '{ "start_url": "/myfinance/", "action": "/myfinance/compartilhar" }';
    expect(rootManifest(manifest)).toBe('{ "start_url": "/", "action": "/compartilhar" }');
  });
});
