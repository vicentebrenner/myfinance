import { describe, expect, it } from 'vitest';
import { assetLinks } from './assetLinks';

const packages = async (response: Response) =>
  ((await response.json()) as { target: { package_name: string } }[]).map(
    (s) => s.target.package_name,
  );

describe('assetLinks', () => {
  it('lists MyFinance when the root site has no file', async () => {
    const response = await assetLinks(new Response('<!DOCTYPE html>', { status: 404 }));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await packages(response)).toEqual(['com.vicentebrenner.myfinance']);
  });

  it('keeps the apps of the root site', async () => {
    const root = Response.json([{ target: { package_name: 'com.churrasdora.app' } }]);
    expect(await packages(await assetLinks(root))).toEqual([
      'com.churrasdora.app',
      'com.vicentebrenner.myfinance',
    ]);
  });

  it('ignores a page served with status 200 in place of the file', async () => {
    const response = await assetLinks(new Response('<!DOCTYPE html>'));
    expect(await packages(response)).toEqual(['com.vicentebrenner.myfinance']);
  });
});
