import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findSecrets } from './find-secrets.mjs';

const jwt = (payload: object) =>
  ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'sig'].join(
    '.',
  );

let dir = '';
function distWith(content: string) {
  dir = mkdtempSync(join(tmpdir(), 'dist-'));
  writeFileSync(join(dir, 'index.js'), content);
  return dir;
}
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

describe('findSecrets', () => {
  it('flags a legacy service_role JWT even though the role is base64-encoded', () => {
    expect(findSecrets(distWith(`const k="${jwt({ role: 'service_role' })}"`))).not.toEqual([]);
  });

  it('accepts the public anon JWT', () => {
    expect(findSecrets(distWith(`const k="${jwt({ role: 'anon' })}"`))).toEqual([]);
  });

  it('flags a new-style secret key', () => {
    expect(findSecrets(distWith('x="sb_secret_N7UND0UgjKTVKUodkm0Hg_xSvEMPvz"'))).not.toEqual([]);
  });

  it('accepts the bare prefix that supabase-js uses to recognize keys', () => {
    const lib = 'sy=e=>e.startsWith(`sb_publishable_`)||e.startsWith(`sb_secret_`),cy=`sb_temp_`';
    expect(findSecrets(distWith(lib))).toEqual([]);
  });

  it('flags other plain secret markers', () => {
    expect(findSecrets(distWith('x="-----BEGIN PRIVATE KEY-----"'))).not.toEqual([]);
  });

  it('fails when the folder does not exist', () => {
    expect(() => findSecrets(join(tmpdir(), 'nao-existe-dist'))).toThrow();
  });
});
