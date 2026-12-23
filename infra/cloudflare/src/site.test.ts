import { describe, expect, it } from 'vitest';
import { fromBuild, siteHeaders } from './site';

const SITE = 'https://myfinance.vicentebrenner.com';
const FILES: Record<string, string> = {
  '/myfinance/index.html': 'app',
  '/myfinance/sw.js': 'sw',
};
const assets = {
  fetch: async (request: Request) => {
    const body = FILES[new URL(request.url).pathname];
    return new Response(body ?? null, { status: body ? 200 : 404 });
  },
} as unknown as Fetcher;
const get = async (path: string) => {
  const url = new URL(path, SITE);
  return (await fromBuild(url, new Request(url), assets)).text();
};

describe('fromBuild', () => {
  it('serves the file when it exists and the app for every other address', async () => {
    expect(await get('/myfinance/sw.js')).toBe('sw');
    for (const path of ['/myfinance/', '/myfinance/fixos?mes=2026-12', '/myfinance/assets/x.js'])
      expect(await get(path)).toBe('app');
  });
});

describe('siteHeaders', () => {
  const cache = (type: string, path: string) =>
    siteHeaders(
      new Headers({ 'content-type': type, 'cache-control': 'public, max-age=0' }),
      path,
    ).get('cache-control');

  it('never keeps the HTML, even at the address of a build file', () => {
    expect(cache('text/html; charset=utf-8', '/myfinance/')).toBe('no-cache');
    expect(cache('text/html; charset=utf-8', '/myfinance/assets/x.js')).toBe('no-cache');
  });

  it('keeps the hashed files for a year and revalidates the others', () => {
    expect(cache('text/javascript', '/myfinance/assets/a.js')).toContain('immutable');
    expect(cache('text/javascript', '/myfinance/sw.js')).toBe('public, max-age=0');
  });

  it('protects every answer', () => {
    const headers = siteHeaders(new Headers(), '/myfinance/');
    expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(headers.get('strict-transport-security')).toBe('max-age=31536000');
  });
});
